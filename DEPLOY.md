# Publicar o Spybank

Roteiro na ordem em que as coisas dependem umas das outras. **👤** = precisa da sua conta ou
decisão. **✅** = já verificado no código. Custo: R$ 0 no plano gratuito do Cloudflare (o domínio
próprio é opcional). Os nomes dos menus dos painéis mudam de vez em quando; se algum estiver
diferente, procure pelo nome da opção.

A postura de segurança e os tetos de gasto estão em [`SECURITY.md`](./SECURITY.md).

## Estado atual (06/10/2026)

**No ar:** https://spybank.pages.dev (projeto Pages `spybank`, ligado ao GitHub: cada `git push` na
`main` publica sozinho). Banco D1 `spybank` com as migrações aplicadas. Segredos enviados:
`GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, `BETTER_AUTH_SECRET` e `GOOGLE_CLIENT_SECRET`. Variáveis
públicas em `wrangler.toml` (`[vars]`) e `.env.production`.

**Falta:**
- Testar no navegador: login com o Google, categorização de uma fatura real (Turnstile) e as telas
  logadas. O teste automático só cobre o que dispensa login e navegador.
- Apagar o **Worker** `spybank` criado por engano no painel (Workers & Pages), que tenta buildar a cada push.
- Passar o app do Google de "Em teste" para "Em produção" (hoje só entram os e-mails de teste).
- Preencher `EMAIL_CONTATO` (página de privacidade) e, depois, domínio e nome definitivos.
- Sem rate limit do WAF enquanto estiver no `pages.dev` (ver seção 1).

**Como atualizar um segredo:** `npx wrangler pages secret put NOME --project-name spybank` e depois
fazer um novo deploy (segredos só valem para deploys novos).

**Autenticação do `wrangler`:** token de API em `.env` (ignorado pelo Git); segredos de produção em
`.env.producao` (ignorado pelo Git).

## Visão geral

```
1. Endereço                 →  pages.dev por enquanto (decidido)
2. Pré-voo local             →  npm run verificar
3. GitHub                    →  repositório privado
4. Cloudflare                →  login, banco D1, projeto Pages  (aqui você descobre a URL)
5. Segredos e variáveis      →  com a URL final já conhecida
6. Google e Turnstile        →  credenciais de produção
7. Publicar e testar         →  teste de fumaça
8. Domínio próprio e WAF     →  quando você quiser (não é urgente)
9. Depois do lançamento      →  Google "Em produção", backup, analytics
```

## 0. O que já está verificado ✅

- `npm run verificar` passa: typecheck, lint, todos os testes e o build.
- **CSP conferida com o build de produção**, servido com os cabeçalhos reais de
  `public/_headers`: as três páginas e o fluxo completo (enviar PDF → ler → relatório) rodam
  sem violações.
- **O build não vaza nada:** sem URL de desenvolvimento, sem mock do LLM, sem source maps, e
  nenhum dos segredos locais aparece nos arquivos gerados.
- `wrangler.toml` com o banco D1 (`DB`) e `nodejs_compat` (exigida pelo login); migrações
  `0001` a `0003` em `migrations/`; `.node-version` (Node 22) para o build do Pages.
- Logo, ícones e imagem de compartilhamento (`public/og.png`).

## 1. Endereço ✅ (decidido: `pages.dev` por enquanto)

Decisão de 05/10/2026: publicar em **`https://spybank.pages.dev`** e pensar no domínio e no nome
definitivo depois. **Spybank é um nome provisório.** Se o nome `spybank` já existir no Pages, a
Cloudflare acrescenta um sufixo; a URL real só é confirmada no passo 4.

O que isso significa:

- **Pode usar o `pages.dev` por tempo indeterminado.** É gratuito e não expira.
- **Sem o rate limit do WAF**, que só existe em domínio seu na Cloudflare. As outras proteções
  contra custo continuam valendo (Turnstile, tetos de entrada, limite de gasto no Gemini).
- **Sem logo na tela de login do Google** (exige domínio verificado).
- **O nome do projeto no Pages não pode ser trocado depois.** Se você mudar o nome do app, o
  endereço `spybank.pages.dev` continua existindo, e um domínio próprio é _acrescentado_ ao mesmo
  projeto. Nada se perde (ver a seção "Trocar de nome ou de domínio depois").

