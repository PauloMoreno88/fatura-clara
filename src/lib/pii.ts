/**
 * Remoção de identificadores pessoais óbvios.
 *
 * Roda no navegador, ANTES de qualquer coisa ser enviada ao endpoint
 * (seção 5, passo 2 da especificação). Não é um anonimizador completo — é uma
 * rede de segurança contra o que a fatura carrega de forma previsível.
 */

const SUBSTITUTO = '[removido]';

interface RegraDeRemocao {
  nome: string;
  padrao: RegExp;
}

const REGRAS: RegraDeRemocao[] = [
  {
    nome: 'cpf',
    // 000.000.000-00 e também a forma sem pontuação.
    padrao: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{11}\b/g,
  },
  {
    nome: 'cnpj',
    padrao: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g,
  },
  {
    nome: 'cartao',
    // 16 dígitos em 4 grupos, com espaço, ponto ou hífen entre eles.
    padrao: /\b\d{4}[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{4}\b/g,
  },
  {
    nome: 'cartao-mascarado',
    // Formas como "•••• 1234", "**** 1234", "XXXX 1234".
    padrao: /(?:[•*xX]{4}[\s.-]?){1,3}\d{4}\b/g,
  },
  {
    nome: 'email',
    padrao: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g,
  },
  {
    nome: 'agencia-conta',
    padrao: /\b(ag(?:ê|e)ncia|conta)\s*:?\s*[\d-]{4,}/gi,
  },
  {
    nome: 'titular',
    // Captura o rótulo e o que vier depois dele na mesma linha.
    // "cliente" ficou de fora de propósito: é palavra comum em nome de loja
    // ("CLIENTE FELIZ LTDA") e apagaria descrições legítimas de transação.
    padrao: /\b(titular|portador)\s*:?\s*[^\n]{0,60}/gi,
  },
];

export interface ResultadoRemocaoPii {
  texto: string;
  /** Quantas ocorrências cada regra removeu. Serve para conferência, não para log. */
  removidos: Record<string, number>;
}

/** Aplica todas as regras a um texto solto. */
export function removerPii(texto: string): ResultadoRemocaoPii {
  const removidos: Record<string, number> = {};
  let resultado = texto;

  for (const { nome, padrao } of REGRAS) {
    let contagem = 0;
    resultado = resultado.replace(new RegExp(padrao.source, padrao.flags), (achado) => {
      contagem++;
      // Nas regras com rótulo, preserva o rótulo e apaga só o valor.
      const rotulo = /^(titular|portador|ag(?:ê|e)ncia|conta)/i.exec(achado);
      return rotulo ? `${rotulo[1]}: ${SUBSTITUTO}` : SUBSTITUTO;
    });

    if (contagem > 0) removidos[nome] = contagem;
  }

  return { texto: resultado, removidos };
}

/** Mesma coisa, para a lista de linhas vinda do PDF. */
export function removerPiiDasLinhas(linhas: string[]): {
  linhas: string[];
  removidos: Record<string, number>;
} {
  const removidos: Record<string, number> = {};

  const limpas = linhas.map((linha) => {
    const resultado = removerPii(linha);
    for (const [nome, quantidade] of Object.entries(resultado.removidos)) {
      removidos[nome] = (removidos[nome] ?? 0) + quantidade;
    }
    return resultado.texto;
  });

  return { linhas: limpas, removidos };
}
