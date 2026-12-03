# Registo Scrum — TaskFlow-XOps

**Equipa:** Simão Pereira e Tiago Bolota ·
**Jira:** [projeto SCRUM](https://simaopt89-1791988686291.atlassian.net)

## 1. Team Contract

O Team Contract foi criado e assinado pelos dois membros no Sprint 1:
anexo `Team Contract — TaskFlow.pdf` na issue **SCRUM-13** ("Criar Team
Contract e registos Scrum"), juntamente com `Scrum_Sprint1_TaskFlow.pdf`.

## 2. Rotação do Product Owner

O enunciado exige que o papel de Product Owner rode entre os membros, com cada
membro a desempenhá-lo pelo menos uma vez.

| Sprint | Product Owner | Objetivo (do Jira) |
|---|---|---|
| Sprint 1 — Protótipo inicial | **Simão Pereira** | Protótipo funcional (criar, listar, concluir tarefas), repositório GitHub, testes e CI inicial |
| Sprint 2 | **Tiago Bolota** | Consolidar o protótipo, testes no GitHub Actions e documentação da arquitetura |
| Sprint 3 | **Simão Pereira** | Análise de código com IA na pipeline, configuração versionada e reprodutibilidade |
| Sprint 4 | **Tiago Bolota** | Observabilidade (métricas, dashboard, alertas com IA), DAST e documentação |
| Sprint 5 | **Simão Pereira** | Ver secção 3 |

Cada membro foi Product Owner pelo menos uma vez: Simão Pereira nos Sprints 1,
3 e 5 e Tiago Bolota nos Sprints 2 e 4, alternando em todos os sprints.

## 3. Sprint 5 — Planning

**Product Owner:** Simão Pereira
**Sprint no Jira:** "Sprint 5", de 26/11 a 07/12/2026 (entrega final do projeto)

**Objetivo do sprint:** completar o ciclo CI/CD com entrega contínua,
melhorar a experiência de utilização para a demonstração final e consolidar
as evidências exigidas pelo enunciado (Architectural Feedback no Jira, Scrum,
relatório IEEE).

### Sprint Backlog

| ID | Jira | Item | Prioridade | Critério de conclusão |
|---|---|---|---|---|
| S5-1 | SCRUM-40 | Melhorar a interface principal | Alta | Redesign responsivo e acessível, sem código inline (CSP), testes a passar e validado num browser |
| S5-2 | SCRUM-41 | Containerizar e fazer deploy contínuo | Alta | Imagem Docker construída e testada no CI; publicação automática após a pipeline passar na `main` |
| S5-3 | SCRUM-42 | Architectural Feedback no Jira com label | Alta | Uma issue por entrada AFL, com causa raiz, decisão exposta e correção estrutural |
| S5-4 | SCRUM-43 | Testes assistidos por IA | Média | Testes sugeridos pelo modelo, revistos pela equipa, com taxa de aproveitamento documentada |
| S5-5 | SCRUM-44 | Evidências Scrum do Sprint 5 | Alta | Planning, dailies, review e retrospetiva registados; rotação de PO documentada |
| S5-6 | SCRUM-45 | Relatório final IEEE e preparação da demo | Alta | Relatório até 10 páginas no template IEEE; guião da demonstração |
| S5-7 | SCRUM-46 | Pequenas correções técnicas | Baixa | Endereço configurável em `scripts/ai-alerts.js`; contagem do `npm test`; decisão sobre o AI Gate ser bloqueante |
| S5-8 | SCRUM-51 | Reprodutibilidade das ferramentas de IA (padrão P2) — acrescentado a 02/12 | Alta | As 3 ferramentas de IA executadas várias vezes em mais de uma máquina; causa da instabilidade identificada e mitigação verificada |

Durante o sprint foram também registadas no Jira as falhas AFL-10 a AFL-13
(SCRUM-47 a SCRUM-50), com a label `Architectural-Feedback`.

### Definition of Done (Sprint 5)

- Pipeline verde (testes, SAST, AI Gate e DAST) no commit final da tarefa.
- Sem desativar verificações nem aprovar avisos automaticamente.
- Documentação atualizada quando a tarefa muda a arquitetura ou o
  comportamento.
- Evidência registada no Jira (commit, run ou documento).

## 4. Sprint 5 — Daily Scrum

Registo das reuniões diárias: o que foi feito, o que se segue e impedimentos.

| Data | Feito | A seguir | Impedimentos |
|---|---|---|---|
| 26/11 | PR #2 (documentação SCRUM-30) integrado na `main`. **S5-1:** interface principal redesenhada (commits `2625d80`, `c91c404`). **S5-3:** 9 issues Architectural Feedback criadas no Jira (SCRUM-31 a 39) e classificação no log (commit `0396fbf`). **S5-5:** este registo; Sprint 4 registado no Jira (retroativamente, com as SCRUM-25 a 30) e Sprint 5 criado e iniciado com as SCRUM-40 a 46 | S5-2 (Docker e deploy), S5-4 | POs dos Sprints 1–3 por confirmar |
| 02/12 | **S5-2:** `Dockerfile`, jobs `docker` e `publish` no CI e documentação (commits `ab0c42f`, `ea91d42`, `cb72c79`; PR #3). **S5-4:** sugestões de testes com IA, revistas pela equipa, com taxa de aproveitamento documentada (commits `db4d0cc`, `198216d`, `bcb22ce`; PR #4); o esquema das sugestões excedia o orçamento de tokens (AFL-10, commit `db17ee8`). **S5-7:** endereço configurável na análise de alertas, `npm test` com a contagem exata e decisão de manter o AI Gate bloqueante (commits `e78b6ee`, `52a9d9a`; PR #5). Caminho relativo corrigido para Windows e mensagem clara com a porta ocupada (commit `da74fa0`). POs dos Sprints 1–3 registados | Testes também em Windows no CI; verificar a reprodutibilidade das ferramentas de IA (padrão P2) | — |
| 03/12 | **AFL-11:** job `windows` no CI, obrigatório para publicar (commit `534812d`). **AFL-12:** vulnerabilidade crítica no `cross-spawn` corrigida e gate SCA (`npm audit`) no job `quality` (commits `b44442b`, `66db2ef`). PR #6 integrado. **S5-8** criado no Jira (SCRUM-51): workflow "Reprodutibilidade da IA" (commit `882d11b`), AFL-13 encontrado e corrigido (commit `8dac7ff`), experiência do reinício do Ollama (commit `c650725`) e mitigação `keepAlive: 0` (commit `7104d87`), com 18/18 textos iguais no run #4; resultados em `docs/reprodutibilidade-ai-gate.md` (commit `3fae7b5`). PR #7 integrado; CI/CD #83 verde na `main`, com a imagem publicada. **Jira:** AFL-10 a 13 registados (SCRUM-47 a 50) e todas as issues com a mesma estrutura | Sprint Review e retrospetiva; relatório IEEE e guião da demonstração (S5-6); tornar público o pacote da imagem no GitHub Container Registry | — |

## 5. Sprint 5 — Review

**Estado a 03/12/2026.** A reunião de review, com a demonstração, realiza-se
no fim do sprint e é registada no fim desta secção.

### Itens concluídos

| ID | Jira | Item | Evidência |
|---|---|---|---|
| S5-1 | SCRUM-40 | Interface principal | Commits `2625d80` e `c91c404`; validada no Chromium (desktop, telemóvel e modo escuro), sem violações de CSP |
| S5-2 | SCRUM-41 | Docker e entrega contínua | PR #3; jobs `docker` e `publish`; imagem `ghcr.io/simao-pb/taskflow-xops` publicada a cada push para a `main` com a pipeline verde |
| S5-3 | SCRUM-42 | Architectural Feedback no Jira | 13 issues com a label `Architectural-Feedback` (SCRUM-31 a 39 e 47 a 50), uma por entrada do log |
| S5-4 | SCRUM-43 | Testes assistidos por IA | PR #4; `docs/testes-assistidos-ia.md` com a taxa de aproveitamento e exemplos |
| S5-7 | SCRUM-46 | Pequenas correções técnicas | PR #5; decisão sobre o AI Gate registada no Architectural Feedback Log |
| S5-8 | SCRUM-51 | Reprodutibilidade das ferramentas de IA (P2) | PR #7; runs #1 a #4 do workflow "Reprodutibilidade da IA"; `docs/reprodutibilidade-ai-gate.md` |

### Itens não concluídos

| ID | Jira | Item | Falta |
|---|---|---|---|
| S5-5 | SCRUM-44 | Evidências Scrum | Reunião de review e retrospetiva |
| S5-6 | SCRUM-45 | Relatório IEEE e demonstração | Relatório final e guião da demonstração |

### Incremento entregue

- Pipeline com 5 jobs, todos verdes no CI/CD #83 (`main`, commit
  `f827655`):
  - `quality`: sintaxe, testes, SAST, SCA e AI Gate;
  - `dast`: OWASP ZAP;
  - `docker`: imagem e health check;
  - `windows`: sintaxe e testes;
  - `publish`: publicação da imagem.
- 125 testes automáticos a passar.
- Três ferramentas de IA com configuração versionada e reprodutibilidade
  verificada: AI Gate (bloqueante), análise de alertas e sugestões de testes
  (informativas).
- Quatro falhas novas registadas e corrigidas durante o sprint (AFL-10 a
  AFL-13). Duas delas (AFL-11 e AFL-12) mostraram verificações que a pipeline
  não fazia: testes em Windows e análise das dependências (SCA).

### Reunião de review

*A registar na reunião:* data, demonstração feita e feedback recebido.

## 6. Sprint 5 — Retrospetiva

### O que correu bem

- **AI Gate estável:** desde o `maxLength` (run #36) não voltou a bloquear a
  pipeline sem razão, e as aprovações manuais não precisaram de nenhuma entrada
  nova. Por isso foi possível mantê-lo bloqueante (S5-7).
- **Falhas transformadas em melhorias:** cada falha foi registada no
  Architectural Feedback Log e no Jira, com a causa raiz e uma correção
  estrutural. São 13 entradas no total, 4 delas neste sprint (AFL-10 a 13).
- **PRs pequenos e verificados:** do PR #2 ao PR #8, cada PR teve um objetivo
  e foi integrado com a pipeline verde.
- **Teste antes da correção:** no AFL-13, o teste de contrato foi alargado
  primeiro e falhou com o código antigo; só depois veio a correção.
- **Entrega contínua:** a imagem Docker é testada no CI e publicada
  automaticamente em cada merge na `main`.

### O que correu mal

- **Trabalho concentrado em poucos dias:** os commits do sprint estão em dois
  dias, 26/11 e 02/12. De 27/11 a 01/12 não houve atividade registada, e as
  dailies não foram regulares.
- **A pipeline não detetava tudo:** a falha em Windows (AFL-11) e a
  vulnerabilidade numa dependência (AFL-12) foram encontradas fora da
  pipeline, porque ela só testava em Linux e não analisava as dependências.
- **Correção aplicada ferramenta a ferramenta:** o problema das respostas
  cortadas (`length`) voltou pela quarta vez no AFL-13, porque o limite tinha
  sido aplicado ao AI Gate e às sugestões de testes, mas não à análise de
  alertas.
- **Jira atrasado em relação ao código:** o Sprint 4 foi registado no Jira
  retroativamente, e as evidências de algumas tarefas só foram organizadas no
  fim do sprint.
- **Entregáveis finais deixados para o fim:** o relatório IEEE e a
  demonstração (S5-6) ainda não começaram a 03/12.

### O que mudar

| Ação | Como verificar |
|---|---|
| Fazer a daily em todos os dias de trabalho, mesmo que curta, e registá-la no próprio dia | Uma linha por dia de trabalho em `docs/scrum.md` |
| Atualizar a issue do Jira no mesmo dia do commit (estado e evidência) | Jira e repositório coerentes em cada daily |
| Quando uma falha afeta um tipo de componente, corrigir todos os componentes desse tipo e cobri-los com um teste | O teste de contrato cobre as três ferramentas de IA |
| Testar no ambiente onde a equipa trabalha, além do CI em Linux | O job `windows` é obrigatório para publicar |
| Começar os entregáveis finais (relatório, demonstração) a meio do sprint, não no fim | Rascunho do relatório antes da última semana |