Daqui em diante, **`URL`** é o endereço final, sem barra no fim (hoje, `https://spybank.pages.dev`).

## 2. Pré-voo local

```bash
npm run verificar        # typecheck + lint + testes + build
```

👤 Preencha o e-mail de contato da LGPD em `src/constants.ts` (`EMAIL_CONTATO`). Enquanto
estiver vazio, a página de privacidade não mostra nenhum canal de contato, e a lei pede um.

## 3. GitHub ✅

**Visão futura (migração 0011):** antes de publicar o código que usa o planejamento,
aplique `npx wrangler d1 migrations apply spybank --remote`. A migração adiciona a tabela
`planejamentoFuturo` (um cenário por conta, com referência imutável e controle de versão).
Ela também é usada pela exportação e exclusão da conta, portanto deve existir antes do deploy.
Para desenvolvimento, use `npx wrangler d1 migrations apply spybank --local`.

O menu **Visão futura** só está disponível com sessão. Sem meses salvos, a tela orienta
a salvar uma fatura. **Iniciar planejamento** cria a cópia do último mês e salva na conta;
edições posteriores são salvas automaticamente. Mudança de referência e restauração da
cópia pedem confirmação antes de substituir o cenário.

Feito: repositório **privado** em https://github.com/PauloMoreno88/fatura-clara, branch `main`.
Antes do primeiro commit foi conferido que `.dev.vars`, `.env.local`, `faturasPadrao/` (faturas
reais), `.wrangler/` e `.claude/settings.local.json` ficam de fora, e uma varredura no conteúdo
dos arquivos não achou nenhum segredo (só a chave de **teste** pública do Turnstile, que está
documentada no `SECURITY.md`).

Para as próximas mudanças: `git add -A`, **`git status`** (confira que nada sensível apareceu),
`git commit` e `git push`. Com o Pages ligado ao repositório, o push publica sozinho.

## 4. 👤 Cloudflare

**4.1 Entrar:** `npx wrangler login` (abre o navegador).

**4.2 Banco D1 ✅ (feito em 06/10/2026):** banco `spybank` criado (região ENAM) e as migrações
`0001` a `0003` aplicadas em produção (`npx wrangler d1 migrations apply spybank --remote`). O
`database_id` já está no `wrangler.toml`. No desenvolvimento local, rode
`npx wrangler d1 migrations apply spybank --local` (o banco local é separado do de produção).

> **Autenticação:** o `wrangler` usa um token de API guardado em `.env` (ignorado pelo Git). O login
> pelo navegador (`wrangler login`) falhou por tempo esgotado neste computador.

**4.3 Projeto Pages:** painel → Workers & Pages → Create → Pages → **Connect to Git** →
escolha o repositório. Configuração do build:

- **Framework preset:** None
- **Build command:** `npm run build`
- **Build output directory:** `dist`

O Node 22 vem do arquivo `.node-version`. O primeiro build vai terminar, mas o login só
funciona depois dos passos 5 e 6.

**4.4 Anote a URL** que o Pages mostrou (`https://spybank.pages.dev`) ou a do domínio próprio (passo 8).

## 5. 👤 Segredos e variáveis

**Segredos** (nunca vão para o Git). Cada comando pede o valor no terminal:

```bash
npx wrangler pages secret put GEMINI_API_KEY      --project-name spybank
npx wrangler pages secret put TURNSTILE_SECRET_KEY --project-name spybank
npx wrangler pages secret put BETTER_AUTH_SECRET  --project-name spybank
npx wrangler pages secret put GOOGLE_CLIENT_SECRET --project-name spybank
```

> **`BETTER_AUTH_SECRET` precisa ser um valor novo, só de produção** (`openssl rand -base64 32`).
> Nunca reutilize o do `.dev.vars`: quem o conhecesse poderia forjar sessões.

**Variáveis não secretas:** descomente o bloco `[vars]` em `wrangler.toml`, preencha com a `URL`
e faça commit:

