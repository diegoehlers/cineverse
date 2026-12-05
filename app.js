const SUPABASE_URL = 'https://colfrwkghcxvvqhxhoya.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JRcKm_YfflN-9JtHut5EVA_Y9-O0z23';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let abaAtiva = 'Diego e Tais';
let filtroStatus = 'Todos';
let filmesCache = [];
let timeoutBusca;
let estadoVitrine = { tipo: 'movie', genero: 'top', skip: 0, carregando: false };

// Carrega perfis de forma segura
let perfis = ['Diego', 'Diego e Tais', 'Tais'];
try {
    const saved = localStorage.getItem('cineverse_perfis');
    if (saved) perfis = JSON.parse(saved);
} catch (e) {
    console.warn("Erro ao ler localStorage, usando padrão.", e);
}

function atualizarPerfisUI() {
    const containerAbas = document.getElementById('lista-abas');
    if (!containerAbas) return; // Previne erro se o HTML estiver errado
    
    containerAbas.innerHTML = '';
    
    perfis.forEach(perfil => {
        const btn = document.createElement('button');
        btn.className = `btn-aba ${perfil === abaAtiva ? 'ativo' : ''}`;
        btn.innerText = perfil;
        btn.onclick = () => mudarAba(perfil);
        containerAbas.appendChild(btn);
    });

    const selectAdicionado = document.getElementById('adicionado_por');
    const selectAssistido = document.getElementById('assistido_por');
    const selectIndicar = document.getElementById('indicar_para');

    if (selectAdicionado) {
        selectAdicionado.innerHTML = perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    }
    if (selectAssistido) {
        selectAssistido.innerHTML = '<option value="Ninguém">Quem assistiu? (Se aplicável)</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    }
    if (selectIndicar) {
        selectIndicar.innerHTML = '<option value="Ninguém">Indicar para alguém?</option>' + perfis.map(p => `<option value="${p}">${p}</option>`).join('');
    }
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

async function carregarFilmes() {
    try {
        const { data, error } = await supabaseClient.from('filmes').select('*').order('criado_em', { ascending: false });
        if (error) {
            console.error(error);
            alert("Erro ao buscar dados do Supabase. Você rodou o SQL para adicionar as novas colunas? Detalhes: " + error.message);
            return;
        }
        filmesCache = data;
        renderizarFilmes();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão com o banco de dados.");
    }
}

function renderizarFilmes() {
    const listaFilmes = document.getElementById('lista-filmes');
    if (!listaFilmes) return;
    listaFilmes.innerHTML = '';
    
    let filtrados = filmesCache.filter(filme => {
        // Se a coluna não existir, assume valor padrão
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
        const capa = filme.capa_url ? filme.capa_url : 'https://via.placeholder.com/300x450/1f1f1f/ffffff?text=Sem+Capa';
        const estrela = filme.favorito ? '⭐' : '☆';
        const nota = filme.nota > 0 ? `<span class="nota-badge">★ ${filme.nota}/10</span>` : '';
        
        let infoExtra = `<span class="badge">${filme.status}</span>`;
        if (filme.status === 'Assistido' && filme.assistido_por && filme.assistido_por !== 'Ninguém') {
            infoExtra = `<span class="badge" style="background-color:#fff; color:#000;">✅ Por: ${filme.assistido_por}</span>`;
        }

        let bannerIndicacao = '';
        if (filme.indicado_para === abaAtiva && filme.indicado_por && filme.indicado_por !== 'Ninguém') {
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
        if (indicado_por === indicar_para) indicado_por = 'Ninguém'; 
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
        let addPor = f.adicionado_por || 'Diego e Tais';
        let indPara = f.indicado_para || 'Ninguém';
        return (addPor === abaAtiva || indPara === abaAtiva) && f.status === 'Quero assistir';
    });
    if (paraAssistir.length === 0) {
        alert('Nenhum filme na lista "Quero assistir" desta aba!');
        return;
    }
    const sorteado = paraAssistir[Math.floor(Math.random() * paraAssistir.length)];
    alert(`🎬 O escolhido da vez foi:\n\n${sorteado.titulo} (${sorteado.ano})\nGênero: ${sorteado.genero}`);
});

// --- LÓGICA DO STREMIO ---
const stremioInput = document.getElementById('stremio-search');
const stremioResultados = document.getElementById('stremio-resultados');
const btnCarregarMais = document.getElementById('btn-carregar-mais');
const filtrosGeneros = document.getElementById('filtros-generos');

function renderizarCards(lista, append = false) {
    if (!stremioResultados) return;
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
    if (estadoVitrine.carregando || !btnCarregarMais) return;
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
        stremioResultados.innerHTML = '<p style="color:#e50914">Erro ao carregar filmes.</p>';
    } finally {
        estadoVitrine.carregando = false;
        btnCarregarMais.disabled = false;
        btnCarregarMais.innerText = 'Carregar Mais';
    }
}

window.carregarPorGenero = function(tipo, genero, botaoClicado) {
    if(!document.querySelectorAll('.btn-filtro')) return;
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

if (stremioInput) {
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
}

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
        stremioResultados.innerHTML = '<p style="color:#e50914">Erro na busca.</p>';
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
buscarCinemeta(false);
