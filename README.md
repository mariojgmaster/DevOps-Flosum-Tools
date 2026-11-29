# Deploy Scope Assistant — v0.4.2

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
