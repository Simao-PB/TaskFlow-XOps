# Reprodutibilidade das ferramentas de IA (padrão P2)

**Projeto:** TaskFlow-XOps · **Sprints:** 3 (SCRUM-23) e 5 (verificação final)

O enunciado pede que a configuração de cada ferramenta de IA esteja versionada
com o código e que a mesma ferramenta seja executada várias vezes com a mesma
configuração, para documentar se a decisão é estável, explicar a instabilidade
e aplicar uma mitigação. Este documento faz isso para as três ferramentas de IA
do projeto.

## 1. Ferramentas e configuração versionada

| Ferramenta | Script | Decisão que toma | Bloqueia a pipeline? |
|---|---|---|---|
| AI Gate | `scripts/ai-review.js` | PASS/FAIL do código (`src/app.js`) | Sim (job `quality`) |
| Análise de alertas | `scripts/ai-alerts.js` | Resumo, causa possível e recomendação dos alertas | Não |
| Sugestões de testes | `scripts/ai-test-suggest.js` | Testes propostos e classificação automática (passa/falha) | Não |

Toda a configuração está em ficheiros versionados:

| O quê | Onde | Valor |
|---|---|---|
| Modelo | `config/ai-gate-config.json` | `qwen2.5-coder:1.5b` (digest `d7372fd82851`) |
| Runtime | `.github/workflows/*.yml` | Ollama `0.40.16`, versão fixa (AFL-06) |
| Parâmetros | `config/ai-gate-config.json` | `temperature` 0, `seed` 42, `num_predict` 2400, `num_ctx` 8192, `keepAlive` 0 |
| Limites | `config/ai-gate-config.json` | `maxLength` de todos os textos (AFL-06, AFL-10, AFL-13); limite de rejeição `ALTA`; máximo de 2 problemas |
| Instruções (prompt) | `config/ai-gate-prompt.txt` (v1.1), `config/ai-test-prompt.txt` (v2) | — |
| Exceções revistas | `config/ai-gate-approvals.json` | Aprovações por SHA-256 e assinatura |

O teste de contrato `test/ai-limites.test.js` garante que a resposta máxima de
cada esquema cabe no `num_predict`.

## 2. Método

O workflow **"Reprodutibilidade da IA"** (`.github/workflows/ai-reproducibility.yml`)
corre sozinho sempre que a configuração ou as instruções da IA mudam, e também
pode ser lançado à mão:

1. Duas máquinas (jobs `executar (a)` e `executar (b)`) instalam a mesma versão
   do Ollama e do modelo e registam o ambiente: versão, digest do modelo,
   processador, instruções vetoriais e SHA-256 da configuração.
2. Cada máquina corre as três ferramentas **três vezes**: a 1.ª e a 2.ª
   seguidas; a 3.ª depois de reiniciar o Ollama.
3. O job `comparar` (`scripts/ai-reprodutibilidade.js`) separa duas perguntas:
   **a decisão é estável?** e **o texto é idêntico?** Uma execução sem
   relatório (erro) nunca conta como estável.

A entrada de cada ferramenta é sempre a mesma: o mesmo `src/app.js` (SHA-256
igual), os mesmos alertas (seis pedidos a uma rota inexistente) e a mesma
função (`separarProblemas`).

## 3. Resultados

Valores abreviados: os primeiros 8 caracteres do SHA-256 de cada texto.

### Run #1 — primeira medição (2 execuções por máquina)

Máquinas: AMD EPYC 7763 (a) e AMD EPYC 9V45 (b).

| Ferramenta | Decisão (4 execuções) | Texto |
|---|---|---|
| AI Gate | PASS → PASS nas 4 | 4 textos diferentes (linhas reportadas: 2/2, 28/127, 31/42, 2/3) |
| Sugestões | falha, passa, passa nas 4 | a-1 = a-2 = b-2; b-1 diferente |
| Alertas | **3 válidas, 1 erro** | os 3 válidos diferentes |

A execução a-2 da análise de alertas devolveu JSON inválido ao fim de 126 s
(as outras levaram 5 a 9 s): a resposta foi cortada no `num_predict`, porque o
esquema não tinha `maxLength`. Registado como **AFL-13** e corrigido.

### Run #2 — depois da correção do AFL-13

Mesmos processadores. A análise de alertas passou a dar 4 respostas válidas
(`stop`, 5–10 s). **Todos os textos foram idênticos aos do run #1, posição a
posição** (por exemplo, AI Gate a-1 = `5260857a` nos dois runs), já noutras
máquinas virtuais. A variação não era aleatória: dependia da posição da
chamada e do processador.

### Run #3 — experiência do reinício do Ollama

Máquinas: Intel Xeon 6973P-C (a) e Intel Xeon Platinum 8573C (b).

| Ferramenta | 1.ª | 2.ª (seguida) | 3.ª (Ollama reiniciado) |
|---|---|---|---|
| AI Gate | `1fd1e693` | `b813d8a9` | `1fd1e693` |
| Alertas | `0aa66869` | `a3bc1e40` | `0aa66869` |
| Sugestões | `2c718fd3` | `3e0199c9` | `2c718fd3` |

Os valores foram iguais nas duas máquinas. **A 3.ª execução, com o Ollama
reiniciado, deu sempre o mesmo texto que a 1.ª**: a diferença entre chamadas
seguidas vem do estado que o Ollama mantém entre pedidos.

