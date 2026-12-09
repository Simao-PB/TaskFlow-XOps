// Dashboard de monitorizacao. Sem codigo inline (CSP): tudo e criado com
// textContent / createElement, nunca com innerHTML.

const INTERVALO_MS = 5000;

// Os mesmos limites de config/monitoring-alerts.json (so para a
// apresentacao; os alertas oficiais vem sempre de /api/alerts).
const MINIMO_PEDIDOS = 5;
const LIMITE_TAXA_ERROS = 20;

let tokenAtual = '';

const elemento = id => document.getElementById(id);

const mostrar = (id, valor) => {
    elemento(id).textContent = valor;
};

function criar(tag, classe, texto) {
    const novo = document.createElement(tag);
    if (classe) novo.className = classe;
    if (texto !== undefined) novo.textContent = texto;
    return novo;
}

function definirLigacao(estado, texto) {
    elemento('ligacao').dataset.estado = estado;
    mostrar('ligacao-texto', texto);
}

function definirEstado(texto, erro = false) {
    const estado = elemento('estado');
    estado.textContent = texto;
    estado.classList.toggle('erro', erro);
}

function mostrarSessao(ativa) {
    elemento('acesso').hidden = ativa;
    elemento('sessao').hidden = !ativa;
}

async function pedir(caminho) {
    return fetch(caminho, {
        headers: { Authorization: `Bearer ${tokenAtual}` },
        cache: 'no-store'
    });
}

function atualizarIndicadores(dados) {
    mostrar('pedidos', dados.totalPedidos);
    mostrar('erros', dados.totalErros);
    mostrar('taxa', dados.taxaErros + '%');
    mostrar('tempo', dados.tempoMedioMs + ' ms');

    const cartao = elemento('cartao-taxa');
    const critico = dados.taxaErros > LIMITE_TAXA_ERROS;
    cartao.classList.toggle('critico', critico);
    cartao.classList.toggle('saudavel', !critico && dados.totalPedidos > 0);
}

// Estado de cada rota a partir dos alertas devolvidos pela API.
function estadoDaRota(nome, valores, alertas) {
    const tipos = alertas
        .filter(alerta => alerta.rota === nome)
        .map(alerta => alerta.tipo);

    if (tipos.includes('ERROS')) return ['erros', 'Erros'];
    if (tipos.includes('LENTIDAO')) return ['lenta', 'Lenta'];
    if (valores.pedidos < MINIMO_PEDIDOS) return ['poucos', 'Poucos dados'];
    return ['', 'OK'];
}

function atualizarTabela(rotas, alertas) {
    const tabela = elemento('tabela');
    tabela.replaceChildren();

    if (rotas.length === 0) {
        const linha = criar('tr');
        const celula = criar('td', 'vazio', 'Ainda não há pedidos registados.');
        celula.colSpan = 5;
        linha.appendChild(celula);
        tabela.appendChild(linha);
        return;
    }

    const maiorTempo = Math.max(
        0.001,
        ...rotas.map(([, valores]) => valores.tempoMedioMs)
    );

    // Rotas mais lentas primeiro
    const ordenadas = [...rotas].sort(
        (a, b) => b[1].tempoMedioMs - a[1].tempoMedioMs
    );

    for (const [nome, valores] of ordenadas) {
        const [classe, texto] = estadoDaRota(nome, valores, alertas);
        const linha = criar('tr');

        const rota = criar('td');
        rota.appendChild(criar('code', '', nome));

        const tempo = criar('td');
        const grafico = criar('div', 'tempo');
        const fundo = criar('div', 'tempo-fundo');
        const barra = criar('div', 'tempo-barra' + (classe === 'lenta' ? ' lenta' : ''));
        barra.style.width = `${valores.tempoMedioMs / maiorTempo * 100}%`;
        fundo.appendChild(barra);
        grafico.append(fundo, criar('span', 'tempo-valor', `${valores.tempoMedioMs} ms`));
        tempo.appendChild(grafico);

        const estado = criar('td');
        estado.appendChild(criar('span', 'chip ' + classe, texto));

        linha.append(
            rota,
            criar('td', 'num', String(valores.pedidos)),
            criar('td', 'num', String(valores.erros)),
            tempo,
            estado
        );
        tabela.appendChild(linha);
    }
}

