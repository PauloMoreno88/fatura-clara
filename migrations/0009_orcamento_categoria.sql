-- Orçamento (meta de gasto) por categoria. Como a despesa fixa, a meta é uma REGRA com
-- início: vale do "inicioMes" em diante, até existir outra linha da mesma categoria com
-- início mais novo. Mudar a meta em dezembro não mexe em outubro e novembro.
-- "valorCentavos" = 0 significa "sem meta a partir deste mês" (é assim que se remove).

CREATE TABLE IF NOT EXISTS "orcamentoCategoria" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "categoria" TEXT NOT NULL,
  "valorCentavos" INTEGER NOT NULL,
  "inicioMes" TEXT NOT NULL,  -- "2026-09"
  "criadoEm" TEXT NOT NULL,
  UNIQUE ("userId", "categoria", "inicioMes")
);

CREATE INDEX IF NOT EXISTS "orcamentoCategoria_userId_idx" ON "orcamentoCategoria" ("userId");
