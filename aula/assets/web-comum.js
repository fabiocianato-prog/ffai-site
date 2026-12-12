/* FF.AI · Webinário · utilidades comuns das páginas /aula (subsessão C).
   - ENDPOINT: edge web-intake (produção) ou o servidor de prova local.
   - Rastreio da seção 4.6: pixel Meta (trackSingle/trackSingleCustom) e GA4 com o MESMO event_id do servidor.
   - Fora de ffai.ia.br o pixel NÃO carrega: os eventos vão para window.__webEventos (prova local sem sujar o dataset).
   IDs de rastreio: dona é a subsessão E (v3/e-trafego/ids-rastreio.md). Valor abaixo é o candidato do contrato. */
(function () {
  var PROD = /(^|\.)ffai\.ia\.br$/.test(location.hostname);
  var W = window.WEB = window.WEB || {};
  W.PROD = PROD;
  // só a máquina local usa o servidor de prova; ffai.ia.br e a prévia da Vercel falam com a edge real
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  W.ENDPOINT = LOCAL ? location.origin + '/functions/v1/web-intake' : 'https://qoaanghwludaicceugsa.supabase.co/functions/v1/web-intake';
  W.PIXEL_ID = '27417120574590791';
  W.GA4_ID = 'G-VW8M4SP8SY';
  window.__webEventos = window.__webEventos || [];

  // ---------- token: lido para a memória e tirado da barra ANTES de qualquer tag carregar (E, seção 4)
  var q = new URLSearchParams(location.search);
  W.params = new URLSearchParams(location.search); // cópia em memória (volta da InfinitePay traz dados da transação)
  var bruto = q.get('t') || '';
  var TOKEN = /^[A-Za-z0-9_-]{22,40}$/.test(bruto) ? bruto : '';
  if (q.has('t')) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (x) {} }
  // pv16: 16 hexadecimais por carregamento, para os eventos de antes do token (web_lp_view, web_inscricao_inicio)
  var rnd = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(rnd);
  W.pv16 = Array.prototype.map.call(rnd, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  W.tok16 = function () {
    if (!TOKEN || !window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(TOKEN)).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 16);
    }).catch(function () { return ''; });
  };

  // ---------- pixel e GA4 (só em ffai.ia.br)
  if (PROD) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    // external_id = tok16 nas páginas com token (o pixel aplica o hash); a fila do fbq guarda os eventos até o init
    W.tok16().then(function (t16) {
      if (t16) window.fbq('init', W.PIXEL_ID, { external_id: t16 }); else window.fbq('init', W.PIXEL_ID);
      window.fbq('trackSingle', W.PIXEL_ID, 'PageView');
    });
    var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + W.GA4_ID; document.head.appendChild(g);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', W.GA4_ID);
  }
  var META = {
    web_lp_view: ['ViewContent', true], web_inscricao_inicio: ['WebInscricaoInicio', false], web_inscricao: ['Lead', true],
    web_checkout_inicio: ['InitiateCheckout', true], web_ingresso_pago: ['Purchase', true], web_confirmou_whatsapp: ['Contact', true],
    web_ligacao_pedida: ['Schedule', true]
  };
  var disparados = {}; // trava por carregamento (sem storage): o mesmo event_id não sai duas vezes
  W.evento = function (nome, eventId, params) {
    if (!eventId || disparados[eventId]) return;
    disparados[eventId] = true;
    params = Object.assign({ content_name: nome === 'web_ingresso_pago' ? 'web_ingresso' : 'web_aula' }, params || {});
    var m = META[nome];
    var reg = { evento: nome, meta: m ? m[0] : null, event_id: eventId, params: params, em: new Date().toISOString() };
    window.__webEventos.push(reg);
    if (!PROD) { try { console.info('[web evento]', JSON.stringify(reg)); } catch (x) {} return; }
    // init é assíncrono (tok16): os eventos vão depois dele, na mesma fila
    W.tok16().then(function () {
      try {
        if (m && window.fbq) {
          if (m[1]) window.fbq('trackSingle', W.PIXEL_ID, m[0], params, { eventID: eventId });
          else window.fbq('trackSingleCustom', W.PIXEL_ID, m[0], params, { eventID: eventId });
        }
        if (window.gtag) window.gtag('event', nome, Object.assign({ event_id: eventId }, params));
      } catch (x) {}
    });
  };
  /** repete no pixel os eventos que o servidor gravou, com o MESMO event_id (lista "eventos" da edge) */
  W.disparar = function (lista, params) {
    (lista || []).forEach(function (e) { if (e && e.evento && e.event_id) W.evento(e.evento, e.event_id, params); });
  };

  // ---------- UTM, fbclid, fbp/fbc (ocultos da seção 4.3)
  var CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'origem'];
  // lidos só do endereço da própria página (sem guardar nada no navegador): a inscrição acontece na página de entrada
  var guard = {};
  CHAVES.forEach(function (k) { if (q.get(k)) guard[k] = q.get(k).slice(0, 150); });
  guard.landing_url = location.href.slice(0, 500);
  if (document.referrer) guard.referrer = document.referrer.slice(0, 300);
  function cookie(n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  W.ocultos = function () {
    var fbc = cookie('_fbc');
    if (!fbc && guard.fbclid) fbc = 'fb.1.' + Date.now() + '.' + guard.fbclid;
    return Object.assign({}, guard, { fbp: cookie('_fbp'), fbc: fbc, origem: guard.origem || 'webinario' });
  };

  // ---------- API
  W.api = function (corpo) {
    return fetch(W.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'rede' }; });
  };
  W.get = function (params) {
    return fetch(W.ENDPOINT + '?' + new URLSearchParams(params).toString(), { method: 'GET' })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'rede' }; });
  };
  W.token = function () { return TOKEN; };

  // ---------- sessão de reserva quando a edge não responde (mesma regra da seção 4.2: quinta 20h, 2h de folga)
  W.sessaoLocal = function () {
    var agora = Date.now(), off = -3 * 3600000;
    for (var add = 0; add <= 14; add++) {
      var b = new Date(agora + off); b.setUTCDate(b.getUTCDate() + add);
      if (b.getUTCDay() !== 4) continue;
      var ini = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 20, 0) - off;
      if (ini - agora >= 2 * 3600000) return W.rotulo(ini);
    }
    return null;
  };
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  W.rotulo = function (ms) {
    var d = new Date(ms - 3 * 3600000);
    var h = d.getUTCHours(), mi = d.getUTCMinutes();
    var hora = mi ? h + 'h' + String(mi).padStart(2, '0') : h + 'h';
    return { inicio_iso: new Date(ms).toISOString(), dia_semana: DIAS[d.getUTCDay()], data: d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()], hora: hora,
      data_curta: String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0'),
      completo: DIAS[d.getUTCDay()] + ', ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()] + ', às ' + hora };
  };
  W.preencher = function (raiz, dados) {
    (raiz || document).querySelectorAll('[data-web]').forEach(function (el) {
      var v = dados[el.getAttribute('data-web')];
      if (v !== undefined && v !== null && v !== '') el.textContent = v;
    });
  };
  // "quinta às 20h" (selo do convite, padrão da A: Transmissão quinta às 20h · chat ao vivo com a equipe)
  W.selo = function (s) { return s ? String(s.dia_semana).replace('-feira', '') + ' às ' + s.hora : 'quinta às 20h'; };
  W.reais = function (c) { return (Number(c) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  /** ingresso ligado ou não (web_config): mostra só o texto do modo certo. Antes da resposta, nenhum dos dois aparece. */
  W.aplicarModo = function (ingresso) {
    var pago = !!(ingresso && ingresso.ativo && ingresso.valor_centavos);
    W.PAGO = pago;
    document.querySelectorAll('[data-modo]').forEach(function (el) { W.mostrar(el, el.getAttribute('data-modo') === (pago ? 'pago' : 'gratis')); });
    if (pago) W.preencher(document, { ingresso_valor: W.reais(ingresso.valor_centavos) });
    return pago;
  };
  W.mostrar = function (el, sim) { if (!el) return; if (sim) el.removeAttribute('hidden'); else el.setAttribute('hidden', ''); };
})();
