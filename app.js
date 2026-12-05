const SUPABASE_URL = 'https://colfrwkghcxvvqhxhoya.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JRcKm_YfflN-9JtHut5EVA_Y9-O0z23';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Variáveis de Estado
let abaAtiva = 'Diego e Tais';
let filtroStatus = 'Todos';
let filmesCache = [];
let timeoutBusca;
let estadoVitrine = { tipo: 'movie', genero: 'top', skip: 0, carregando: false };

// Gerenciamento de Perfis (Abas)
let perfis = JSON.parse(localStorage.getItem('cineverse_perfis')) || ['Diego', 'Diego e Tais', 'Tais'];

// Função para desenhar os botões das abas e preencher os selects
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

    // Preenche os dropdowns do formulário
    const selectAdicionado = document.getElementById('adicionado_por');
    const selectAssistido = document.getElementById('assistido_por');
    const selectIndicar = document.getElementById('indicar_para');

    // Limpa mantendo as opções padrão
    selectAdicionado.innerHTML = perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    selectAssistido.innerHTML = '<option value="Ninguém">Quem assistiu? (Se aplicável)</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    selectIndicar.innerHTML = '<option value="Ninguém">Indicar para alguém?</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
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

// --- CARREGAR DO BANCO E RENDERIZAR ---
async function carregarFilmes() {
    const { data, error } = await supabaseClient.from('filmes').select('*').order('criado_em', { ascending: false });
    if (error) { console.error(error); return; }
    filmesCache = data;
    renderizarFilmes();
}

function renderizarFilmes() {
    const listaFilmes = document.getElementById('lista-filmes');
    listaFilmes.innerHTML = '';
    
    // Filtra os filmes baseados na Aba e no Status selecionados
    let filtrados = filmesCache.filter(filme => {
        // Filtro de Aba (Mostra se foi adicionado pela aba OU indicado para a aba)
        let pertenceAba = (filme.adicionado_por === abaAtiva || filme.indicado_para === abaAtiva);
        
        // Filtro de Status
        let statusOk = true;
        if (filtroStatus !== 'Todos') statusOk = (filme.status === filtroStatus);

        return pertenceAba && statusOk;
    });

    if (filtrados.length === 0) {
        listaFilmes.innerHTML = '<p style="color:#aaa; width: 100%; grid-column: 1/-1; text-align:center; padding: 20px;">Nenhum título encontrado nesta aba/filtro.</p>';
        return;
    }

    filtrados.forEach(filme => {
        const capa = filme.capa_url ? filme.capa_url : 'https://via.placeholder.com/300x450/1f1f1f/ffffff?text=Sem+Capa';
        const estrela = filme.favorito ? '⭐' : '☆';
        const nota = filme.nota > 0 ? `<span class="nota-badge">★ ${filme.nota}/10</span>` : '';
        
        let infoExtra = `<span class="badge">${filme.status}</span>`;
        if (filme.status === 'Assistido' && filme.assistido_por !== 'Ninguém') {
            infoExtra = `<span class="badge" style="background-color:#fff; color:#000;">✅ Por: ${filme.assistido_por}</span>`;
        }

        let bannerIndicacao = '';
        if (filme.indicado_para === abaAtiva && filme.indicado_por !== 'Ninguém') {
            bannerIndicacao = `<div class="indicacao-badge">💡 Indicado por ${filme.indicado_por}</div>`;
        }

        const card = document.createElement('div');
        card.className = 'card-filme';
        card.innerHTML = `
            ${bannerIndicacao}
            <button class="btn-favorito" onclick="toggleFavorito(${filme.id}, ${filme.favorito})">${estrela}</button>
            <img src="${capa}" alt="${filme.titulo}">
            <div class="card-info">
                <div>
                    <h3>${filme.titulo}</h3>
                    <p>${filme.genero} • ${filme.ano} • ${filme.tipo}</p>
                </div>
                <div style="margin-top: 10px;">
                    <div style="margin-bottom: 5px;">${nota} ${infoExtra}</div>
                    <button class="btn-excluir" onclick="excluirFilme(${filme.id})">Excluir</button>
                </div>
            </div>
        `;
        listaFilmes.appendChild(card);
    });
}

