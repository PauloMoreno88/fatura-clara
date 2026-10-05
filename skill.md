# Fatura Clara — Especificação Completa do Projeto
> Nome de trabalho: "Fatura Clara" (troque se decidir outro).
> Este documento é a fonte única de verdade. Leia-o por INTEIRO antes de escrever qualquer linha de código.

---

## 0. Como você (Claude Code) deve trabalhar neste projeto

- Trabalhe **por fases** (seção 14). Ao fim de cada fase, PARE e me apresente um checkpoint para revisão antes de seguir.
- **Nunca commite sozinho.** Sugira a mensagem de commit; eu commito.
- **Pergunte antes** de: criar arquivos novos fora do previsto, instalar qualquer dependência nova, ou mudar decisões de arquitetura deste documento.
- Prefira soluções simples e diretas. Este app é deliberadamente enxuto — não adicione features, abstrações ou libs que não estejam aqui.
- Se algo neste documento estiver ambíguo ou conflitante, **pare e pergunte** em vez de assumir.
- Código e comentários em português (é o idioma do time). Nomes de variáveis podem ser em inglês.

---

## 1. Visão geral e o problema que resolvemos

**A dor:** a pessoa recebe a fatura do cartão, olha um monte de linhas e não faz ideia de para onde o dinheiro foi. Hoje, para descobrir isso, ela precisa montar planilhas manuais ou pagar um app que exige configurar Open Finance (caro, cheio de bug, invasivo).

**A solução:** um site gratuito onde a pessoa **sobe o PDF da fatura** e recebe, em segundos, uma **página de relatório** mostrando visualmente para onde o dinheiro foi — principais categorias de gasto, listagem ordenada, e parcelamentos em aberto. Ela pode exportar esse relatório em PDF e Excel para guardar como histórico.

**A promessa central (dizer sempre em uma frase):** "Descubra para onde vai seu dinheiro em segundos — sem cadastro, sem conectar seu banco, sem guardarmos nada."

**Modelo de negócio (contexto, não é para construir agora):** o site grátis com anúncios discretos valida a demanda e alimenta um funil. A receita real virá de um plano premium futuro (conta + histórico + projeções), fora do escopo deste MVP.

---

## 2. Público-alvo e posicionamento

- **Público:** brasileiros com cartão de crédito que querem entender os próprios gastos, avessos a cadastro/Open Finance ou que acham apps pagos complicados.
- **Diferenciais de posicionamento (devem transparecer na UI):**
  1. **Zero atrito:** sem conta, sem login. Sobe e vê.
  2. **Privacidade radical:** o PDF é lido no próprio navegador; nada é armazenado nos nossos servidores.
  3. **Grátis e rápido:** resposta imediata para uma dor real.

---

## 3. Princípios inegociáveis (constraints do projeto)

1. **Sem cadastro e sem contas de usuário.** Nada de auth no MVP.
2. **Sem persistência.** Nenhum banco de dados. Nenhuma fatura, transação ou dado pessoal é gravado no servidor. Tudo vive em memória durante a sessão e some ao fechar a aba.
3. **Sem logs de conteúdo.** O corpo das requisições (texto da fatura) NUNCA é logado.
4. **Extração no cliente.** O arquivo PDF bruto não sai do navegador da pessoa.
5. **Responsivo de verdade:** funcional e agradável em celular, tablet e notebook.
6. **Simplicidade acima de tudo:** cada tela tem um único trabalho claro.

---

## 4. Stack técnica

**Frontend**
- Vite + React + TypeScript
- Material UI (MUI) para componentes e sistema responsivo
- Recharts para gráficos
- `pdfjs-dist` (pdf.js) para extração de texto do PDF no navegador
- `xlsx` (SheetJS) para exportar Excel no navegador
- Exportação de PDF via CSS de impressão + `window.print()` (sem lib pesada)

**Backend (mínimo)**
- Um único endpoint serverless. **Recomendado:** Cloudflare Pages + Pages Function (Worker), para unificar hospedagem estática, função, Turnstile e rate limiting no mesmo provedor.
  - (Alternativa aceitável: Vercel + função serverless + Upstash Redis para rate limit. Se preferir, PERGUNTE antes de mudar.)
- LLM: **Google Gemini 2.5 Flash-Lite** via API REST, com **structured output (responseSchema)**. Motivo: é o modelo mais barato e suficiente para classificar transações. Configurar a conta com **retenção zero / sem treinamento** e **teto de gasto mensal rígido**.

**Infra de borda**
- Cloudflare na frente (WAF, rate limiting, DDoS, Turnstile).

> Se qualquer item acima exigir uma dependência adicional não listada, PERGUNTE antes de instalar.

---

## 5. Arquitetura

