import { writeFileSync } from 'node:fs';

/**
 * Gera um PDF mínimo, escrito à mão, com texto posicionado em coordenadas —
 * imitando o layout de duas colunas de uma fatura (descrição à esquerda, valor
 * à direita). Serve para exercitar a remontagem de linhas do pdf.js sem
 * precisar de uma fatura real nem de uma biblioteca extra.
 *
 * Só ASCII: a fonte Helvetica padrão usa Latin-1 e acento complicaria à toa.
 */

// [x, y, texto] — y cresce para cima, como no PDF.
const TEXTOS = [
  [50, 800, 'Nubank | Nu Pagamentos S.A.'],
  [50, 780, 'Fatura de julho de 2026'],
  [50, 760, 'Titular: FULANO DE TAL DA SILVA'],
  [50, 745, 'CPF: 123.456.789-00'],
  [50, 730, 'Cartao final 1234 5678 9012 3456'],
  [50, 700, 'Total a pagar R$ 1.234,56'],
  [50, 680, 'Vencimento 10 JUL 2026'],

  [50, 640, 'TRANSACOES'],

  // Cada transação: data e descrição à esquerda, valor alinhado à direita.
  [50, 610, '14 JUN'],
  [110, 610, 'IFOOD *IFOOD'],
  [480, 610, 'R$ 45,90'],

  [50, 590, '14 JUN'],
  [110, 590, 'UBER *TRIP'],
  [480, 590, 'R$ 23,40'],

  [50, 570, '15 JUN'],
  [110, 570, 'MP *MERCADOLIVRE'],
  [480, 570, 'R$ 189,00'],

  [50, 550, '16 JUN'],
  [110, 550, 'DROGARIA SAO PAULO'],
  [480, 550, 'R$ 32,50'],

  [50, 530, '20 JUN'],
  [110, 530, 'MAGAZINE LUIZA - Parcela 3 de 10'],
  [480, 530, 'R$ 150,00'],

  [50, 510, '22 JUN'],
  [110, 510, 'NETSHOES 2/6'],
  [480, 510, 'R$ 79,90'],

  [50, 490, '25 JUN'],
  [110, 490, 'SUPERMERCADO ABC'],
  [480, 490, 'R$ 412,35'],

  [50, 470, '01 JUL'],
  [110, 470, 'Pagamento recebido'],
  [480, 470, 'R$ 800,00'],

  [50, 440, 'Limite disponivel R$ 3.000,00'],
];

function escapar(texto) {
  return texto.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

const fluxo = TEXTOS.map(
  ([x, y, texto]) => `BT /F1 10 Tf ${x} ${y} Td (${escapar(texto)}) Tj ET`
).join('\n');

const objetos = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R ' +
    '/Resources << /Font << /F1 5 0 R >> >> >>',
  `<< /Length ${Buffer.byteLength(fluxo, 'latin1')} >>\nstream\n${fluxo}\nendstream`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
];

let pdf = '%PDF-1.4\n';
const posicoes = [];

objetos.forEach((corpo, indice) => {
  posicoes.push(Buffer.byteLength(pdf, 'latin1'));
  pdf += `${indice + 1} 0 obj\n${corpo}\nendobj\n`;
});

const inicioXref = Buffer.byteLength(pdf, 'latin1');

pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
for (const posicao of posicoes) {
  pdf += `${String(posicao).padStart(10, '0')} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\n`;
pdf += `startxref\n${inicioXref}\n%%EOF\n`;

const destino = new URL('./fatura-sintetica.pdf', import.meta.url);
writeFileSync(destino, Buffer.from(pdf, 'latin1'));
console.log('PDF gerado:', destino.pathname);
console.log('tamanho:', Buffer.byteLength(pdf, 'latin1'), 'bytes');
