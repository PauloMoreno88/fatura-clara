import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Um D1 de teste: SQLite em memória (do próprio Node) com as migrações reais de `migrations/`,
 * na interface que as Functions usam (`prepare/bind/first/all/run/batch`).
 *
 * Imita também o limite de 100 parâmetros por comando do D1 de produção, que o D1 local
 * (wrangler) não tem: foi esse limite que derrubou o "Salvar no histórico" com erro 500.
 *
 * Não é um arquivo de teste (não termina em .test.mjs): é usado por eles.
 */
const LIMITE_DE_PARAMETROS = 100;
const PASTA_MIGRACOES = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations');

export function criarD1DeTeste() {
  const sqlite = new DatabaseSync(':memory:');
  for (const arquivo of readdirSync(PASTA_MIGRACOES).filter((f) => f.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(resolve(PASTA_MIGRACOES, arquivo), 'utf8'));
  }

  // node:sqlite devolve objetos sem protótipo; o resto do código espera objetos comuns.
  const comum = (linha) => (linha ? { ...linha } : null);

  function comando(sql, valores = []) {
    const parametros = (sql.match(/\?/g) ?? []).length;
    if (parametros > LIMITE_DE_PARAMETROS) {
      throw new Error(`D1: too many SQL variables (${parametros} > ${LIMITE_DE_PARAMETROS})`);
    }
    return {
      bind: (...novos) => comando(sql, novos),
      async all() {
        return { results: sqlite.prepare(sql).all(...valores).map(comum), meta: { changes: 0, last_row_id: 0 } };
      },
      async first() {
        return comum(sqlite.prepare(sql).get(...valores));
      },
      async run() {
        const r = sqlite.prepare(sql).run(...valores);
        return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
      },
      executarNaTransacao() {
        sqlite.prepare(sql).run(...valores);
        return { results: [], meta: { changes: 0, last_row_id: 0 } };
      },
    };
  }

  return {
    prepare: (sql) => comando(sql),
    // Como no D1: tudo numa transação só; se um comando falha, nada fica.
    async batch(comandos) {
      sqlite.exec('BEGIN');
      try {
        const resultados = comandos.map((c) => c.executarNaTransacao());
        sqlite.exec('COMMIT');
        return resultados;
      } catch (erro) {
        sqlite.exec('ROLLBACK');
        throw erro;
      }
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    /** Acesso direto, para o teste preparar e conferir dados. */
    sqlite,
  };
}
