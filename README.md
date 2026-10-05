# Fatura Clara

> Descubra para onde vai seu dinheiro em segundos, sem conectar seu banco e sem precisar de conta.

A pessoa sobe o PDF da fatura do cartão e recebe um relatório visual mostrando para onde
o dinheiro foi: principais categorias, listagem ordenada e parcelamentos em aberto.
Dá para exportar em PDF e Excel.

A especificação completa do produto está em [`skill.md`](./skill.md) — é a fonte única de
verdade. Leia antes de mexer no código.

---

## Princípios inegociáveis

1. **Analisar não exige conta** — o login (Google) é opcional e só serve para quem quer histórico.
2. **Persistência só sob pedido** — nada é gravado a menos que a pessoa entre e clique em "Salvar". Nunca guardamos o PDF/CSV, só as transações já sem PII.
3. **Sem logs de conteúdo** — o texto da fatura nunca é registrado.
4. **Extração no cliente** — o PDF bruto não sai do navegador da pessoa.
5. **Responsivo de verdade** — celular, tablet e notebook.

---

## Stack

| Camada    | Escolha                                                      |
| --------- | ------------------------------------------------------------ |
| Build     | Vite + React + TypeScript                                    |
| UI        | Material UI (MUI) + Emotion                                  |
| Gráficos  | Recharts _(a partir da Fase 4)_                              |
| PDF       | `pdfjs-dist`, no navegador _(Fase 2)_                        |
| Excel     | `xlsx` (SheetJS), no navegador _(Fase 6 — ver nota abaixo)_  |
| Backend   | Cloudflare Pages Function _(Fase 3)_                         |
| LLM       | Google Gemini 2.5 Flash-Lite com `responseSchema` _(Fase 3)_ |
| Qualidade | oxlint + Prettier                                            |

Nenhuma dependência é instalada sem aprovação prévia.

### Exportação (Fase 6)

- **PDF:** a própria página impressa via `window.print()`, com CSS de impressão em
  `src/print.css` — expande os acordeões fechados, preserva as cores de destaque e evita
  cortes entre páginas. Não há biblioteca de PDF.
- **Excel:** gerado com SheetJS no navegador (`src/lib/exportarExcel.ts`). Colunas:
  descrição, categoria, valor, data, parcela. Toda célula de texto passa por
  `sanitizarCelula`, que prefixa com apóstrofo qualquer valor começando com `=`, `+`,
  `-`, `@`, tab ou CR — neutraliza injeção de fórmula (seção 11). O SheetJS é carregado
  sob demanda (só no clique de exportar), então não pesa no chunk do relatório.

> **Nota de segurança — SheetJS via CDN, não npm.** O `xlsx` publicado no npm está parado
> na `0.18.5`, com duas CVEs de severidade alta (prototype pollution e ReDoS, ambas de
> _parsing_). O SheetJS distribui as versões corrigidas apenas pelo próprio CDN. Por isso
> a instalação é:
>
> ```bash
> npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
> ```
>
> Só geramos planilhas (nunca lemos arquivos com o SheetJS), então as CVEs de parsing não
> nos afetariam mesmo na versão antiga — mas a versão mantida evita alarme de auditoria e
> mantém o `npm audit` limpo. Na mesma passada, `pdfjs-dist` foi atualizado para `6.2.108`
> (corrige GHSA-hq66-cqwq-w95j — execução de JS ao abrir PDF malicioso), relevante porque
> abrimos PDFs de terceiros.

---

## Rodando localmente

```bash
npm install
npm run dev
```

Outros comandos:

```bash
npm test              # testes do pipeline de extração
npm run build         # typecheck + build de produção
npm run typecheck     # só o TypeScript
npm run lint          # oxlint
npm run format        # Prettier em tudo
```

### Testes

Rodam no test runner embutido do Node — sem framework, sem dependência nova.
Ficam em `testes/`, escritos em `.mjs` e importando direto os módulos `.ts` de `src/lib`.

`testes/resolver.mjs` é o que torna isso possível: ele completa as extensões que o
código omite (estilo bundler), redireciona `pdfjs-dist` para o build `legacy` (o padrão
exige APIs de DOM) e resolve os imports `?url` do Vite.

`testes/fixtures/gerar-fatura-sintetica.mjs` escreve um PDF à mão, com data, descrição e
valor em colunas separadas. É esse layout que exercita a remontagem de linhas do pdf.js —
a parte mais frágil da extração. Regenerar o PDF: `node testes/fixtures/gerar-fatura-sintetica.mjs`.

---

## Variáveis de ambiente

Copie `.env.example` para `.env` e preencha o que for do cliente.

