import { useEffect, useRef, useState } from 'react';
import CheckIcon from '@mui/icons-material/Check';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

import { PapelDeExtrato } from '../components/PapelDeExtrato';
import { ETAPAS_PROCESSAMENTO } from '../constants';
import { CORES_CATEGORIA } from '../lib/cores';
import {
  etapaExibida,
  LIMITE_ETAPA_1,
  LIMITE_ETAPA_2,
  proximoProgresso,
} from '../lib/progressoDeCarregamento';
import { cores, dinheiro, FAMILIA_EXTRATO } from '../theme/theme';
import type { Categoria } from '../types';

/**
 * Tela de processamento.
 *
 * O progresso é DIRIGIDO pelo que o pipeline realmente fez (`etapaAtual`), mas
 * quem o mostra é uma animação própria, que nunca anda para trás nem trava:
 *  - dentro de cada etapa ela avança devagar, para a tela nunca parecer parada;
 *  - quando o relatório fica pronto (`concluido`), ela corre até 100%, mostra
 *    "Pronto" por um instante e só então chama `onTerminou`.
 * Antes, a leitura terminava em menos de um segundo e a tela trocava no meio de
 * uma contagem falsa, que parecia travar em ~20%.
 *
 * O extrato ao lado repete a ideia do produto: as linhas vão ganhando a cor
 * da categoria conforme o progresso, e a barra de composição se completa no fim.
 */

const PAUSA_EM_PRONTO_MS = 180;

const LINHAS: { categoria: Categoria; largura: string }[] = [
  { categoria: 'Mercado', largura: '78%' },
  { categoria: 'Transporte', largura: '52%' },
  { categoria: 'Alimentação', largura: '66%' },
  { categoria: 'Assinaturas', largura: '48%' },
  { categoria: 'Saúde', largura: '70%' },
  { categoria: 'Vestuário', largura: '58%' },
];

