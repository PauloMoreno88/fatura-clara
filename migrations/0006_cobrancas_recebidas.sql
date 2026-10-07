-- "Já recebi" por pessoa na tabela "Cobrar pessoas": JSON com os nomes das pessoas
-- que já pagaram o que deviam naquele mês. Salvo junto com a fatura.

ALTER TABLE "fatura" ADD COLUMN "cobrancasRecebidas" TEXT NOT NULL DEFAULT '[]';
