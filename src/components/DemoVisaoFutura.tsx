import { useState } from 'react';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

/** Exemplo ilustrativo em CSS, sem tocar nos dados nem fazer requisições. */
export function DemoVisaoFutura() {
  const [repeticao, setRepeticao] = useState(0);
  const [mostrar, setMostrar] = useState(true);
  return (
    <Box>
      {mostrar && (
        <div
          key={repeticao}
          className="futuro-demo"
          role="img"
          aria-label="Demonstração: retirar uma assinatura de 60 reais e reduzir o mercado de 800 para 650 reais gera economia de 210 reais."
        >
          <div className="futuro-demo__cabecalho">
            <span>SEU PRÓXIMO MÊS</span>
            <span>Exemplo</span>
          </div>
          <div className="futuro-demo__linha futuro-demo__assinatura">
            <span>Assinatura</span>
            <strong>R$ 60</strong>
            <span className="futuro-demo__acao">Retirar</span>
          </div>
          <div className="futuro-demo__linha">
            <span>Mercado</span>
            <strong className="futuro-demo__valor">
              <span>R$ 800</span>
              <span>R$ 650</span>
            </strong>
            <span className="futuro-demo__editar">Editar</span>
          </div>
          <div className="futuro-demo__cursor" aria-hidden="true">
            <svg width="26" height="32" viewBox="0 0 26 32">
              <path
                d="M3 2v23l6-6 5 10 5-3-5-9h9Z"
                fill="#26303a"
                stroke="white"
                strokeWidth="2"
              />
            </svg>
          </div>
          <div className="futuro-demo__resultado">
            <span>Economia estimada</span>
            <strong>
              <span>R$ 0</span>
              <span>R$ 60</span>
              <span>R$ 210</span>
            </strong>
          </div>
          <p className="futuro-demo__legenda">
            <span>1. Retire o que não vai se repetir.</span>
            <span>2. Ajuste o valor de outros gastos.</span>
            <span>3. Veja sua economia aumentar.</span>
          </p>
        </div>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mt: 1 }}>
        <Button
          size="small"
          startIcon={<PlayArrowOutlinedIcon />}
          onClick={() => {
            setMostrar(true);
            setRepeticao((n) => n + 1);
          }}
        >
          Rever demonstração
        </Button>
        {mostrar && (
          <Button size="small" onClick={() => setMostrar(false)}>
            Pular demonstração
          </Button>
        )}
      </Box>
      {!mostrar && (
        <Typography
          variant="body2"
          sx={{ textAlign: 'center', mt: 2, color: 'text.secondary' }}
        >
          Retire gastos, ajuste valores e acompanhe a economia em tempo real.
        </Typography>
      )}
    </Box>
  );
}