function atualizarInsight(rotas, dados) {
    const rotasComAmostras = rotas.filter(
        ([, valores]) => valores.pedidos >= MINIMO_PEDIDOS
    );

    if (rotasComAmostras.length === 0) {
        mostrar(
            'insight',
            'Dados insuficientes. São necessários pelo menos ' +
            `${MINIMO_PEDIDOS} pedidos por rota para avaliar o desempenho.`
        );
        return;
    }

    const [nome, valores] = rotasComAmostras.reduce(
        (a, b) => (a[1].tempoMedioMs > b[1].tempoMedioMs ? a : b)
    );

    const possivelGargalo =
        valores.tempoMedioMs > 50 &&
        valores.tempoMedioMs > dados.tempoMedioMs * 2;

    if (possivelGargalo) {
        mostrar(
            'insight',
            `Possível gargalo na rota ${nome}. ` +
            `Tempo médio: ${valores.tempoMedioMs} ms. ` +
            'A rota está acima de 50 ms e do dobro ' +
            'da média global. Recomenda-se investigação.'
        );
    } else {
        mostrar(
            'insight',
            `A rota ${nome} apresenta o maior tempo médio ` +
            `entre as rotas com pelo menos ${MINIMO_PEDIDOS} pedidos: ` +
            `${valores.tempoMedioMs} ms. ` +
            'Não foram identificados indícios de lentidão ' +
            'acima dos limites definidos.'
        );
    }
}

function atualizarAlertas(alertas) {
    const lista = elemento('lista-alertas');
    lista.replaceChildren();

    const total = elemento('total-alertas');
    total.textContent = alertas.length;
    total.classList.toggle('ativo', alertas.length > 0);

    if (alertas.length === 0) {
        lista.appendChild(criar('p', 'sem-alertas', '✓ Nenhum alerta ativo.'));
        return;
    }

    for (const alerta of alertas) {
        const caixa = criar('div', 'alerta ' + alerta.gravidade.toLowerCase());

        const topo = criar('div', 'alerta-topo');
        topo.append(
            criar('span', 'gravidade', alerta.gravidade),
            criar('span', 'alerta-tipo', alerta.tipo),
            criar('code', '', alerta.rota)
        );

        caixa.append(topo, criar('p', '', alerta.mensagem));
        lista.appendChild(caixa);
    }
}

async function atualizarAnaliseIA() {
    const resposta = await pedir('/api/alerts/analysis');
    const resultado = elemento('resultado-ia');

    if (resposta.status === 404) {
        resultado.hidden = true;
        elemento('estado-ia').hidden = false;
        mostrar('ia-data', '');
        mostrar(
            'estado-ia',
            'Ainda não existe uma análise guardada. Executa o analisador de IA (node scripts/ai-alerts.js).'
        );
        return;
    }

    if (!resposta.ok) {
        throw new Error(`Erro ao consultar a IA: HTTP ${resposta.status}`);
    }

    const relatorio = await resposta.json();
    const analise = relatorio.analiseIA;

    mostrar('ia-resumo', analise.resumo);
    mostrar('ia-causa', analise.causaPossivel);
    mostrar('ia-recomendacao', analise.recomendacao);
    mostrar(
        'ia-data',
        `Modelo: ${relatorio.modelo} · Análise de ` +
        new Date(relatorio.data).toLocaleString('pt-PT') +
        ' (não é em tempo real)'
    );
    mostrar('estado-ia', '');
    elemento('estado-ia').hidden = true;
    resultado.hidden = false;
}

async function atualizarDashboard() {
    if (!tokenAtual) return;

    try {
        const [respostaMetricas, respostaAlertas] = await Promise.all([
            pedir('/api/metrics'),
            pedir('/api/alerts')
        ]);

        if (respostaMetricas.status === 401) {
            tokenAtual = '';
            mostrarSessao(false);
            definirLigacao('erro', 'Token inválido');
            definirEstado('Token inválido (HTTP 401). Tenta novamente.', true);
            return;
        }

        if (!respostaMetricas.ok) {
            throw new Error(`Acesso falhou (HTTP ${respostaMetricas.status})`);
        }

        if (!respostaAlertas.ok) {
            throw new Error(`Erro ao consultar alertas: HTTP ${respostaAlertas.status}`);
        }

        const dados = await respostaMetricas.json();
        const { alertas } = await respostaAlertas.json();
        const rotas = Object.entries(dados.rotas);

        atualizarIndicadores(dados);
        atualizarTabela(rotas, alertas);
        atualizarInsight(rotas, dados);
        atualizarAlertas(alertas);
        await atualizarAnaliseIA();

        mostrarSessao(true);
        definirLigacao('ativo', 'Ao vivo');
        definirEstado('');
        mostrar('atualizado', 'Atualizado às ' + new Date().toLocaleTimeString('pt-PT'));
    } catch (erro) {
        definirLigacao('erro', 'Erro');
        definirEstado(erro.message, true);
    }
}

elemento('acesso').addEventListener('submit', evento => {
    evento.preventDefault();

    const campo = elemento('token');
    tokenAtual = campo.value;
    campo.value = '';

    definirEstado('A verificar o token…');
    atualizarDashboard();
});

elemento('sair').addEventListener('click', () => {
    tokenAtual = '';
    mostrarSessao(false);
    definirLigacao('desligado', 'Sem ligação');
    definirEstado('Introduz o token para consultar as métricas.');
    elemento('token').focus();
});

setInterval(atualizarDashboard, INTERVALO_MS);