- **Cliente (público, prefixo `VITE_`):** `VITE_TURNSTILE_SITE_KEY`
- **Servidor (só no Cloudflare / `.dev.vars`):** `GEMINI_API_KEY`,
  `TURNSTILE_SECRET_KEY`, `ALLOWED_ORIGIN`, `MAX_TRANSACOES`, `MAX_CHARS_ENTRADA`

A chave do Gemini vive **somente** no servidor. Nunca no bundle do cliente.

---

## Estrutura de pastas

```
src/
  components/   componentes reutilizáveis
  pages/        telas (inicial, processando, relatório, erro, privacidade)
  lib/          lógica pura: PDF, parsing, exportação, dicionário de lojas
  theme/        tema MUI
  types/        modelos de dados (nada é persistido)
  constants.ts  marca e limites do produto
functions/      Cloudflare Pages Functions — o endpoint (Fase 3)
```

## O endpoint

`POST /api/categorizar` — Cloudflare Pages Function em `functions/api/categorizar.ts`.

```jsonc
// pedido — o token do Turnstile é obrigatório (verificado antes de gastar)
{ "descricoes": ["IFOOD *IFOOD", "MP *MERCADOLIVRE"], "turnstileToken": "..." }

// resposta — mesma ordem, mesma quantidade
{ "categorias": ["Alimentação", "Compras/Varejo"] }
```

**Só descrições trafegam.** Valores, datas e parcelas nunca saem do navegador: para
classificar "IFOOD \*IFOOD" não é preciso saber que foram R$ 45,90. Menos dado exposto e
menos token gasto.

**Pré-filtro por dicionário (Fase 9).** Antes de chamar o endpoint, `src/lib/merchants.ts`
categoriza no cliente as lojas brasileiras conhecidas (marca normalizada, casada por
inclusão). Só as descrições que ele não reconhece vão ao LLM — e se todas forem
conhecidas, não há chamada ao endpoint nem verificação do Turnstile. É código versionado,
mantido à mão; as correções do usuário na tela não o realimentam.

Erros vêm como `{ "erro": "codigo" }`: `metodo-nao-permitido` (405),
`origem-nao-permitida` / `turnstile-invalido` (403), `json-invalido` / `entrada-vazia`
(400), `entrada-grande-demais` (413), `config-ausente` (500), `llm-indisponivel` (502).

A postura de segurança completa (Turnstile, rate limit, teto de gasto, o que configurar
no deploy) está em [`SECURITY.md`](./SECURITY.md). O passo a passo de deploy no Cloudflare
Pages, com o teste de fumaça, está em [`DEPLOY.md`](./DEPLOY.md).

A lógica pura (validação, montagem do pedido, reconciliação da resposta) fica em
`functions/_categorizacao.ts` — o prefixo `_` faz o Pages ignorar o arquivo como rota, e
permite testá-la sem subir servidor.

### Rodando o endpoint localmente

```bash
npm run build
npx wrangler pages dev dist --port 8788
```

Os segredos locais vêm de `.dev.vars` (gitignorado). Sem uma `GEMINI_API_KEY` de verdade
o endpoint responde `502 llm-indisponivel` — todo o resto do contrato funciona.

### Vendo o relatório sem chave do Gemini (desenvolvimento)

Sem uma `GEMINI_API_KEY`, a categorização não roda. Dois atalhos, ambos só em `dev`:

- **`VITE_MOCK_LLM=1 npm run dev`** — troca a chamada ao endpoint por uma heurística de
  palavras-chave local (`src/lib/mockLlm.ts`). Deixa o fluxo completo
  upload → processando → relatório funcionar. **Não é o categorizador do produto** — é
  mock; o de verdade é o Gemini, no Worker.
- **Botão "carregar relatório de exemplo"** na barra de desenvolvimento (canto superior
  direito) — pula direto para a tela de relatório com dados de exemplo, útil para iterar
  no visual sem subir PDF.

Ambos saem do bundle de produção (`import.meta.env.DEV`).

## Navegação

O fluxo principal (upload → processando → relatório → erro) é uma **máquina de estados**
em `src/App.tsx`, não navegação por URL. Como nada é persistido, um endereço tipo
`/relatorio` seria uma promessa falsa: recarregar a página não teria como trazer os dados
de volta.

A única exceção é a página de privacidade, que é conteúdo estático e precisa ser
indexável. Ela tem URL própria (`/privacidade.html`) como uma segunda entrada do Vite —
ver `build.rollupOptions.input` no `vite.config.ts`.

Em desenvolvimento, um seletor no canto superior direito permite pular entre as telas.
Ele só é montado quando `import.meta.env.DEV` é verdadeiro, então não vai para produção.
