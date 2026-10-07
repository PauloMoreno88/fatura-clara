import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

// O worker é servido pelo próprio bundle. Nada é buscado em CDN — coerente com
// a promessa de que a leitura acontece dentro do navegador da pessoa.
import urlDoWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = urlDoWorker;

/** Uma linha visual da fatura, já remontada a partir dos fragmentos do PDF. */
export interface LinhaDoPdf {
  pagina: number;
  texto: string;
  /**
   * Os pedaços que formam a linha, com a posição horizontal de cada um. Serve
   * para faturas em duas colunas (Itaú), em que a mesma linha visual junta um
   * lançamento de cada coluna.
   */
  fragmentos?: FragmentoDaLinha[];
}

export interface FragmentoDaLinha {
  x: number;
  texto: string;
}

export type MotivoDeLeituraFalha = 'protegido' | 'corrompido' | 'sem-texto';

export class ErroDeLeituraDoPdf extends Error {
  // Campo declarado à mão em vez de parâmetro-propriedade: o projeto compila
  // com `erasableSyntaxOnly`, que só aceita sintaxe TS 100% apagável.
  readonly motivo: MotivoDeLeituraFalha;

  constructor(message: string, motivo: MotivoDeLeituraFalha) {
    super(message);
    this.name = 'ErroDeLeituraDoPdf';
    this.motivo = motivo;
  }
}

/**
 * Tolerância vertical, em unidades do PDF, para considerar que dois fragmentos
 * estão na mesma linha. Fontes de tamanhos diferentes na mesma linha (por
 * exemplo descrição e valor) variam alguns décimos na coordenada Y.
 */
const TOLERANCIA_MESMA_LINHA = 3;

/**
 * Lê o PDF e devolve suas linhas de texto, na ordem em que aparecem na página.
 *
 * O `getTextContent` do pdf.js devolve fragmentos soltos com coordenadas, não
 * linhas — a fatura chega como um monte de pedaços fora de ordem. Aqui eles são
 * reagrupados por posição vertical e ordenados da esquerda para a direita, que
 * é o que permite ao parser enxergar "descrição … valor" como uma coisa só.
 *
 * O arquivo é lido em memória e nunca sai da máquina.
 */
export async function extrairLinhasDoPdf(arquivo: File): Promise<LinhaDoPdf[]> {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());

  const tarefa = getDocument({
    data: bytes,
    // Só queremos texto: nada de buscar recursos externos nem carregar fontes.
    disableAutoFetch: true,
    disableFontFace: true,
  });

  let documento;
  try {
    documento = await tarefa.promise;
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    const protegido = /password/i.test(mensagem);
    throw new ErroDeLeituraDoPdf(mensagem, protegido ? 'protegido' : 'corrompido');
  }

  const linhas: LinhaDoPdf[] = [];

  try {
    for (let numeroDaPagina = 1; numeroDaPagina <= documento.numPages; numeroDaPagina++) {
      const pagina = await documento.getPage(numeroDaPagina);
      const conteudo = await pagina.getTextContent();

      const fragmentos = conteudo.items.filter(
        (item): item is TextItem => 'str' in item && item.str.trim() !== ''
      );

      for (const linha of agruparFragmentosEmLinhas(fragmentos)) {
        linhas.push({ pagina: numeroDaPagina, ...linha });
      }

      // Libera o conteúdo da página assim que ele já virou texto.
      pagina.cleanup();
    }
  } finally {
    // `destroy` mora na tarefa de carregamento, não no documento: encerra o
    // worker e descarta os bytes do PDF da memória.
    await tarefa.destroy();
  }

  if (linhas.length === 0) {
    throw new ErroDeLeituraDoPdf(
      'O PDF não tem texto extraível (provavelmente é uma imagem escaneada).',
      'sem-texto'
    );
  }

  return linhas;
}

/** Reagrupa fragmentos soltos em linhas, usando as coordenadas de cada um. */
function agruparFragmentosEmLinhas(
  fragmentos: TextItem[]
): Pick<LinhaDoPdf, 'texto' | 'fragmentos'>[] {
  // No PDF a origem fica embaixo à esquerda: Y maior = mais alto na página.
  const ordenados = [...fragmentos].sort((a, b) => {
    const diferencaVertical = coordenadaY(b) - coordenadaY(a);
    if (Math.abs(diferencaVertical) > TOLERANCIA_MESMA_LINHA) return diferencaVertical;
    return coordenadaX(a) - coordenadaX(b);
  });

  const linhas: Pick<LinhaDoPdf, 'texto' | 'fragmentos'>[] = [];
  let atual: TextItem[] = [];

  for (const fragmento of ordenados) {
    const mesmaLinha =
      atual.length > 0 &&
      Math.abs(coordenadaY(atual[0]) - coordenadaY(fragmento)) <= TOLERANCIA_MESMA_LINHA;

    if (mesmaLinha) {
      atual.push(fragmento);
    } else {
      if (atual.length > 0) linhas.push(juntarFragmentos(atual));
      atual = [fragmento];
    }
  }

  if (atual.length > 0) linhas.push(juntarFragmentos(atual));

  return linhas.filter((linha) => linha.texto !== '');
}

function juntarFragmentos(fragmentos: TextItem[]): Pick<LinhaDoPdf, 'texto' | 'fragmentos'> {
  return {
    texto: fragmentos
      .map((fragmento) => fragmento.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
    fragmentos: fragmentos.map((fragmento) => ({
      x: coordenadaX(fragmento),
      texto: fragmento.str.trim(),
    })),
  };
}

/** `transform` é a matriz do PDF: os índices 4 e 5 são a translação X e Y. */
function coordenadaX(item: TextItem): number {
  return item.transform[4] as number;
}

function coordenadaY(item: TextItem): number {
  return item.transform[5] as number;
}
