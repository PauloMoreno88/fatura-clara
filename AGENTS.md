# Fatura Clara — contexto do projeto

App web que analisa faturas de cartão de crédito em PDF e mostra para onde o dinheiro foi. O usuário sobe o PDF, o app lê, categoriza e exibe um relatório. Sem cadastro, sem login, sem guardar nada.

**Bancos suportados (v1):** Nubank (PDF + CSV), C6 Bank (PDF + CSV), Itaú Pão de Açúcar (PDF), Mercado Pago (PDF).

**Multi-arquivo:** o usuário pode subir várias faturas de uma vez. O relatório final soma os valores de todos os arquivos reconhecidos. Arquivos não reconhecidos são listados com aviso para o usuário adicionar os valores manualmente.

---

## Stack

- **Frontend:** React 19, MUI v9, TypeScript, Vite (Rolldown), Recharts
- **Backend:** Cloudflare Pages Functions (TypeScript, serverless)
- **LLM:** Google Gemini — modelo `gemini-flash-lite-latest` (alias `-latest`, nunca pinar versão específica)
- **Segurança:** Cloudflare Turnstile (anti-abuse), CORS por origem exata, rate limit via WAF
- **Validação:** Zod (resposta do endpoint), `responseSchema` do Gemini
- **Testes:** `node --test` com arquivos em `testes/*.test.mjs`
- **Lint:** oxlint; formatação: prettier

## Pipeline (ponta a ponta)

```
1. Navegador: filtrarArquivos — aceita PDF e CSV, rejeita outros formatos
2. Navegador: analisarFatura (por arquivo) — PDF→extrairLinhasDoPdf ou CSV→texto
3. Navegador: removerPiiDasLinhas — remove CPF, CNPJ, cartão, e-mail, conta
4. Navegador: extrairDoPdf / extrairDoCsv (bancos/index.ts) — tenta cada parser; retorna null se não reconhecer
5. Navegador: merchants.ts — categoriza lojas conhecidas localmente (sem LLM)
6. Servidor:  POST /api/categorizar — só as descrições desconhecidas → Gemini
7. Navegador: montarRelatorio → mesclarRelatorios — junta todas as faturas em um único relatório
8. Navegador: TelaRelatorio — edições em memória (recategorizar, renda, gasto manual)
```

## Arquivos principais

| Arquivo | Responsabilidade |
|---|---|
| `src/types/index.ts` | Tipos centrais: `Transacao`, `Relatorio`, `Ganho`, `CATEGORIAS` (12 fixas) |
| `src/lib/gerarRelatorio.ts` | Orquestra o pipeline completo (aceita `File[]`) |
| `src/lib/analisarFatura.ts` | Etapas no navegador (PDF ou CSV → extração por arquivo) |
| `src/lib/arquivo.ts` | `filtrarArquivos` — separa válidos (PDF/CSV) de rejeitados |
| `src/lib/bancos/index.ts` | Dispatcher: `extrairDoPdf`, `extrairDoCsv`, `BANCOS_SUPORTADOS` |
| `src/lib/bancos/tipos.ts` | Interfaces compartilhadas: `ParserPdf`, `ParserCsv`, `ResultadoExtracao` |
| `src/lib/bancos/nubank.ts` | Wrapper do parser Nubank (PDF) |
| `src/lib/bancos/nubank-csv.ts` | Parser Nubank CSV |
| `src/lib/bancos/c6bank.ts` | Parser C6 Bank PDF |
| `src/lib/bancos/c6bank-csv.ts` | Parser C6 Bank CSV |
| `src/lib/bancos/itau.ts` | Parser Itaú Pão de Açúcar PDF |
| `src/lib/bancos/mercadopago.ts` | Parser Mercado Pago PDF |
| `src/lib/nubank.ts` | Parser Nubank legado (mantido; re-exporta tipos de `bancos/tipos.ts`) |
| `src/lib/pii.ts` | Remoção de PII antes de qualquer envio |
| `src/lib/merchants.ts` | Dicionário estático de lojas por categoria |
| `src/lib/api.ts` | Cliente do endpoint `/api/categorizar` |
| `src/lib/relatorio.ts` | Monta `Relatorio` + `mesclarRelatorios` (une múltiplas faturas) |
| `src/lib/agregados.ts` | Cálculos derivados para a tela (totais, por categoria, parcelas) |
| `src/lib/editarRelatorio.ts` | Funções puras de edição (recategorizar, renda, gasto manual) |
| `src/lib/exportarExcel.ts` | Exportação XLSX via SheetJS (lazy) |
| `functions/api/categorizar.ts` | Cloudflare Pages Function — rota POST |
| `functions/_categorizacao.ts` | Lógica pura de categorização (validação, prompt, reconciliação) |
| `functions/_turnstile.ts` | Verificação do token Turnstile |

