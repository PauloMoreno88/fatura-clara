import { registerHooks } from 'node:module';

/**
 * Ganchos de resolução que deixam o Node importar os módulos de `src/` como
 * eles são escritos para o Vite. Carregado via `--import` (ver script `test`).
 *
 * Não faz parte do app: existe só para os testes rodarem sem bundler.
 */

// O build padrão do pdf.js assume APIs de DOM (DOMMatrix e afins). Fora do
// navegador, o próprio pdf.js manda usar o build "legacy".
const PDFJS_LEGACY = 'pdfjs-dist/legacy/build/pdf.mjs';

const WORKER_LEGACY = new URL(
  '../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  import.meta.url
).href;

registerHooks({
  resolve(especificador, contexto, proximo) {
    if (especificador === 'pdfjs-dist') {
      return proximo(PDFJS_LEGACY, contexto);
    }

    // "arquivo?url" é sintaxe do Vite para pegar a URL de um asset. Aqui vira
    // um módulo sintético. O pdf.js v6 exige `workerSrc` mesmo quando cai no
    // worker falso do Node, então apontamos para o worker do build legacy.
    if (especificador.endsWith('?url')) {
      return {
        url: 'data:text/javascript,export default ' + JSON.stringify(WORKER_LEGACY),
        shortCircuit: true,
      };
    }

    try {
      return proximo(especificador, contexto);
    } catch (erro) {
      // O código-fonte importa sem extensão, estilo bundler; o Node exige.
      // Tenta como arquivo ("./formato" → "./formato.ts") e, se não for,
      // como pasta ("../src/types" → "../src/types/index.ts").
      if (especificador.startsWith('.') && !especificador.endsWith('.ts')) {
        for (const sufixo of ['.ts', '/index.ts']) {
          try {
            return proximo(especificador + sufixo, contexto);
          } catch {
            // tenta o próximo sufixo
          }
        }
      }
      throw erro;
    }
  },
});
