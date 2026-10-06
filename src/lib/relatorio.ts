import type { ResultadoExtracao, TransacaoExtraida } from './bancos';
import type { Categoria, Relatorio, Transacao } from '../types';

/**
 * Monta o `Relatorio` a partir da extração e das categorias devolvidas pelo
 * endpoint. Tudo em memória — nada é persistido.
 */

/** Gera um id local para a transação. */
function novoId(): string {
  // `crypto.randomUUID` existe em todo navegador atual e no runtime dos testes.
  return crypto.randomUUID();
}

/** Constrói uma data ISO a partir do dia/mês da fatura e do ano da competência. */
function montarData(
  transacao: TransacaoExtraida,
  competencia: string | undefined
): string | undefined {
  if (!transacao.dia || !transacao.mes) return undefined;

  // A competência ("2026-07") dá o ano; se faltar, cai no ano corrente.
  const ano = competencia ? Number(competencia.slice(0, 4)) : new Date().getFullYear();
  const competenciaMes = competencia ? Number(competencia.slice(5, 7)) : new Date().getMonth() + 1;

  // Compra de dezembro numa fatura de janeiro pertence ao ano anterior.
  const anoFinal = transacao.mes === 12 && competenciaMes === 1 ? ano - 1 : ano;

  const mes = String(transacao.mes).padStart(2, '0');
  const dia = String(transacao.dia).padStart(2, '0');

  return `${anoFinal}-${mes}-${dia}`;
}

// Créditos cujas descrições contêm estes termos são pagamentos da própria
// fatura — devem ser ignorados no relatório, não exibidos como estornos.
const TERMOS_PAGAMENTO_FATURA = ['pagamento', 'saldo anterior'];

function ehPagamentoDaFatura(descricao: string): boolean {
  const n = descricao.toLowerCase();
  return TERMOS_PAGAMENTO_FATURA.some((t) => n.includes(t));
}

/**
 * Junta extração + categorias num relatório pronto para renderizar.
 *
 * `categoriaPorDescricao` mapeia cada descrição à sua categoria, então
 * repetições da mesma loja herdam a mesma categoria sem nova chamada.
 */
export function montarRelatorio(
  extracao: ResultadoExtracao,
  categoriaPorDescricao: Map<string, Categoria>
): Relatorio {
  const transacoes: Transacao[] = extracao.transacoes.map((bruta) => ({
    id: novoId(),
    descricao: bruta.descricao,
    valor: bruta.valor,
    data: montarData(bruta, extracao.competencia),
    categoria: categoriaPorDescricao.get(bruta.descricao) ?? 'Outros',
    origem: 'fatura',
    banco: extracao.banco,
    parcelamento: bruta.parcelamento,
  }));

  // Créditos que não são pagamentos da fatura (estornos de compra, devoluções,
  // descontos) entram na listagem com valor negativo — subtraem do total.
  const estornos: Transacao[] = extracao.creditos
    .filter((c) => !ehPagamentoDaFatura(c.descricao))
    .map((bruta) => ({
      id: novoId(),
      descricao: bruta.descricao,
      valor: -Math.abs(bruta.valor),
      data: montarData(bruta, extracao.competencia),
      categoria: categoriaPorDescricao.get(bruta.descricao) ?? 'Outros',
      origem: 'estorno' as const,
      banco: extracao.banco,
    }));

  const todas = [...transacoes, ...estornos];
  const totalGasto = todas.reduce((soma, t) => soma + t.valor, 0);

  return {
    competencia: extracao.competencia,
    totalGasto,
    transacoes: todas,
    ganhos: [],
  };
}

/** Lista de descrições únicas — o que de fato precisa ir ao endpoint. */
export function descricoesUnicas(extracao: ResultadoExtracao): string[] {
  const vistas = new Set<string>();
  for (const t of extracao.transacoes) vistas.add(t.descricao);
  return [...vistas];
}

/**
 * Mescla múltiplos relatórios num único.
 * Usado quando o usuário sobe mais de uma fatura ao mesmo tempo.
 */
export function mesclarRelatorios(relatorios: Relatorio[]): Relatorio {
  const todasTransacoes = relatorios.flatMap((r) => r.transacoes);
  const totalGasto = todasTransacoes.reduce((soma, t) => soma + t.valor, 0);

  // Competência: usa a única se todos concordam; senão, omite.
  const competencias = [...new Set(relatorios.map((r) => r.competencia).filter(Boolean))];
  const competencia = competencias.length === 1 ? competencias[0] : undefined;

  return {
    competencia,
    totalGasto,
    transacoes: todasTransacoes,
    ganhos: [],
  };
}
