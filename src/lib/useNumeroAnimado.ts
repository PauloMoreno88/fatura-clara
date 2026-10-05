import { useEffect, useRef, useState } from 'react';

function prefereMenosMovimento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Faz um número "contar" até o valor alvo: na primeira vez sai do zero, e a
 * cada mudança parte do valor que estava na tela. Serve para mostrar O QUE
 * mudou (ex.: o total subindo ao incluir as despesas fixas). Sem movimento
 * quando a pessoa pediu para reduzi-lo.
 */
export function useNumeroAnimado(alvo: number, duracaoMs = 800): number {
  const reduzir = prefereMenosMovimento();
  const [valor, setValor] = useState(reduzir ? alvo : 0);
  const atual = useRef(valor);

  useEffect(() => {
    if (prefereMenosMovimento()) {
      atual.current = alvo;
      setValor(alvo);
      return;
    }
    const de = atual.current;
    if (de === alvo) return;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracaoMs);
      const suave = 1 - Math.pow(1 - t, 3); // desacelera no fim
      atual.current = de + (alvo - de) * suave;
      setValor(atual.current);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, duracaoMs]);

  return valor;
}
