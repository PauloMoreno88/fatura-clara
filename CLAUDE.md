# Spybank — contexto do projeto

> Nome provisório (antes: "Fatura Clara", que já é usado por outro serviço). Em 2026-10-05 o dono decidiu publicar no endereço `pages.dev` e pensar no nome definitivo e no domínio depois.

App web que analisa faturas de cartão de crédito em PDF e mostra para onde o dinheiro foi. O usuário sobe o PDF, o app lê, categoriza e exibe um relatório. **Analisar não exige conta.** O login (Google) é opcional e só serve para quem quer guardar histórico, comparar meses e cadastrar despesas fixas.

**Bancos suportados (v1):** Nubank (PDF + CSV), C6 Bank (PDF + CSV), Itaú Pão de Açúcar (PDF), Mercado Pago (PDF).

**Multi-arquivo:** o usuário pode subir várias faturas de uma vez. O relatório final soma os valores de todos os arquivos reconhecidos. Arquivos não reconhecidos são listados com aviso para o usuário adicionar os valores manualmente.

---

## Stack

- **Frontend:** React 19, MUI v9, TypeScript, Vite (Rolldown). Gráficos são CSS puro (rosca, barras de meses): sem biblioteca de gráficos
- **Backend:** Cloudflare Pages Functions (TypeScript, serverless)
- **Banco e login (opcionais):** Cloudflare D1 (SQLite) + Better Auth, só login Google, sessão em cookie
- **LLM:** Google Gemini — modelo `gemini-flash-lite-latest` (alias `-latest`, nunca pinar versão específica)
- **Segurança:** Cloudflare Turnstile (anti-abuse), CORS por origem exata, rate limit via WAF
- **Validação:** Zod (resposta do endpoint), `responseSchema` do Gemini
- **Testes:** `node --test` com arquivos em `testes/*.test.mjs`. Lógica que fala com o D1 é testada com `testes/d1-de-teste.mjs` (SQLite em memória do Node com as migrações reais e o limite de 100 parâmetros do D1 de produção)
- **Fontes:** Bricolage Grotesque (texto) e IBM Plex Mono (valores em R$), empacotadas via `@fontsource` — nunca carregar fonte de servidor de terceiro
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
9. Opcional, logado: "Salvar no histórico" → `POST /api/faturas`; despesas fixas somadas na exibição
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
| `src/lib/simulacao.ts` | Simulação de economia: `aplicarOcultos` tira os gastos ocultados do relatório (só em memória, nunca salvo); totais, gráficos e parcelamentos usam o relatório simulado, a lista mostra tudo (ocultos riscados) |
| `src/components/TagBanco.tsx`, `GraficoBancos.tsx`, `DicaDoGasto.tsx` | Tag do banco (bolinha na cor da marca, fundo claro), gráfico de gasto por banco e tooltip do gasto. Cores dos bancos em `lib/cores.ts` (`identidadeDoBanco`) |
| `src/components/CartaoDeGanhos.tsx`, `TabelaCobrancas.tsx`, `DialogoCobrarPessoa.tsx`, `TabelaPagamentos.tsx` | Lista de ganhos; tabela "Cobrar pessoas" (gastos marcados com `cobrarDe`, por pessoa, com "já recebi"); diálogo para marcar o gasto; "Pagamentos do mês" (fatura de cada banco + gastos manuais + despesas fixas, com "paga") |
| `src/components/PainelBancos.tsx` | "Gastos por banco" com as ações sobre as faturas do relatório aberto: adicionar fatura, trocar a fatura de um banco e excluir um banco (`incluirFaturas`/`excluirBanco` em `editarRelatorio.ts`). Fatura de um banco que já está no relatório substitui a antiga. Também é o **filtro**: tocar num item (banco ou "Manuais e fixas", `grupoDoBanco`) filtra o resto do relatório com `filtrarPorBanco`; o gráfico de bancos continua com o mês inteiro, saldo e renda comprometida somem com filtro, e o Excel exporta tudo. O filtro só existe na tela |
| `src/components/AbasDoRelatorio.tsx`, `lib/abasDoRelatorio.ts` | Abas do relatório: **Resumo** (maior gasto, rosca, gastos por banco, ganhos e fixas), **Gastos** (lista por categoria) e **Pagamentos** (pagamentos do mês, cobrar pessoas, parcelamentos). Total, mês, filtro de banco e "Salvar no histórico" ficam acima delas. A aba ativa só muda a cor do texto (verde da marca); cada aba tem uma linha de resumo (`faltaPagar` em `agregados.ts` para Pagamentos). Abas presas no topo; na impressão saem todos os painéis |
| `src/components/DialogoSairSemSalvar.tsx`, `lib/irParaSalvar.ts` | Alterações não salvas: a `TelaRelatorio` compara com a última versão salva (`mesmoConteudo` em `historico.ts`) e o `App` pede confirmação antes de sair; `beforeunload` ao fechar a aba. Só para quem está logado |
| `functions/api/pagamentos-fixas.ts`, `src/lib/useFixasPagas.ts` | Pagamento de despesa fixa por mês (`GET ?mes=`, `PUT`), gravado na hora, não no "Salvar no histórico" |
| `functions/api/orcamentos.ts`, `functions/_orcamentos.ts`, `migrations/0009_*.sql` | Metas por categoria: `GET ?mes=` (metas vigentes no mês) e `PUT {categoria, mes, valor}`, gravadas na hora. Tabela `orcamentoCategoria`: a meta do mês M é a linha de maior `inicioMes` <= M da categoria; `valorCentavos = 0` = "sem meta daqui em diante" (remoção sem apagar o passado) |
| `src/lib/orcamento.ts`, `useOrcamentos.ts`, `orcamentoApi.ts` | Lógica pura (estado dentro / perto >= 80% / acima > 100%; média simples dos 3 meses salvos anteriores, só com 3 ou mais; comparação acima/abaixo) e hooks `useMetas`/`useMesesSalvos`. A média reutiliza `/api/comparacao` sem mudar o formato e soma as despesas fixas como o resto da tela |
| `src/components/CartaoOrcamento.tsx`, `ResumoOrcamentoPainel.tsx` | Cartão "Metas e média por categoria" na aba Resumo (barra de meta, edição inline, estado também por texto e ícone) e resumo do último mês no Painel |
| `src/lib/exportarExcel.ts` | Exportação XLSX via SheetJS (lazy) |
| `functions/api/categorizar.ts` | Cloudflare Pages Function — rota POST |
| `functions/_categorizacao.ts` | Lógica pura de categorização (validação, prompt, reconciliação) |
| `functions/_turnstile.ts` | Verificação do token Turnstile |
| `functions/_auth.ts` | Instância do Better Auth (D1 + Google), criada por requisição |
| `functions/_sessao.ts` | `obterUsuarioId` (cookie → usuário), checagem de Origin (CSRF), `responderJson` |
| `functions/api/auth/[[path]].ts` | Rota catch-all do Better Auth (`/api/auth/*`) |
| `functions/api/faturas/` | Histórico: `GET/POST /api/faturas`, `GET/PATCH/DELETE /api/faturas/:mes` (PATCH muda o mês do registro; lógica em `functions/_mudarMes.ts`, diálogo em `DialogoMudarMes.tsx`) |
| `functions/api/comparacao.ts` | Totais por mês e categoria para a comparação |
| `functions/api/comparacao-anual.ts`, `functions/_visaoAnual.ts`, `src/lib/visaoAnual.ts`, `src/components/VisaoAnual.tsx` | **Visão anual** na tela de comparação (botão desativado com tooltip até o 3º mês salvo): últimos 12 meses salvos, barras com média móvel de 3 meses (`GraficoMeses`, prop `mediaMovel`), total e média do período, e comparação por banco e por pessoa (`cobrarDe`; sem marcação = "Você"). Rota nova que só lê (sem migração); despesas fixas somadas na exibição em "Manuais e fixas" e "Você", com o mesmo interruptor da comparação por mês |
| `functions/api/despesas-fixas/` | Regras de despesa fixa: `GET/POST`, `PATCH/DELETE /:id` |
| `functions/api/conta/` | LGPD: `DELETE /api/conta` (exclui tudo) e `GET /api/conta/exportar` |
| `functions/_resumo.ts`, `_salvarFatura.ts`, `api/faturas/[mes]/resumo.ts` | Resumo mensal: agregados, prompt, validação, limite diário e a rota; `substituirMes` salva o mês preservando o resumo |
| `functions/_faturas.ts`, `_comparacao.ts`, `_despesasFixas.ts`, `_d1.ts` | Lógica pura/validação (Zod) das rotas acima e tipos do D1 |
| `migrations/*.sql` | Esquema do D1 (aplicar com `wrangler d1 migrations apply`) |
| `src/lib/historico.ts`, `despesasFixasApi.ts`, `conta.ts` | Clientes das rotas autenticadas (`chamarApi`) |
| `src/lib/comparacao.ts`, `despesasFixas.ts` | Lógica pura: comparar meses; regras de despesa fixa por mês |
| `src/theme/theme.ts` | Tokens de cor (`cores`, vindas do logo), tipografia, e `dinheiro` (estilo de todo valor em R$) |
| `src/components/Layout.tsx` | Visão pública (site): cabeçalho com logo + rodapé. Também usado nas páginas estáticas |
| `src/components/LayoutSistema.tsx` | Visão logada (sistema): barra lateral a partir de `lg`, cabeçalho com abas no celular |
| `src/components/AreaDaTela.tsx` | Estrutura comum das telas logadas (título, descrição, ações): mesma borda esquerda do Painel, largura limitada sem centralizar |
| `src/pages/TelaInicial.tsx` / `TelaPainel.tsx` | Tela inicial pública (apresentação + teste sem conta) / painel de quem está logado: fechamento do último mês em destaque (cartão escuro com a composição por categoria), evolução, despesas fixas e próximos passos |
| `src/components/GraficoMeses.tsx` | Barras de gasto por mês em CSS (cabem em qualquer largura; não dependem de medir o contêiner) |
| `src/pages/TelaProcessando.tsx`, `src/lib/progressoDeCarregamento.ts` | Carregamento: progresso animado e testável, que sempre chega a 100% antes de abrir o relatório |
| `src/animacoes.css`, `src/lib/useNumeroAnimado.ts` | Animações (rosca, barras, marcadores) e contagem de números; respeitam "reduzir movimento" |
| `src/components/Marca.tsx`, `public/icone.png`, `favicon.png`, `apple-touch-icon.png`, `og.png` | Marca provisória: ícone + nome em texto (`APP_NOME` em `constants.ts`). O nome **Spybank é provisório**; para trocar, mude `APP_NOME`, os textos legais/HTML estáticos e regenere `og.png` |