| Variável | Valor |
| --- | --- |
| `ALLOWED_ORIGIN` | `URL` |
| `BETTER_AUTH_URL` | `URL` (a mesma, exatamente: `https`, sem `www` a mais, sem barra no fim) |
| `GOOGLE_CLIENT_ID` | do passo 6.1 |
| `MAX_TRANSACOES` / `MAX_CHARS_ENTRADA` | `300` / `40000` |

**Variáveis de build** (as que começam com `VITE_`; vão para o navegador, então só valores
públicos). No painel do projeto Pages, em Settings → variáveis de **build**:

| Variável | Valor |
| --- | --- |
| `VITE_TURNSTILE_SITE_KEY` | site key de produção (passo 6.2) |
| `VITE_SITE_URL` | `URL` (usada na imagem de compartilhamento) |
| `VITE_CF_ANALYTICS_TOKEN` | opcional (passo 9) |

> Se o painel disser que as configurações são gerenciadas pelo `wrangler.toml`, é esperado: o que
> está no arquivo (banco e `[vars]`) fica travado no painel, e os segredos continuam pela linha de
> comando acima.

## 6. 👤 Google e Turnstile

**6.1 Login com Google (credencial de produção, separada da de desenvolvimento)**

1. Google Cloud Console → APIs e serviços → Credenciais → Criar ID do cliente OAuth →
   _Aplicativo da Web_.
2. **URIs de redirecionamento autorizados:** `URL/api/auth/callback/google` (exatamente assim).
3. Copie o **ID** para `GOOGLE_CLIENT_ID` (passo 5) e a **chave secreta** para o segredo
   `GOOGLE_CLIENT_SECRET`.
4. Tela de permissão OAuth: nome do app, e-mail de suporte, link da política de privacidade
   (`URL/privacidade.html`). Escopos: só `email`, `profile` e `openid`.
5. Deixe em **Em teste** por enquanto e cadastre os e-mails de quem vai testar. Passe para
   **Em produção** só no passo 9.

**6.2 Turnstile (troque as chaves de teste pelas de produção)**

Painel Cloudflare → Turnstile → criar widget **Managed**, com o **hostname** do site (`spybank.pages.dev`
ou o domínio). A _site key_ vai para `VITE_TURNSTILE_SITE_KEY` e a _secret key_ para o segredo
`TURNSTILE_SECRET_KEY`. As chaves de teste (`1x00000000…`) aprovam qualquer coisa e **não protegem
nada em produção**.

**6.3 Gemini:** na conta da `GEMINI_API_KEY`, configure o **teto de gasto rígido** com alertas e
confirme a retenção zero (ver `SECURITY.md`, seção 3). É o disjuntor final contra custo.

## 7. Publicar e testar

Com tudo acima configurado, um `git push` na branch `main` dispara o deploy. Sem Git:

```bash
npm run build && npx wrangler pages deploy dist --project-name spybank
```

**Teste de fumaça** na URL de produção:

- [ ] A página inicial carrega, com logo, e `/privacidade.html` e `/como-funciona.html` abrem.
- [ ] **Console do navegador sem violações de CSP** (se algo não carregar, ajuste `public/_headers`).
- [ ] Enviar uma fatura real → relatório com os dados certos; exportar **PDF** e **Excel**.
- [ ] Recategorizar, informar renda e adicionar gasto recalculam os números.
- [ ] `POST /api/categorizar` **sem token** e de **origem estranha** → ambos `403`.
- [ ] **Login:** "Entrar com Google" leva ao Google e volta logado, **no painel** (barra lateral). "Sair"
      volta ao site. `GET /api/auth/get-session` sem cookie → `null`.
- [ ] **Histórico:** salvar, listar, abrir e apagar um mês.
- [ ] **Comparação** (com 2 meses salvos) e **Despesas fixas** (criar, encerrar, apagar); o relatório mostra
      a despesa fixa com o selo "fixa" e o interruptor.
- [ ] **LGPD:** "Baixar meus dados" baixa um JSON; "Excluir minha conta" apaga tudo e desloga.
- [ ] Compartilhar o link (WhatsApp ou um validador de pré-visualização) mostra a imagem.
- [ ] A página de privacidade mostra o e-mail de contato.

