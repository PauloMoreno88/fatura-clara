/**
 * Constantes de marca e limites do produto.
 * O nome fica centralizado aqui para trocar sem caçar string pelo código.
 */

export const APP_NOME = 'Fatura Clara';

/**
 * E-mail de contato para assuntos de dados pessoais (LGPD). PREENCHA antes de
 * publicar: a página de privacidade só mostra o contato quando isto não está vazio.
 */
export const EMAIL_CONTATO = '';

export const APP_PROMESSA =
  'Descubra para onde vai seu dinheiro em segundos, sem conectar seu banco e sem precisar de conta.';

/** Limites de upload validados no cliente (seção 11 da especificação). */
export const TAMANHO_MAX_ARQUIVO_BYTES = 10 * 1024 * 1024; // 10 MB
export const TIPOS_ARQUIVO_ACEITOS = ['application/pdf', 'text/csv'] as const;
export const EXTENSOES_ACEITAS = ['.pdf', '.csv'] as const;

/** Etapas nomeadas mostradas durante o processamento (seção 9.2). */
export const ETAPAS_PROCESSAMENTO = [
  'Lendo o arquivo',
  'Identificando os gastos',
  'Montando o relatório',
] as const;