// --- ADICIONAR FILME ---
document.getElementById('movie-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const titulo = document.getElementById('titulo').value;
    const genero = document.getElementById('genero').value;
    const ano = parseInt(document.getElementById('ano').value);
    const tipo = document.getElementById('tipo').value;
    const capa_url = document.getElementById('capa_url').value;
    const nota = parseInt(document.getElementById('nota').value) || 0;
    const comentario = document.getElementById('comentario').value;
    
    const adicionado_por = document.getElementById('adicionado_por').value;
    const status = document.getElementById('status').value;
    let assistido_por = document.getElementById('assistido_por').value;
    const indicar_para = document.getElementById('indicar_para').value;

    if (status === 'Assistido' && assistido_por === 'Ninguém') {
        assistido_por = adicionado_por;
    }

    let indicado_por = 'Ninguém';
    if (indicar_para !== 'Ninguém') {
        indicado_por = adicionado_por;
        if (indicado_por === indicar_para) indicado_por = 'Ninguém'; // Não indicar para si mesmo
    }

    const { error } = await supabaseClient.from('filmes').insert([{ 
        titulo, genero, ano, tipo, capa_url, nota, comentario, 
        adicionado_por, status, assistido_por, indicado_por, indicado_para: indicar_para 
    }]);
    
    if (error) {
        alert('Erro ao adicionar: ' + error.message);
    } else {
        e.target.reset();
        document.getElementById('capa_url').value = '';
        carregarFilmes();
    }
});

// --- AÇÕES (EXCLUIR, FAVORITO) ---
async function excluirFilme(id) {
    if (!confirm('Tem certeza que deseja excluir?')) return;
    await supabaseClient.from('filmes').delete().eq('id', id);
    carregarFilmes();
}

async function toggleFavorito(id, statusAtual) {
    await supabaseClient.from('filmes').update({ favorito: !statusAtual }).eq('id', id);
    carregarFilmes();
}

document.getElementById('btn-aleatorio').addEventListener('click', () => {
    let paraAssistir = filmesCache.filter(f => (f.adicionado_por === abaAtiva || f.indicado_para === abaAtiva) && f.status === 'Quero assistir');
    if (paraAssistir.length === 0) {
        alert('Nenhum filme na lista "Quero assistir" desta aba!');
        return;
    }
    const sorteado = paraAssistir[Math.floor(Math.random() * paraAssistir.length)];
    alert(`🎬 O escolhido da vez foi:\n\n${sorteado.titulo} (${sorteado.ano})\nGênero: ${sorteado.genero}`);
});

// --- LÓGICA DA VITRINE (STREMIO) ---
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
        div.onclick = () => selecionarItemStremio(item);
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

const stremioInput = document.getElementById('stremio-search');
const stremioResultados = document.getElementById('stremio-resultados');
const btnCarregarMais = document.getElementById('btn-carregar-mais');
const filtrosGeneros = document.getElementById('filtros-generos');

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