## Adicionando suporte a um novo banco

1. Criar `src/lib/bancos/<nome>.ts` implementando `ParserPdf` ou `ParserCsv` (de `./tipos`).
2. Retornar `null` se o arquivo não parecer daquele banco (verificar marcadores nas primeiras linhas).
3. Registrar o parser em `src/lib/bancos/index.ts` nos arrays `parsersPdf`/`parsersCsv`.
4. Adicionar a entrada em `BANCOS_SUPORTADOS` (nome + formatos).
5. Colocar uma fatura de exemplo em `faturasPadrao/` (ignorada pelo git via `.gitignore`).

## Decisões de design — não quebre sem motivo

**Persistência só sob pedido.** Sem login, nada vai para localStorage, servidor ou banco: recarregar descarta tudo. Com login (opcional), só o que a pessoa manda salvar vai ao D1: transações já sem PII, renda informada e despesas fixas. **Nunca** o PDF/CSV nem o texto bruto. Páginas com URL própria: `/privacidade.html` e `/como-funciona.html` (conteúdo estático).

**Cobrança e pagamento.** `Transacao.cobrarDe` (nome de quem usou o cartão) não altera o total; só alimenta a tabela "Cobrar pessoas". `Relatorio.bancosPagos` e `cobrancasRecebidas` (pessoas que já pagaram) são marcados em "Pagamentos do mês" e "Cobrar pessoas". Gastos adicionados à mão também aparecem em "Pagamentos do mês", com o "pago" em `Transacao.pago` (coluna `transacao.pago`, migração 0008). Eles e a lista de `ganhos` vão no "Salvar no histórico" (migrações 0005, 0006 e 0008). Já o pagamento das despesas fixas fica na tabela `despesaFixaPaga` (uma linha por despesa e mês) e é gravado na hora, porque a regra nunca é salva com a fatura.

