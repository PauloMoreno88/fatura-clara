/**
 * Tipos mínimos do D1 usados pelas Functions (o projeto não depende de
 * `@cloudflare/workers-types`). Estruturalmente compatível com o binding real.
 */
export interface ResultadoD1<T = unknown> {
  results: T[];
  meta: { changes: number; last_row_id: number };
}

export interface ComandoD1 {
  bind(...valores: unknown[]): ComandoD1;
  all<T = Record<string, unknown>>(): Promise<ResultadoD1<T>>;
  run(): Promise<ResultadoD1>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface BancoD1 {
  prepare(consulta: string): ComandoD1;
  /** Executa todos os comandos em uma única transação. */
  batch<T = unknown>(comandos: ComandoD1[]): Promise<ResultadoD1<T>[]>;
  exec(consulta: string): Promise<unknown>;
}