async function selecionarItemStremio(item) {
    const urlMeta = `https://v3-cinemeta.strem.io/meta/${item.type}/${item.id}.json`;
    const textoOriginal = stremioResultados.innerHTML;
    stremioResultados.innerHTML = '<p style="color:white">Buscando detalhes...</p>';

    try {
        const resposta = await fetch(urlMeta);
        const dados = await resposta.json();
        const meta = dados.meta;

        document.getElementById('titulo').value = meta.name || item.name;
        document.getElementById('ano').value = meta.releaseInfo ? meta.releaseInfo.substring(0, 4) : '';
        document.getElementById('tipo').value = item.type === 'movie' ? 'Filme' : 'Série';
        document.getElementById('capa_url').value = meta.poster || item.poster;
        document.getElementById('genero').value = meta.genres ? meta.genres.join(', ') : '';
        
        stremioResultados.innerHTML = textoOriginal;
        document.getElementById('titulo').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (erro) {
        stremioResultados.innerHTML = textoOriginal;
    }
}

// Inicialização
atualizarPerfisUI();
carregarFilmes();
buscarCinemeta(false);const SUPABASE_URL = 'https://colfrwkghcxvvqhxhoya.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JRcKm_YfflN-9JtHut5EVA_Y9-O0z23';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Variáveis de Estado
let abaAtiva = 'Diego e Tais'; // Aba padrão
let filtroStatus = 'Todos'; // Filtro padrão
let filmesCache = [];
let timeoutBusca;
let estadoVitrine = { tipo: 'movie', genero: 'top', skip: 0, carregando: false };

// Elementos do DOM
const listaFilmes = document.getElementById('lista-filmes');
const stremioInput = document.getElementById('stremio-search');
const stremioResultados = document.getElementById('stremio-resultados');
const btnCarregarMais = document.getElementById('btn-carregar-mais');
const filtrosGeneros = document.getElementById('filtros-generos');

// --- CONTROLE DE ABAS E FILTROS ---
window.mudarAba = function(aba, botao) {
    abaAtiva = aba;
    document.querySelectorAll('.btn-aba').forEach(b => b.classList.remove('ativo'));
    botao.classList.add('ativo');
    renderizarFilmes();
}

window.mudarStatus = function(status, botao) {
    filtroStatus = status;
    document.querySelectorAll('.btn-status').forEach(b => b.classList.remove('ativo'));
    botao.classList.add('ativo');
    renderizarFilmes();
}

// --- CARREGAR DO BANCO E RENDERIZAR ---
async function carregarFilmes() {
    const { data, error } = await supabaseClient.from('filmes').select('*').order('criado_em', { ascending: false });
    if (error) { console.error(error); return; }
    
    filmesCache = data;
    renderizarFilmes();
}

function renderizarFilmes() {
    listaFilmes.innerHTML = '';
    
    // Filtra os filmes baseados na Aba e no Status selecionados
    let filtrados = filmesCache.filter(filme => {
        // Filtro de Aba
        let pertenceAba = false;
        if (abaAtiva === 'Diego e Tais') pertenceAba = (filme.adicionado_por === 'Diego e Tais');
        if (abaAtiva === 'Diego') pertenceAba = (filme.adicionado_por === 'Diego' || filme.indicado_para === 'Diego');
        if (abaAtiva === 'Tais') pertenceAba = (filme.adicionado_por === 'Tais' || filme.indicado_para === 'Tais');
        
        // Filtro de Status
        let statusOk = true;
        if (filtroStatus !== 'Todos') statusOk = (filme.status === filtroStatus);

        return pertenceAba && statusOk;
    });

    if (filtrados.length === 0) {
        listaFilmes.innerHTML = '<p style="color:#aaa; width: 100%; grid-column: 1/-1;">Nenhum título encontrado nesta aba/filtro.</p>';
        return;
    }

    filtrados.forEach(filme => {
        const capa = filme.capa_url ? filme.capa_url : 'https://via.placeholder.com/300x450/1f1f1f/ffffff?text=Sem+Capa';
        const estrela = filme.favorito ? '⭐' : '☆';
        const nota = filme.nota > 0 ? `<span class="nota-badge">★ ${filme.nota}/10</span>` : '';
        
        // Badges de status e quem assistiu
        let infoExtra = `<span class="badge">${filme.status}</span>`;
        if (filme.status === 'Assistido' && filme.assistido_por !== 'Ninguém') {
            infoExtra = `<span class="badge" style="background-color:#fff; color:#000;">✅ Por: ${filme.assistido_por}</span>`;
        }

        // Banner de Indicação
        let bannerIndicacao = '';
        if (filme.indicado_para === abaAtiva && filme.indicado_por !== 'Ninguém') {
            bannerIndicacao = `<div class="indicacao-badge">💡 Indicado por ${filme.indicado_por}</div>`;
        }

        const card = document.createElement('div');
        card.className = 'card-filme';
        card.innerHTML = `
            ${bannerIndicacao}
            <button class="btn-favorito" onclick="toggleFavorito(${filme.id}, ${filme.favorito})">${estrela}</button>
            <img src="${capa}" alt="${filme.titulo}">
            <div class="card-info">
                <div>
                    <h3>${filme.titulo}</h3>
                    <p>${filme.genero} • ${filme.ano} • ${filme.tipo}</p>
                </div>
                <div>
                    <div style="margin-top: 10px;">${nota} ${infoExtra}</div>
                    <button class="btn-excluir" onclick="excluirFilme(${filme.id})">Excluir</button>
                </div>
            </div>
        `;
        listaFilmes.appendChild(card);
    });
}

// --- ADICIONAR FILME ---
document.getElementById('movie-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Pega todos os valores
    const titulo = document.getElementById('titulo').value;
    const genero = document.getElementById('genero').value;
    const ano = parseInt(document.getElementById('ano').value);
    const tipo = document.getElementById('tipo').value;
    const capa_url = document.getElementById('capa_url').value;
    const nota = parseInt(document.getElementById('nota').value) || 0;
    const comentario = document.getElementById('comentario').value;
    
    const adicionado_por = document.getElementById('adicionado_por').value;
    const status = document.getElementById('status').value;
    let assistido_por = document.getElementById('assistido_por').value;
    const indicar_para = document.getElementById('indicar_para').value;

    // Se marcou como assistido mas não disse quem, coloca o dono da aba
    if (status === 'Assistido' && assistido_por === 'Ninguém') {
        assistido_por = adicionado_por === 'Diego e Tais' ? 'Ambos' : adicionado_por;
    }

    // Define quem está indicando (baseado em quem adicionou)
    let indicado_por = 'Ninguém';
    if (indicar_para !== 'Ninguém') {
        indicado_por = adicionado_por === 'Diego e Tais' ? 'Nós dois' : adicionado_por;
        // Se indicou para a mesma pessoa que adicionou, não faz sentido
        if (indicado_por === indicar_para) indicado_por = 'Ninguém';
    }

    const { error } = await supabaseClient.from('filmes').insert([{ 
        titulo, genero, ano, tipo, capa_url, nota, comentario, 
        adicionado_por, status, assistido_por, indicado_por, indicado_para 
    }]);
    
    if (error) {
        alert('Erro ao adicionar: ' + error.message);
    } else {
        e.target.reset();
        document.getElementById('capa_url').value = '';
        carregarFilmes();
    }
});