### Run #4 — com a mitigação (`keepAlive: 0`)

Máquinas: AMD EPYC 9V74 (a) e AMD EPYC 9V45 (b), ambas com AVX-512.

| Ferramenta | Decisão (6 execuções) | Texto (6 execuções) |
|---|---|---|
| AI Gate | PASS → PASS nas 6 | `d9df464a` nas 6 |
| Alertas | análise válida nas 6 | `03fee31b` nas 6 |
| Sugestões | falha, passa, passa nas 6 | `00fbcf23` nas 6 |

**Com a mitigação, as 18 execuções deram o mesmo texto**: a 1.ª, a 2.ª e a 3.ª
em cada máquina, e também nas duas máquinas. Todas as comparações do relatório
deram "sim".

| Run | Commit | Processadores | Mesmo texto em cada máquina |
|---|---|---|---|
| #1 | `882d11b` | AMD 7763 / AMD 9V45 | não |
| #2 | `8dac7ff` | AMD 7763 / AMD 9V45 | não |
| #3 | `c650725` | Intel 6973P-C / Intel 8573C | só 1.ª = 3.ª |
| #4 | `7104d87` | AMD 9V74 / AMD 9V45 | **sim (3/3, nas 3 ferramentas)** |

## 4. Análise

1. **A decisão é estável; o texto não era.** Em todas as execuções medidas, o
   AI Gate decidiu PASS → PASS e as sugestões foram classificadas da mesma
   forma, mas o texto mudava. Uma decisão estável não prova que a análise o
   seja: no AI Gate, as linhas apontadas variaram entre 2 e 127.
2. **Temperatura 0 e `seed` fixa não chegam.** Com os mesmos parâmetros, o
   texto dependeu de duas coisas fora da configuração:
   - **Estado do Ollama:** a 2.ª chamada seguida dá outro texto; reiniciar o
     Ollama repõe o texto da 1.ª (run #3).
   - **Processador:** a 1.ª execução de cada máquina dá o mesmo texto em
     processadores parecidos e outro texto em processadores diferentes. O
     AMD 7763 (sem AVX-512) deu `5260857a`; os AMD com AVX-512 (9V45 nos runs
     #1–#2; 9V74 e 9V45 no run #4) deram `d9df464a`; os dois Intel deram
     `1fd1e693`. Hipótese coerente com os dados, mas não provada: o texto
     depende das instruções vetoriais usadas nos cálculos. O workflow regista
     essas instruções desde o run #4.
3. **Porque é que o AI Gate da pipeline tem sido estável:** no job `quality`,
   o AI Gate é a primeira e única chamada a um Ollama acabado de instalar, ou
   seja, está sempre na situação da "1.ª execução".
4. **A verificação encontrou uma falha real (AFL-13)**, que nenhum teste
   tinha detetado: a análise de alertas não tinha limites de tamanho.

## 5. Mitigações aplicadas

| Problema | Mitigação | Evidência |
|---|---|---|
| Respostas cortadas (`length`) | `maxLength` em todos os esquemas, com limites versionados, e teste de contrato do orçamento de tokens | AFL-06, AFL-10, AFL-13; runs #2–#3 sem erros |
| Texto muda com o estado do Ollama | `keepAlive: 0`: o modelo é descarregado depois de cada chamada, e cada chamada começa de um estado limpo | Run #3 (causa); run #4 (18/18 textos iguais) |
| Texto muda com o processador | Decisão comparada por assinatura nas aprovações (AFL-04), não por texto exato; processador registado em cada run | Runs #1–#3 |
| Falsos positivos que mudam de redação | Aprovações versionadas por SHA-256 e assinatura | AFL-03, AFL-04 |
| Runtime a mudar sem aviso | Versão do Ollama fixa e verificada no CI | AFL-06 |

## 6. Verificação do Sprint 3 (histórico)

A primeira verificação (SCRUM-23, 19/11/2026) correu o AI Gate duas vezes, à
mão, com uma configuração anterior (`num_predict` 1200, sem `maxLength`, sem
versão fixa do Ollama). A decisão final foi PASS nas duas, mas só graças às
aprovações manuais: a IA devolveu FAIL com dois avisos ALTA nas duas
execuções, em linhas diferentes (10/10 e 10/15). Na configuração atual, o
modelo deixou de reportar esses avisos como ALTA (runs #1–#3: só MEDIA, PASS
antes das aprovações).

## 7. Conclusão

As decisões das três ferramentas foram estáveis em todas as execuções
válidas. O texto não era reproduzível, mas a causa foi identificada e medida
(estado do Ollama e processador) em vez de atribuída ao "acaso" do modelo. A
verificação também revelou e corrigiu uma falha real (AFL-13). Com o
`keepAlive: 0`, a mesma ferramenta na mesma máquina passou a dar sempre o
mesmo texto (run #4: 18 de 18). Entre processadores de famílias diferentes o
texto ainda pode mudar. Por isso, as aprovações do AI Gate comparam decisões e
assinaturas, não o texto exato, e cada run regista o processador.

O custo da mitigação é pequeno: o modelo volta a ser carregado em cada chamada
(1,5B parâmetros, poucos segundos). No job `quality` não muda nada, porque o
AI Gate só faz uma chamada.
