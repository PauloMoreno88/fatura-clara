import type { Relatorio, Transacao } from '../types';

/**
 * Relatório de exemplo para desenvolvimento.
 *
 * Serve para iterar na tela de relatório sem subir um PDF nem ter chave do
 * Gemini. Só é importado pela barra de desenvolvimento (dev-only), então o Vite
 * o remove do bundle de produção.
 */

let contador = 0;
function t(
  descricao: string,
  valor: number,
  categoria: Transacao['categoria'],
  extra: Partial<Transacao> = {}
): Transacao {
  contador += 1;
  return {
    id: `exemplo-${contador}`,
    descricao,
    valor,
    categoria,
    origem: 'fatura',
    ...extra,
  };
}

export function exemploRelatorio(): Relatorio {
  contador = 0;
  const transacoes: Transacao[] = [
    t('SUPERMERCADO ABC', 412.35, 'Mercado', { data: '2026-06-25' }),
    t('ATACADAO', 189.9, 'Mercado', { data: '2026-06-10' }),
    t('IFOOD *IFOOD', 45.9, 'Alimentação', { data: '2026-06-14' }),
    t('IFOOD *IFOOD', 38.5, 'Alimentação', { data: '2026-06-20' }),
    t('PADARIA CENTRAL', 22.0, 'Alimentação', { data: '2026-06-05' }),
    t('UBER *TRIP', 23.4, 'Transporte', { data: '2026-06-14' }),
    t('POSTO SHELL', 200.0, 'Transporte', { data: '2026-06-08' }),
    t('DROGARIA SP', 32.5, 'Saúde', { data: '2026-06-16' }),
    t('NETFLIX.COM', 39.9, 'Assinaturas', { data: '2026-06-01' }),
    t('SPOTIFY', 21.9, 'Assinaturas', { data: '2026-06-03' }),
    t('MAGAZINE LUIZA', 150.0, 'Compras/Varejo', {
      data: '2026-06-20',
      parcelamento: { parcelaAtual: 3, parcelaTotal: 10 },
    }),
    t('NETSHOES', 79.9, 'Vestuário', {
      data: '2026-06-22',
      parcelamento: { parcelaAtual: 2, parcelaTotal: 6 },
    }),
    t('LOJA DESCONHECIDA', 60.0, 'Outros', { data: '2026-06-18' }),
  ];

  return {
    competencia: '2026-07',
    totalGasto: transacoes.reduce((soma, transacao) => soma + transacao.valor, 0),
    transacoes,
    ganhos: [],
  };
}
