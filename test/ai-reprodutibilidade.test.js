const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Importar o script nao chama o Ollama: so compara relatorios ja gravados.
const {
    extrairAiGate,
    extrairSugestoes,
    compararExecucoes,
    avaliar,
    paraMarkdown
} = require('../scripts/ai-reprodutibilidade');

const REVISAO = {
    hash: 'abc',
    resultadoIA: 'FAIL',
    resultado: 'PASS',
    resumo: 'Dois avisos.',
    problemas: [
        { linha: 10, gravidade: 'ALTA', descricao: 'd1', sugestao: 's1' },
        { linha: 15, gravidade: 'ALTA', descricao: 'd2', sugestao: 's2' }
    ]
};

test('AI Gate: decisao inclui o resultado original da IA e o final', () => {
    const e = extrairAiGate(REVISAO);

    assert.equal(e.decisao, 'FAIL -> PASS');
    assert.equal(e.detalhe, 'ALTA@10, ALTA@15');
    assert.equal(e.entrada, 'abc');
});

test('AI Gate: o mesmo texto noutra execucao da o mesmo resumo', () => {
    assert.equal(extrairAiGate(REVISAO).texto, extrairAiGate({ ...REVISAO }).texto);
    assert.notEqual(
        extrairAiGate(REVISAO).texto,
        extrairAiGate({ ...REVISAO, resumo: 'Outro texto.' }).texto
    );
});

test('sugestoes: a data e a ordem dos campos nao mudam o resumo do texto', () => {
    const base = { ficheiro: 'a.js', funcao: 'f', data: '1', sugestoes: [{ nome: 'n', objetivo: 'o', codigo: 'c', resultado: 'passa' }] };
    const outra = { ...base, data: '2', sugestoes: [{ resultado: 'passa', codigo: 'c', objetivo: 'o', nome: 'n' }] };

    assert.equal(extrairSugestoes(base).texto, extrairSugestoes(outra).texto);
    assert.equal(extrairSugestoes(base).decisao, 'passa');
});

test('distingue decisao estavel de texto identico', () => {
    const a = { entrada: 'x', decisao: 'FAIL -> PASS', texto: 't1' };
    const b = { entrada: 'x', decisao: 'FAIL -> PASS', texto: 't2' };
    const c = { entrada: 'x', decisao: 'FAIL -> FAIL', texto: 't2' };

    assert.deepEqual(compararExecucoes([a, { ...a }]), { mesmaEntrada: true, decisaoEstavel: true, textoIdentico: true });
    assert.deepEqual(compararExecucoes([a, b]), { mesmaEntrada: true, decisaoEstavel: true, textoIdentico: false });
    assert.deepEqual(compararExecucoes([a, c]), { mesmaEntrada: true, decisaoEstavel: false, textoIdentico: false });
});

test('execucoes com erro nunca contam como estaveis', () => {
    const erro = { entrada: '-', decisao: 'ERRO (sem relatorio)', texto: '-' };
    const ok = { entrada: 'x', decisao: 'FAIL -> PASS', texto: 't' };

    assert.deepEqual(compararExecucoes([erro, { ...erro }]), { mesmaEntrada: false, decisaoEstavel: false, textoIdentico: false });
    assert.equal(compararExecucoes([ok, erro]).decisaoEstavel, false);
});

test('compara por maquina e entre maquinas; relatorio em falta conta como erro', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'taskflow-repro-'));
    const gravar = (execucao, revisao) => {
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta temporaria criada pelo teste.
        fs.mkdirSync(path.join(pasta, execucao));
        if (revisao) {
            // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta temporaria criada pelo teste.
            fs.writeFileSync(path.join(pasta, execucao, 'ai-review.json'), JSON.stringify(revisao));
        }
    };

    gravar('a-1', REVISAO);
    gravar('a-2', REVISAO);
    gravar('b-1', { ...REVISAO, resumo: 'Texto diferente.' });
    gravar('b-2', null);

    try {
        const { aiGate } = avaliar(pasta);

        assert.equal(aiGate.mesmaMaquina.a.textoIdentico, true);
        assert.equal(aiGate.mesmaMaquina.b.decisaoEstavel, false);
        assert.equal(aiGate.execucoes['b-2'].decisao, 'ERRO (sem relatorio)');
        assert.equal(aiGate.todas.decisaoEstavel, false);
        assert.match(paraMarkdown({ aiGate }), /Máquina a \(todas as execuções\) \| sim \| sim \| sim/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('experiencia do reinicio: compara a 1.a com a 3.a execucao de cada maquina', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'taskflow-repro-'));
    const gravar = (execucao, revisao) => {
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta temporaria criada pelo teste.
        fs.mkdirSync(path.join(pasta, execucao));
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- pasta temporaria criada pelo teste.
        fs.writeFileSync(path.join(pasta, execucao, 'ai-review.json'), JSON.stringify(revisao));
    };

    gravar('a-1', REVISAO);
    gravar('a-2', { ...REVISAO, resumo: 'Segunda chamada, texto diferente.' });
    gravar('a-3', REVISAO);

    try {
        const { aiGate } = avaliar(pasta);

        assert.equal(aiGate.mesmaMaquina.a.textoIdentico, false);
        assert.equal(aiGate.reinicio.a.textoIdentico, true);
        assert.match(paraMarkdown({ aiGate }), /1\.ª vs 3\.ª \(Ollama reiniciado\) \| sim \| sim \| sim/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
