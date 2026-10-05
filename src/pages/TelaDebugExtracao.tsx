import RestartAltIcon from '@mui/icons-material/RestartAlt';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import { formatarBrl } from '../lib/formato';
import type { AnaliseDaFatura } from '../lib/analisarFatura';
import type { TransacaoExtraida } from '../lib/nubank';

/**
 * Tela de depuração da Fase 2. Mostra o que o parser conseguiu extrair e, ao
 * lado, o texto cru do PDF — é o texto cru que permite ajustar as regras quando
 * uma fatura real não bate com o esperado.
 *
 * Some na Fase 4, quando o relatório de verdade assume o lugar dela.
 */
export function TelaDebugExtracao({
  analise,
  onRecomecar,
}: {
  analise: AnaliseDaFatura;
  onRecomecar: () => void;
}) {
  const [aba, setAba] = useState(0);
  const { extracao, linhasLimpas, linhasBrutas, piiRemovida } = analise;

  const totalGasto = extracao.transacoes.reduce((soma, t) => soma + t.valor, 0);
  const comParcela = extracao.transacoes.filter((t) => t.parcelamento);
  const removidos = Object.entries(piiRemovida);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Alert severity="warning">
          Tela de depuração da Fase 2 — mostra a extração crua, sem categorização. O
          relatório de verdade chega na Fase 4.
        </Alert>

        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
          >
            <Chip
              color={extracao.pareceFatura ? 'success' : 'warning'}
              label={extracao.banco ?? (extracao.pareceFatura ? 'Fatura reconhecida' : 'Emissor não confirmado')}
            />
            <Chip label={`${extracao.transacoes.length} gastos`} />
            <Chip label={`total ${formatarBrl(totalGasto)}`} />
            <Chip label={`${extracao.creditos.length} créditos`} />
            <Chip label={`${comParcela.length} parcelados`} />
            <Chip label={`competência ${extracao.competencia ?? '—'}`} />
            <Chip
              color={extracao.linhasIgnoradas.length > 0 ? 'warning' : 'default'}
              label={`${extracao.linhasIgnoradas.length} linhas ignoradas`}
            />
          </Stack>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            PII removida:{' '}
            {removidos.length === 0
              ? 'nada encontrado'
              : removidos.map(([nome, n]) => `${nome} (${n})`).join(', ')}
          </Typography>
        </Paper>

        <Box>
          <Tabs
            value={aba}
            onChange={(_, novo: number) => setAba(novo)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label={`Gastos (${extracao.transacoes.length})`} />
            <Tab label={`Créditos (${extracao.creditos.length})`} />
            <Tab label={`Ignoradas (${extracao.linhasIgnoradas.length})`} />
            <Tab label={`Texto limpo (${linhasLimpas.length})`} />
            <Tab label={`Texto cru (${linhasBrutas.length})`} />
          </Tabs>

          <Paper sx={{ mt: 2, p: aba >= 2 ? 2 : 0, overflow: 'hidden' }}>
            {aba === 0 && <TabelaDeTransacoes itens={extracao.transacoes} />}
            {aba === 1 && <TabelaDeTransacoes itens={extracao.creditos} />}
            {aba === 2 && <ListaDeLinhas linhas={extracao.linhasIgnoradas} />}
            {aba === 3 && <ListaDeLinhas linhas={linhasLimpas.map((l) => l.texto)} />}
            {aba === 4 && <ListaDeLinhas linhas={linhasBrutas.map((l) => l.texto)} />}
          </Paper>
        </Box>

        <Box>
          <Button startIcon={<RestartAltIcon />} onClick={onRecomecar}>
            Analisar outra fatura
          </Button>
        </Box>
      </Stack>
    </Container>
  );
}

function TabelaDeTransacoes({ itens }: { itens: TransacaoExtraida[] }) {
  if (itens.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>
        Nada aqui.
      </Typography>
    );
  }

  return (
    <TableContainer sx={{ maxHeight: 520 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>Data</TableCell>
            <TableCell>Descrição</TableCell>
            <TableCell>Parcela</TableCell>
            <TableCell align="right">Valor</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {itens.map((item, indice) => (
            <TableRow key={`${item.linhaOriginal}-${indice}`} hover>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {item.dia && item.mes
                  ? `${String(item.dia).padStart(2, '0')}/${String(item.mes).padStart(2, '0')}`
                  : '—'}
              </TableCell>
              <TableCell>{item.descricao}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {item.parcelamento
                  ? `${item.parcelamento.parcelaAtual}/${item.parcelamento.parcelaTotal}`
                  : '—'}
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {formatarBrl(item.valor)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function ListaDeLinhas({ linhas }: { linhas: string[] }) {
  if (linhas.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        Nada aqui.
      </Typography>
    );
  }

  return (
    <Box
      component="pre"
      sx={{
        m: 0,
        maxHeight: 520,
        overflow: 'auto',
        fontSize: 12,
        lineHeight: 1.6,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      {linhas
        .map((linha, indice) => `${String(indice + 1).padStart(4, ' ')}  ${linha}`)
        .join('\n')}
    </Box>
  );
}
