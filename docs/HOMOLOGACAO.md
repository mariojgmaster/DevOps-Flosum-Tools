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