Fluxo de uma análise, ponta a ponta:

1. **Navegador:** pessoa sobe o PDF → `pdf.js` extrai o texto localmente. O arquivo bruto nunca sai da máquina.
2. **Navegador:** limpeza básica + remoção de PII óbvia (nome do titular, número do cartão, CPF, se presentes no texto) ANTES de enviar qualquer coisa.
3. **Navegador → Endpoint:** envia apenas o texto das transações + o token do Turnstile.
4. **Endpoint (Worker):** valida o Turnstile, valida tamanho/formato da entrada, aplica rate limit, e chama o Gemini com `responseSchema` para estruturar + categorizar as transações.
5. **Endpoint → Navegador:** devolve JSON estruturado e validado.
6. **Navegador:** valida o JSON contra o schema (Zod), renderiza o relatório (resumo, gráficos, listas, parcelas), permite recategorização em memória e exportação.
7. **Fim:** nada é gravado. Fechou a aba, acabou.

**Nota sobre a chave da API:** a chave do Gemini vive SOMENTE no Worker (variável de ambiente do servidor). Nunca no bundle do cliente.

---

## 6. Pipeline de processamento (detalhado)

- **Extração (cliente):** `pdf.js` lê o PDF. Aceitar apenas `application/pdf`, tamanho máximo 10 MB. PDFs digitais têm texto real (sem necessidade de OCR no MVP).
- **Pré-filtro por dicionário (cliente):** aplicar o **dicionário estático de lojas** (`merchants.ts`, embarcado no código) para categorizar lojas conhecidas SEM chamar o LLM. Isso é código versionado, não dado de usuário.
- **Categorização do resto (endpoint + LLM):** apenas as transações cujas descrições NÃO estão no dicionário são enviadas ao endpoint, que chama o Gemini para categorizar.
  - *Observação para a fase 1:* se o parser determinístico de Nubank ficar frágil, é aceitável enviar o texto completo das transações ao LLM para estruturar + categorizar de uma vez. Comece pela abordagem mais robusta que funcionar; o pré-filtro por dicionário é uma otimização (ver fases).
- **Validação (cliente):** validar o JSON de retorno com Zod antes de renderizar. Se não bater no schema, tratar como erro.

---

## 7. Categorização

**Categorias padrão (fixas no MVP):**
`Alimentação`, `Mercado`, `Transporte`, `Saúde`, `Lazer`, `Assinaturas`, `Casa/Moradia`, `Educação`, `Vestuário`, `Compras/Varejo`, `Serviços`, `Outros`.

**Regras de categorização (instruir o LLM):**
- Retornar SEMPRE uma categoria da lista acima. Se não tiver certeza, usar `Outros`.
- Trabalhar com descrições sujas (ex.: `MP *MERCADOLIVRE`, `EC *IFOOD`, `PAGSEGURO *LOJA`).
- Idioma pt-BR. Contexto: mercado brasileiro.

**Parcelamentos (importante — diferencial do produto):**
- Detectar padrão de parcela nas descrições (ex.: `03/10`, `parcela 3 de 10`).
- Extrair: `parcelaAtual`, `parcelaTotal` e o valor DAQUELA parcela (é o que aparece na fatura).
- No MVP, NÃO tentar projetar meses futuros nem ligar parcelas entre faturas diferentes (isso é v2). Apenas identificar e separar as parcelas da fatura atual.

**Dicionário estático (`merchants.ts`):** mapa `descriçãoNormalizada → categoria` das lojas brasileiras mais comuns, mantido manualmente. Reduz custo de LLM e acelera a resposta. As correções que o usuário faz na tela de relatório ficam apenas na sessão (em memória) e NÃO são persistidas nem realimentam este dicionário.

---

## 8. Modelos de dados (tipos TypeScript — nada é persistido)

```ts
type Categoria =
  | 'Alimentação' | 'Mercado' | 'Transporte' | 'Saúde' | 'Lazer'
  | 'Assinaturas' | 'Casa/Moradia' | 'Educação' | 'Vestuário'
  | 'Compras/Varejo' | 'Serviços' | 'Outros';

interface Transacao {
  id: string;              // gerado no cliente
  descricao: string;       // limpa para exibição
  descricaoBruta: string;  // original da fatura
  valor: number;           // em reais (número, não string)
  data?: string;           // ISO, se disponível na fatura
  categoria: Categoria;
  origem: 'fatura' | 'manual';
  parcelamento?: {
    parcelaAtual: number;
    parcelaTotal: number;
  };
}

interface Ganho {
  descricao: string;
  valor: number;
}

interface Relatorio {
  competencia?: string;        // ex.: "2026-07"
  totalGasto: number;
  transacoes: Transacao[];
  ganhos: Ganho[];             // opcional; preenchido pela pessoa
  saldo?: number;              // ganhos - gastos, se ganhos informados
}
```

