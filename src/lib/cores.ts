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
