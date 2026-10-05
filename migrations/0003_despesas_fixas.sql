-- Despesas fixas: uma REGRA por despesa (aluguel, internet...), não uma linha por mês.
-- Ela vale em todo mês entre "inicioMes" e "fimMes" (nulo = sem fim). Assim, meses
-- futuros já a incluem e encerrar uma despesa não exige reescrever o histórico.

CREATE TABLE IF NOT EXISTS "despesaFixa" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "descricao" TEXT NOT NULL,
  "valorCentavos" INTEGER NOT NULL,
  "categoria" TEXT NOT NULL,
  "inicioMes" TEXT NOT NULL,  -- "2026-09"
  "fimMes" TEXT,              -- "2026-12" (último mês em que vale) ou NULL
  "criadoEm" TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS "despesaFixa_userId_idx" ON "despesaFixa" ("userId");
