import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import { formatarCompetencia, inicialMaiuscula } from '../lib/formato';

export interface AberturaDoMes {
  tipo?: 'mes' | 'comparacao' | 'analise' | 'futuro';
  meses?: [string, string];
  competencia: string;
  x: number;
  y: number;
  raio: number;
  fase: 'cobrindo' | 'aguardando' | 'revelando';
  movimentoReduzido: boolean;
}

/** Fica fora do layout para cobrir também a navegação e o cabeçalho mobile. */
export function TransicaoDoMes({
  abertura,
  onCobriu,
  onTerminou,
}: {
  abertura: AberturaDoMes;
  onCobriu: () => void;
  onTerminou: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const focoAnterior = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      if (
        focoAnterior instanceof HTMLElement &&
        focoAnterior.isConnected &&
        !focoAnterior.closest('[inert]')
      ) {
        focoAnterior.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    // O timer também conclui a fase se o navegador suspender eventos de animação.
    if (abertura.fase === 'aguardando') return;
    const timer = window.setTimeout(
      abertura.fase === 'cobrindo' ? onCobriu : onTerminou,
      abertura.movimentoReduzido ? 20 : abertura.fase === 'cobrindo' ? 700 : 520
    );
    return () => window.clearTimeout(timer);
  }, [abertura.fase, abertura.movimentoReduzido, onCobriu, onTerminou]);

  return createPortal(
    <div
      ref={ref}
      className={`transicao-mes transicao-mes--${abertura.fase} transicao-mes--${abertura.tipo ?? 'mes'}`}
      style={
        {
          '--abertura-x': `${abertura.x}px`,
          '--abertura-y': `${abertura.y}px`,
          '--abertura-raio': `${abertura.raio}px`,
        } as CSSProperties
      }
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={
        abertura.tipo === 'comparacao'
          ? 'Abrindo comparação de meses'
          : abertura.tipo === 'futuro'
            ? 'Criando planejamento do próximo mês'
            : 'Abrindo relatório'
      }
      aria-busy={abertura.fase !== 'revelando'}
    >
      <div className="transicao-mes__halo" aria-hidden="true" />
      <div className="transicao-mes__conteudo">
        {abertura.tipo === 'comparacao' ? (
          <div className="transicao-mes__par" aria-hidden="true">
            {[0, 1].map((indice) => (
              <div
                className={`transicao-mes__cartao transicao-mes__cartao--${indice}`}
                key={indice}
              >
                <span className="transicao-mes__cartao-rotulo">
                  {indice === 0 ? 'DE' : 'PARA'}
                </span>
                <strong>
                  {abertura.meses?.[indice]
                    ? inicialMaiuscula(
                        formatarCompetencia(abertura.meses[indice]) ??
                          abertura.meses[indice]
                      )
                    : indice === 0
                      ? 'Mês anterior'
                      : 'Mês recente'}
                </strong>
                <div className="transicao-mes__minibarras">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ))}
            <span className="transicao-mes__conexao">↔</span>
          </div>
        ) : (
          <div className="transicao-mes__extrato" aria-hidden="true">
            <div className="transicao-mes__selo">S</div>
            <div className="transicao-mes__linha" />
            <div className="transicao-mes__linha transicao-mes__linha--curta" />
            <div className="transicao-mes__grafico">
              {[42, 68, 52, 88, 72].map((altura, i) => (
                <span
                  key={i}
                  style={{ height: `${altura}%`, animationDelay: `${180 + i * 65}ms` }}
                />
              ))}
            </div>
            <div className="transicao-mes__rodape" />
            {abertura.tipo === 'analise' && (
              <span className="transicao-mes__pronto">✓</span>
            )}
          </div>
        )}
        <p className="transicao-mes__rotulo">
          {abertura.tipo === 'comparacao'
            ? 'DOIS MESES, UM NOVO OLHAR'
            : abertura.tipo === 'analise'
              ? 'ANÁLISE CONCLUÍDA'
              : abertura.tipo === 'futuro'
                ? 'SEU PRÓXIMO MÊS COMEÇA AQUI'
                : 'SEU MÊS, EM DETALHES'}
        </p>
        <h2>
          {abertura.tipo === 'comparacao'
            ? 'Veja o que mudou'
            : abertura.tipo === 'analise'
              ? 'Seu relatório está pronto'
              : inicialMaiuscula(
                  formatarCompetencia(abertura.competencia) ?? abertura.competencia
                )}
        </h2>
        <p className="transicao-mes__status" role="status">
          {abertura.fase === 'revelando'
            ? 'Tudo pronto. Vamos lá.'
            : abertura.tipo === 'comparacao'
              ? 'Preparando a comparação…'
              : abertura.tipo === 'analise'
                ? 'Vamos descobrir para onde foi o dinheiro.'
                : abertura.tipo === 'futuro'
                  ? 'Criando sua cópia para planejar…'
                  : 'Abrindo seu relatório…'}
        </p>
        <div className="transicao-mes__trilho" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>,
    document.body
  );
}
