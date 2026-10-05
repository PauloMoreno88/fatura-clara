import { TAMANHO_MAX_ARQUIVO_BYTES, TIPOS_ARQUIVO_ACEITOS, EXTENSOES_ACEITAS } from '../constants';

/** Motivo pelo qual um arquivo foi recusado antes mesmo de ser aberto. */
export type RecusaDeArquivo = 'tipo' | 'tamanho';

/**
 * Valida um único arquivo antes de processá-lo.
 * Aceita PDF e CSV; rejeita qualquer outra coisa ou arquivos acima do limite.
 */
export function validarArquivo(arquivo: File): RecusaDeArquivo | null {
  const nome = arquivo.name.toLowerCase();
  const tipoOk = (TIPOS_ARQUIVO_ACEITOS as readonly string[]).includes(arquivo.type);
  const extensaoOk = (EXTENSOES_ACEITAS as readonly string[]).some((ext) =>
    nome.endsWith(ext)
  );

  if (!tipoOk && !extensaoOk) return 'tipo';
  if (arquivo.size > TAMANHO_MAX_ARQUIVO_BYTES) return 'tamanho';

  return null;
}

/**
 * Filtra uma lista de arquivos, retornando os válidos e os rejeitados.
 * Nunca lança — o chamador decide o que fazer com cada grupo.
 */
export function filtrarArquivos(arquivos: File[]): {
  validos: File[];
  rejeitados: { arquivo: File; motivo: RecusaDeArquivo }[];
} {
  const validos: File[] = [];
  const rejeitados: { arquivo: File; motivo: RecusaDeArquivo }[] = [];

  for (const arquivo of arquivos) {
    const motivo = validarArquivo(arquivo);
    if (motivo) rejeitados.push({ arquivo, motivo });
    else validos.push(arquivo);
  }

  return { validos, rejeitados };
}
