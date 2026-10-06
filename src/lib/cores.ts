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

/** Identidade visual de cada banco: cor de referência da marca, cor do texto sobre ela e nome curto. */
export interface IdentidadeDoBanco {
  fundo: string;
  texto: string;
  curto: string;
}

const IDENTIDADES_BANCO: Record<string, IdentidadeDoBanco> = {
  Nubank: { fundo: '#820AD1', texto: '#FFFFFF', curto: 'Nubank' },
  'C6 Bank': { fundo: '#242424', texto: '#FFFFFF', curto: 'C6 Bank' },
  // Laranja do Itaú: o texto escuro garante contraste (branco sobre ele ficaria abaixo de 4,5:1).
  'Itaú Pão de Açúcar': { fundo: '#EC7000', texto: '#1A1208', curto: 'Itaú' },
  'Mercado Pago': { fundo: '#00A7E8', texto: '#06293B', curto: 'Mercado Pago' },
};

/** Lançamentos sem banco (gastos manuais e despesas fixas). */
export const BANCO_AVULSO = 'Manuais e fixas';
/** Gastos de faturas guardadas antes de o app registrar o banco. */
export const BANCO_NAO_INFORMADO = 'Banco não informado';

const IDENTIDADE_AVULSA: IdentidadeDoBanco = { fundo: '#C9D1D3', texto: '#243030', curto: BANCO_AVULSO };

export function identidadeDoBanco(banco: string | undefined): IdentidadeDoBanco {
  if (!banco) return IDENTIDADE_AVULSA;
  if (banco === BANCO_NAO_INFORMADO) return { ...IDENTIDADE_AVULSA, curto: banco };
  return IDENTIDADES_BANCO[banco] ?? { fundo: '#5B6670', texto: '#FFFFFF', curto: banco };
}