**Toda edição nova vai para o banco** (para quem está logado), pelo "Salvar no histórico" ou gravada na hora. A única exceção é o "ocultar" da simulação de economia, que fica só na tela (e a tela avisa isso).

**Despesas fixas são regras, não linhas.** Cada uma tem `inicioMes`/`fimMes`; o relatório e a comparação as somam na exibição. Elas **nunca** entram no "Salvar no histórico" (senão a comparação contaria em dobro): `origem: 'fixa'` existe só em memória.

**Toda rota autenticada filtra por `userId` da sessão**, nunca do corpo, e rotas que alteram dados exigem `Origin` igual a `BETTER_AUTH_URL`. Valores vão em centavos inteiros no D1.

**Direitos do titular (LGPD).** "Baixar meus dados" e "Excluir minha conta" ficam no menu da conta. Toda tabela nova com dados da pessoa precisa entrar em `functions/api/conta/` (exportar e excluir).

**Aparência: a fatura passada a limpo.** Sem grifo de marca-texto (decisão do dono em 2026-10-08): a categoria aparece como marcador (quadradinho na cor dela) antes do nome, e estados ativos usam a cor da marca (`cores.marca`, `marcaClara`); valores em R$ sempre com `...dinheiro` (fonte de extrato); texto em sentence case, sem rótulos em caixa alta.

