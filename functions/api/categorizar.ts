import {
  MODELO_PADRAO,
  STATUS_COM_NOVA_TENTATIVA,
  comNovasTentativas,
  modeloDaTentativa,
  PADRAO_MAX_CHARS_ENTRADA,
  PADRAO_MAX_TRANSACOES,
  TIMEOUT_MS,
  categorizarEmLotes,
  lerNumero,
  montarCorpoDoPedido,
  reconciliar,
  urlGemini,
  validarEntrada,
} from '../_categorizacao';
import { verificarTurnstile } from '../_turnstile';
import type { Categoria } from '../../src/types';

/**
 * Endpoint de categorização — Cloudflare Pages Function em `/api/categorizar`.
 *
 * Recebe uma lista de descrições de transação e devolve uma categoria para
 * cada uma, na mesma ordem e na mesma quantidade.
 *
 * Duas decisões que valem registrar:
 *
 * 1. **Só descrições trafegam.** Valores, datas e parcelas ficam no navegador:
 *    categorizar "IFOOD *IFOOD" não exige saber que foram R$ 45,90. Menos dado
 *    exposto e menos token gasto.
 * 2. **O modelo nunca controla a estrutura.** O `responseSchema` prende a saída
 *    ao enum de categorias, e a resposta ainda é reconciliada antes de sair
 *    daqui. É essa combinação que neutraliza injeção de prompt vinda de uma
 *    descrição de transação: o pior que uma descrição maliciosa consegue é
 *    receber uma categoria errada.
 * 3. **Nenhuma chamada ao Gemini sem token válido do Turnstile.** É a defesa
 *    principal contra custo (seção 11): o token é verificado ANTES de gastar
 *    qualquer coisa. O rate limit por IP/global é configurado no Cloudflare
 *    (ver SECURITY.md) — camada de rede, complementar a esta.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  TURNSTILE_SECRET_KEY?: string;
  ALLOWED_ORIGIN?: string;
  MAX_TRANSACOES?: string;
  MAX_CHARS_ENTRADA?: string;
}

interface Contexto {
  request: Request;
  env: Env;
}

export const onRequestOptions = (contexto: Contexto): Response =>
  new Response(null, {
    status: 204,
    headers: {
      ...cabecalhosCors(contexto.env.ALLOWED_ORIGIN),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });

export const onRequestGet = (contexto: Contexto): Response =>
  responderErro(405, 'metodo-nao-permitido', contexto.env.ALLOWED_ORIGIN);

export const onRequestPut = onRequestGet;
export const onRequestPatch = onRequestGet;
export const onRequestDelete = onRequestGet;
export const onRequestHead = onRequestGet;

export const onRequestPost = async (contexto: Contexto): Promise<Response> => {
  const { request, env } = contexto;
  const origemPermitida = env.ALLOWED_ORIGIN;

  // CORS travado na própria origem: o endpoint só serve a este site.
  const origemDaRequisicao = request.headers.get('Origin');
  if (origemPermitida && origemDaRequisicao && origemDaRequisicao !== origemPermitida) {
    return responderErro(403, 'origem-nao-permitida', origemPermitida);
  }

  if (!env.GEMINI_API_KEY || !env.TURNSTILE_SECRET_KEY) {
    // Falta de configuração é problema nosso, não da pessoa. Sem a chave do
    // Turnstile, falha fechado: melhor recusar do que processar sem verificação.
    return responderErro(500, 'config-ausente', origemPermitida);
  }

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return responderErro(400, 'json-invalido', origemPermitida);
  }

  // Verificação do Turnstile ANTES de qualquer gasto: sem token válido, para aqui.
  const token = extrairToken(corpo);
  const ip = request.headers.get('CF-Connecting-IP') ?? undefined;
  const verificacao = await verificarTurnstile(token, env.TURNSTILE_SECRET_KEY, ip);
  if (!verificacao.sucesso) {
    return responderErro(403, 'turnstile-invalido', origemPermitida);
  }

  const validacao = validarEntrada(corpo, {
    maxTransacoes: lerNumero(env.MAX_TRANSACOES, PADRAO_MAX_TRANSACOES),
    maxChars: lerNumero(env.MAX_CHARS_ENTRADA, PADRAO_MAX_CHARS_ENTRADA),
  });

  if ('erro' in validacao) {
    return responderErro(validacao.status, validacao.erro, origemPermitida);
  }

  let resultado: { categorias: Categoria[]; semCategoria: number[] };
  try {
    resultado = await categorizarComGemini(
      validacao.descricoes,
      env.GEMINI_API_KEY,
      env.GEMINI_MODEL ?? MODELO_PADRAO
    );
  } catch (erro) {
    // O conteúdo da fatura NUNCA vai para o log. Só o tipo da falha.
    console.error(
      'falha ao categorizar:',
      erro instanceof Error ? erro.name : 'desconhecido'
    );
    return responderErro(502, 'llm-indisponivel', origemPermitida);
  }

  // `semCategoria`: posições que ficaram em "Outros" porque o lote falhou; a tela avisa.
  return responderJson(200, resultado, origemPermitida);
};

/**
 * Divide em lotes e chama o Gemini em paralelo. Falha só se TODOS os lotes falharem; se alguns
 * falharem, as descrições deles ficam em "Outros" (a pessoa pode recategorizar) e as demais valem.
 */
