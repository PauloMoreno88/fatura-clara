import { useCallback, useEffect, useState } from 'react';

import { useSession } from './authCliente';
import { carregarComparacao } from './historico';
import { definirMetaApi, listarMetas } from './orcamentoApi';
import type { MesAgregado } from './comparacao';
import type { MetasDoMes } from './orcamento';
import type { Categoria } from '../types';

/**
 * Metas por categoria do mês. Como o pagamento das despesas fixas, são gravadas na hora (não
 * esperam o "Salvar no histórico"). Sem sessão ou sem mês, ficam vazias e nada é chamado.
 */
export function useMetas(mes: string | undefined): {
  metas: MetasDoMes;
  definir: (categoria: Categoria, valor: number | null) => Promise<boolean>;
  erro: boolean;
} {
  const { data: sessao } = useSession();
  const [metas, setMetas] = useState<MetasDoMes>({});
  const [erro, setErro] = useState(false);

  useEffect(() => {
    setErro(false);
    if (!sessao || !mes) {
      setMetas({});
      return;
    }
    let ativo = true;
    listarMetas(mes)
      .then((m) => ativo && setMetas(m))
      .catch(() => {
        if (ativo) {
          setMetas({});
          setErro(true);
        }
      });
    return () => {
      ativo = false;
    };
  }, [sessao, mes]);

  const definir = useCallback(
    async (categoria: Categoria, valor: number | null) => {
      if (!mes) return false;
      setErro(false);
      try {
        setMetas(await definirMetaApi(categoria, mes, valor));
        return true;
      } catch {
        setErro(true);
        return false;
      }
    },
    [mes]
  );

  return { metas, definir, erro };
}

/** Os meses salvos (totais por categoria) para calcular a média; vazio sem sessão ou se falhar. */
export function useMesesSalvos(): MesAgregado[] {
  const { data: sessao } = useSession();
  const [meses, setMeses] = useState<MesAgregado[]>([]);

  useEffect(() => {
    if (!sessao) {
      setMeses([]);
      return;
    }
    let ativo = true;
    carregarComparacao()
      .then((m) => ativo && setMeses(m))
      .catch(() => ativo && setMeses([]));
    return () => {
      ativo = false;
    };
  }, [sessao]);

  return meses;
}