**Só descrições viajam ao servidor** (na categorização). Valores, datas e parcelas ficam no navegador. A chamada ao Gemini envia apenas `string[]` de descrições. **Exceção: o resumo mensal** (logado, mês já salvo) envia ao Gemini só agregados calculados no servidor a partir do D1 (totais, por categoria, variação sobre o mês salvo anterior, ganhos, parcelas, quantidade), nunca descrição, banco, loja nem `cobrarDe`.

**Resumo mensal em texto.** Ao "Salvar no histórico" o app gera 3 ou 4 frases (`POST /api/faturas/:mes/resumo`, `functions/_resumo.ts`), guardadas em `fatura.resumo`/`resumoGeradoEm` (migração 0010). Salvar nunca depende da IA: se falhar, aparece "Gerar resumo". Salvar de novo o mesmo mês copia o resumo para o registro novo (`substituirMes` em `_salvarFatura.ts`) e a tela pergunta se a pessoa quer gerar outro (`DialogoNovoResumo`). Limite de 10 por pessoa/dia na tabela `resumoUso` (falha da IA devolve a geração). Os agregados usam só as transações salvas (sem despesas fixas, como `/api/comparacao`). Aparece no topo da aba Resumo e no histórico (`BlocoDoResumo`, `useResumoMensal`).

**Navegação é máquina de estados**, não React Router. `Etapa` em `App.tsx`: `inicial → processando → relatorio | debug | erro`, mais `historico`, `comparacao` e `fixas` (telas de quem está logado).

**Duas visões, mesmas etapas.** Sem login: site (`Layout` + `TelaInicial`, feita para experimentar sem conta). Com login: sistema (`LayoutSistema` + `TelaPainel`); a etapa `inicial` vira o painel. O `App` espera a sessão ser verificada antes de escolher a visão, para não piscar o site para quem já está logado.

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
- **Categorização em lotes.** O servidor divide as descrições em lotes de 20 (`TAMANHO_DO_LOTE`) e chama o Gemini em paralelo (até 8 lotes, 25 s por lote). Motivo: o modelo leva ~0,3 a 0,6 s por item, então 50 descrições numa chamada só (17 a 30 s) estouravam o timeout e davam 502. Se um lote falhar, só ele cai em "Outros"; só falha tudo (502) se todos falharem. O formato de resposta com índice por item foi mantido de propósito: uma lista simples em ordem é 4x mais barata, mas arrisca desalinhar categorias.
- **Sobrecarga ("high demand", 503).** Cada lote tem até 3 tentativas (`comNovasTentativas`), alternando entre `gemini-flash-lite-latest` e `gemini-flash-latest` (`modeloDaTentativa`); o log registra só o status de cada lote que falha. A rota devolve `semCategoria` (posições cujo lote falhou e caiu em "Outros"); se a categorização falhar inteira (502 ou sem rede), o navegador trata tudo como sem categoria. Em ambos os casos o **relatório abre assim mesmo**, com um aviso de instabilidade na IA e a marca "sem categoria" em cada gasto afetado (`idsSemCategoria` em `gerarRelatorio.ts`), que some quando a pessoa escolhe a categoria. Limite de uso (429) e Turnstile (403) continuam virando tela de erro.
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
| `BETTER_AUTH_SECRET` | Worker — segredo da sessão (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Worker — URL pública sem barra final; também é a origem aceita nas rotas que alteram dados |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Worker — OAuth do Google (redirect: `<BETTER_AUTH_URL>/api/auth/callback/google`) |

## Desenvolvimento local

```bash
npm run dev          # Vite na :5173 (o proxy repassa /api/* para a 8788)
npm run build        # antes do wrangler
npx wrangler pages dev dist --port 8788   # Worker na :8788 (precisa do build)
npx wrangler d1 migrations apply spybank --local   # cria/atualiza as tabelas locais
npm test             # testes unitários
npm run typecheck    # tsc sem emitir
npm run lint         # oxlint
```

Em DEV o Vite repassa `/api/*` para `localhost:8788` (mesma origem, necessário para o cookie de login). Com `VITE_MOCK_LLM=1` no `.env.local`, o endpoint é bypassado e `mockLlm.ts` responde.

## Deploy

Cloudflare Pages. Build: `npm run build` → `dist/`. Functions em `functions/`. O `wrangler.toml` precisa de `nodejs_compat` (Better Auth) e do binding `DB` com o `database_id` real. Ver `DEPLOY.md` para o passo a passo completo.

**Cuidado em testes:** o D1 local (`.wrangler/state`) é o mesmo que a pessoa usa em desenvolvimento. Scripts de teste só podem apagar linhas dos próprios ids de teste, nunca `DELETE FROM tabela` inteira.
