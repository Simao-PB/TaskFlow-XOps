const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// Verificacao de reprodutibilidade das ferramentas de IA (padrao P2).
// O workflow ai-reproducibility.yml corre cada ferramenta duas vezes em cada
// uma de duas maquinas, com a mesma configuracao, e guarda os relatorios em
// <pasta>/<maquina>-<n>/. Este script compara-os: primeiro a DECISAO de cada
// ferramenta, depois o TEXTO devolvido pelo modelo. Nao chama o Ollama.

const FERRAMENTAS = {
    aiGate: 'ai-review.json',
    alertas: 'ai-alerts.json',
    sugestoes: 'ai-test-suggestions.json'
};

function resumo(valor) {
    return crypto.createHash('sha256').update(JSON.stringify(valor)).digest('hex').slice(0, 12);
}

// Reduz cada relatorio ao que interessa comparar. Campos como a data da
// execucao ficam de fora, porque mudam sempre.
function extrairAiGate(relatorio) {
    return {
        decisao: `${relatorio.resultadoIA} -> ${relatorio.resultado}`,
        detalhe: (relatorio.problemas || []).map(p => `${p.gravidade}@${p.linha}`).join(', ') || 'sem problemas',
        entrada: relatorio.hash,
        texto: resumo({ resumo: relatorio.resumo, problemas: relatorio.problemas })
    };
}

function extrairAlertas(relatorio) {
    return {
        // A analise de alertas nao decide nada: a "decisao" e ter devolvido
        // os tres campos validos (o script falha antes de gravar se nao).
        decisao: 'analise valida',
        detalhe: `${relatorio.totalAlertas} alerta(s)`,
        entrada: resumo(relatorio.alertas),
        texto: resumo(relatorio.analiseIA)
    };
}

function extrairSugestoes(relatorio) {
    const sugestoes = relatorio.sugestoes || [];
    return {
        // Decisao = classificacao automatica de cada teste gerado.
        decisao: sugestoes.map(s => s.resultado).join(', ') || 'sem sugestoes',
        detalhe: `${sugestoes.length} sugestao(oes)`,
        entrada: `${relatorio.ficheiro}#${relatorio.funcao}`,
        texto: resumo(sugestoes.map(({ nome, objetivo, codigo }) => ({ nome, objetivo, codigo })))
    };
}

const EXTRATORES = { aiGate: extrairAiGate, alertas: extrairAlertas, sugestoes: extrairSugestoes };

function lerExecucao(pasta) {
    const execucao = {};

    for (const [ferramenta, ficheiro] of Object.entries(FERRAMENTAS)) {
        const caminho = path.join(pasta, ficheiro);

        try {
            // eslint-disable-next-line security/detect-non-literal-fs-filename -- pastas criadas pelo proprio workflow.
            const relatorio = JSON.parse(fs.readFileSync(caminho, 'utf8'));
            // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
            execucao[ferramenta] = EXTRATORES[ferramenta](relatorio);
        } catch {
            // Sem relatorio: a ferramenta falhou (ex.: resposta invalida da IA).
            // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
            execucao[ferramenta] = { decisao: 'ERRO (sem relatorio)', detalhe: '-', entrada: '-', texto: '-' };
        }
    }

    return execucao;
}

// Compara uma lista de execucoes da mesma ferramenta.
// Uma execucao sem relatorio nunca conta como estavel: dois erros iguais nao
// provam que a ferramenta e reprodutivel.
function compararExecucoes(execucoes) {
    const validas = execucoes.filter(e => !e.decisao.startsWith('ERRO'));
    const completas = execucoes.length > 0 && validas.length === execucoes.length;
    const decisoes = new Set(validas.map(e => e.decisao));
    const entradas = new Set(validas.map(e => e.entrada));
    const textos = new Set(validas.map(e => e.texto));

    return {
        mesmaEntrada: completas && entradas.size === 1,
        decisaoEstavel: completas && decisoes.size === 1,
        textoIdentico: completas && textos.size === 1
    };
}