---

## 9. Telas e funcionalidades

**Fluxo:** Tela inicial → Processando → Relatório → Exportar. Falhas caem em Erro/Vazio (volta para a inicial). Mais uma página estática de "Como funciona / Privacidade".

### 9.1 Tela inicial (upload)
- **Objetivo:** converter no menor atrito e transmitir confiança.
- Headline atacando a dor + subheadline curta.
- Área de upload: drag-and-drop no desktop; botão de destaque que abre seletor de arquivos no mobile.
- "Como funciona" em 3 passos.
- Selo de privacidade ("lido no seu navegador, nada é guardado").
- Aviso de suporte atual ("por enquanto, faturas do Nubank em PDF").
- Turnstile invisível.

### 9.2 Processando
- **Objetivo:** segurar a atenção nos segundos de processamento sem parecer travado.
- Progresso com etapas nomeadas (lendo PDF → identificando gastos → montando relatório).
- Reforço de privacidade.
- Timeout tratado → cai em erro amigável.

### 9.3 Relatório (o coração)
- **Objetivo:** entregar "seu principal gasto é X" de forma visual e escaneável.
- Resumo no topo: total gasto, nº de transações, competência; campo opcional de ganhos → mostra saldo e % comprometido.
- Card de destaque: "Seu maior gasto foi [categoria] — R$ X (Y%)".
- Gráfico de categorias (rosca ou barra).
- Listagem por categoria (acordeão), ordenada maior→menor, com toggle de ordenação (valor/data).
- Seção separada de parcelamentos: parcelas ativas e total comprometido no mês.
- Recategorização inline (recalcula em memória).
- Adicionar gasto manualmente.
- Botões de exportar PDF e Excel.
- CTA suave para o premium futuro ("quer guardar histórico? em breve").

### 9.4 Erro / vazio
- **Objetivo:** nunca deixar a pessoa num beco sem saída.
- Casos: PDF não reconhecido / banco não suportado; nenhuma transação; arquivo grande/ inválido; rate limit atingido.
- Sempre com botão "tentar outro arquivo".

### 9.5 Como funciona / Privacidade (estática)
- **Objetivo:** confiança + SEO. Explica em detalhe que nada é guardado.

---

## 10. Responsividade (obrigatória)

- **Breakpoints MUI padrão** (xs, sm, md, lg).
- **Tela inicial:** notebook = upload amplo + 3 passos lado a lado; tablet = upload no topo, passos em 2 colunas; celular = tudo empilhado, upload em destaque sem rolagem.
- **Relatório:** notebook = 2 colunas (gráfico/destaque | listagem); tablet = resumo e gráfico no topo, listagem full width; celular = coluna única, gráfico compacto, listas em acordeão fechadas por padrão, botões de export sempre acessíveis.
- **Gráficos:** versão compacta no mobile (menos rótulos, legenda embaixo).
- Testar em larguras aproximadas de 375px, 768px e 1280px.

---

## 11. Segurança (custo e ataques) — requisito de primeira classe

**Contra custo elevado (prioridade máxima):**
- **Cloudflare Turnstile** obrigatório: o endpoint só processa com token válido (verificado no servidor).
- **Rate limit** por IP e global (regras do Cloudflare).
- **Caps de entrada:** rejeitar payload acima de um limite de caracteres / número de transações. Arquivo máx. 10 MB no cliente.
- **`max_tokens` fixo** na chamada ao LLM (o output é o lado caro).
- **Teto de gasto rígido na conta do Gemini** (disjuntor final).
- (Fase 2) Circuit breaker diário opcional.

**Contra ataques:**
- **Prompt injection:** usar `responseSchema` (o modelo só devolve o formato definido) + validar com Zod antes de renderizar. O modelo nunca controla a estrutura.
- **XSS:** nunca usar `dangerouslySetInnerHTML` com dado de fatura ou saída de LLM. Confiar no escape padrão do React.
- **Injeção de fórmula no Excel:** ao exportar, prefixar com apóstrofo (ou sanitizar) qualquer célula que comece com `=`, `+`, `-`, `@`.
- **Upload:** aceitar só `application/pdf`; `pdf.js` já desabilita JS embutido. O servidor nunca toca o arquivo.
- **Endpoint:** CORS travado na própria origem; apenas método POST; chave do LLM só no servidor.

**Privacidade que é segurança:**
- Sem logs do corpo das requisições. HTTPS apenas. Modo de retenção zero / sem treinamento no provedor de LLM. Remover PII óbvia no cliente antes de enviar.

---

## 12. Exportação

