# Segurança — Fatura Clara

Segurança aqui é requisito de primeira classe (seção 11 da especificação). A maior
ameaça não é roubo de dado — é **custo**: cada análise vira uma chamada paga ao Gemini,
então o alvo número um é impedir que o endpoint seja abusado. Este documento reúne o que
já está no código e o que precisa ser configurado no deploy (Fase 10).

## Camadas contra custo elevado

| Camada                                                                                                                    | Onde                                                                                                                  | Estado                  |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Cloudflare Turnstile** — nenhuma chamada ao Gemini sem token válido                                                     | Cliente (`src/lib/turnstile.ts`) + servidor (`functions/_turnstile.ts`), verificado em `functions/api/categorizar.ts` | ✅ no código            |
| **Caps de entrada** — rejeita payload grande antes de gastar (`MAX_TRANSACOES`, `MAX_CHARS_ENTRADA`, 160 chars/descrição) | `functions/_categorizacao.ts` → `413`                                                                                 | ✅ no código            |
| **`maxOutputTokens` fixo** na chamada ao LLM (o output é o lado caro)                                                     | `functions/_categorizacao.ts`                                                                                         | ✅ no código            |
| **Rate limit por IP e global**                                                                                            | Cloudflare WAF (painel)                                                                                               | ⚙️ configurar no deploy |
| **Pré-filtro por dicionário** — lojas conhecidas nem chegam ao LLM                                                        | `src/lib/merchants.ts`                                                                                                | ✅ no código            |
| **Teto de gasto rígido na conta do Gemini** (disjuntor final)                                                             | Google AI Studio / Cloud                                                                                              | ⚙️ configurar no deploy |
| **Circuit breaker diário** — corta ao atingir um teto de chamadas/dia                                                     | precisa de estado no servidor (KV/Durable Object)                                                                     | ⏳ opcional, não feito  |

## Contra ataques

- **Prompt injection:** a saída do modelo é presa ao enum de categorias via `responseSchema`
  e **revalidada com Zod** no cliente antes de renderizar (`src/lib/schema.ts`). O modelo
  nunca controla a estrutura; o pior que uma descrição maliciosa consegue é uma categoria
  errada.
- **XSS:** nada de `dangerouslySetInnerHTML` com dado de fatura ou saída de LLM — só o
  escape padrão do React.
- **Injeção de fórmula no Excel:** `sanitizarCelula` prefixa com apóstrofo toda célula de
  texto que comece com `=`, `+`, `-`, `@`, tab ou CR (`src/lib/exportarExcel.ts`).
- **Upload:** só `application/pdf`/`.pdf`, máx. 10 MB no cliente; o `pdf.js` roda com
  `disableAutoFetch`/`disableFontFace` e o servidor nunca toca o arquivo.
- **Endpoint:** CORS travado na própria origem (`ALLOWED_ORIGIN`); só `POST`; a chave do
  Gemini vive só no servidor; `Cache-Control: no-store` nas respostas.
- **Login e dados guardados (opcional):** login só com Google (sem senha para guardar); sessão em
  cookie `HttpOnly`/`Secure`/`SameSite=Lax`. Toda rota que lê ou grava dados filtra por
  `userId` **da sessão**, nunca do corpo. Rotas que alteram dados exigem `Origin` igual a
  `BETTER_AUTH_URL` (defesa contra CSRF). Entradas validadas com Zod, valores em centavos.
  "Excluir minha conta" apaga todas as tabelas do usuário em uma transação.

## Privacidade que é segurança

- **Sem logs do corpo.** O Worker só registra o _tipo_ da falha, nunca o conteúdo da
  fatura (`console.error('falha ao categorizar:', erro.name)`).
- **Só descrições trafegam.** Valores, datas e parcelas ficam no navegador.
- **Remoção de PII no cliente** antes de enviar (`src/lib/pii.ts`): CPF, cartão, e-mail,
  nome do titular.
- **Dados guardados só sob pedido.** Sem login, nada é gravado. Com login, só o que a pessoa
  manda salvar: transações já sem PII e despesas fixas. Nunca o PDF/CSV.
- **Turnstile é a exceção honesta:** ele carrega um script da Cloudflare e envia um token
  anti-abuso — ou seja, _há_ uma requisição a terceiro. Não é conteúdo da fatura, mas a
  página de privacidade menciona isso para não prometer o que não cumpre.

## O que configurar no deploy (Fase 10)

### 1. Turnstile

1. No painel da Cloudflare → Turnstile → criar um widget (modo **Managed**, invisível).
2. Copiar a **site key** para `VITE_TURNSTILE_SITE_KEY` (variável pública do build).
3. Copiar a **secret key** para `TURNSTILE_SECRET_KEY` (variável de ambiente do Worker,
   nunca pública).

> Em desenvolvimento usamos as **chaves de teste** da Cloudflare (a site key
> `1x00000000000000000000AA` e a secret `1x0000000000000000000000000000000AA`, que sempre
> passam). Para testar a rejeição, troque a secret pela de sempre-falha
> `2x0000000000000000000000000000000AA`.

### 2. Rate limit (Cloudflare WAF)

No painel → Security → WAF → Rate limiting rules, criar (valores iniciais sugeridos):

- **Por IP:** caminho `/api/categorizar`, método `POST` → máx. ~10 requisições / 10 min
  por IP, ação _Block_ (ou _Managed Challenge_).
- **Global:** um teto agregado no mesmo caminho para conter picos anômalos.

- **Login:** caminho começa com `/api/auth/`, todos os métodos → máx. ~20 requisições / 10 min
  por IP. O limite interno do Better Auth não vale em serverless (cada requisição pode cair em
  uma instância nova), então a proteção real é esta regra.

Ajustar os números com o tráfego real. Esta é a camada de rede, complementar ao Turnstile.

### 3. Teto de gasto do Gemini (disjuntor final)

No Google AI Studio / Google Cloud, na conta que emitiu a `GEMINI_API_KEY`:

1. Definir um **orçamento mensal rígido** com alertas (ex.: alerta em 50%/90%, corte em
   100%).
2. Confirmar o modo de **retenção zero / sem uso para treino** dos dados enviados.
3. Manter o modelo mais barato (`gemini-flash-lite-latest`, ou o que estiver em
   `GEMINI_MODEL`).

### 4. Variáveis de ambiente de produção

Servidor (Cloudflare Pages → Settings → Variables and Secrets): `GEMINI_API_KEY`,
`TURNSTILE_SECRET_KEY`, `ALLOWED_ORIGIN` (a origem final, ex.: `https://faturaclara.pages.dev`),
`MAX_TRANSACOES`, `MAX_CHARS_ENTRADA`, opcionalmente `GEMINI_MODEL`, e as do login:
`BETTER_AUTH_SECRET` (**um segredo novo para produção, nunca o do `.dev.vars`**),
`BETTER_AUTH_URL` (a mesma origem de `ALLOWED_ORIGIN`), `GOOGLE_CLIENT_ID` e
`GOOGLE_CLIENT_SECRET`. Cliente (build): `VITE_TURNSTILE_SITE_KEY`, `VITE_SITE_URL`.

> **CSP:** já está em `public/_headers` e libera o Turnstile (`script-src`/`frame-src`). Foi
> conferida com o build de produção: leitura de PDF, relatório e páginas estáticas sem
> violações. Se adicionar um serviço novo (analytics, anúncios), libere o domínio dele ali.
