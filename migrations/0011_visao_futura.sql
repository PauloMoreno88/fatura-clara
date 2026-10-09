-- Um planejamento por pessoa, independente das faturas reais e com versão
-- para impedir sobrescritas por outra aba. A base é uma fotografia imutável.
CREATE TABLE IF NOT EXISTS "planejamentoFuturo" (
  "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "id" TEXT NOT NULL,
  "versao" INTEGER NOT NULL DEFAULT 1,
  "mesBase" TEXT NOT NULL,
  "mesFuturo" TEXT NOT NULL,
  "referenciaId" TEXT NOT NULL,
  "referenciaAtualizadaEm" TEXT NOT NULL,
  "base" TEXT NOT NULL,
  "futuro" TEXT NOT NULL,
  "atualizadoEm" TEXT NOT NULL
);
