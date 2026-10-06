import type { Categoria } from '../types';

/** Cores por categoria — mapeiam 1:1 para as 12 categorias fixas do app. */
export const CORES_CATEGORIA: Record<Categoria, string> = {
  Alimentação: '#E8623D',
  Mercado: '#3FA35B',
  Transporte: '#2F80C4',
  Saúde: '#159A8C',
  Lazer: '#E8A62F',
  Assinaturas: '#5B6ED4',
  'Casa/Moradia': '#64748B',
  Educação: '#0EA5E9',
  Vestuário: '#C96EA8',
  'Compras/Varejo': '#8E5BD4',
  Serviços: '#78716C',
  Outros: '#8A8F98',
};

/**
 * Identidade visual de cada banco: `fundo` é a cor de referência da marca (gráfico e bolinha da tag),
 * `tinta` é uma versão escura dela para o texto da tag, e `curto` é o nome que cabe na tag.
 */
export interface IdentidadeDoBanco {
  fundo: string;
  tinta: string;
  curto: string;
}

const IDENTIDADES_BANCO: Record<string, IdentidadeDoBanco> = {
  Nubank: { fundo: '#820AD1', tinta: '#5B1294', curto: 'Nubank' },
  'C6 Bank': { fundo: '#242424', tinta: '#2E2E2E', curto: 'C6 Bank' },
  'Itaú Pão de Açúcar': { fundo: '#EC7000', tinta: '#8F4400', curto: 'Itaú' },
  'Mercado Pago': { fundo: '#00A7E8', tinta: '#00587E', curto: 'Mercado Pago' },
};

/** Lançamentos sem banco (gastos manuais e despesas fixas). */
export const BANCO_AVULSO = 'Manuais e fixas';
/** Gastos de faturas guardadas antes de o app registrar o banco. */
export const BANCO_NAO_INFORMADO = 'Banco não informado';

const IDENTIDADE_AVULSA: IdentidadeDoBanco = { fundo: '#A9B4B6', tinta: '#4A5757', curto: BANCO_AVULSO };

export function identidadeDoBanco(banco: string | undefined): IdentidadeDoBanco {
  if (!banco) return IDENTIDADE_AVULSA;
  if (banco === BANCO_NAO_INFORMADO) return { ...IDENTIDADE_AVULSA, curto: banco };
  return IDENTIDADES_BANCO[banco] ?? { fundo: '#5B6670', tinta: '#3E4851', curto: banco };
}
