# Architectural Feedback Log

**Projeto:** TaskFlow-XOps · **Sprints:** 3 a 5 · **Tarefas:** SCRUM-24, SCRUM-30 e SCRUM-42

Registo das falhas e observações da pipeline que influenciaram decisões de
arquitetura. Só inclui situações que **aconteceram de facto**, com o run do
GitHub Actions ou o commit que as comprova. Cada entrada indica a observação,
a causa, a decisão tomada e o que ficou por resolver.

## Resumo

| ID | Data | Origem | Falha / observação | Decisão |
|---|---|---|---|---|
| AFL-01 | 18/11 | CI #6 | `npm ci` falhou: `package-lock.json` desatualizado | Lockfile sempre versionado com o `package.json` |
| AFL-02 | 18/11 | CI #8 | AI Gate FAIL com falso positivo ALTA | Prompt da IA melhorado e versionado |
| AFL-03 | 19/11 | CI #10 | AI Gate FAIL com 2 falsos positivos ALTA em `json()` | Aprovações manuais associadas ao SHA256 do ficheiro |
| AFL-04 | 19/11 | CI #15 | Aprovação deixou de corresponder a um aviso repetido com outra redação | Correspondência por assinatura (linhas + início da descrição) |
| AFL-05 | 19/11 | CI #17 | AI Gate com `length`: JSON cortado | `num_predict` 1200 → 2400, timeout 180 → 300 s |
| AFL-06 | 21/11 | CI #19–#21, #31–#34 | `length` voltou, sem alterações ao código | Versão do Ollama fixa (insuficiente) e depois `maxLength` no esquema |
| AFL-07 | 21/11 | CI #20 (DAST) | ZAP: 6 avisos de cabeçalhos de segurança | Módulo de cabeçalhos, CSP sem `'unsafe-inline'`, JS/CSS fora do HTML |
| AFL-08 | 21/11 | CI #20–#23 (DAST) | Spider do ZAP não chega ao dashboard nem à API | Limitação documentada; rotas cobertas por testes automáticos |
| AFL-09 | 21/11 | Testes de mutação | Testes antigos não detetavam erros de fronteira nos alertas | Testes nos limites exatos de cada regra |
| AFL-10 | 26/11 | Workflow de sugestões de testes #1 | Resposta da IA cortada (`length`): esquema maior do que o `num_predict` | Limites na configuração e teste de contrato do orçamento de tokens |
| AFL-11 | 02/12 | `npm test` local em Windows | Teste falha em Windows, passa no CI (Linux) | Caminho normalizado e job `windows` no CI |
| AFL-12 | 02/12 | Log do CI (aviso do `npm ci`) | Vulnerabilidade crítica numa dependência sem bloquear a pipeline | Dependência atualizada e gate SCA (`npm audit`) |
| AFL-13 | 02/12 | Reprodutibilidade da IA #1 | Análise de alertas cortada (`length`): esquema sem `maxLength` | Limites versionados e teste de contrato alargado às três ferramentas |

## Classificação (padrão P1 do enunciado)

Cada entrada está registada no Jira como issue com a label
`Architectural-Feedback`. O tipo de decisão arquitetural exposta segue as
categorias do enunciado. Chaves no Jira: AFL-01 a AFL-09 → SCRUM-31 a
SCRUM-39; AFL-10 a AFL-13 → SCRUM-47 a SCRUM-50.