function avaliar(pasta) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta indicada ao script pelo workflow.
    const nomes = fs.readdirSync(pasta, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => d.name)
        .sort();

    const execucoes = Object.fromEntries(nomes.map(nome => [nome, lerExecucao(path.join(pasta, nome))]));
    const maquinas = [...new Set(nomes.map(nome => nome.split('-')[0]))];
    const resultado = {};

    for (const ferramenta of Object.keys(FERRAMENTAS)) {
        // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
        const todas = nomes.map(nome => execucoes[nome][ferramenta]);
        const porMaquina = Object.fromEntries(maquinas.map(maquina => [
            maquina,
            // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
            compararExecucoes(nomes.filter(n => n.startsWith(`${maquina}-`)).map(n => execucoes[n][ferramenta]))
        ]));

        // Experiencia do reinicio: a 1.a execucao contra a 3.a, feita depois de
        // reiniciar o Ollama (so quando existe uma 3.a execucao).
        const reinicio = Object.fromEntries(maquinas
            .filter(maquina => nomes.includes(`${maquina}-1`) && nomes.includes(`${maquina}-3`))
            .map(maquina => [
                maquina,
                // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
                compararExecucoes([execucoes[`${maquina}-1`][ferramenta], execucoes[`${maquina}-3`][ferramenta]])
            ]));

        // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
        resultado[ferramenta] = {
            // eslint-disable-next-line security/detect-object-injection -- ferramenta vem da lista fixa FERRAMENTAS.
            execucoes: Object.fromEntries(nomes.map(nome => [nome, execucoes[nome][ferramenta]])),
            mesmaMaquina: porMaquina,
            reinicio,
            todas: compararExecucoes(todas)
        };
    }

    return resultado;
}

// Ambiente de cada maquina (ficheiros ambiente-<maquina>.json gravados pelo
// workflow): versao do Ollama, digest do modelo, processador e configuracao.
function lerAmbientes(pasta) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta indicada ao script pelo workflow.
    return fs.readdirSync(pasta)
        .filter(nome => /^ambiente-[a-z0-9]+\.json$/.test(nome))
        .sort()
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- nomes filtrados acima.
        .map(nome => JSON.parse(fs.readFileSync(path.join(pasta, nome), 'utf8')));
}

function simNao(valor) {
    return valor ? 'sim' : '**não**';
}

function paraMarkdown(resultado, ambientes = []) {
    const linhas = ['# Reprodutibilidade das ferramentas de IA', ''];

    if (ambientes.length > 0) {
        linhas.push('| Máquina | Ollama | Modelo (digest) | Configuração (SHA-256) | CPU |', '|---|---|---|---|---|');
        for (const a of ambientes) {
            linhas.push(`| ${a.maquina} | ${a.ollama} | ${a.modelo} | \`${a.configuracao}\` | ${a.cpu} |`);
        }
        linhas.push('');
    }

    for (const [ferramenta, dados] of Object.entries(resultado)) {
        linhas.push(`## ${ferramenta}`, '', '| Execução | Decisão | Detalhe | Entrada | Texto |', '|---|---|---|---|---|');
        for (const [nome, e] of Object.entries(dados.execucoes)) {
            linhas.push(`| ${nome} | ${e.decisao} | ${e.detalhe} | \`${e.entrada}\` | \`${e.texto}\` |`);
        }
        linhas.push('', '| Comparação | Mesma entrada | Decisão estável | Texto idêntico |', '|---|---|---|---|');
        for (const [maquina, c] of Object.entries(dados.mesmaMaquina)) {
            linhas.push(`| Máquina ${maquina} (todas as execuções) | ${simNao(c.mesmaEntrada)} | ${simNao(c.decisaoEstavel)} | ${simNao(c.textoIdentico)} |`);
        }
        for (const [maquina, c] of Object.entries(dados.reinicio || {})) {
            linhas.push(`| Máquina ${maquina}: 1.ª vs 3.ª (Ollama reiniciado) | ${simNao(c.mesmaEntrada)} | ${simNao(c.decisaoEstavel)} | ${simNao(c.textoIdentico)} |`);
        }
        const t = dados.todas;
        linhas.push(`| Todas (as duas máquinas) | ${simNao(t.mesmaEntrada)} | ${simNao(t.decisaoEstavel)} | ${simNao(t.textoIdentico)} |`, '');
    }

    return linhas.join('\n');
}

if (require.main === module) {
    const pasta = process.argv[2];

    if (!pasta) {
        console.error('Uso: node scripts/ai-reprodutibilidade.js <pasta-com-execucoes>');
        process.exitCode = 1;
    } else {
        const resultado = avaliar(pasta);
        const markdown = paraMarkdown(resultado, lerAmbientes(pasta));

        console.log(markdown);
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- ficheiro dentro da pasta indicada.
        fs.writeFileSync(path.join(pasta, 'resultado.json'), JSON.stringify(resultado, null, 2));

        if (process.env.GITHUB_STEP_SUMMARY) {
            // eslint-disable-next-line security/detect-non-literal-fs-filename -- ficheiro do proprio GitHub Actions.
            fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown + '\n');
        }
    }
}

module.exports = { extrairAiGate, extrairAlertas, extrairSugestoes, lerExecucao, compararExecucoes, avaliar, lerAmbientes, paraMarkdown };
