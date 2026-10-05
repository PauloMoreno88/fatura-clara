import type { Categoria } from '../types';

/**
 * Mock do categorizador, SÓ para desenvolvimento.
 *
 * Existe por um motivo prático: sem uma chave real do Gemini não dá para ver a
 * tela de relatório funcionando. Este arquivo é importado dinamicamente apenas
 * quando `import.meta.env.DEV` é verdadeiro E `VITE_MOCK_LLM=1`, então o Vite o
 * remove por completo do bundle de produção.
 *
 * NÃO é o categorizador do produto. É uma heurística grosseira de palavras-chave
 * só para popular a tela; o de verdade é o Gemini, no Worker.
 */

const REGRAS: { categoria: Categoria; termos: string[] }[] = [
  {
    categoria: 'Alimentação',
    termos: [
      'ifood',
      'rappi',
      'restaurante',
      'lanche',
      'burger',
      'pizza',
      'padaria',
      'cafe',
      'bar ',
    ],
  },
  {
    categoria: 'Mercado',
    termos: [
      'supermerc',
      'mercado',
      'atacad',
      'hortifruti',
      'acougue',
      'carrefour',
      'pao de acucar',
    ],
  },
  {
    categoria: 'Transporte',
    termos: [
      'uber',
      '99',
      'posto',
      'combust',
      'gasolina',
      'estacion',
      'metro',
      'onibus',
      'buser',
    ],
  },
  {
    categoria: 'Saúde',
    termos: [
      'farmac',
      'drogaria',
      'droga',
      'clinic',
      'hospital',
      'laborat',
      'dentist',
      'psico',
    ],
  },
  {
    categoria: 'Lazer',
    termos: [
      'cinema',
      'ingresso',
      'show',
      'game',
      'steam',
      'playstation',
      'xbox',
      'parque',
    ],
  },
  {
    categoria: 'Assinaturas',
    termos: [
      'netflix',
      'spotify',
      'prime',
      'disney',
      'hbo',
      'youtube',
      'apple.com',
      'google',
    ],
  },
  {
    categoria: 'Casa/Moradia',
    termos: [
      'aluguel',
      'condominio',
      'energia',
      'luz',
      'agua',
      'gas ',
      'leroy',
      'telha',
      'movei',
    ],
  },
  {
    categoria: 'Educação',
    termos: ['curso', 'faculdade', 'escola', 'udemy', 'alura', 'livro', 'papelaria'],
  },
  {
    categoria: 'Vestuário',
    termos: [
      'renner',
      'riachuelo',
      'zara',
      'cea',
      'calcado',
      'moda',
      'roupa',
      'nike',
      'adidas',
      'netshoes',
    ],
  },
  {
    categoria: 'Compras/Varejo',
    termos: [
      'mercadolivre',
      'mercado livre',
      'amazon',
      'magalu',
      'magazine',
      'shopee',
      'aliexpress',
      'americanas',
    ],
  },
  {
    categoria: 'Serviços',
    termos: [
      'pagseguro',
      'mercadopago',
      'cartorio',
      'assist',
      'seguro',
      'salao',
      'barbear',
    ],
  },
];

export function categorizarMock(descricoes: string[]): Categoria[] {
  return descricoes.map((descricao) => {
    const alvo = descricao.toLowerCase();
    for (const { categoria, termos } of REGRAS) {
      if (termos.some((termo) => alvo.includes(termo))) return categoria;
    }
    return 'Outros';
  });
}
