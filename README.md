<p align="center">
  <img src="public/og.png" width="600" alt="Spybank">
</p>

<p align="center">
  <b>Find out where your credit card money goes, in seconds.</b><br>
  No bank connection, no account required.
</p>

<p align="center">
  <a href="https://spybank.pages.dev">spybank.pages.dev</a>
</p>

---

Upload the PDF of your credit card statement and get a visual report: spending by category, every transaction sorted, and the installments still running. Export it to PDF or Excel. Sign in with Google only if you want to keep history and plan ahead.

> Spybank is a working name. The repository was created as _Fatura Clara_ ("clear statement" in Portuguese).

## Features

**Without an account**

- Reads statements from **Nubank, Itaú, C6 Bank and Mercado Pago** (PDF, plus CSV for Nubank and C6)
- Categorizes every transaction into 12 categories, including messy descriptions such as `MP *MERCADOLIVRE` or `EC *IFOOD`
- Detects installments (`03/10`) and separates them from one-off purchases
- Report with donut and bar charts, per-bank breakdown and editable categories
- Export to PDF (print stylesheet) and Excel

**With a Google account (optional)**

- Saved history of statements and month-over-month and year-over-year comparison
- Fixed expenses and monthly payment tracking
- Budget per category, with alerts and the average of the previous 3 months
- Annual view, monthly summary and a forward view of upcoming installments
- Split a charge with someone and track what they paid back
- Export all your data or delete your account at any time (LGPD)

## Privacy by design

- **The PDF never leaves the browser.** Text is extracted locally with pdf.js.
- **Personal data is stripped on the client** (cardholder name, card number, CPF) before anything is sent.
- **Only unknown merchants reach the AI.** A built-in dictionary of common Brazilian stores categorizes the rest locally, which also cuts cost.
- **Nothing is stored unless you sign in and click Save**, and even then only the cleaned transactions, never the file.
- **No content logs.** The statement text is never logged.

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|pdf.js| X[Text extraction<br/>+ PII removal]
    X --> M[Merchant dictionary]
    M -->|unknown merchants only<br/>+ Turnstile token| F[Cloudflare Pages Function]
    F -->|responseSchema| G[Gemini Flash-Lite]
    G --> F
    F -->|JSON validated with Zod| U
    U -.->|optional, signed in| A[Better Auth<br/>Google login]
    A -.-> D[(Cloudflare D1)]
```

## Security

AI endpoints are an easy target for cost abuse and prompt injection, so security is a first-class requirement here:

- **Cost:** Cloudflare Turnstile verified on the server, input caps (characters and number of transactions) and an output token cap on every model call
- **Prompt injection:** the model can only answer in the format set by `responseSchema`, and the result is validated with Zod before rendering
- **XSS:** no `dangerouslySetInnerHTML` with statement data or model output
- **Excel formula injection:** cells starting with `=`, `+`, `-` or `@` are neutralized on export
- **Endpoint:** CORS locked to the site's origin, the API key only on the server, strict security headers

Details in [`SECURITY.md`](SECURITY.md).

## Stack

| Layer         | Choice                                                         |
| ------------- | -------------------------------------------------------------- |
| Front end     | React 19, TypeScript, Vite, Material UI                        |
| PDF and Excel | pdf.js and SheetJS, both in the browser                        |
| Back end      | Cloudflare Pages Functions                                     |
| Database      | Cloudflare D1 (SQLite), 11 SQL migrations                      |
| Auth          | Better Auth with Google sign-in                                |
| AI            | Google Gemini Flash-Lite with structured output                |
| Validation    | Zod                                                            |
| Quality       | Node test runner (31 test files), oxlint, Prettier, TypeScript |

## Running locally

Requirements: Node.js 22+.

```bash
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

Server secrets (`GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, Google OAuth) go in `.dev.vars`, which is ignored by Git. See [`.env.example`](.env.example).

```bash
npm run verificar           # typecheck + lint + tests + build
npm test
```

## Documentation

- [`skill.md`](skill.md): full product specification (in Portuguese)
- [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md): development notes (in Portuguese)
- [`SECURITY.md`](SECURITY.md): security posture and spending caps
- [`DEPLOY.md`](DEPLOY.md): deploying to Cloudflare Pages
