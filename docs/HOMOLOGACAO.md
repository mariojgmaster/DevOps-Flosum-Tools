# Gate de homologação

Execute somente em org autorizada, com usuário DevOps.

- Instalar a extensão, abrir a List View e confirmar a sessão, a org e os filtros.
- Comparar registros e dados de branches com a fonte Salesforce; testar seleção nativa e fallback, alertas e ajustes locais.
- Conferir agrupamento, contagem, clipboard e exportações.
- Testar falhas de rede, sessão expirada, mudança de org e duplicidade de branches.
- Verificar que somente GET são usados nas APIs Salesforce e que nenhum token é enviado ao Trust.
- Confirmar informações adicionais da org e usuário e indisponibilidade do Trust.
- Validar popup nativo no Chrome/Edge corporativo: todas as etapas, diálogos, botões e rolagem, inclusive com diferentes escalas do Windows.

A versão v0.4.0 foi homologada pelo usuário. Alterações de popup e dados adicionais requerem homologação. A v0.4.2 passou 19 testes Node e teste visual em demonstração, não no popup instalado.

## Baseline estável — v0.4.2

Homologada pelo usuário nesta conversa, em 29/11/2026, após a correção do popup nativo. As próximas versões devem preservar esse fluxo e as regras de escopo.

## Gate adicional — v0.5.0

| ID | Cenário | Resultado esperado |
|---|---|---|
| H18 | Indicadores | Contagens de PRs, branches únicas, squads e aprovação corretas; seleção atualiza resumo. |
| H19 | Dados operacionais | Comparar responsável, aprovador, vendor e status com PR/Branch real; indisponíveis identificados sem inventar. |
| H20 | Filtros e pesquisa | Combináveis; filtros não descartam seleção anterior. |
| H21 | Alertas | PR pendente, divergência e falha explícita sinalizadas; sem aprovação automática. |
| H22 | Links | Branch e PR abrem na org correta em aba inativa; popup preservado. |
| H23 | Falha de campo opcional | Escopo essencial continua disponível com aviso; mudança de sessão bloqueia. |
| H24 | Regressão | Saída nos seis formatos igual à v0.4.2 para a mesma seleção. |

Resultado local: 29/29 testes Node; demonstração visual aprovada; teste HTTP bloqueado pelo ambiente. Homologação real da v0.5.0 pendente.