function limitar(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function prefereMenosMovimento(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function TelaProcessando({
  etapaAtual = 0,
  concluido = false,
  onTerminou,
}: {
  etapaAtual?: number;
  /** O relatório já está pronto: a animação corre até 100% e chama `onTerminou`. */
  concluido?: boolean;
  onTerminou?: () => void;
}) {
  const [progresso, setProgresso] = useState(0);

  // O laço de animação lê estes valores por ref, para não reiniciar a cada mudança.
  const etapaRef = useRef(etapaAtual);
  const concluidoRef = useRef(concluido);
  const inicioDaEtapaRef = useRef(performance.now());
  const terminouRef = useRef(onTerminou);
  terminouRef.current = onTerminou;

  useEffect(() => {
    etapaRef.current = etapaAtual;
    inicioDaEtapaRef.current = performance.now();
  }, [etapaAtual]);

  useEffect(() => {
    concluidoRef.current = concluido;
  }, [concluido]);

  useEffect(() => {
    let quadro = 0;
    let ultimo = performance.now();

    const passo = (agora: number) => {
      const dt = Math.min((agora - ultimo) / 1000, 0.1);
      ultimo = agora;

      setProgresso((p) =>
        proximoProgresso({
          progresso: p,
          dt,
          concluido: concluidoRef.current,
          etapa: etapaRef.current,
          msNaEtapa: agora - inicioDaEtapaRef.current,
        })
      );

      quadro = requestAnimationFrame(passo);
    };

    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, []);

  const pronto = concluido && progresso >= 1;

  useEffect(() => {
    if (!pronto) return;
    // Com "reduzir movimento" não há o que esperar: segue direto.
    const espera = prefereMenosMovimento() ? 0 : PAUSA_EM_PRONTO_MS;
    const id = setTimeout(() => terminouRef.current?.(), espera);
    return () => clearTimeout(id);
  }, [pronto]);

  // A etapa exibida acompanha a barra (e não a etapa real), para o ritmo ser sempre legível.
  const etapaDaTela = etapaExibida(progresso, pronto, ETAPAS_PROCESSAMENTO.length);
  const porcentagem = Math.round(progresso * 100);

  // Fase de categorizar: ocupa de 35% a 70% e pinta uma linha por vez.
  const faseCor = limitar(
    (progresso - LIMITE_ETAPA_1) / (LIMITE_ETAPA_2 - LIMITE_ETAPA_1)
  );
  // Fase da composição: de 70% a 100%.
  const faseBarra = limitar((progresso - LIMITE_ETAPA_2) / (1 - LIMITE_ETAPA_2));
  const somaDasLinhas = LINHAS.length;

  return (
    <Container
      maxWidth="sm"
      sx={{ py: { xs: 5, md: 9 }, alignSelf: 'center', width: '100%' }}
    >
      <Box
        data-extrato-processando
        role="status"
        aria-live="polite"
        sx={{ maxWidth: 440, mx: 'auto' }}
      >
        <PapelDeExtrato>
          <Typography
            aria-hidden
            sx={{
              fontFamily: FAMILIA_EXTRATO,
              fontSize: 12.5,
              color: 'text.secondary',
              mb: 2,
            }}
          >
            Sua fatura
          </Typography>

          <Box aria-hidden sx={{ display: 'grid', rowGap: 1.5 }}>
            {LINHAS.map((linha, i) => {
              const cor = CORES_CATEGORIA[linha.categoria];
              const pintada = limitar(faseCor * somaDasLinhas - i);
              return (
                <Box
                  key={linha.categoria}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '34px 1fr 52px',
                    columnGap: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <Box sx={{ height: 8, borderRadius: 4, bgcolor: cores.linhaSuave }} />
                  <Box sx={{ position: 'relative', height: 14 }}>
                    {/* Linha de texto "ainda não lida" */}
                    <Box
                      sx={{
                        position: 'absolute',
                        inset: '3px auto 3px 0',
                        width: linha.largura,
                        borderRadius: 4,
                        bgcolor: cores.linha,
                        // Respira enquanto a leitura não terminou; depois fica quieta.
                        animation:
                          progresso < LIMITE_ETAPA_1
                            ? `fc-respirar 1.2s ease-in-out ${i * 120}ms infinite`
                            : 'none',
                      }}
                    />
                    {/* A linha lida ganha a cor da categoria, da esquerda para a direita. */}
                    <Box
                      sx={{
                        position: 'absolute',
                        inset: '3px auto 3px 0',
                        width: linha.largura,
                        borderRadius: 4,
                        bgcolor: cor,
                        transformOrigin: 'left',
                        transform: `scaleX(${pintada})`,
                      }}
                    />
                  </Box>
                  <Box sx={{ height: 8, borderRadius: 4, bgcolor: cores.linhaSuave }} />
                </Box>
              );
            })}
          </Box>

          {/* Barra de composição: completa-se na última etapa. */}
          <Box
            aria-hidden
            sx={{ borderTop: `1px dashed ${cores.linha}`, mt: 2.5, pt: 2 }}
          >
            <Box
              sx={{
                display: 'flex',
                height: 10,
                borderRadius: '5px',
                overflow: 'hidden',
                gap: '2px',
                bgcolor: cores.linhaSuave,
              }}
            >
              {LINHAS.map((linha, i) => {
                const fatia = limitar(faseBarra * somaDasLinhas - i);
                return (
                  <Box
                    key={linha.categoria}
                    sx={{
                      flex: 1,
                      bgcolor: CORES_CATEGORIA[linha.categoria],
                      transformOrigin: 'left',
                      transform: `scaleX(${fatia})`,
                    }}
                  />
                );
              })}
            </Box>
          </Box>
        </PapelDeExtrato>

        <Box sx={{ mt: 3, textAlign: 'center' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              gap: 1.5,
            }}
          >
            {pronto ? (
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  color: 'secondary.main',
                  animation: 'fc-surgir 300ms cubic-bezier(.3,.7,.2,1) both',
                }}
              >
                <CheckIcon />
                <Typography variant="h3" component="h1" sx={{ fontSize: 22 }}>
                  Pronto
                </Typography>
              </Box>
            ) : (
              <>
                <Typography variant="h3" component="h1" sx={{ fontSize: 22 }}>
                  {
                    ETAPAS_PROCESSAMENTO[
                      Math.min(etapaDaTela, ETAPAS_PROCESSAMENTO.length - 1)
                    ]
                  }
                </Typography>
                <Typography
                  sx={{
                    ...dinheiro,
                    fontSize: 18,
                    color: 'primary.main',
                    minWidth: '3.5ch',
                  }}
                >
                  {porcentagem}%
                </Typography>
              </>
            )}
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {pronto
              ? 'Abrindo o seu relatório.'
              : 'Leva alguns segundos. Pode deixar a aba aberta.'}
          </Typography>

          {/* Etapas, no mesmo ritmo da barra */}
          <Box
            component="ol"
            sx={{
              listStyle: 'none',
              m: 0,
              mt: 2.5,
              p: 0,
              display: 'inline-flex',
              flexDirection: 'column',
              gap: 0.75,
              textAlign: 'left',
            }}
          >
            {ETAPAS_PROCESSAMENTO.map((etapa, i) => {
              const feita = i < etapaDaTela;
              const atual = i === etapaDaTela && !pronto;
              return (
                <Box
                  component="li"
                  key={etapa}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}
                >
                  <Box
                    sx={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      bgcolor: feita ? 'primary.main' : 'transparent',
                      border: feita
                        ? 'none'
                        : `2px solid ${atual ? cores.marca : cores.linha}`,
                      color: '#fff',
                      transition: 'background-color 200ms',
                    }}
                  >
                    {feita && (
                      <CheckIcon
                        sx={{ fontSize: 13, animation: 'fc-surgir 250ms ease both' }}
                      />
                    )}
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: atual ? 650 : 400,
                      color: feita || atual ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {etapa}
                  </Typography>
                </Box>
              );
            })}
          </Box>

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              color: 'text.secondary',
              mt: 3,
            }}
          >
            <Box
              component="span"
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                bgcolor: 'secondary.main',
                flexShrink: 0,
              }}
            />
            <Typography variant="caption" sx={{ fontWeight: 500 }}>
              A leitura acontece no seu navegador. O arquivo não é enviado nem guardado.
            </Typography>
          </Box>
        </Box>
      </Box>
    </Container>
  );
}