async function categorizarComGemini(
  descricoes: string[],
  chave: string,
  modelo: string
): Promise<{ categorias: Categoria[]; semCategoria: number[] }> {
  const { categorias, totalDeLotes, lotesComFalha, semCategoria } = await categorizarEmLotes(
    descricoes,
    (lote) => categorizarLote(lote, chave, modelo)
  );

  if (lotesComFalha === totalDeLotes) throw new Error('todos os lotes falharam');
  if (lotesComFalha > 0) {
    // Só contagem, nunca conteúdo.
    console.error(`categorização parcial: ${lotesComFalha} de ${totalDeLotes} lotes falharam`);
  }
  return { categorias, semCategoria };
}

/**
 * Um lote, com até três tentativas quando o Gemini está sobrecarregado ou limitando o uso.
 * Sobrecarga devolve 503 em menos de um segundo, então as tentativas extras custam pouco;
 * timeout (25 s) não é repetido.
 */
async function categorizarLote(
  descricoes: string[],
  chave: string,
  modelo: string
): Promise<Categoria[]> {
  try {
    return await comNovasTentativas(
      (tentativa) => chamarGemini(descricoes, chave, modeloDaTentativa(modelo, tentativa)),
      (erro) => erro instanceof ErroDoGemini && STATUS_COM_NOVA_TENTATIVA.has(erro.status)
    );
  } catch (erro) {
    // Só o motivo (status HTTP ou tipo do erro), nunca o conteúdo: é o que permite saber se foi
    // sobrecarga do Gemini (503), chave (403), limite (429) ou timeout.
    console.error(
      'lote do gemini falhou:',
      erro instanceof ErroDoGemini ? `status ${erro.status}` : erro instanceof Error ? erro.name : 'desconhecido'
    );
    throw erro;
  }
}

class ErroDoGemini extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`gemini respondeu ${status}`);
    this.name = 'ErroDoGemini';
    this.status = status;
  }
}

async function chamarGemini(
  descricoes: string[],
  chave: string,
  modelo: string
): Promise<Categoria[]> {
  const resposta = await fetch(urlGemini(modelo), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Chave no cabeçalho, não na query: não vaza em log de URL.
      'x-goog-api-key': chave,
    },
    body: JSON.stringify(montarCorpoDoPedido(descricoes)),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!resposta.ok) {
    throw new ErroDoGemini(resposta.status);
  }

  const dados = (await resposta.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };

  const texto = dados?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof texto !== 'string') {
    throw new Error('resposta do gemini sem texto');
  }

  return reconciliar(texto, descricoes.length);
}

// --- Respostas --------------------------------------------------------------

/** Lê o token do Turnstile do corpo, tolerando corpo malformado. */
function extrairToken(corpo: unknown): string {
  if (typeof corpo !== 'object' || corpo === null) return '';
  const valor = (corpo as { turnstileToken?: unknown }).turnstileToken;
  return typeof valor === 'string' ? valor : '';
}

function cabecalhosCors(origemPermitida: string | undefined): Record<string, string> {
  return origemPermitida ? { 'Access-Control-Allow-Origin': origemPermitida } : {};
}

function responderJson(
  status: number,
  corpo: unknown,
  origemPermitida: string | undefined
): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      'Content-Type': 'application/json',
      // Resposta de fatura não pode ficar em cache em lugar nenhum.
      'Cache-Control': 'no-store',
      ...cabecalhosCors(origemPermitida),
    },
  });
}

function responderErro(
  status: number,
  erro: string,
  origemPermitida: string | undefined
): Response {
  return responderJson(status, { erro }, origemPermitida);
}
