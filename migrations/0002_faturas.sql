-- Histórico de faturas de quem está logado. Um registro por usuário e mês: salvar
-- de novo o mesmo mês substitui o anterior (ver functions/api/faturas).
-- Valores em centavos inteiros, para não acumular erro de ponto flutuante.
-- Nunca guardamos o PDF/CSV nem o texto bruto — só o resultado já sem PII.

CREATE TABLE IF NOT EXISTS "fatura" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "mesRef" TEXT NOT NULL,            -- "2026-09"
  "totalCentavos" INTEGER NOT NULL,
  "ganhos" TEXT NOT NULL DEFAULT '[]', -- JSON: [{ descricao, valor }]
  "criadoEm" TEXT NOT NULL,
  "atualizadoEm" TEXT NOT NULL,
  UNIQUE ("userId", "mesRef")
);

CREATE TABLE IF NOT EXISTS "transacao" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "faturaId" TEXT NOT NULL REFERENCES "fatura" ("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "descricao" TEXT NOT NULL,
  "valorCentavos" INTEGER NOT NULL,
  "data" TEXT,
  "categoria" TEXT NOT NULL,
  "origem" TEXT NOT NULL,
  "parcelaAtual" INTEGER,
  "parcelaTotal" INTEGER
);

CREATE INDEX IF NOT EXISTS "fatura_userId_idx" ON "fatura" ("userId");
CREATE INDEX IF NOT EXISTS "transacao_faturaId_idx" ON "transacao" ("faturaId");
