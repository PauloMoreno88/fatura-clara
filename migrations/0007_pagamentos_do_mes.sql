-- Resumo de pagamentos de cada mês salvo, para o histórico mostrar "tudo pago" sem recalcular na tela.
-- "pagamentosTotal": itens a pagar no mês (a fatura de cada banco + as despesas fixas que valem no mês).
-- "pagamentosPagos": quantos deles já estão marcados como pagos.
-- O servidor recalcula os dois sempre que algo muda (salvar o mês, marcar despesa fixa paga,
-- criar, encerrar ou apagar uma despesa fixa). Ver functions/_pagamentos.ts.

ALTER TABLE "fatura" ADD COLUMN "pagamentosTotal" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "fatura" ADD COLUMN "pagamentosPagos" INTEGER NOT NULL DEFAULT 0;
