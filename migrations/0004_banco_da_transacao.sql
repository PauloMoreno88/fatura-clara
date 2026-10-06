-- Banco de origem de cada gasto (ex.: "Nubank"), para mostrar a tag e o gráfico por banco
-- também nas faturas guardadas no histórico. Nulo nas faturas salvas antes desta migração.

ALTER TABLE "transacao" ADD COLUMN "banco" TEXT;
