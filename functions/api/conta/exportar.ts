import { deCentavos } from '../../_faturas';
import { lerPlanejamento } from '../../_visaoFutura';
import { obterUsuarioId, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 * GET /api/conta/exportar → tudo que guardamos sobre a pessoa, em JSON
 * (LGPD, art. 18: acesso e portabilidade). Só leitura, só dos dados dela.
 */
export const onRequestGet = async ({
  request,
  env,
}: {
  request: Request;
  env: EnvAuth;
}): Promise<Response> => {
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const db = env.DB;
  const [
    usuario,
    faturas,
    transacoes,
    fixas,
    fixasPagas,
    orcamentos,
    usoDoResumo,
    planejamentoFuturo,
  ] = await Promise.all([
    db
      .prepare(`SELECT "name","email","createdAt" FROM "user" WHERE "id" = ?`)
      .bind(usuarioId)
      .first(),
    db
      .prepare(
        `SELECT "id","mesRef","totalCentavos","ganhos","bancosPagos","cobrancasRecebidas","criadoEm","atualizadoEm","resumo","resumoGeradoEm" FROM "fatura" WHERE "userId" = ? ORDER BY "mesRef"`
      )
      .bind(usuarioId)
      .all<{
        id: string;
        mesRef: string;
        totalCentavos: number;
        ganhos: string;
        bancosPagos: string;
        cobrancasRecebidas: string;
        criadoEm: string;
        atualizadoEm: string;
        resumo: string | null;
        resumoGeradoEm: string | null;
      }>(),
    db
      .prepare(
        `SELECT "faturaId","descricao","valorCentavos","data","categoria","origem","banco","cobrarDe","parcelaAtual","parcelaTotal","pago" FROM "transacao" WHERE "userId" = ?`
      )
      .bind(usuarioId)
      .all<{
        faturaId: string;
        descricao: string;
        valorCentavos: number;
        data: string | null;
        categoria: string;
        origem: string;
        banco: string | null;
        cobrarDe: string | null;
        parcelaAtual: number | null;
        parcelaTotal: number | null;
        pago: number;
      }>(),
    db
      .prepare(
        `SELECT "descricao","valorCentavos","categoria","inicioMes","fimMes" FROM "despesaFixa" WHERE "userId" = ? ORDER BY "inicioMes"`
      )
      .bind(usuarioId)
      .all<{
        descricao: string;
        valorCentavos: number;
        categoria: string;
        inicioMes: string;
        fimMes: string | null;
      }>(),
    db
      .prepare(
        `SELECT p."mesRef", p."pagoEm", d."descricao" FROM "despesaFixaPaga" p JOIN "despesaFixa" d ON d."id" = p."despesaId" WHERE p."userId" = ? ORDER BY p."mesRef"`
      )
      .bind(usuarioId)
      .all<{ mesRef: string; pagoEm: string; descricao: string }>(),
    db
      .prepare(
        `SELECT "categoria","valorCentavos","inicioMes" FROM "orcamentoCategoria" WHERE "userId" = ? ORDER BY "inicioMes","categoria"`
      )
      .bind(usuarioId)
      .all<{ categoria: string; valorCentavos: number; inicioMes: string }>(),
    db
      .prepare(
        `SELECT "dia","quantidade" FROM "resumoUso" WHERE "userId" = ? ORDER BY "dia"`
      )
      .bind(usuarioId)
      .all<{ dia: string; quantidade: number }>(),
    lerPlanejamento(db, usuarioId),
  ]);

  const corpo = {
    exportadoEm: new Date().toISOString(),
    conta: usuario,
    planejamentoFuturo,
    faturas: faturas.results.map((f) => {
      let ganhos: unknown = [];
      let bancosPagos: unknown = [];
      let cobrancasRecebidas: unknown = [];
      try {
        ganhos = JSON.parse(f.ganhos);
        bancosPagos = JSON.parse(f.bancosPagos);
        cobrancasRecebidas = JSON.parse(f.cobrancasRecebidas);
      } catch {
        // Coluna corrompida não impede a exportação do resto.
      }
      return {
        mes: f.mesRef,
        total: deCentavos(f.totalCentavos),
        ganhos,
        bancosPagos,
        cobrancasRecebidas,
        salvaEm: f.criadoEm,
        atualizadaEm: f.atualizadoEm,
        resumo: f.resumo,
        resumoGeradoEm: f.resumoGeradoEm,
        transacoes: transacoes.results
          .filter((t) => t.faturaId === f.id)
          .map((t) => ({
            descricao: t.descricao,
            valor: deCentavos(t.valorCentavos),
            data: t.data,
            categoria: t.categoria,
            origem: t.origem,
            banco: t.banco,
            cobrarDe: t.cobrarDe,
            parcela:
              t.parcelaAtual && t.parcelaTotal
                ? `${t.parcelaAtual}/${t.parcelaTotal}`
                : null,
            ...(t.origem === 'manual' ? { pago: t.pago === 1 } : {}),
          })),
      };
    }),
    despesasFixas: fixas.results.map((d) => ({
      descricao: d.descricao,
      valor: deCentavos(d.valorCentavos),
      categoria: d.categoria,
      inicioMes: d.inicioMes,
      fimMes: d.fimMes,
    })),
    despesasFixasPagas: fixasPagas.results.map((p) => ({
      descricao: p.descricao,
      mes: p.mesRef,
      pagoEm: p.pagoEm,
    })),
    // valor 0 = a meta foi removida a partir desse mês.
    orcamentosPorCategoria: orcamentos.results.map((o) => ({
      categoria: o.categoria,
      valor: deCentavos(o.valorCentavos),
      aPartirDe: o.inicioMes,
    })),
    resumosGeradosPorDia: usoDoResumo.results,
  };

  return new Response(JSON.stringify(corpo, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="meus-dados-spybank.json"',
      'Cache-Control': 'no-store',
    },
  });
};
