# Deploy Scope Assistant — v0.5.1

Extensão Chrome/Edge Manifest V3 para montar Escopos de Deploy a partir de Peer Reviews Flosum. Interface em português, fiel ao storyboard: navegação em etapas, tema claro Salesforce, revisão, ajustes locais, preview, exportação e confirmação.

## Instalação (Windows / Chrome)

1. Clone o repositório ou extraia o ZIP para uma pasta fixa. Não selecione o arquivo ZIP.
2. Abra `chrome://extensions`, habilite **Modo do desenvolvedor** e clique em **Carregar sem compactação**.
3. Selecione a raiz do projeto, que contém `manifest.json`. No Git, é a própria pasta `DevOps-Flosum-Tools`.
4. Fixe a extensão na barra do Chrome. Abra o Salesforce e a List View **Peer Reviews de Branches para UAT3/PROD**; clique no ícone da extensão.
5. Confirme a conexão, fonte e seleção; revise os registros e gere o escopo. No Edge, use `edge://extensions` e **Carregar sem compactação**.

O modo **Testar demonstração** usa seis registros fictícios (quatro válidos, um alerta, um inválido), sem chamadas à org. Não requer login.

## Arquitetura

- `manifest.json`: `action.default_popup` abre o popup nativo (760 × 560 px); a aba ativa é capturada na abertura. Não há service worker ou janela separada. Como todo popup nativo, fecha quando perde o foco e o estado temporário é descartado.
- `src/salesforce.js`: resolve o My Domain correspondente, localiza o cookie `sid` no mesmo cookie store, verifica correspondência de org quando disponível, descobre API version compatível, verifica acesso e executa somente GET de REST API. Não envia credenciais a outro serviço. Verifica alteração de sessão e host a cada requisição.
- `src/core.js`: SOQL, normalização, parsing de referência, validação, deduplicação, agrupamento, formatação e escaping.
- `src/app.js`: controlador do fluxo, seleção, revisão, alertas, saída, clipboard e exportação.
- `src/demo.js`: fixtures fictícias.
- `index.html`, `style.css`: interface Salesforce-inspired (navy #032D60, blue #0176D3, verde/âmbar/vermelho semântico).
- `tests/`: testes Node sem dependências e smoke test opcional de UI.

### Decisões e regras do MVP

- Sem backend, banco de dados, scraping de dados de negócio ou navegação por branch. Apenas a seleção nativa usa DOM, sob demanda. Quando não for confiável, selecione os registros dentro da extensão. A detecção não garante capturar seleções em páginas não renderizadas; a revisão é obrigatória.
- A fonte é uma List View escolhida explicitamente. A API oficial de resultados fornece IDs; não há fallback para todos os Approved. Se a URL não identificar a view, confirme a opção na tela.
- SOQL usa campos retornados na investigação da org; não usa aliases inválidos para campos não agregados. Consultas em lotes de até 100 IDs, com paginação; preserva a ordem dos IDs retornados pela List View e agrupa em ordem de primeira ocorrência. Não assume que aprovação é o único critério de escopo.
- Limite operacional defensivo da List View: 2.000 registros. Se não for possível confirmar completude, o fluxo falha em vez de gerar escopo parcial. Uma consulta em lote pode retornar menos registros por mudanças de sharing ou exclusão: geração bloqueada.
- Squad da branch é prioritária; divergência da PR é sinalizada. Referência com prefixo completo conhecido no nome da branch é preservada; External Work ID é usado quando apropriado; divergências e fallbacks são sinalizados. Campos de referência, descrição e squad podem ser corrigidos **localmente**. Uma branch ausente não pode ser inventada. Nenhuma edição altera Salesforce.
- Itens válidos são selecionados inicialmente no modo List View; alertas e inválidos não são selecionados automaticamente. Filtros não apagam seleção anterior. Seleções com alertas, PRs não aprovadas, ambientes misturados e duplicidades exigem confirmação. Branches duplicadas são consolidadas por ID; divergências de conteúdo bloqueiam a geração.
- Texto padrão com rich clipboard (HTML + texto simples, ou texto simples quando necessário), Markdown, CSV separado por ponto e vírgula, JSON, template Change e Release Notes. Downloads são gerados localmente; CSV protege contra injeção de fórmulas.
- API preferida v63.0, alternativas v60–v67 detectadas em `/services/data/`. A faixa é decisão inicial de compatibilidade, não certificação em todas as versões.
- Sessão REST depende de API Enabled, FLS, sharing e políticas da org. A extensão não converte a sessão em credencial de escopo read-only: a restrição de somente leitura é aplicada pelo código. Se a org bloquear o uso da sessão, o fluxo falha; não contorna controles. OAuth autorizado pode ser avaliado depois.
- Hosts suportados no MVP: Enhanced My Domain `*.my.salesforce.com` e `*.lightning.force.com`, incluindo sandbox. Outros domínios e organizações com proxy/SSO especial precisam de adaptação. Não procura cookies de outras orgs.
- O token fica somente em memória enquanto o popup está aberto; não existe storage, telemetria ou serviço remoto próprio. As permissões cookies e hosts Salesforce são necessárias para a estratégia de sessão; scripting é utilizado somente no modo de seleção nativa. ClipboardWrite serve para copiar o resultado.

## Testes e homologação

`npm test` (Node.js 20+) executa testes de núcleo e REST simulado, sem `npm install`.

`python tests/browser_smoke.py` requer Playwright Python e Chromium. Por padrão usa `/usr/bin/chromium`; defina `CHROMIUM` se necessário. Testa a UI em servidor local (não integra a org).

Regressão v0.4.2: 19 testes Node aprovados. Demonstração autocontida em Chromium (760 × 560) validada nas quatro etapas e verificação de tamanho inicial; smoke test HTTP bloqueado por política do ambiente; carregamento nativo instalado não testado neste ambiente.

Baseline v0.4.0: pontos pendentes de homologação reportados como aprovados pelo usuário. Esta versão não altera as regras de montagem. A nova tela e a obtenção dos dados adicionais requerem homologação na org.

### Dados de conexão (v0.4.2)

- Organization: `Id`, `Name`, `IsSandbox`, `InstanceName`. Se a consulta enriquecida falhar, mantém a consulta anterior e o ID da sessão.
- Usuário: `/chatter/users/me` e, se necessário, SOQL em `User` restrito ao ID autenticado (Name, Username, Email).
- Release/patch: consulta pública `GET https://api.status.salesforce.com/v1/instances/{instance}/status`, campo `releaseVersion`. Apenas o nome da instância é enviado; nenhuma credencial, ID ou e-mail. A permissão de host adicional é restrita a `api.status.salesforce.com`. O patch apresentado é o divulgado para a instância, não um valor inferido da versão de API. Falhas de rede, permissões ou ausência de dados mostram “Não disponível” e não impedem o escopo.
- Popup compacto com navegação e rodapé fixos, rolagem interna e tabela de revisão ajustada. Para atualizar, extraia o ZIP em uma pasta fixa, recarregue a extensão em chrome://extensions e aceite a nova permissão de host se solicitada.

Veja `docs/HOMOLOGACAO.md`. Em caso de erro, envie a mensagem exibida (sem cookies/tokens nem dados sensíveis), o domínio mascarado e o tipo de org. A extensão não precisa de senha nem token fornecido manualmente.

## Referências oficiais

- List View Results: https://developer.salesforce.com/docs/platform/api-rest/guide/resources-listviewresults.html
- Query: https://developer.salesforce.com/docs/platform/api-rest/guide/resources-query.html
- Chrome Cookies: https://developer.chrome.com/docs/extensions/reference/api/cookies
- Chrome Scripting: https://developer.chrome.com/docs/extensions/reference/api/scripting

Projeto não afiliado ao Salesforce ou Flosum.

## Correção v0.4.2

Dimensões intrínsecas explícitas do popup nativo (760 × 560 px), sem dependência da largura inicial do viewport; conteúdo interno rolável, tabela com largura mínima e navegação preservada. Nenhuma alteração na integração Salesforce ou nas regras de escopo.

## v0.5.0 — Deploy Scope Intelligence

- Indicadores de branches únicas, Peer Reviews, squads, PRs aprovadas e PRs com alertas; resumo atualizado conforme a seleção.
- Filtros adicionais por squad, vendor, responsável e status do deploy; pesquisa inclui os campos operacionais. Os filtros não removem seleções anteriores.
- `src/intelligence.js` enriquece os registros via SOQL em lotes de até 100 IDs, separadamente da consulta essencial. Campos opcionais incompatíveis ou indisponíveis são isolados; dados faltantes aparecem como não disponíveis. Falha de sessão continua bloqueando o fluxo.
- Responsável, aprovador, vendor e status de commit/deploy/merge são exibidos quando acessíveis. Prioridade para os relacionamentos da Branch; fallback textual da PR quando disponível; IDs de lookup sem nome não são exibidos como nomes. Os campos foram identificados na investigação anterior e ainda precisam de homologação na org.
- Links de Branch e Peer Review abrem em abas inativas, no host Salesforce de origem, para não fechar o popup.
- Alertas consultivos: PR não aprovada, inconsistências já conhecidas e estados explícitos de falha em commit/deploy/merge. Não significam autorização ou bloqueio oficial de deploy. Não mudam a seleção automática nem o formato de saída.
- Baseline v0.4.2 homologada pelo usuário. 29 testes Node aprovados na v0.5.0; fluxo visual em Chromium com HTML autocontido aprovado (conexão, fonte, revisão, filtros, alertas, detalhes, edição, escopo, JSON e dimensão intrínseca). O smoke test HTTP foi bloqueado pela política do ambiente; integração real e abertura de links na extensão instalada exigem homologação.
- Roadmap: `docs/ROADMAP.md`.

## v0.5.1 — Escopo de Implantação e consistência

- Novo formato inicial **Escopo de Implantação**: título, data e horário informados manualmente (Brasília), ambiente derivado das PRs, ferramenta FLOSUM e total de PRs distintas; squads em ordem alfabética com contagem de branches únicas. UAT é apresentado como UAT3 conforme o fluxo deste projeto. Os outros seis formatos continuam disponíveis.
- Data e horário não são inferidos; copiar/exportar este modelo requer valores válidos e um único ambiente informado. O preview, o clipboard HTML/texto e a exportação HTML usam o mesmo modelo. Em seleções com várias PRs por branch, a contagem geral de PRs pode diferir da soma de branches.
- Reconhece `REL_BOT_AGENT`, `REL_SER` e separador hífen em referências conhecidas.
- Rejeita páginas com IDs repetidos, totais inconsistentes, resultados inesperados e truncamento declarado. Estados explícitos de falha em commit/deploy/merge exigem confirmação consultiva antes de gerar.
- Validação local: 43 testes Node aprovados, incluindo 21 PRs sintéticas em cinco squads; smoke test offline da interface, sete formatos, exportação HTML e payload de clipboard simulado aprovado. `python tests/browser_offline.py` reproduz o teste usando Playwright e Chromium. O navegador instalado, a org real e a colagem no Teams ainda precisam de homologação; HTTP local foi bloqueado pelo ambiente.
