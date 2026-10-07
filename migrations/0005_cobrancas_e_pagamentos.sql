-- Cobrança de gastos de outras pessoas, bancos pagos e despesas fixas pagas.
--
-- "cobrarDe": nome de quem usou o cartão (nulo = gasto da própria pessoa).
-- "bancosPagos": JSON com os bancos da fatura marcados como pagos naquele mês.
-- "despesaFixaPaga": uma linha por despesa fixa e mês pagos. É tabela à parte porque a
-- despesa fixa é uma regra que vale em vários meses e nunca é salva junto com a fatura.

ALTER TABLE "transacao" ADD COLUMN "cobrarDe" TEXT;
ALTER TABLE "fatura" ADD COLUMN "bancosPagos" TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS "despesaFixaPaga" (
  "despesaId" TEXT NOT NULL REFERENCES "despesaFixa" ("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "mesRef" TEXT NOT NULL,   -- "2026-09"
  "pagoEm" TEXT NOT NULL,
  PRIMARY KEY ("despesaId", "mesRef")
);

CREATE INDEX IF NOT EXISTS "despesaFixaPaga_userId_idx" ON "despesaFixaPaga" ("userId");