## Adicionando suporte a um novo banco

1. Criar `src/lib/bancos/<nome>.ts` implementando `ParserPdf` ou `ParserCsv` (de `./tipos`).
2. Retornar `null` se o arquivo não parecer daquele banco (verificar marcadores nas primeiras linhas).
3. Registrar o parser em `src/lib/bancos/index.ts` nos arrays `parsersPdf`/`parsersCsv`.
4. Adicionar a entrada em `BANCOS_SUPORTADOS` (nome + formatos).
5. Colocar uma fatura de exemplo em `faturasPadrao/` (ignorada pelo git via `.gitignore`).

## Decisões de design — não quebre sem motivo

**Sem persistência.** Nada vai para localStorage, servidor ou banco. Recarregar a página descarta tudo — é intencional. A única página com URL própria é `/privacidade.html` (conteúdo estático).

**Só descrições viajam ao servidor.** Valores, datas e parcelas ficam no navegador. A chamada ao Gemini envia apenas `string[]` de descrições.

**Navegação é máquina de estados**, não React Router. `Etapa` em `App.tsx`: `inicial → processando → relatorio | debug | erro`.

**Merchant dictionary primeiro.** `merchants.ts` categoriza lojas conhecidas no cliente. O LLM só vê o que sobrar — se nada sobrar, o endpoint nem é chamado.

**O modelo nunca controla a estrutura.** `responseSchema` do Gemini + `reconciliar()` no servidor garantem que a resposta é sempre `Categoria[]` válida, independente do que o modelo produzir.

**Turnstile antes de qualquer gasto.** O token é verificado *antes* de chamar o Gemini. Sem token válido → 403, sem chamada ao LLM.

**Injeção de fórmula no Excel.** `sanitizarCelula()` em `exportarExcel.ts` prefixa com `'` qualquer célula que começaria com `=`, `+`, `-`, `@` etc.

## Categorias fixas (12)

`Alimentação`, `Mercado`, `Transporte`, `Saúde`, `Lazer`, `Assinaturas`, `Casa/Moradia`, `Educação`, `Vestuário`, `Compras/Varejo`, `Serviços`, `Outros`.

Definidas em `src/types/index.ts` como `const CATEGORIAS`. Qualquer categoria nova exige mudar este array — o Zod schema e o `responseSchema` do Gemini derivam dele.

## MUI v9

- Props de sistema (`color`, `display`, `mt` etc.) **só dentro de `sx`** — não como prop direta no componente.
- Ícones precisam do sufixo de variante explícito: `AddCircleOutlineIcon` → import de `@mui/icons-material/AddCircleOutlined`.

## Gemini

- Modelo: `gemini-flash-lite-latest` (alias `-latest`). Pode ser sobrescrito pela env `GEMINI_MODEL`.
- **Não enviar `thinkingConfig`** — modelos flash-lite recentes rejeitam `thinkingBudget: 0` com 400.
- Temperatura 0 (classificação não quer criatividade).
- `maxOutputTokens` calculado dinamicamente por `calcularTetoDeSaida()`.

## Variáveis de ambiente

| Variável | Onde é usada |
|---|---|
| `GEMINI_API_KEY` | Worker (runtime) |
| `TURNSTILE_SECRET_KEY` | Worker (runtime) |
| `ALLOWED_ORIGIN` | Worker — trava CORS na origem exata |
| `MAX_TRANSACOES` | Worker — limite de descrições por requisição (padrão 300) |
| `MAX_CHARS_ENTRADA` | Worker — limite de caracteres total (padrão 40 000) |
| `GEMINI_MODEL` | Worker — opcional, sobrescreve o modelo padrão |
| `VITE_TURNSTILE_SITE_KEY` | Build-time (front) |
| `VITE_CF_ANALYTICS_TOKEN` | Build-time (front, opcional) |
| `VITE_MOCK_LLM=1` | Dev only — usa `mockLlm.ts` em vez do endpoint real |

## Desenvolvimento local

```bash
npm run dev          # Vite na :5173
npx wrangler pages dev dist --port 8788   # Worker na :8788 (precisa do build)
npm test             # testes unitários
npm run typecheck    # tsc sem emitir
npm run lint         # oxlint
```

O cliente em DEV aponta para `localhost:8788`. Com `VITE_MOCK_LLM=1` no `.env.local`, o endpoint é bypassado e `mockLlm.ts` responde.

## Deploy

Cloudflare Pages. Build: `npm run build` → `dist/`. Functions em `functions/`. Ver `DEPLOY.md` para o passo a passo completo.
