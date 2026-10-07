/** Id do botão de salvar, para levar a pessoa até ele (ver `irParaSalvar`). */
export const ID_BOTAO_SALVAR = 'botao-salvar-no-historico';

/** Rola a tela até o "Salvar no histórico" e põe o foco no botão. */
export function irParaSalvar() {
  const botao = document.getElementById(ID_BOTAO_SALVAR);
  if (!botao) return;
  const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  botao.scrollIntoView({ behavior: reduzirMovimento ? 'auto' : 'smooth', block: 'center' });
  botao.focus({ preventScroll: true });
}
