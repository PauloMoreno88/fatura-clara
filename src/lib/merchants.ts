import { semAcento } from './formato';
import type { Categoria } from '../types';

/**
 * Dicionário estático de lojas brasileiras conhecidas (seções 6 e 7).
 *
 * Serve de pré-filtro: uma loja daqui é categorizada NO CLIENTE, sem gastar
 * chamada ao LLM. É código versionado, mantido à mão — NÃO é dado de usuário, e
 * as correções que a pessoa faz na tela não realimentam este arquivo.
 *
 * A chave de cada loja é a marca normalizada (sem acento, sem espaço, sem
 * pontuação), casada por inclusão contra a descrição também normalizada. Assim
 * "MP *MERCADOLIVRE", "EC *IFOOD" e "MERCADOLIVRE*123" caem todos na loja certa,
 * sem precisar limpar prefixo de adquirente.
 */

/** Normaliza para busca: minúsculas, sem acento, só letras e números. */
export function chaveDeBusca(texto: string): string {
  return semAcento(texto)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Marcas conhecidas por categoria. As chaves já estão normalizadas. */
const LOJAS: Record<Categoria, string[]> = {
  Alimentação: [
    'ifood',
    'rappi',
    'ubereats',
    'aiqfome',
    'mcdonalds',
    'burgerking',
    'bobs',
    'subway',
    'habibs',
    'kfc',
    'giraffas',
    'outback',
    'starbucks',
    'coco bambu',
    'padaria',
    'confeitaria',
    'cafeteria',
    'pizzaria',
    'hamburgueria',
    'restaurante',
    'lanchonete',
  ],
  Mercado: [
    'carrefour',
    'paodeacucar',
    // "Extra" ficou de fora: casa em "extrato", "extraordinario" etc.
    'assai',
    'atacadao',
    'sam sclub',
    'bigbompreco',
    'supermercado',
    'hipermercado',
    'mercadinho',
    'hortifruti',
    'sacolao',
    'acougue',
    'zonasul',
    'guanabara',
    'prezunic',
    'mundialsupermercados',
  ],
  Transporte: [
    'uber',
    '99app',
    '99pop',
    '99taxi',
    'cabify',
    'posto',
    'ipiranga',
    'shell',
    'petrobras',
    'ale combust',
    'estacionamento',
    'estapar',
    'buser',
    'clickbus',
    'localiza',
    'movida',
    'unidas',
    'bilheteunico',
    'riocard',
  ],
  Saúde: [
    'drogaria',
    'drogasil',
    'droga raia',
    'raiadrogasil',
    'pacheco',
    'paguemenos',
    'panvel',
    'ultrafarma',
    'farmacia',
    'clinica',
    'hospital',
    'laboratorio',
    'fleury',
    'dasa',
    'hapvida',
    'unimed',
    'odonto',
    'psicolog',
  ],
  Lazer: [
    'cinemark',
    'cinepolis',
    'kinoplex',
    'uci cinemas',
    'ingressocom',
    'ingresse',
    'sympla',
    'ticketmaster',
    'steam',
    'playstation',
    'xbox',
    'nintendo',
    'twitch',
  ],
  Assinaturas: [
    'netflix',
    'spotify',
    'disney',
    'hbomax',
    'primevideo',
    'globoplay',
    'deezer',
    'youtubepremium',
    'applecom',
    'googlestorage',
    'microsoft',
    'chatgpt',
    'openai',
    'icloud',
    'paramount',
  ],
  'Casa/Moradia': [
    'leroymerlin',
    'telhanorte',
    'casasbahia',
    'madeiramadeira',
    'tokstok',
    'mobly',
    'enel',
    // "light" (energia RJ) ficou de fora: casa em "highlight", "spotlight".
    'cemig',
    'copel',
    'sabesp',
    'cedae',
    'comgas',
    'aluguel',
    'condominio',
  ],
  Educação: [
    'udemy',
    'alura',
    'coursera',
    'hotmart',
    'faculdade',
    'universidade',
    'colegio',
    'escola',
    'kumon',
    'wizard',
    'cultura ing',
    'papelaria',
    'livraria',
    'saraiva',
  ],
  Vestuário: [
    'renner',
    'riachuelo',
    // C&A ("cea") ficou de fora: 3 letras casam por engano em "farmacea",
    // "oceano" etc. Marca curta demais para o dicionário — o LLM cuida dela.
    'zara',
    'hering',
    'marisa',
    'pernambucanas',
    'netshoes',
    'centauro',
    'nike',
    'adidas',
    'dafiti',
    'zattini',
    'calcados',
  ],
  'Compras/Varejo': [
    'mercadolivre',
    'mercadolibre',
    'amazon',
    'magazineluiza',
    'magalu',
    'americanas',
    'shopee',
    'aliexpress',
    'shein',
    'submarino',
    'kabum',
    'pontofrio',
    'fastshop',
    'shoptime',
  ],
  Serviços: [
    'pagseguro',
    'mercadopago',
    'stone',
    'cielo',
    'cartorio',
    'correios',
    'sedex',
    'barbearia',
    'salaodebeleza',
    'lavanderia',
    'seguradora',
    'segurauto',
    'porto seg',
  ],
  // "Outros" é o destino de quem não casa — não tem chave própria.
  Outros: [],
};

/** Lista achatada { chave, categoria }, ordenada por chave mais longa primeiro. */
const CHAVES: { chave: string; categoria: Categoria }[] = Object.entries(LOJAS)
  .flatMap(([categoria, chaves]) =>
    chaves.map((c) => ({ chave: chaveDeBusca(c), categoria: categoria as Categoria }))
  )
  .filter((entrada) => entrada.chave.length >= 3)
  .sort((a, b) => b.chave.length - a.chave.length);

/**
 * Tenta categorizar uma descrição pelo dicionário. Devolve a categoria se
 * reconhecer a loja, ou `null` para mandar ao LLM.
 *
 * A chave mais longa vence: reduz o risco de uma marca curta casar por engano
 * dentro de uma palavra maior.
 */
export function categoriaConhecida(descricao: string): Categoria | null {
  const alvo = chaveDeBusca(descricao);
  if (!alvo) return null;

  for (const { chave, categoria } of CHAVES) {
    if (alvo.includes(chave)) return categoria;
  }
  return null;
}
