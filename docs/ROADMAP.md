# Roadmap — Deploy Scope Assistant

Baseline v0.4.2 homologada pelo usuário em 29/11/2026. Fases 1–7 concluídas. Nenhuma evolução pode alterar registros Salesforce ou quebrar funcionalidades homologadas.

| Versão | Foco | Gate |
|---|---|---|
| v0.5.0 | Deploy Scope Intelligence | Indicadores, filtros, detalhes, links e alertas operacionais; verificar FLS e valores reais. |
| v0.5.1 | Escopo de Implantação & Consistency | Formato oficial, validação de janela, contagens e integridade das consultas. |
| v0.5.2 | Component Intelligence | Investigar relação Branch → componentes com describe e SOQL read-only; não assumir nomes de objetos. |
| v0.5.3 | Cross-Branch Analysis | Sobreposição por tipo e nome canônico; não confundir presença compartilhada com conflito comprovado. |
| v0.5.4 | Deployment Readiness | Checklist consultivo, sem substituir validação ou aprovação oficial. |
| v0.6.0 | Templates & Preferences | Preferências e modelos, preservando o formato padrão. |
| v0.7.0 | Scope History | Recuperação local com política explícita de retenção e isolamento por org. |
| v0.8.0 | DevOps Toolkit | Modularização para novas ferramentas. |
| v0.9.0 | Quality & Governance | CI, desempenho, segurança e distribuição. |
| v1.0.0 | Production Ready | Homologação corporativa final. |

## Discovery obrigatório antes da v0.5.2

Identificar, usando agente conectado à org em read-only, os objetos e campos que ligam Branch a seus componentes Flosum, inclusive tipo, nome/fullName, namespace, ação (inclusão/alteração/exclusão, quando disponível), versão/hash e evidência de registros. Demonstrar uma consulta em lote e confirmar FLS, cardinalidade, duplicidade e cobertura. Não extrair conteúdo de metadados sem necessidade. Não implementar detecção de conflitos sem distinguir sobreposição de conflito real.
