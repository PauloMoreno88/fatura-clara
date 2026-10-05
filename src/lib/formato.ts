/** Conversões entre o formato monetário brasileiro e números. */

const FORMATADOR_BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatarBrl(valor: number): string {
  return FORMATADOR_BRL.format(valor);
}

/**
 * Converte um valor escrito à brasileira em número.
 * Aceita as variações que aparecem em fatura: "R$ 1.234,56", "1.234,56",
 * "-R$ 45,90", "R$ 45,90-".
 *
 * Retorna `null` quando o texto não é um valor reconhecível — quem chama
 * decide o que fazer, em vez de receber um `NaN` silencioso.
 */
export function converterValorBr(texto: string): number | null {
  const limpo = texto.trim();

  // O sinal pode vir antes ou depois (algumas faturas usam sufixo).
  const negativo = limpo.startsWith('-') || limpo.endsWith('-');

  const digitos = limpo.replace(/[^\d,.]/g, '');
  if (!digitos) return null;

  // No formato brasileiro o ponto separa milhar e a vírgula, decimal.
  const normalizado = digitos.replace(/\./g, '').replace(',', '.');

  const numero = Number(normalizado);
  if (!Number.isFinite(numero)) return null;

  return negativo ? -numero : numero;
}

/** Abreviações de mês como aparecem nas faturas, em maiúsculas e sem acento. */
export const MESES_ABREVIADOS = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
] as const;

const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** Transforma "2026-07" em "julho de 2026"; devolve `null` se não reconhecer. */
export function formatarCompetencia(competencia: string | undefined): string | null {
  if (!competencia) return null;

  const [ano, mes] = competencia.split('-');
  const indice = Number(mes) - 1;
  if (!ano || indice < 0 || indice > 11) return null;

  return `${NOMES_DOS_MESES[indice]} de ${ano}`;
}

/** Formata uma fração (0 a 1) como porcentagem inteira, ex.: 0.23 → "23%". */
export function formatarPorcentagem(fracao: number): string {
  return `${Math.round(fracao * 100)}%`;
}

/** "2026-07-14" → "14/07"; devolve string vazia se não houver data. */
export function formatarDiaMes(dataIso: string | undefined): string {
  if (!dataIso) return '';
  const [, mes, dia] = dataIso.split('-');
  return mes && dia ? `${dia}/${mes}` : '';
}

/** Remove acentos, para comparar texto de fatura sem depender de acentuação. */
export function semAcento(texto: string): string {
  // NFD separa a letra do acento; o intervalo removido são as marcas combinantes.
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

/** Devolve o número do mês (1-12) a partir da abreviação, ou `null`. */
export function numeroDoMes(abreviacao: string): number | null {
  const alvo = semAcento(abreviacao).toUpperCase().slice(0, 3);

  const indice = MESES_ABREVIADOS.indexOf(alvo as (typeof MESES_ABREVIADOS)[number]);
  return indice === -1 ? null : indice + 1;
}

/** Só a primeira letra em maiúscula: "agosto de 2026" → "Agosto de 2026" (o `capitalize` do CSS poria o "de" em maiúscula). */
export function inicialMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