## 8. 👤 Domínio próprio e WAF (quando quiser; recomendado antes de divulgar para muita gente)

1. Compre o domínio (o Cloudflare Registrar vende a preço de custo e já configura o DNS).
2. Projeto Pages → **Custom domains** → adicione o domínio.
3. **Troque a `URL` em todos os lugares:** `ALLOWED_ORIGIN` e `BETTER_AUTH_URL` (`wrangler.toml`),
   `VITE_SITE_URL` (variável de build), o **redirect do Google** (passo 6.1), o **hostname do Turnstile**
   (passo 6.2). Depois faça um novo deploy.
4. **Rate limit (WAF):** Security → WAF → Rate limiting rules, com os valores do `SECURITY.md`
   (`/api/categorizar` e `/api/auth/`). Só funciona porque o site agora está num domínio seu.
5. Para colocar o **logo na tela do Google**, verifique o domínio no Google Search Console e envie a
   marca para verificação (`public/apple-touch-icon.png` serve como logo quadrado).

## Trocar de nome ou de domínio depois (os dados não se perdem)

Os dados das contas ficam no **banco D1**, que é um recurso separado do site. Trocar o nome do
app, ligar um domínio próprio ou até apagar o projeto do Pages **não mexe no banco**.

| O que você muda | O que acontece com os dados |
| --- | --- |
| **Nome do app** (texto, logo) | Nada. É só código. |
| **Adicionar um domínio próprio** ao projeto | Nada. O `spybank.pages.dev` continua funcionando junto. |
| **Passar a usar o domínio novo como principal** | Os dados continuam, mas cada pessoa precisa **entrar com o Google de novo**: o cookie de sessão é do endereço antigo. Ao entrar, o Google devolve a mesma identidade e ela cai na **mesma conta**, com o histórico intacto. |
| **Apagar o projeto do Pages** | O banco D1 **não** é apagado (é separado). |
| **Apagar o banco D1** ou trocar o `database_id` | **Aí sim os dados somem.** Não faça isso sem um backup. |

Quando trocar o endereço principal, atualize juntos: `ALLOWED_ORIGIN` e `BETTER_AUTH_URL`
(`wrangler.toml`), `VITE_SITE_URL` (variável de build), o **redirect do Google** e o **hostname do
Turnstile**. Faça um backup antes (seção 9).

## 9. Depois do lançamento

- **Google:** passe o app de "Em teste" para **Em produção**. Com os escopos básicos normalmente não
  há verificação demorada. Sem isso, só os e-mails de teste entram.
- **Backup do banco:** `npx wrangler d1 export spybank --remote --output backup.sql`. O D1 também
  tem restauração a um ponto no tempo (Time Travel); confira o período do seu plano.
- **Voltar uma versão ruim:** Pages → Deployments → escolha o deploy anterior → _Rollback_.
- **Previews:** branches que não são a `main` geram endereços de teste onde o **login não funciona**
  (a URL é outra). É esperado; teste login só na produção.
- **Analytics (opcional):** Cloudflare → Web Analytics → adicionar o site → token em
  `VITE_CF_ANALYTICS_TOKEN` → novo deploy.
- **Anúncios:** o espaço é só placeholder. Ao integrar uma rede, prefira opções sem cookie e libere o
  domínio na CSP (`public/_headers`).

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| Google mostra `redirect_uri_mismatch` | A URI cadastrada não é idêntica a `URL/api/auth/callback/google` (`http` x `https`, barra, `www`). |
| Volta do Google sem sessão | `BETTER_AUTH_URL` diferente da origem real do site. |
| `/api/auth/*` responde `500 config-ausente` | Falta algum segredo, variável ou o binding do D1 (`DB`). |
| `no such table: user` | As migrações não foram aplicadas no banco **remoto** (passo 4.2). |
| `403` no `/api/categorizar` com token | Hostname ou chaves do Turnstile erradas, ou `ALLOWED_ORIGIN` diferente da origem. |
| Build falha no Pages | Versão do Node: confira o `.node-version` (22). |
| Algo não carrega e o console fala de CSP | Libere o domínio na diretiva certa em `public/_headers`. |
