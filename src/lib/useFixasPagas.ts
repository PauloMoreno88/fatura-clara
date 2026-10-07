import { useCallback, useEffect, useState } from 'react';

import { useSession } from './authCliente';
import { listarFixasPagas, marcarFixaPaga } from './despesasFixasApi';

/**
 * Quais despesas fixas já foram pagas no mês. Diferente do restante do relatório, a marcação
 * é gravada na hora (a despesa fixa é uma regra da conta, não faz parte do "Salvar no histórico").
 * Sem sessão ou sem mês definido, a lista fica vazia.
 */
export function useFixasPagas(mes: string | undefined): {
  pagas: ReadonlySet<string>;
  alternar: (despesaId: string) => void;
  erro: boolean;
} {
  const { data: sessao } = useSession();
  const [pagas, setPagas] = useState<ReadonlySet<string>>(new Set());
  const [erro, setErro] = useState(false);

  useEffect(() => {
    setErro(false);
    if (!sessao || !mes) {
      setPagas(new Set());
      return;
    }
    let ativo = true;
    listarFixasPagas(mes)
      .then((ids) => ativo && setPagas(new Set(ids)))
      .catch(() => {
        if (ativo) {
          setPagas(new Set());
          setErro(true);
        }
      });
    return () => {
      ativo = false;
    };
  }, [sessao, mes]);

  const alternar = useCallback(
    (despesaId: string) => {
      if (!mes) return;
      const passaAPagar = !pagas.has(despesaId);
      const aplicar = (pago: boolean) =>
        setPagas((atual) => {
          const novo = new Set(atual);
          if (pago) novo.add(despesaId);
          else novo.delete(despesaId);
          return novo;
        });

      // Marca na tela já; se o servidor recusar, volta ao que era.
      setErro(false);
      aplicar(passaAPagar);
      marcarFixaPaga(despesaId, mes, passaAPagar).catch(() => {
        aplicar(!passaAPagar);
        setErro(true);
      });
    },
    [mes, pagas]
  );

  return { pagas, alternar, erro };
}
