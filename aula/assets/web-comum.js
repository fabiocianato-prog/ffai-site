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
  // Google Ads e ChatGPT (ordem do Dr. 11/12 22h22: rastreio completo nas três plataformas; padrão da E em
  // v3/e-trafego/arquitetura-rastreio-tres-plataformas.md). Rótulo vazio = a conversão ainda não foi criada: não envia.
  W.GADS_ID = 'AW-18425406801';
  W.GADS_ROTULOS = { web_inscricao: '9FVfCJLIxcodENHK9dFE', web_checkout_inicio: 'Mrk_CJXIxcodENHK9dFE', web_ingresso_pago: '6DEuCI_IxcodENHK9dFE', web_ligacao_pedida: 'SyQVCJjIxcodENHK9dFE' }; // E, 11/12 22h5x (conta 996-012-2860)
  W.OAI_PIXEL_ID = '51DHobzho84rN1gYDmQAHv';
  window.__webEventos = window.__webEventos || [];

  // ---------- token: lido para a memória e tirado da barra ANTES de qualquer tag carregar (E, seção 4)
  var q = new URLSearchParams(location.search);
  W.params = new URLSearchParams(location.search); // cópia em memória (volta da InfinitePay traz dados da transação)
  var bruto = q.get('t') || '';
  var TOKEN = /^[A-Za-z0-9_-]{22,40}$/.test(bruto) ? bruto : '';
  if (q.has('t')) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (x) {} }
  // ---------- versões da /aula para teste A/B (Dr. 13/12): vídeo em todas, muda só a headline
  //   p1 = a conta (quanto dinheiro passa sem entrar) · p2 = o processo aberto (1,3% para 14%)
  //   p3 = o curioso do preço vira paciente · p4 = parar de depender da secretária (super-promessa.md da F)
  //   ?v=p1..p4 força a versão (o anúncio de cada promessa leva a sua). Sem ?v, sorteia entre as ativas e escreve ?v=
  //   no endereço (sem guardar nada no navegador: recarregar mantém a mesma versão). landing_url leva o ?v= para o banco.
  W.VERSOES_ATIVAS = ['p1', 'p2', 'p3', 'p4'];
  W.VERSAO = '';
  if (/^\/aula\/?$/.test(location.pathname)) {
    var vq = (q.get('v') || '').toLowerCase();
    W.VERSAO = W.VERSOES_ATIVAS.indexOf(vq) >= 0 ? vq : W.VERSOES_ATIVAS[Math.floor(Math.random() * W.VERSOES_ATIVAS.length)];
    if (vq !== W.VERSAO) {
      var qv = new URLSearchParams(location.search); qv.delete('t'); qv.set('v', W.VERSAO);
      try { history.replaceState(null, '', location.pathname + '?' + qv.toString() + location.hash); } catch (x) {}
    }
    document.documentElement.setAttribute('data-versao', W.VERSAO);
    // prévia da cortesia (Dr. 21/12 08h54: gratuito para as 50 primeiras inscrições): ?previa=cortesia[&restam=N] mostra o modo
    // cortesia sem depender da edge e DESLIGA o envio do formulário (prévia nunca cria inscrição).
    W.PREVIA_CORTESIA = q.get('previa') === 'cortesia';
    W.PREVIA_RESTAM = Math.max(0, Math.min(50, parseInt(q.get('restam') || '50', 10) || 0));
  }
  // medição do formulário no GA4 (coordenação 21/12, PREPARADO E DESLIGADO): clique em Continuar e erro de validação, com o campo.
  // Só GA4, sem Meta e sem dado pessoal. Liga: MEDIR_FORM_LIGADO = true.
  W.MEDIR_FORM_LIGADO = true; // ligado por ordem da coordenação (21/12 08h56)
  W.medirForm = function (nome, params) {
    if (!W.MEDIR_FORM_LIGADO || W.PREVIA_CORTESIA) return; // prévia não mede
    params = Object.assign({ versao_pagina: W.VERSAO || undefined, form_layout: document.documentElement.getAttribute('data-form') || 'padrao' }, params || {});
    (window.__webEventos = window.__webEventos || []).push({ evento: nome, params: params, em: new Date().toISOString() });
    if (!PROD) { try { console.info('[web medir]', nome, JSON.stringify(params)); } catch (x) {} return; }
    try { if (window.gtag) window.gtag('event', nome, params); } catch (x) {}
  };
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
    window.gtag('config', W.GADS_ID, { allow_enhanced_conversions: true });
    // pixel da OpenAI (fila oaiq até o script carregar); ele mesmo guarda o oppref no cookie __oppref
    !function (w, d, t, u) { if (w.oaiq) return; var q = w.oaiq = function () { q.q.push(arguments); }; q.q = []; var s = d.createElement(t); s.async = true; s.src = u; var f = d.getElementsByTagName(t)[0]; f.parentNode.insertBefore(s, f); }(window, document, 'script', 'https://bzrcdn.openai.com/sdk/oaiq.min.js');
    window.oaiq('init', { pixelId: W.OAI_PIXEL_ID });
  }
  var META = {
    web_lp_view: ['ViewContent', true], web_inscricao_inicio: ['WebInscricaoInicio', false], web_inscricao: ['Lead', true],
    web_checkout_inicio: ['InitiateCheckout', true], web_ingresso_pago: ['Purchase', true], web_confirmou_whatsapp: ['Contact', true],
    web_ligacao_pedida: ['Schedule', true]
  };
  // ChatGPT: nome do evento e o tipo de dado que a OpenAI exige; valor em centavos
  var OAI = {
    web_lp_view: ['page_viewed', 'contents'], web_inscricao: ['registration_completed', 'customer_action'],
    web_checkout_inicio: ['checkout_started', 'contents'], web_ingresso_pago: ['order_created', 'contents'],
    web_ligacao_pedida: ['appointment_scheduled', 'customer_action']
  };
  var ITEM = { item_id: 'web_ingresso', item_name: 'Ingresso do webinário', quantity: 1 };
  var disparados = {}; // trava por carregamento (sem storage): o mesmo event_id não sai duas vezes
  W.evento = function (nome, eventId, params) {
    if (!eventId || disparados[eventId]) return;
    disparados[eventId] = true;
    params = Object.assign({ content_name: nome === 'web_ingresso_pago' ? 'web_ingresso' : 'web_aula' }, W.VERSAO ? { versao_pagina: W.VERSAO } : {}, params || {});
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
          // E, 21/12 09h07: inscrição aceita também é CompleteRegistration (objetivo da campanha), mesmo eventID do servidor
          if (nome === 'web_inscricao') window.fbq('trackSingle', W.PIXEL_ID, 'CompleteRegistration', params, { eventID: eventId });
        }
        if (window.gtag) window.gtag('event', nome, Object.assign({ event_id: eventId }, params));
      } catch (x) {}
      try { W.outras(nome, eventId, params); } catch (x) {}
    });
  };
  /** GA4 padrão (begin_checkout, purchase), conversão do Google Ads e pixel da OpenAI, com o MESMO event_id.
   *  A compra usa o event_id como transaction_id: é o mesmo que o servidor manda e não carrega o token. */
  W.outras = function (nome, eventId, params) {
    var valor = typeof params.value === 'number' ? params.value : null;
    var dinheiro = valor !== null ? { value: valor, currency: 'BRL' } : {};
    if (window.gtag) {
      if (nome === 'web_checkout_inicio') window.gtag('event', 'begin_checkout', Object.assign({ items: [Object.assign({ price: valor || undefined }, ITEM)] }, dinheiro));
      if (nome === 'web_ingresso_pago') window.gtag('event', 'purchase', Object.assign({ transaction_id: eventId, items: [Object.assign({ price: valor || undefined }, ITEM)] }, dinheiro));
      var rot = W.GADS_ROTULOS[nome];
      if (rot) window.gtag('event', 'conversion', Object.assign({ send_to: W.GADS_ID + '/' + rot, transaction_id: eventId }, dinheiro));
    }
    var o = OAI[nome];
    if (o && window.oaiq) {
      var dado = { type: o[1] };
      if (valor !== null && o[1] === 'contents') { dado.amount = Math.round(valor * 100); dado.currency = 'BRL'; }
      window.oaiq('measure', o[0], dado, { event_id: eventId });
    }
  };
  /** Conversões otimizadas do Google: e-mail e telefone só em SHA-256 (a página calcula; nada em claro sai). */
  W.dadosUsuario = function (email, foneE164) {
    if (!PROD || !window.gtag || !window.crypto || !crypto.subtle) return;
    function h(v) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
    var em = String(email || '').trim().toLowerCase();
    var fo = String(foneE164 || '').replace(/[^\d]/g, ''); fo = fo ? '+' + fo : '';
    Promise.all([em ? h(em) : '', fo ? h(fo) : '']).then(function (r) {
      var u = {}; if (r[0]) u.sha256_email_address = r[0]; if (r[1]) u.sha256_phone_number = r[1];
      if (r[0] || r[1]) window.gtag('set', 'user_data', u);
    }).catch(function () {});
  };
  /** a página de obrigado recebe da edge só os hashes (nunca o e-mail ou o telefone em claro) */
  W.dadosUsuarioHash = function (ec) {
    if (!PROD || !window.gtag || !ec) return;
    var u = {}; if (ec.em) u.sha256_email_address = ec.em; if (ec.ph) u.sha256_phone_number = ec.ph;
    if (u.sha256_email_address || u.sha256_phone_number) window.gtag('set', 'user_data', u);
  };
  /** repete no pixel os eventos que o servidor gravou, com o MESMO event_id (lista "eventos" da edge) */
  W.disparar = function (lista, params) {
    (lista || []).forEach(function (e) {
      if (!e || !e.evento || !e.event_id) return;
      // o valor gravado pelo servidor (checkout e compra) vai junto, para GA4, Google Ads e ChatGPT terem o mesmo número
      var p = Object.assign({}, params || {});
      if (typeof e.value === 'number' && typeof p.value !== 'number') { p.value = e.value; p.currency = 'BRL'; }
      W.evento(e.evento, e.event_id, p);
    });
  };

  // ---------- UTM, fbclid, fbp/fbc (ocultos da seção 4.3)
  var CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'gbraid', 'wbraid', 'oppref', 'origem'];
  // lidos só do endereço da própria página (sem guardar nada no navegador): a inscrição acontece na página de entrada
  var guard = {};
  CHAVES.forEach(function (k) { if (q.get(k)) guard[k] = q.get(k).slice(0, 150); });
  guard.landing_url = location.href.slice(0, 500);
  if (document.referrer) guard.referrer = document.referrer.slice(0, 300);
  function cookie(n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  W.ocultos = function () {
    var fbc = cookie('_fbc');
    if (!fbc && guard.fbclid) fbc = 'fb.1.' + Date.now() + '.' + guard.fbclid;
    // ChatGPT: oppref do endereço (ou do cookie que o pixel gravou) e __obref; GA4: client_id do _ga (compra pelo servidor)
    var ga = (cookie('_ga').match(/^GA\d\.\d\.(\d+\.\d+)$/) || [])[1] || '';
    return Object.assign({}, guard, { fbp: cookie('_fbp'), fbc: fbc, origem: guard.origem || 'webinario',
      oppref: guard.oppref || cookie('__oppref').slice(0, 150), obref: cookie('__obref').slice(0, 150), ga_cid: ga });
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

  // ---------- sessão de reserva quando a edge não responde (Dr. 16/12: terça 20h, 2h de folga)
  W.sessaoLocal = function () {
    var agora = Date.now(), off = -3 * 3600000;
    for (var add = 0; add <= 14; add++) {
      var b = new Date(agora + off); b.setUTCDate(b.getUTCDate() + add);
      if (b.getUTCDay() !== 2) continue;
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
  // "terça às 20h" (selo do convite: Transmissão terça às 20h · chat ao vivo com a equipe; o dia vem da sessão)
  W.selo = function (s) { return s ? String(s.dia_semana).replace('-feira', '') + ' às ' + s.hora : 'terça às 20h'; };
  W.reais = function (c) { return (Number(c) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  /** ingresso ligado ou não (web_config): mostra só o texto do modo certo. Antes da resposta, nenhum dos dois aparece. */
  // cortesia (Dr. 21/12 08h54): com vaga gratuita contada no banco, o fluxo é o gratuito (sem checkout) e os textos do modo
  // "cortesia" aparecem; data-modo aceita mais de um modo separado por espaço ("gratis cortesia"). Sem vaga, volta ao pago.
  W.aplicarModo = function (ingresso, cortesia) {
    var cort = !!(cortesia && cortesia.ativa && cortesia.restantes > 0);
    var pago = !cort && !!(ingresso && ingresso.ativo && ingresso.valor_centavos);
    var modo = cort ? 'cortesia' : (pago ? 'pago' : 'gratis');
    W.PAGO = pago; W.CORTESIA = cort; W.MODO = modo;
    document.documentElement.setAttribute('data-modo-ingresso', modo);
    document.querySelectorAll('[data-modo]').forEach(function (el) {
      if (el.tagName === 'BODY') return;
      W.mostrar(el, (' ' + el.getAttribute('data-modo') + ' ').indexOf(' ' + modo + ' ') >= 0);
    });
    if (ingresso && ingresso.valor_centavos) W.preencher(document, { ingresso_valor: W.reais(ingresso.valor_centavos) });
    if (cort) W.preencher(document, { cortesia_limite: String(cortesia.limite || 50), cortesia_restantes: String(cortesia.restantes),
      cortesia_vagas: cortesia.restantes === 1 ? 'vaga gratuita' : 'vagas gratuitas' });
    return pago;
  };
  W.mostrar = function (el, sim) { if (!el) return; if (sim) el.removeAttribute('hidden'); else el.setAttribute('hidden', ''); };
})();
