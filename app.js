const SUPABASE_URL = 'https://colfrwkghcxvvqhxhoya.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JRcKm_YfflN-9JtHut5EVA_Y9-O0z23';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let abaAtiva = 'Diego e Tais';
let filtroStatus = 'Todos';
let filmesCache = [];
let timeoutBusca;
let estadoVitrine = { tipo: 'movie', genero: 'top', skip: 0, carregando: false };

let perfis = JSON.parse(localStorage.getItem('cineverse_perfis')) || ['Diego', 'Diego e Tais', 'Tais'];

// --- CONTROLE DE ABAS E FILTROS ---
function atualizarPerfisUI() {
    const containerAbas = document.getElementById('lista-abas');
    containerAbas.innerHTML = '';
    
    perfis.forEach(perfil => {
        const btn = document.createElement('button');
        btn.className = `btn-aba ${perfil === abaAtiva ? 'ativo' : ''}`;
        btn.innerText = perfil;
        btn.onclick = () => mudarAba(perfil);
        containerAbas.appendChild(btn);
    });

    // Preenche os selects do MODAL
    const selectAdicionado = document.getElementById('modal-adicionado_por');
    const selectAssistido = document.getElementById('modal-assistido_por');
    const selectIndicar = document.getElementById('modal-indicar_para');

    if(selectAdicionado) selectAdicionado.innerHTML = perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    if(selectAssistido) selectAssistido.innerHTML = '<option value="Ninguém">Selecione...</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    if(selectIndicar) selectIndicar.innerHTML = '<option value="Ninguém">Ninguém</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
}

window.mudarAba = function(perfil) {
    abaAtiva = perfil;
    atualizarPerfisUI();
    document.getElementById('titulo-catalogo').innerText = `Catálogo - ${perfil}`;
    renderizarFilmes();
}

window.criarNovoPerfil = function() {
    const nome = prompt("Digite o nome da nova pessoa/aba:");
    if (nome && nome.trim() !== "" && !perfis.includes(nome.trim())) {
        perfis.push(nome.trim());
        localStorage.setItem('cineverse_perfis', JSON.stringify(perfis));
        mudarAba(nome.trim());
    }
}

window.mudarStatus = function(status, botao) {
    filtroStatus = status;
    document.querySelectorAll('.btn-status').forEach(b => b.classList.remove('ativo'));
    botao.classList.add('ativo');
    renderizarFilmes();
}

// --- RENDERIZAR CATÁLOGO ---
async function carregarFilmes() {
    const { data, error } = await supabaseClient.from('filmes').select('*').order('criado_em', { ascending: false });
    if (error) { 
        console.error(error); 
        alert("Erro ao carregar banco de dados. Verifique se rodou o SQL com as novas colunas."); 
        return; 
    }
    filmesCache = data;
    renderizarFilmes();
}

function renderizarFilmes() {
    const listaFilmes = document.getElementById('lista-filmes');
    listaFilmes.innerHTML = '';
    
    let filtrados = filmesCache.filter(filme => {
        let addPor = filme.adicionado_por || 'Diego e Tais';
        let indPara = filme.indicado_para || 'Ninguém';
        
        let pertenceAba = (addPor === abaAtiva || indPara === abaAtiva);
        let statusOk = true;
        if (filtroStatus !== 'Todos') statusOk = (filme.status === filtroStatus);

        return pertenceAba && statusOk;
    });

    if (filtrados.length === 0) {
        listaFilmes.innerHTML = '<p style="color:#aaa; width: 100%; grid-column: 1/-1; text-align:center; padding: 20px;">Nenhum título encontrado nesta aba/filtro.</p>';
        return;
    }

    filtrados.forEach(filme => {
        const capa = filme.capa_url || 'https://via.placeholder.com/300x450/1f1f1f/ffffff?text=Sem+Capa';
        
        let infoExtra = `<span class="badge">${filme.status}</span>`;
        if (filme.status === 'Assistido' && filme.assistido_por !== 'Ninguém') {
            infoExtra = `<span class="badge" style="background-color:#fff; color:#000;">✅ Por: ${filme.assistido_por}</span>`;
        }

        let bannerIndicacao = '';
        if (filme.indicado_para === abaAtiva && filme.indicado_por !== 'Ninguém') {
            bannerIndicacao = `<div class="indicacao-badge">💡 Indicado por ${filme.indicado_por}<br><small>"${filme.recomendacao || ''}"</small></div>`;
        }

        const card = document.createElement('div');
        card.className = 'card-filme';
        card.innerHTML = `
            ${bannerIndicacao}
            <img src="${capa}" alt="${filme.titulo}">
            <div class="card-info">
                <div>
                    <h3>${filme.titulo}</h3>
                    <p>${filme.genero} • ${filme.ano} • ${filme.tipo}</p>
                </div>
                <div style="margin-top: 10px;">
                    <div style="margin-bottom: 5px;">${infoExtra}</div>
                    <button class="btn-excluir" onclick="excluirFilme(${filme.id})">Excluir</button>
                </div>
            </div>
        `;
        listaFilmes.appendChild(card);
    });
}