- **PDF:** a própria página de relatório com CSS de impressão dedicado (`@media print`), acionada por `window.print()`. Desenhar o relatório já pensando em como fica no papel.
- **Excel:** gerar com SheetJS no navegador. Colunas: descrição, categoria, valor, data, parcela. Aplicar a sanitização de fórmula descrita na seção 11.

---

## 13. Escopo: dentro e fora do MVP

**Dentro:** upload de PDF (Nubank), extração no cliente, categorização (dicionário + LLM), relatório com gráficos/listas/parcelas, recategorização em sessão, adicionar gasto manual, informar ganhos, export PDF/Excel, responsividade, segurança da seção 11, página estática de privacidade.

**Fora (NÃO construir agora):** contas/login, qualquer persistência ou histórico, Open Finance, outros bancos além do Nubank, app mobile nativo, projeção de parcelas em meses futuros, ordenação por posição manual, plano premium.

---

## 14. Plano de ação por fases (do zero ao pronto)

> Ao fim de CADA fase: pare, mostre o resultado, aguarde meu OK.

- **Fase 0 — Setup.** Criar repo, Vite+React+TS, MUI, ESLint/Prettier, estrutura de pastas, projeto no Cloudflare Pages, estrutura de variáveis de ambiente. *Pronto quando:* app roda em branco localmente e o deploy base funciona.
- **Fase 1 — Esqueleto de telas e rotas.** Criar as 4 telas + a estática, com layout responsivo em branco (sem lógica). *Pronto quando:* navego entre as telas em todos os breakpoints.
- **Fase 2 — Extração no cliente.** `pdf.js` lê o PDF do Nubank e mostra as transações estruturadas numa view de debug. *Pronto quando:* subo uma fatura Nubank e vejo as transações extraídas corretamente.
- **Fase 3 — Endpoint + LLM.** Criar o Worker: valida entrada, chama Gemini com `responseSchema`, retorna JSON categorizado. Já com caps de tamanho, `max_tokens`, CORS e chave só no servidor. *Pronto quando:* recebo JSON categorizado válido a partir do texto de transações.
- **Fase 4 — Integração e relatório.** Ligar front ao endpoint; renderizar resumo, gráficos (Recharts), listagem por categoria e seção de parcelas. Validação Zod do retorno. *Pronto quando:* fluxo completo upload→processando→relatório funciona com dados reais.
- **Fase 5 — Interações.** Informar ganhos, recategorização inline, toggles de ordenação, adicionar gasto manual (tudo em memória). *Pronto quando:* consigo ajustar o relatório e os números recalculam na hora.
- **Fase 6 — Exportação.** PDF via print CSS + Excel via SheetJS, com sanitização anti-fórmula. *Pronto quando:* exporto os dois formatos e eles refletem o relatório.
- **Fase 7 — Segurança.** Integrar Turnstile (cliente + verificação no servidor), regras de rate limit, estados de erro/rate-limit, documentar o teto de gasto do Gemini. *Pronto quando:* endpoint rejeita chamadas sem token e respeita os limites.
- **Fase 8 — Polimento responsivo e estados.** Ajuste fino em 375/768/1280px, estados de erro e vazio, página de privacidade, passada de acessibilidade. *Pronto quando:* tudo fica bom nos três tamanhos e os erros são amigáveis.
- **Fase 9 — Otimização (opcional).** Pré-filtro por dicionário `merchants.ts` para reduzir chamadas ao LLM; circuit breaker diário. *Pronto quando:* lojas conhecidas são categorizadas sem chamar o LLM.
- **Fase 10 — Pré-lançamento.** Variáveis de ambiente de produção, deploy final no Cloudflare Pages, teste de fumaça, espaço de anúncio (placeholder) e analytics. *Pronto quando:* app no ar e testado ponta a ponta.

---

## 15. Critérios de aceite gerais (definição de pronto)

- Uma pessoa sobe uma fatura Nubank em PDF e, em poucos segundos, vê um relatório claro com seu maior gasto em destaque.
- Funciona bem em celular, tablet e notebook.
- Nada é gravado no servidor; nenhum conteúdo de fatura é logado.
- O endpoint não pode ser abusado sem token válido e respeita rate limits.
- A pessoa consegue exportar PDF e Excel.
- Nenhuma dependência foi instalada sem aprovação prévia.

---

## 16. Variáveis de ambiente

**Servidor (Worker) — nunca no cliente:**
- `GEMINI_API_KEY`
- `TURNSTILE_SECRET_KEY`
- `ALLOWED_ORIGIN` (origem do site para travar CORS)
- `MAX_TRANSACOES` / `MAX_CHARS_ENTRADA` (caps de entrada)

**Cliente (público):**
- `VITE_TURNSTILE_SITE_KEY`