// --- AÇÕES (EXCLUIR, FAVORITO, SORTEIO) ---
async function excluirFilme(id) {
    if (!confirm('Tem certeza que deseja excluir?')) return;
    await supabaseClient.from('filmes').delete().eq('id', id);
    carregarFilmes();
}

async function toggleFavorito(id, statusAtual) {
    await supabaseClient.from('filmes').update({ favorito: !statusAtual }).eq('id', id);
    carregarFilmes();
}

document.getElementById('btn-aleatorio').addEventListener('click', () => {
    let paraAssistir = filmesCache.filter(f => {
        if (f.status !== 'Quero assistir') return false;
        if (abaAtiva === 'Diego') return f.adicionado_por === 'Diego' || f.indicado_para === 'Diego';
        if (abaAtiva === 'Tais') return f.adicionado_por === 'Tais' || f.indicado_para === 'Tais';
        return f.adicionado_por === 'Diego e Tais';
    });
    
    if (paraAssistir.length === 0) {
        alert('Nenhum filme na lista "Quero assistir" desta aba!');
        return;
    }
    const sorteado = paraAssistir[Math.floor(Math.random() * paraAssistir.length)];
    alert(`🎬 O escolhido da vez foi:\n\n${sorteado.titulo} (${sorteado.ano})\nGênero: ${sorteado.genero}`);
});

// --- LÓGICA DA VITRINE (STREMIO) ---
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
        div.onclick = () => selecionarItemStremio(item);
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

async function selecionarItemStremio(item) {
    const urlMeta = `https://v3-cinemeta.strem.io/meta/${item.type}/${item.id}.json`;
    const textoOriginal = stremioResultados.innerHTML;
    stremioResultados.innerHTML = '<p style="color:white">Buscando detalhes...</p>';

    try {
        const resposta = await fetch(urlMeta);
        const dados = await resposta.json();
        const meta = dados.meta;

        document.getElementById('titulo').value = meta.name || item.name;
        document.getElementById('ano').value = meta.releaseInfo ? meta.releaseInfo.substring(0, 4) : '';
        document.getElementById('tipo').value = item.type === 'movie' ? 'Filme' : 'Série';
        document.getElementById('capa_url').value = meta.poster || item.poster;
        document.getElementById('genero').value = meta.genres ? meta.genres.join(', ') : '';
        
        stremioResultados.innerHTML = textoOriginal;
        document.getElementById('titulo').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (erro) {
        stremioResultados.innerHTML = textoOriginal;
    }
}

// Inicialização
carregarFilmes();
buscarCinemeta(false);
