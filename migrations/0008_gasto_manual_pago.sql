-- "Pagamentos do mês" também lista os gastos adicionados à mão (aluguel pago por Pix, conta em
-- dinheiro etc.). "pago" guarda se a pessoa já marcou o gasto como pago. Só faz sentido para
-- origem = 'manual': a fatura de um banco é marcada inteira, em "fatura.bancosPagos".

ALTER TABLE "transacao" ADD COLUMN "pago" INTEGER NOT NULL DEFAULT 0;
