import { useEffect, useState } from 'react';

import { useSession } from './authCliente';
import { listarDespesasFixas } from './despesasFixasApi';
import type { DespesaFixa } from './despesasFixas';

/**
 * Carrega as despesas fixas de quem está logado. Sem sessão devolve lista
 * vazia (o app segue funcionando); se a chamada falhar, também — as despesas
 * fixas são um extra e nunca devem derrubar o relatório.
 */
export function useDespesasFixas(): { despesas: DespesaFixa[]; carregando: boolean } {
  const { data: sessao, isPending } = useSession();
  const [despesas, setDespesas] = useState<DespesaFixa[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!sessao) {
      setDespesas([]);
      return;
    }
    let ativo = true;
    setCarregando(true);
    listarDespesasFixas()
      .then((lista) => ativo && setDespesas(lista))
      .catch(() => ativo && setDespesas([]))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [sessao]);

  return { despesas, carregando: isPending || carregando };
}
