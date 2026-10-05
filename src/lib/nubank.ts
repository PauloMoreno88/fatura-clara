// Shim de compatibilidade retroativa — toda a lógica migrou para bancos/nubank.ts.
export { extrairTransacoesNubank, detectarParcelamento } from './bancos/nubank';
export type { TransacaoExtraida, ResultadoExtracao } from './bancos/tipos';
