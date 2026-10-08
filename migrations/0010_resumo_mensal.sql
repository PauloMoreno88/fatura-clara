-- Resumo mensal em texto (3 ou 4 frases), gerado pelo Gemini a partir de agregados do mês
-- (nunca de descrições, lojas ou nomes). Fica na própria fatura: apagar o mês apaga o resumo.
-- Ao salvar de novo o mesmo mês, a rota copia o resumo para o registro novo.

ALTER TABLE "fatura" ADD COLUMN "resumo" TEXT;
ALTER TABLE "fatura" ADD COLUMN "resumoGeradoEm" TEXT;

-- Limite diário de gerações por pessoa: uma linha por usuário e dia (UTC).
CREATE TABLE IF NOT EXISTS "resumoUso" (
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "dia" TEXT NOT NULL,               -- "2026-10-08"
  "quantidade" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("userId", "dia")
);