async function excluirFilme(id) {
    if (!confirm('Tem certeza que deseja excluir?')) return;
    await supabaseClient.from('filmes').delete().eq('id', id);
    carregarFilmes();
}

// --- MODAL DE AÇÕES ---
window.abrirModal = function(item) {
    document.getElementById('modal-filme').style.display = 'flex';
    document.getElementById('modal-titulo').innerText = item.name;
    document.getElementById('modal-detalhes').innerText = `${item.releaseInfo || 'Ano N/A'} • ${item.type === 'movie' ? 'Filme' : 'Série'}`;
    document.getElementById('modal-img').src = item.poster || '';
    
    document.getElementById('modal-capa_url').value = item.poster || '';
    document.getElementById('modal-tipo').value = item.type === 'movie' ? 'Filme' : 'Série';
    
    // Reseta o form
    document.getElementById('modal-status').value = 'Quero assistir';
    document.getElementById('modal-indicar_para').value = 'Ninguém';
    document.getElementById('modal-recomendacao').value = '';
    document.getElementById('modal-adicionado_por').value = abaAtiva;
    
    atualizarCamposModal();
}

window.fecharModal = function() {
    document.getElementById('modal-filme').style.display = 'none';
}

window.atualizarCamposModal = function() {
    const status = document.getElementById('modal-status').value;
    const indicarPara = document.getElementById('modal-indicar_para').value;
    
    // Mostra campo "Quem assistiu?" se o status for Assistido
    document.getElementById('group-assistido_por').style.display = status === 'Assistido' ? 'flex' : 'none';
    
    // Mostra campo de recomendação se estiver indicando para alguém
    document.getElementById('group-recomendacao').style.display = indicarPara !== 'Ninguém' ? 'flex' : 'none';
}

document.getElementById('modal-indicar_para').addEventListener('change', atualizarCamposModal);

window.salvarFilme = async function(e) {
    e.preventDefault();
    
    const titulo = document.getElementById('modal-titulo').innerText;
    const capa_url = document.getElementById('modal-capa_url').value;
    const tipo = document.getElementById('modal-tipo').value;
    const status = document.getElementById('modal-status').value;
    const adicionado_por = document.getElementById('modal-adicionado_por').value;
    let assistido_por = document.getElementById('modal-assistido_por').value;
    const indicar_para = document.getElementById('modal-indicar_para').value;
    const recomendacao = document.getElementById('modal-recomendacao').value;

    if (status === 'Assistido' && assistido_por === 'Ninguém') {
        assistido_por = adicionado_por;
    }

    let indicado_por = 'Ninguém';
    if (indicar_para !== 'Ninguém') {
        indicado_por = adicionado_por;
        if (indicado_por === indicar_para) indicado_por = 'Ninguém'; 
    }

    // Pega ano e genero da string de detalhes (simplificado)
    const detalhes = document.getElementById('modal-detalhes').innerText.split(' • ');
    const ano = parseInt(detalhes[0]) || 2024;

    const { error } = await supabaseClient.from('filmes').insert([{ 
        titulo, genero: 'Não informado', ano, tipo, capa_url, 
        adicionado_por, status, assistido_por, indicado_por, indicado_para: indicar_para, recomendacao 
    }]);
    
    if (error) {
        alert('Erro ao adicionar: ' + error.message);
    } else {
        alert('Filme adicionado com sucesso!');
        fecharModal();
        carregarFilmes();
    }
}

// --- LÓGICA DO STREMIO ---
const stremioInput = document.getElementById('stremio-search');
const stremioResultados = document.getElementById('stremio-resultados');
const btnCarregarMais = document.getElementById('btn-carregar-mais');
const filtrosGeneros = document.getElementById('filtros-generos');

