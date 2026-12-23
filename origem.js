/*
  PSFY, origem do visitante.

  O que este arquivo faz
  1. Na primeira visita, guarda no navegador da pessoa por onde ela chegou ao site
     (ChatGPT, Google, LinkedIn, acesso direto e assim por diante).
  2. Entrega essa informação aos formulários, que mandam junto com o lead para a Make.
  3. Nos botões de WhatsApp, acrescenta no fim da mensagem pronta uma frase curta
     dizendo por onde a pessoa encontrou a PSFY. Ela vê a frase e pode apagar.

  Não usa cookie e não identifica ninguém. A informação só sai do navegador quando a
  própria pessoa envia um formulário ou uma mensagem.

  Todas as páginas carregam este mesmo arquivo. Para desligar, basta apagar das páginas
  a linha <script defer src="/origem.js"></script>.
*/
(function () {
  'use strict';

  var CHAVE = 'psfy-origem';
  var VALIDADE_DIAS = 30;
  var DIRETO = 'acesso direto';
  var ANUNCIO = 'anúncio do Google';

  // [trecho do endereço de onde a pessoa veio, nome da fonte]. A ordem importa,
  // por isso gemini.google.com vem antes de google.
  var FONTES = [
    ['chatgpt.com', 'ChatGPT'], ['chat.openai.com', 'ChatGPT'], ['openai.com', 'ChatGPT'],
    ['claude.ai', 'Claude'],
    ['copilot.microsoft.com', 'Copilot'], ['copilot.com', 'Copilot'],
    ['perplexity.ai', 'Perplexity'],
    ['gemini.google.com', 'Gemini'],
    ['grok.com', 'Grok'], ['deepseek.com', 'DeepSeek'],
    ['linkedin.com', 'LinkedIn'], ['lnkd.in', 'LinkedIn'],
    ['instagram.com', 'Instagram'], ['facebook.com', 'Facebook'], ['youtube.com', 'YouTube'],
    ['bing.com', 'Bing'], ['duckduckgo.com', 'DuckDuckGo'], ['yahoo.com', 'Yahoo'],
    ['google.', 'Google']
  ];

  // Nomes que podem vir no utm_source de um link (por exemplo utm_source=linkedin)
  var APELIDOS = [
    ['chatgpt', 'ChatGPT'], ['openai', 'ChatGPT'], ['claude', 'Claude'], ['copilot', 'Copilot'],
    ['perplexity', 'Perplexity'], ['gemini', 'Gemini'], ['linkedin', 'LinkedIn'],
    ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'],
    ['whatsapp', 'WhatsApp'], ['google', 'Google'], ['bing', 'Bing']
  ];

  function procurar(lista, texto) {
    texto = (texto || '').toLowerCase();
    if (!texto) return '';
    for (var i = 0; i < lista.length; i++) {
      if (texto.indexOf(lista[i][0]) !== -1) return lista[i][1];
    }
    return '';
  }

  function limpar(texto) {
    return String(texto || '').replace(/[^\w.\-\/ áéíóúâêôãõçÁÉÍÓÚÂÊÔÃÕÇ]/g, '').slice(0, 80);
  }

  // Descobre a origem olhando o link de chegada e o site de onde a pessoa veio
  function detectar() {
    var params = null;
    try { params = new URLSearchParams(location.search); } catch (e) {}
    function q(nome) { return params ? limpar(params.get(nome)) : ''; }

    var ref = '';
    try {
      if (document.referrer) {
        var host = new URL(document.referrer).hostname;
        // Navegação dentro do próprio site não conta como origem
        if (host && host !== location.hostname) ref = host.replace(/^www\./, '');
      }
    } catch (e) {}

    var utm = q('utm_source');
    var fonte = '';
    var conhecida = false;

    if (q('gclid')) { fonte = ANUNCIO; conhecida = true; }
    if (!fonte && utm) {
      fonte = procurar(FONTES, utm) || procurar(APELIDOS, utm);
      conhecida = !!fonte;
      if (!fonte) fonte = utm;
    }
    if (!fonte && ref) {
      fonte = procurar(FONTES, ref);
      conhecida = !!fonte;
      if (!fonte) fonte = ref;
    }
    if (!fonte) fonte = DIRETO;

    return {
      fonte: fonte,
      conhecida: conhecida,
      ref: limpar(ref),
      utm_source: utm,
      utm_medium: q('utm_medium'),
      utm_campaign: q('utm_campaign'),
      pagina: limpar(location.pathname),
      quando: new Date().toISOString().slice(0, 10)
    };
  }

  function ler() {
    try {
      var guardado = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (guardado && guardado.fonte && guardado.ate > Date.now()) return guardado;
    } catch (e) {}
    return null;
  }

  function gravar(origem) {
    try {
      origem.ate = Date.now() + VALIDADE_DIAS * 24 * 60 * 60 * 1000;
      localStorage.setItem(CHAVE, JSON.stringify(origem));
    } catch (e) {}
  }

  // Vale a primeira origem por 30 dias. Só troca se a primeira foi acesso direto
  // e a pessoa voltou depois por um caminho que dá para identificar.
  var agora = detectar();
  var origem = ler();
  if (!origem || (origem.fonte === DIRETO && agora.fonte !== DIRETO)) {
    origem = agora;
    gravar(origem);
  }

  window.PSFY_ORIGEM = origem;

  // Junta a origem aos dados que o formulário manda para a Make.
  // O campo origem já aparece no email do lead, então a fonte entra nele também.
  window.psfyComOrigem = function (dados) {
    var saida = {};
    for (var chave in dados) {
      if (Object.prototype.hasOwnProperty.call(dados, chave)) saida[chave] = dados[chave];
    }
    saida.origem = (saida.origem ? saida.origem + ' | ' : '') + 'veio de ' + origem.fonte;
    saida.fonte = origem.fonte;
    saida.referrer = origem.ref || '';
    saida.utm_source = origem.utm_source || '';
    saida.utm_medium = origem.utm_medium || '';
    saida.utm_campaign = origem.utm_campaign || '';
    saida.primeira_pagina = origem.pagina || '';
    saida.primeira_visita = origem.quando || '';
    return saida;
  };

  // Frase que entra no fim da mensagem pronta do WhatsApp.
  // Só existe para fontes conhecidas, então nenhum texto de fora entra na mensagem.
  window.psfyFraseOrigem = function (idioma) {
    if (!origem.conhecida) return '';
    var ingles = String(idioma || document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
    if (origem.fonte === ANUNCIO) {
      return ingles ? 'I found PSFY through a Google ad.' : 'Encontrei a PSFY por um anúncio do Google.';
    }
    return ingles ? 'I found PSFY through ' + origem.fonte + '.' : 'Encontrei a PSFY pelo ' + origem.fonte + '.';
  };

  // Botões e links de WhatsApp. A frase entra na hora do clique, assim funciona também
  // nos botões que montam a mensagem depois que a página carregou.
  document.addEventListener('click', function (evento) {
    var alvo = evento.target;
    if (!alvo || typeof alvo.closest !== 'function') return;
    var link = alvo.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]');
    if (!link) return;

    var frase = window.psfyFraseOrigem();
    if (!frase) return;

    try {
      var href = link.getAttribute('href');
      var achou = /([?&]text=)([^&#]*)/.exec(href);
      if (achou) {
        if (decodeURIComponent(achou[2]).indexOf(frase) !== -1) return;
        href = href.replace(achou[0], achou[1] + achou[2] + encodeURIComponent(' ' + frase));
      } else {
        href += (href.indexOf('?') === -1 ? '?' : '&') + 'text=' + encodeURIComponent(frase);
      }
      link.setAttribute('href', href);
    } catch (e) {}
  }, true);
})();