| ID | Origem | Decisão arquitetural exposta | Correção estrutural |
|---|---|---|---|
| AFL-01 | Falha de build | **Dependência** — o `package.json` e o `package-lock.json` podiam divergir | Lockfile versionado em conjunto; `npm ci` estrito |
| AFL-02 | Falha do AI Gate | **Acoplamento** — a pipeline depende de um componente não determinístico como gate bloqueante | Instruções e entrada do modelo estruturadas (linhas numeradas, máximo de problemas) |
| AFL-03 | Falha do AI Gate | **Contrato de interface** — não havia contrato para exceções revistas pela equipa | Aprovações versionadas, ligadas ao SHA256 do ficheiro |
| AFL-04 | Falha do AI Gate | **Contrato de interface** — assumia-se que a IA repete o mesmo texto | Correspondência por assinatura (gravidade, linhas, início da descrição) |
| AFL-05 | Falha do AI Gate | **Contrato de interface** — o esquema da resposta não limitava o tamanho | Mais tokens e tempo (correção de sintoma) |
| AFL-06 | Falha do AI Gate | **Dependência** (runtime sem versão) e **contrato de interface** (esquema sem `maxLength`) | Versão do Ollama fixa e `maxLength` no esquema JSON |
| AFL-07 | Gate DAST | **Acoplamento** — JavaScript e CSS embutidos no HTML impediam uma CSP restritiva | JS/CSS em ficheiros próprios; módulo único de cabeçalhos |
| AFL-08 | Gate DAST | **Acoplamento** — as rotas da API só são descobertas através do JavaScript do frontend | Limitação documentada; rotas cobertas por testes |
| AFL-09 | Gate de testes (mutação) | **Contrato de interface** — os limiares em `config/monitoring-alerts.json` não tinham testes nas fronteiras | Testes nos valores exatos de cada limite |
| AFL-10 | Workflow de IA (informativo) | **Contrato de interface** — os limites do esquema JSON não estavam ligados ao orçamento de tokens do modelo | Limites versionados e teste de contrato que verifica que cabem no `num_predict` |
| AFL-11 | Gate de testes (fora da pipeline) | **Dependência** — a pipeline validava só um sistema operativo (Linux), e o código dependia implicitamente do separador de caminhos `/` | Caminho normalizado para `/`; job `windows` com sintaxe e testes, obrigatório para publicar |
| AFL-12 | Gate de segurança em falta | **Dependência** — as dependências de terceiros não eram verificadas: o SAST só analisa o código da equipa | Dependência atualizada; passo SCA (`npm audit --audit-level=high`) no job `quality` |
| AFL-13 | Workflow de IA (verificação P2) | **Contrato de interface** — a correção do AFL-10 não tinha sido aplicada à terceira ferramenta de IA, e o teste de contrato não a cobria | `maxLength` na análise de alertas, limites na configuração e teste de contrato que cobre as três ferramentas |

AFL-01 a AFL-06 correspondem a runs falhados. AFL-07 a AFL-09 são achados dos
gates (DAST ainda não bloqueante e testes de mutação) que expuseram decisões
de arquitetura, registados pelo mesmo processo. AFL-10 é um run falhado do
workflow informativo de IA. AFL-11 e AFL-12 são falhas que a pipeline **não**
detetou (um teste em Windows e uma vulnerabilidade numa dependência) e que
levaram a alargá-la. AFL-13 foi encontrado pela verificação de
reprodutibilidade (P2), ao executar a mesma ferramenta várias vezes.

## Insight arquitetural principal

**O componente não determinístico (AI Gate) foi a origem de quase todas as
falhas da pipeline.** Até 21/11 foram executados 39 runs na `main` e no branch
de trabalho. Dos 11 que falharam:

| Causa | Runs falhados |
|---|---|
| AI Gate — falsos positivos ALTA (AFL-02 a AFL-04) | 3 (#8, #10, #15) |
| AI Gate — resposta cortada `length` (AFL-05, AFL-06) | 7 (#17, #19, #20, #21, #31, #33, #34) |
| Dependências (AFL-01) | 1 (#6) |
| Testes automáticos, SAST ou DAST | **0** |

As verificações determinísticas (sintaxe, 87 testes, ESLint Security, ZAP)
nunca bloquearam a pipeline sem razão. O AI Gate bloqueou-a 10 vezes, e em
nenhuma delas por uma vulnerabilidade real confirmada.

**Consequência para a arquitetura:** um modelo de IA dentro de um gate
bloqueante precisa de limites estruturais à sua volta — esquema de resposta
com tamanhos máximos, validação da resposta, aprovações específicas e
versionadas, e versões fixas do *runtime*. Melhorar só as instruções do modelo
(prompt) não chegou. Sem esses limites, o gate trava a equipa mais vezes do
que protege o código.

### Decisão: o AI Gate continua bloqueante (S5-7 · SCRUM-46, 26/11)

Com os limites estruturais aplicados, a equipa decidiu **manter o AI Gate como
gate bloqueante**.

| Período | Runs do CI | Falhados pelo AI Gate |
|---|---|---|
| Até ao `maxLength` (#1–#34) | 34 | 10 |
| Depois do `maxLength` (#36–#64) | 29 | **0**, todos à primeira tentativa |

Nesses 29 runs, o código de `src/` mudou (interface do Sprint 5, Docker) e as
aprovações manuais (`config/ai-gate-approvals.json`) não precisaram de nenhuma
entrada nova: não mudam desde 19/11.

**Porquê bloqueante:**

- O motivo para o tornar informativo (bloqueios sem razão) deixou de se
  verificar depois das correções estruturais.
- Um aviso novo continua a exigir revisão humana e uma aprovação versionada,
  nunca uma aprovação automática.
- A análise de código com IA é um dos objetivos do projeto; como informativa,
  deixaria de ter efeito na entrega.

**O que fica de fora do gate:** a análise de alertas (`ai-alerts.js`) e as
sugestões de testes (`ai-test-suggestions.yml`) continuam informativas, porque
o resultado delas não decide se o código é entregue.

**Quando rever a decisão:** se voltar a haver falhas do AI Gate sem
vulnerabilidade real (novo AFL), a primeira opção é bloquear apenas avisos
ALTA, antes de o tornar só informativo.

## Entradas detalhadas

### AFL-01 — Dependências fora do lockfile

- **Observação:** run #6 (commit `bba14ee`) falhou em `npm ci`:
  `npm error Missing: deep-is@0.1.4 from lock file` (e outras dependências do
  ESLint).
- **Causa:** o `package.json` tinha novas dependências de desenvolvimento,
  mas o `package-lock.json` não foi atualizado no mesmo commit.
- **Decisão:** commit `8911fd1` regenera o lockfile; run #7 verde. O CI usa
  `npm ci`, que exige lockfile sincronizado — falha cedo em vez de instalar
  versões diferentes das testadas localmente.

### AFL-02 — Falso positivo ALTA bloqueia a integração do AI Gate

- **Observação:** run #8 (commit `d36cf92`, primeira integração do AI Gate)
  terminou com FAIL: aviso ALTA na linha 34 sobre o "caminho do ficheiro CSS
  não ser seguro" — o caminho era fixo, não controlado pelo utilizador — e um
  aviso MEDIA a pedir validação que já existia.
- **Decisão:** commit `33c87fa` reescreve as instruções do modelo, envia o
  código com as linhas numeradas (para as linhas reportadas serem
  verificáveis) e reduz o máximo de problemas de 3 para 2; run #9 verde. Mais
  tarde, as instruções passaram a estar versionadas em
  `config/ai-gate-prompt.txt` (commit `b9cb5eb`, SCRUM-22).

### AFL-03 — Falsos positivos recorrentes na função `json()`

- **Observação:** run #10 (commit `3bc9fb2`) com FAIL: dois avisos ALTA
  ("execução arbitrária de código") sobre validação que o código já fazia.
- **Decisão:** commit `eccf122` introduz aprovações manuais em
  `config/ai-gate-approvals.json`, **associadas ao SHA256 do ficheiro** e a
  problemas concretos; run #11 verde. Avisos novos ou noutra versão do
  ficheiro continuam a bloquear.

### AFL-04 — Aprovação não reconhece o mesmo aviso com outra redação

- **Observação:** run #15 (commit `ad2ff72`) com FAIL: o modelo voltou a
  reportar o falso positivo de `json()`, duas vezes na linha 10, com texto
  diferente do aprovado.
- **Causa:** a correspondência exigia texto exatamente igual, mas o modelo
  não repete as descrições (ver `docs/reprodutibilidade-ai-gate.md`).
- **Decisão:** commit `7bf054d` acrescenta correspondência por assinatura:
  mesma gravidade, linha numa lista permitida e descrição que começa pelos
  mesmos ≥ 60 caracteres. Run #16 verde.
- **Risco aceite:** a exceção fica mais larga do que uma correspondência
  exata; é limitada pelo hash do ficheiro, pelas linhas e pela gravidade.

### AFL-05 — Resposta da IA cortada (`length`)

- **Observação:** run #17 (commit `b3a2f05`):
  `Erro na analise: A IA devolveu um JSON inválido ou incompleto. Motivo de
  conclusão: length`.
- **Decisão:** commit `81f10e7` aumenta `num_predict` de 1200 para 2400 e o
  timeout de 180 000 para 300 000 ms; run #18 verde.
- **Avaliação posterior:** a correção tratou o sintoma — o problema voltou
  (AFL-06).

### AFL-06 — `length` volta sem alterações ao código

- **Observação:** runs #19, #20 e #21 (21/11) com `length`, com o mesmo
  `src/app.js` e configuração que tinham passado no run #18.
- **Hipótese 1 — versão do Ollama:** o workflow instalava sempre a versão mais
  recente e a v0.40.17 saiu a 20/11. Commit `08403a1` fixa a v0.40.16; runs
  #22 e #23 verdes.
- **Refutação:** nos runs #31 a #34 (mesmo `src/app.js`, mesma v0.40.16,
  temperatura 0, seed 42) o AI Gate passou **1 vez em 4**. A versão fixa
  ficou (boa prática), mas não era a causa principal.
- **Causa provável:** o esquema JSON não limitava o tamanho dos textos; quando
  o modelo entra em repetição, escreve até esgotar os tokens. A variação entre
  runs é atribuída a diferenças de hardware dos runners — **não comprovado**;
  o workflow passou a registar o processador para o confirmar.
- **Decisão:** commit `9534227` acrescenta `maxLength` ao esquema
  (400/400/300 caracteres). Resultado: **12 em 12** execuções sem `length`
  até 26/11 (#35 duas tentativas, #36, #37, #38, #39 na `main` e #40 a #45),
  contra 1 em 4 antes da correção.
- **Lição:** uma hipótese confirmada com 2 runs verdes foi refutada com mais
  repetições. Correções de componentes não determinísticos devem ser validadas
  com várias execuções sobre o mesmo código.

### AFL-07 — Cabeçalhos de segurança em falta (DAST)

- **Observação:** primeiro scan OWASP ZAP (run #20): 6 avisos — sem CSP, sem
  proteção contra *clickjacking*, sem Permissions-Policy, sem isolamento entre
  origens. Nenhum tinha sido detetado pelo SAST ou pelo AI Gate.
- **Decisão:** commit `7938872` cria `src/security-headers.js`, aplicado a
  todas as respostas. Para a CSP não precisar de `'unsafe-inline'`, o
  JavaScript e o CSS foram retirados do HTML para ficheiros próprios — uma
  alteração de estrutura do frontend motivada por uma ferramenta de segurança.
  Run #21: 6 → 2 avisos (ambos informativos). Commit `10600fe` torna o ZAP
  bloqueante para avisos novos.

### AFL-08 — Cobertura limitada do DAST

- **Observação:** o spider do ZAP só segue *links* HTML; não analisou
  `/dashboard` nem `/api/*` (chamados por JavaScript). Os URLs visitados
  também variaram entre runs (`/robots.txt` num, `/sitemap.xml` noutro).
- **Decisão:** limitação documentada em `docs/dast-zap.md`; os cabeçalhos
  dessas rotas são verificados por testes automáticos.
- **Em aberto:** dar ao ZAP a lista de rotas a visitar e testar o lado
  autenticado.

### AFL-09 — Testes que não testavam as fronteiras

- **Observação:** na SCRUM-29, quatro mutações de fronteira em
  `src/alerts.js` (`>` → `>=`, `<` → `<=`) **não eram detetadas** pelos 5
  testes de alertas existentes.
- **Decisão:** testes nos valores exatos de cada limite, lidos de
  `config/monitoring-alerts.json`; as 9 mutações testadas passaram a ser
  todas detetadas (`docs/testes-monitorizacao.md`).
- **Achado relacionado:** sem a verificação de `METRICS_TOKEN` configurado, o
  cabeçalho `Authorization: Bearer undefined` daria acesso às métricas. O
  código atual não tem o problema; um teste impede que seja introduzido.

### AFL-10 — Esquema de sugestões maior do que o orçamento de tokens

- **Observação:** primeira execução do workflow "Sugestões de testes com IA"
  (S5-4, 26/11, commit `db4d0cc`): `Motivo de conclusão: length` e "Resposta
  da IA nao e JSON valido".
- **Causa raiz:** o esquema permitia 5 × (120 + 300 + 1500) = 9600
  caracteres, muito acima do `num_predict` (2400). O `maxLength` do AFL-06 só
  evita respostas cortadas se o total máximo couber no orçamento de tokens —
  e esse total não era verificado.
- **Decisão arquitetural exposta — CONTRATO DE INTERFACE:** os limites do
  esquema de resposta e o `num_predict` estavam definidos em sítios diferentes,
  sem nenhuma regra a ligá-los.
- **Correção estrutural:** commit `db17ee8` — limites das sugestões em
  `config/ai-gate-config.json` (3 × 80/160/400) e `test/ai-limites.test.js`,
  um teste de contrato que falha se a resposta máxima de qualquer esquema de IA
  do projeto puder exceder o `num_predict`. O próprio teste detetou que um
  primeiro ajuste (código com 500 caracteres) ainda excedia o limite.
- **Resultado:** as execuções seguintes terminaram com `stop`. Os textos
  cortados aos 400 caracteres no run #2 confirmaram que o Ollama aplica o
  `maxLength` (questão em aberto no AFL-06). Detalhes em
  `docs/testes-assistidos-ia.md`.

### AFL-11 — Teste falha em Windows e passa no CI

- **Observação:** em 02/12, `npm test` no computador da equipa (Windows,
  Node 26) falhou no teste "aceita apenas ficheiros .js dentro do projeto":
  esperava `scripts/ai-gate.js` e recebeu `scripts\ai-gate.js`. No CI, todos
  os runs estavam verdes.
- **Causa raiz:** `resolverFicheiro` (`scripts/ai-test-suggest.js`) devolvia o
  resultado de `path.relative`, que usa `\` em Windows. O `ai-review.js` já
  normalizava o caminho para `/`; o script novo não. O CI corria só em Linux.
- **Decisão arquitetural exposta — DEPENDÊNCIA:** a pipeline assumia um único
  ambiente de execução (Linux), diferente do usado no desenvolvimento
  (Windows). Uma pipeline verde não garantia que o projeto funcionava onde a
  equipa o executa.
- **Correção estrutural:** commit `da74fa0` — o caminho é sempre devolvido
  com `/`; job `windows` no CI (sintaxe e testes em `windows-latest`), de que
  o job `publish` passa a depender.
- **Confirmação:** com o `path` do Windows simulado, a versão antiga devolve
  `scripts\ai-gate.js` (o erro observado) e a corrigida `scripts/ai-gate.js`;
  os caminhos fora do projeto continuam rejeitados.

### AFL-12 — Vulnerabilidade crítica numa dependência não bloqueia a pipeline

- **Observação:** em 02/12, no log do job `dast` do CI (commit `534812d`), o
  `npm ci` avisou "1 critical severity vulnerability". O `npm audit`
  identificou o `cross-spawn` 7.0.6 (GHSA-ghv9-86vm-4v8m: injeção de comandos
  em Windows ao lançar ficheiros *batch*), trazido pelo ESLint. Todos os runs
  anteriores estavam verdes.
- **Causa raiz:** a pipeline não tinha nenhuma verificação de dependências. O
  SAST (ESLint Security) analisa só o código da equipa em `src/`, e o aviso do
  `npm ci` é apenas informativo.
- **Decisão arquitetural exposta — DEPENDÊNCIA:** o projeto confiava nas
  dependências de terceiros sem as verificar. Mesmo sendo só de
  desenvolvimento (não entram na imagem Docker), correm no CI e nos
  computadores da equipa, que usam Windows, o sistema afetado.
- **Correção estrutural:** commit `b44442b` atualiza o `cross-spawn` para a
  7.1.2 (`npm audit fix`, só o `package-lock.json`). O passo **SCA**
  (`npm run sca` = `npm audit --audit-level=high`) entra no job `quality` e
  bloqueia a pipeline com vulnerabilidades altas ou críticas.
- **Confirmação:** com o `package-lock.json` antigo, `npm run sca` termina com
  erro (exit 1); com o atualizado, passa (exit 0). Testes e SAST continuam a
  passar.

### AFL-13 — Análise de alertas cortada: o esquema não tinha limites

- **Observação:** em 02/12, no primeiro run do workflow "Reprodutibilidade da
  IA" (#1, commit `882d11b`), a 2.ª execução da análise de alertas na máquina
  a terminou com "JSON inválido" ao fim de **126 s**. As outras três execuções
  levaram 5 a 9 s. O AI Gate e as sugestões de testes não falharam.
- **Causa raiz:** o esquema JSON da análise de alertas
  (`scripts/ai-alerts.js`) não tinha `maxLength`. O modelo gerou texto até
  esgotar o `num_predict` (2400) e a resposta ficou cortada, a mesma falha do
  AFL-05/06 e do AFL-10. A correção do AFL-10 (limites e teste de contrato do
  orçamento de tokens) só tinha sido aplicada ao AI Gate e às sugestões.
- **Decisão arquitetural exposta — CONTRATO DE INTERFACE:** cada ferramenta de
  IA tinha o seu próprio esquema, e o teste de contrato listava as ferramentas
  à mão. A terceira ficou de fora sem ninguém notar. A falha só aparecia em
  algumas execuções, por isso nunca tinha sido vista no uso normal.
- **Correção estrutural (commit `8dac7ff`):**
  1. Primeiro o teste: o teste de contrato (`test/ai-limites.test.js`) passou
     a cobrir a análise de alertas e falhou com o código antigo (o esquema
     nem era exportado).
  2. Depois a correção: limites em `config/ai-gate-config.json`
     (`analiseAlertas.maxCaracteres`: 400 por campo), esquema ao nível do
     módulo com `maxLength` e exportado, e erro claro quando o Ollama
     responde com `done_reason: length`.
- **Confirmação:** no run #2 do mesmo workflow, as 4 execuções da análise de
  alertas foram válidas (`stop`, 5–10 s); nos runs #3 e #4, as 6 de cada run.
  O teste de contrato cobre agora as três ferramentas de IA.

## Decisões em aberto

1. A hipótese do hardware (AFL-06) ganhou força: na verificação de
   reprodutibilidade (`docs/reprodutibilidade-ai-gate.md`), processadores de
   famílias diferentes deram textos diferentes com a mesma configuração. O
   workflow regista agora as instruções vetoriais de cada processador. (Que o
   Ollama aplica o `maxLength` ficou confirmado no AFL-10.)
2. Rever periodicamente as aprovações manuais e as regras `IGNORE` do ZAP
   sempre que o código mudar.
3. Alargar a cobertura do DAST ao dashboard e à API (AFL-08).
4. Persistência de dados, autenticação de utilizadores e deploy automático
   continuam fora do âmbito atual (ver `Documentaçaoarquitetura.pdf`).
