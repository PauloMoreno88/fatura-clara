import { chamarApi } from './historico';

/** Direitos do titular dos dados (LGPD): baixar tudo e excluir a conta. */

/** Apaga a conta e todos os dados da pessoa no servidor. */
export async function excluirConta(): Promise<void> {
  await chamarApi('/api/conta', { method: 'DELETE' });
}

/** Baixa um arquivo JSON com tudo o que guardamos. */
export async function baixarMeusDados(): Promise<void> {
  const resposta = await fetch('/api/conta/exportar', {
    credentials: 'same-origin',
    signal: AbortSignal.timeout(30_000),
  });
  if (!resposta.ok) throw new Error(`status ${resposta.status}`);

  const blob = await resposta.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'meus-dados-fatura-clara.json';
  link.click();
  URL.revokeObjectURL(url);
}
