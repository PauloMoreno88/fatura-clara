import { respostaCategorizacaoSchema } from './schema';
import type { Categoria } from '../types';

/**
 * Cliente do endpoint de categorização.
 *
 * Envia apenas as descrições (nunca valores nem datas — ver comentário no
 * Worker) e devolve uma categoria para cada uma, na mesma ordem.
 */

/** Motivos de falha que o front sabe traduzir para o usuário. */
export type MotivoFalhaApi = 'limite-atingido' | 'verificacao' | 'indisponivel' | 'rede';

/** Obtém um token do Turnstile; injetado pelo App via o hook `useTurnstile`. */
export type ObterToken = () => Promise<string>;

export class FalhaNaApi extends Error {
  readonly motivo: MotivoFalhaApi;

  constructor(motivo: MotivoFalhaApi, mensagem?: string) {
    super(mensagem ?? motivo);
    this.name = 'FalhaNaApi';
    this.motivo = motivo;
  }
}

/** Em dev o Vite serve na 5173 e o Worker na 8788; em produção é a mesma origem. */
const URL_ENDPOINT = import.meta.env.DEV
  ? 'http://localhost:8788/api/categorizar'
  : '/api/categorizar';

/**
 * Teto de espera do cliente (seção 9.2: "timeout tratado → erro amigável").
 * O servidor categoriza em lotes paralelos de até 25 s cada; com muitas descrições podem
 * ser algumas rodadas, então esperamos bem mais que um lote, para o erro do servidor
 * chegar antes de estourarmos aqui, quando possível.
 */
const TIMEOUT_MS = 70_000;

/**
 * Pede ao endpoint a categoria de cada descrição.
 *
 * Garante o alinhamento por posição: se o servidor devolver uma quantidade
 * diferente da enviada (não deveria, mas é defesa), completa ou corta para bater
 * com a entrada, usando 'Outros' no que faltar.
 */
export interface ResultadoCategorizacao {
  /** Uma por descrição, na mesma ordem. */
  categorias: Categoria[];
  /** Posições que ficaram em "Outros" porque a IA falhou naquela parte (não por escolha dela). */
  semCategoria: number[];
}

export async function categorizarDescricoes(
  descricoes: string[],
  obterToken?: ObterToken
): Promise<ResultadoCategorizacao> {
  if (descricoes.length === 0) return { categorias: [], semCategoria: [] };

  // Atalho de desenvolvimento: sem chave do Gemini, o mock local deixa a tela de
  // relatório funcionar. Só entra com DEV + VITE_MOCK_LLM=1; some em produção.
  // O mock não passa pelo endpoint, então nem exige o Turnstile.
  if (import.meta.env.DEV && import.meta.env.VITE_MOCK_LLM === '1') {
    const { categorizarMock } = await import('./mockLlm');
    return { categorias: categorizarMock(descricoes), semCategoria: [] };
  }

  // Obtém o token do Turnstile logo antes do envio (é de uso único e expira).
  let turnstileToken: string | undefined;
  if (obterToken) {
    try {
      turnstileToken = await obterToken();
    } catch {
      throw new FalhaNaApi('verificacao');
    }
  }

  let resposta: Response;
  try {
    resposta = await fetch(URL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ descricoes, turnstileToken }),
      // Não deixa a tela de processamento presa para sempre se o servidor pendurar.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Falha de rede, ou o timeout acima estourou, antes de uma resposta.
    throw new FalhaNaApi('rede');
  }

  if (resposta.status === 429) {
    throw new FalhaNaApi('limite-atingido');
  }

  if (resposta.status === 403) {
    // Origem bloqueada ou token do Turnstile inválido; para o usuário, é falha
    // de verificação — tentar de novo costuma resolver.
    throw new FalhaNaApi('verificacao');
  }

  if (!resposta.ok) {
    throw new FalhaNaApi('indisponivel', `status ${resposta.status}`);
  }

  let json: unknown;
  try {
    json = await resposta.json();
  } catch {
    throw new FalhaNaApi('indisponivel', 'resposta não é JSON');
  }

  const validado = respostaCategorizacaoSchema.safeParse(json);
  if (!validado.success) {
    // Não bateu no schema: tratamos como indisponibilidade, não renderizamos.
    throw new FalhaNaApi('indisponivel', 'resposta fora do schema');
  }

  return {
    categorias: ajustarTamanho(validado.data.categorias, descricoes.length),
    // Posição fora da entrada (não deveria vir) é descartada.
    semCategoria: validado.data.semCategoria.filter((i) => i < descricoes.length),
  };
}

function ajustarTamanho(categorias: Categoria[], tamanho: number): Categoria[] {
  if (categorias.length === tamanho) return categorias;

  const resultado: Categoria[] = [];
  for (let i = 0; i < tamanho; i++) {
    resultado.push(categorias[i] ?? 'Outros');
  }
  return resultado;
}
