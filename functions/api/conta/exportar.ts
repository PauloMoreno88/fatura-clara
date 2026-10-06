import { deCentavos } from '../../_faturas';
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
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const db = env.DB;
  const [usuario, faturas, transacoes, fixas] = await Promise.all([
    db.prepare(`SELECT "name","email","createdAt" FROM "user" WHERE "id" = ?`).bind(usuarioId).first(),
    db
      .prepare(`SELECT "id","mesRef","totalCentavos","ganhos","criadoEm","atualizadoEm" FROM "fatura" WHERE "userId" = ? ORDER BY "mesRef"`)
      .bind(usuarioId)
      .all<{ id: string; mesRef: string; totalCentavos: number; ganhos: string; criadoEm: string; atualizadoEm: string }>(),
    db
      .prepare(`SELECT "faturaId","descricao","valorCentavos","data","categoria","origem","banco","parcelaAtual","parcelaTotal" FROM "transacao" WHERE "userId" = ?`)
      .bind(usuarioId)
      .all<{
        faturaId: string;
        descricao: string;
        valorCentavos: number;
        data: string | null;
        categoria: string;
        origem: string;
        banco: string | null;
        parcelaAtual: number | null;
        parcelaTotal: number | null;
      }>(),
    db
      .prepare(`SELECT "descricao","valorCentavos","categoria","inicioMes","fimMes" FROM "despesaFixa" WHERE "userId" = ? ORDER BY "inicioMes"`)
      .bind(usuarioId)
      .all<{ descricao: string; valorCentavos: number; categoria: string; inicioMes: string; fimMes: string | null }>(),
  ]);

  const corpo = {
    exportadoEm: new Date().toISOString(),
    conta: usuario,
    faturas: faturas.results.map((f) => {
      let ganhos: unknown = [];
      try {
        ganhos = JSON.parse(f.ganhos);
      } catch {
        // Coluna corrompida não impede a exportação do resto.
      }
      return {
        mes: f.mesRef,
        total: deCentavos(f.totalCentavos),
        ganhos,
        salvaEm: f.criadoEm,
        atualizadaEm: f.atualizadoEm,
        transacoes: transacoes.results
          .filter((t) => t.faturaId === f.id)
          .map((t) => ({
            descricao: t.descricao,
            valor: deCentavos(t.valorCentavos),
            data: t.data,
            categoria: t.categoria,
            origem: t.origem,
            banco: t.banco,
            parcela: t.parcelaAtual && t.parcelaTotal ? `${t.parcelaAtual}/${t.parcelaTotal}` : null,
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