function renderizarCards(lista, append = false) {
    if (!append) stremioResultados.innerHTML = '';
    if (lista.length === 0 && !append) {
        stremioResultados.innerHTML = '<p style="color:#e50914">Nenhum resultado encontrado.</p>';
        return;
    }
    lista.forEach(item => {
        const div = document.createElement('div');
        div.className = 'stremio-item';
        div.innerHTML = `
            <img src="${item.poster}" alt="${item.name}" loading="lazy">
            <h3>${item.name}</h3>
            <p>${item.releaseInfo || 'N/A'} • ${item.type === 'movie' ? 'Filme' : 'Série'}</p>
        `;
        // AO CLICAR, ABRE O MODAL
        div.onclick = () => abrirModal(item);
        stremioResultados.appendChild(div);
    });
}

async function buscarCinemeta(append = false) {
    if (estadoVitrine.carregando) return;
    estadoVitrine.carregando = true;
    btnCarregarMais.disabled = true;
    btnCarregarMais.innerText = 'Carregando...';

    if (!append) {
        stremioResultados.innerHTML = '<p style="color:white">Carregando catálogo...</p>';
        estadoVitrine.skip = 0;
    }

    const { tipo, genero, skip } = estadoVitrine;
    let url = `https://v3-cinemeta.strem.io/catalog/${tipo}/${genero}/skip=${skip}.json`;
    
    try {
        const resposta = await fetch(url);
        const dados = await resposta.json();
        let itens = (dados.metas || []).filter(item => item.poster);

        if (itens.length === 0 && !append) {
            stremioResultados.innerHTML = '<p style="color:#e50914">Fim do catálogo.</p>';
        } else {
            renderizarCards(itens, append);
            if (itens.length < 50) btnCarregarMais.style.display = 'none';
            else btnCarregarMais.style.display = 'inline-block';
        }
    } catch (erro) {
        console.error(erro);
    } finally {
        estadoVitrine.carregando = false;
        btnCarregarMais.disabled = false;
        btnCarregarMais.innerText = 'Carregar Mais';
    }
}

window.carregarPorGenero = function(tipo, genero, botaoClicado) {
    document.querySelectorAll('.btn-filtro').forEach(btn => btn.classList.remove('ativo'));
    botaoClicado.classList.add('ativo');
    stremioInput.value = '';
    estadoVitrine.tipo = tipo;
    estadoVitrine.genero = genero;
    estadoVitrine.skip = 0;
    filtrosGeneros.style.display = 'flex';
    btnCarregarMais.style.display = 'inline-block';
    buscarCinemeta(false);
};

window.carregarMais = function() {
    estadoVitrine.skip += 100;
    buscarCinemeta(true);
};

stremioInput.addEventListener('input', (e) => {
    clearTimeout(timeoutBusca);
    const query = e.target.value.trim();
    if (query.length === 0) {
        filtrosGeneros.style.display = 'flex';
        const botaoAtivo = document.querySelector('.btn-filtro.ativo');
        carregarPorGenero(estadoVitrine.tipo, estadoVitrine.genero, botaoAtivo);
        return;
    }
    if (query.length < 3) return;
    filtrosGeneros.style.display = 'none';
    btnCarregarMais.style.display = 'none';
    timeoutBusca = setTimeout(() => buscarPorTexto(query), 600);
});

async function buscarPorTexto(query) {
    stremioResultados.innerHTML = '<p style="color:white">Buscando...</p>';
    const queryEncoded = encodeURIComponent(query);
    const urlFilmes = `https://v3-cinemeta.strem.io/catalog/movie/top/search=${queryEncoded}.json`;
    const urlSeries = `https://v3-cinemeta.strem.io/catalog/series/top/search=${queryEncoded}.json`;

    try {
        const [resFilmes, resSeries] = await Promise.all([fetch(urlFilmes), fetch(urlSeries)]);
        const dadosFilmes = await resFilmes.json();
        const dadosSeries = await resSeries.json();
        const resultados = [...(dadosFilmes.metas || []), ...(dadosSeries.metas || [])];
        renderizarCards(resultados.filter(r => r.poster).slice(0, 40), false);
    } catch (erro) {
        console.error(erro);
    }
}

document.getElementById('btn-aleatorio').addEventListener('click', () => {
    let paraAssistir = filmesCache.filter(f => {
        let addPor = f.adicionado_por || 'Diego e Tais';
        let indPara = f.indicado_para || 'Ninguém';
        return (addPor === abaAtiva || indPara === abaAtiva) && f.status === 'Quero assistir';
    });
    if (paraAssistir.length === 0) {
        alert('Nenhum filme na lista "Quero assistir" desta aba!');
        return;
    }
    const sorteado = paraAssistir[Math.floor(Math.random() * paraAssistir.length)];
    alert(`🎬 O escolhido da vez foi:\n\n${sorteado.titulo} (${sorteado.ano})`);
});

// Inicialização
atualizarPerfisUI();
carregarFilmes();
buscarCinemeta(false);
