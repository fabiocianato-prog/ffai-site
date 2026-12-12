/* FF.AI · sala da aula e replay (mesmo motor). Contrato: plano mestre v3, seções 1, 4.2, 4.5 e 4.6.
   Regras que este arquivo garante:
   - nada simulado: sem contador de pessoas, sem mensagem falsa; o chat só mostra o que está no banco;
   - a transmissão segue o relógio do SERVIDOR: quem chega atrasado entra no minuto corrente e
     ninguém passa à frente do ponto da transmissão; quem pausa ganha o botão "Voltar ao ponto";
   - o botão da ligação aparece no minuto da oferta (ao vivo pelo relógio da transmissão; no replay
     pela posição do vídeo);
   - o replay fecha de verdade no prazo (a página para o vídeo quando o prazo vence);
   - o token sai da barra do navegador ANTES de qualquer pixel; pixel e GA só em ffai.ia.br. */
(function () {
  'use strict';

  var MODO = document.body.getAttribute('data-modo') === 'replay' ? 'replay' : 'ao_vivo';
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var PROD = location.hostname === 'ffai.ia.br' || location.hostname === 'www.ffai.ia.br';
  var CFG = {
    api: LOCAL ? '/functions/v1/web-sala' : 'https://qoaanghwludaicceugsa.supabase.co/functions/v1/web-sala',
    sbUrl: 'https://qoaanghwludaicceugsa.supabase.co',
    sbKey: 'sb_publishable_MPtr5RVu9DUPTAGGmsT9Dw_CA4IcVUd',
    sbJs: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js',
    pandaApi: 'https://player.pandavideo.com.br/api.v2.js',
    pixel: '27417120574590791',
    ga: 'G-VW8M4SP8SY',
    batidaMs: 30000
  };

  // ---------- 1. token: lê, guarda na aba e tira da barra ANTES do pixel ----------
  var TOKEN = '';
  try { TOKEN = new URLSearchParams(location.search).get('t') || ''; } catch (e) {}
  if (TOKEN) {
    try { sessionStorage.setItem('web_t', TOKEN); } catch (e) {}
    history.replaceState(null, '', location.pathname);
  } else {
    try { TOKEN = sessionStorage.getItem('web_t') || ''; } catch (e) {}
  }

  // ---------- 2. rastreio (só em ffai.ia.br; local só registra no console) ----------
  var R = {
    iniciado: false,
    init: function () {
      if (R.iniciado) return; R.iniciado = true;
      if (!PROD) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', CFG.ga);
      carregarScript('https://www.googletagmanager.com/gtag/js?id=' + CFG.ga);
      /* eslint-disable */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      window.fbq('init', CFG.pixel);
      window.fbq('trackSingle', CFG.pixel, 'PageView');
    },
    // nosso nome (GA4) + nome na Meta + event_id vindo do servidor (o mesmo da CAPI)
    ev: function (nosso, meta, eventId, extra) {
      var p = { content_name: 'web_aula', sessao_id: E.sessao ? E.sessao.id : '', modo: MODO };
      for (var k in (extra || {})) p[k] = extra[k];
      if (!PROD) { console.info('[rastreio local, não enviado]', nosso, meta, eventId, p); return; }
      try { window.fbq('trackSingleCustom', CFG.pixel, meta, p, { eventID: eventId }); } catch (e) {}
      try { window.gtag('event', nosso, Object.assign({ event_id: eventId }, p)); } catch (e) {}
    }
  };

  // ---------- 3. utilidades ----------
  function $(id) { return document.getElementById(id); }
  function carregarScript(src) {
    return new Promise(function (ok, falha) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = ok; s.onerror = falha; document.head.appendChild(s);
    });
  }
  var FUSO = 'America/Sao_Paulo';
  function partes(iso, opc) {
    var o = { timeZone: FUSO }; for (var k in opc) o[k] = opc[k];
    var r = {}; new Intl.DateTimeFormat('pt-BR', o).formatToParts(new Date(iso)).forEach(function (p) { r[p.type] = p.value; });
    return r;
  }
  function hora(iso) { var p = partes(iso, { hour: '2-digit', minute: '2-digit', hour12: false }); return p.hour + 'h' + p.minute; }
  function dataLonga(iso) {
    var p = partes(iso, { weekday: 'long', day: '2-digit', month: '2-digit' });
    return p.weekday + ', ' + p.day + '/' + p.month;
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function quando(iso) { return dataLonga(iso) + ', às ' + hora(iso); }
  function doisDig(n) { return (n < 10 ? '0' : '') + n; }
  function relogioTexto(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    return (d ? d + (d === 1 ? ' dia, ' : ' dias, ') : '') + doisDig(h) + ':' + doisDig(m) + ':' + doisDig(s);
  }

  // ---------- 4. relógio do servidor ----------
  var desvio = 0, melhorIda = Infinity;
  function agoraServ() { return Date.now() + desvio; }
  function ajustarRelogio(isoServ, t0, t1) {
    var ida = t1 - t0;
    if (ida <= melhorIda + 80) { melhorIda = Math.min(melhorIda, ida); desvio = Date.parse(isoServ) - (t0 + t1) / 2; }
  }

  // ---------- 5. API (edge web-sala) ----------
  function api(corpo, opc) {
    var t0 = Date.now();
    return fetch(CFG.api, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corpo), keepalive: !!(opc && opc.keepalive)
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.agora) ajustarRelogio(j.agora, t0, Date.now());
      return j;
    }).catch(function () { return { ok: false, erro: 'rede' }; });
  }

  // ---------- 6. estado ----------
  var E = { dados: null, sessao: null, estado: null, player: null, tocouUmaVez: false, ofertaFeita: false,
            minhas: {}, ids: {}, rtFechar: null, rtFalhou: false, rtTopicos: '', assistiuNaSessao: false, marcosVistos: {} };

  function estadoLocal(s, ag) {
    if (!s) return null;
    if (ag < Date.parse(s.abre_em)) return 'antes';
    if (ag < Date.parse(s.inicio_em)) return 'aberta';
    if (ag < Date.parse(s.fim_video_em)) return 'ao_vivo';
    if (ag < Date.parse(s.fim_sala_em)) return 'perguntas';
    if (ag < Date.parse(s.replay_abre_em)) return 'encerrada';
    if (ag < Date.parse(s.replay_fecha_em)) return 'replay';
    return 'fechada';
  }
  function janelaAoVivo(est) { return est === 'aberta' || est === 'ao_vivo' || est === 'perguntas'; }
  function pontoTransmissao() {
    var s = E.sessao; if (!s) return 0;
    return Math.max(0, Math.min(s.duracao_seg, (agoraServ() - Date.parse(s.inicio_em)) / 1000));
  }
  function linkReplay() { return '/aula/replay?t=' + encodeURIComponent(TOKEN); }
  function linkSala() { return '/aula/sala?t=' + encodeURIComponent(TOKEN); }

  // ---------- 7. players ----------
  function playerArquivo(url, alvo, livre) {
    var v = document.createElement('video');
    v.src = url; v.playsInline = true; v.preload = 'auto'; v.controls = !!livre;
    v.setAttribute('controlsList', 'nodownload noplaybackrate');
    v.disablePictureInPicture = !livre;
    alvo.appendChild(v);
    return {
      pronto: Promise.resolve(),
      tempo: function () { return v.currentTime || 0; },
      irPara: function (s) { try { v.currentTime = s; } catch (e) {} },
      tocar: function () { return v.play(); },
      pausar: function () { v.pause(); },
      pausado: function () { return v.paused; },
      mudo: function (m) { if (m === undefined) return v.muted; v.muted = m; return m; },
      taxaNormal: function () { if (v.playbackRate !== 1) v.playbackRate = 1; },
      on: function (fn) { ['play', 'pause', 'seeking', 'seeked', 'ended', 'ratechange'].forEach(function (n) { v.addEventListener(n, function () { fn(n); }); }); },
      destruir: function () { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
    };
  }

  // Panda: API v2 (docs.pandavideo.com/reference/player-api). Ao vivo sem barra de progresso,
  // sem avançar/voltar (disableForward) e sem salvar progresso. PROVA NO PANDA REAL É PENDENTE.
  function playerPanda(s, alvo, livre) {
    var id = 'panda-' + s.video_id, cur = 0, pausado = true, ouvintes = [], p = null;
    var params = livre ? 'saveProgress=false' : 'controls=play-large,play,volume,fullscreen&disableForward=true&saveProgress=false&hideControlsOnStart=false';
    var f = document.createElement('iframe');
    f.id = id; f.src = s.video_url + (s.video_url.indexOf('?') < 0 ? '?' : '&') + params;
    f.allow = 'accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;fullscreen';
    f.allowFullscreen = true; f.title = 'Webinário FF.AI';
    alvo.appendChild(f);
    var pronto = new Promise(function (ok) {
      window.pandascripttag = window.pandascripttag || [];
      window.pandascripttag.push(function () {
        /* global PandaPlayer */
        p = new PandaPlayer(id, { onReady: ok, onError: ok });
        p.onEvent(function (ev) {
          if (ev && typeof ev.currentTime === 'number') cur = ev.currentTime;
          var mapa = { panda_play: 'play', panda_pause: 'pause', panda_seeking: 'seeking', panda_seeked: 'seeked', panda_ended: 'ended', panda_speed_update: 'ratechange' };
          var n = ev && mapa[ev.message];
          if (n === 'play') pausado = false;
          if (n === 'pause' || n === 'ended') pausado = true;
          if (n) ouvintes.forEach(function (fn) { fn(n); });
        });
      });
      carregarScript(CFG.pandaApi);
    });
    return {
      pronto: pronto,
      tempo: function () { try { var t = p && p.getCurrentTime(); return typeof t === 'number' ? t : cur; } catch (e) { return cur; } },
      irPara: function (seg) { if (p) p.setCurrentTime(seg); cur = seg; },
      tocar: function () { if (p) p.play(); pausado = false; return Promise.resolve(); },
      pausar: function () { if (p) p.pause(); pausado = true; },
      pausado: function () { try { return p ? p.isPaused() : pausado; } catch (e) { return pausado; } },
      mudo: function () { return false; },
      taxaNormal: function () { try { if (p) p.setSpeed(1); } catch (e) {} },
      on: function (fn) { ouvintes.push(fn); },
      destruir: function () { try { p && p.destroy(); } catch (e) {} f.remove(); }
    };
  }

  function criarPlayer() {
    if (E.player) return E.player;
    var s = E.sessao, livre = MODO === 'replay', alvo = $('video');
    if (!s.video_url) return null;
    E.player = s.video_provedor === 'panda' ? playerPanda(s, alvo, livre) : playerArquivo(s.video_url, alvo, livre);
    E.player.on(function (n) {
      if (MODO === 'ao_vivo') {
        if (n === 'seeking' || n === 'seeked' || n === 'play') travarAdiante();
        if (n === 'ratechange') E.player.taxaNormal();
      }
      if (n === 'play') { E.tocouUmaVez = true; bater(); }
      atualizarControles();
    });
    return E.player;
  }

  // ao vivo: nunca à frente do ponto da transmissão
  function travarAdiante() {
    if (!E.player || MODO !== 'ao_vivo') return;
    var alvo = pontoTransmissao();
    if (E.player.tempo() > alvo + 2) E.player.irPara(alvo);
  }

  // ---------- 8. telas ----------
  function camada(html) {
    var c = $('camada');
    if (html === null) { c.hidden = true; c.innerHTML = ''; return; }
    c.hidden = false; c.innerHTML = html;
  }
  function chip(texto, vivo) { var c = $('estado'); c.querySelector('span:last-child').textContent = texto; c.setAttribute('data-vivo', vivo ? '1' : '0'); }
  function aviso() {
    var d = E.dados, el = $('aviso');
    if (MODO === 'replay' && E.sessao && E.estado === 'replay') {
      el.innerHTML = '<strong>Replay da transmissão</strong> · disponível até ' + esc(quando(E.sessao.replay_fecha_em));
      return;
    }
    var ref = E.sessao || (d && d.proxima);
    var modelo = (d && d.config && d.config.aviso_modelo) || 'Transmissão ao vivo às {hora} · chat ao vivo com a equipe';
    el.textContent = ref ? modelo.replace('{hora}', hora(ref.inicio_em)) : modelo.replace(' às {hora}', '');
  }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function telaErro(titulo, texto) {
    chip('Sala', false);
    camada('<div><h1>' + esc(titulo) + '</h1><p>' + texto + '</p></div>');
    chatFechado('O chat abre quando a sala abrir.');
  }

  function renderizar() {
    var d = E.dados, s = E.sessao;
    aviso();
    if (!s) {
      var prox = d && d.proxima;
      if (MODO === 'replay') {
        chip('Replay', false);
        camada('<div><h1>Ainda não há replay disponível</h1>' +
          (prox ? '<p>A próxima transmissão é ' + esc(quando(prox.inicio_em)) + '.</p><p><a href="' + linkSala() + '">Ir para a sala</a></p>' : '<p>Assim que houver uma transmissão, o replay fica aberto por tempo limitado.</p>') + '</div>');
      } else {
        chip('Sala', false);
        camada('<div><h1>A próxima data ainda vai ser marcada</h1><p>Você recebe o aviso no WhatsApp assim que ela estiver definida.</p></div>');
      }
      return;
    }
    var est = E.estado;
    if (MODO === 'ao_vivo') {
      if (est === 'antes' || est === 'aberta') {
        chip(est === 'aberta' ? 'Sala aberta · começa às ' + hora(s.inicio_em) : 'Sala abre às ' + hora(s.abre_em), est === 'aberta');
        var ult = d.ultima, replayInfo = '';
        if (est === 'antes' && ult && ult.estado === 'replay') replayInfo = '<p>Perdeu a última? <a href="' + linkReplay() + '">O replay está aberto até ' + esc(quando(ult.replay_fecha_em)) + '</a>.</p>';
        else if (est === 'antes' && ult && ult.estado === 'encerrada') replayInfo = '<p>O replay da última transmissão abre ' + esc(quando(ult.replay_abre_em)) + '.</p>';
        camada('<div><p class="web-eyebrow" style="justify-content:center">Do WhatsApp à agenda</p>' +
          '<h1>' + esc(cap(quando(s.inicio_em))) + '</h1>' +
          '<div class="contagem" id="contagem"></div>' +
          '<p>' + (est === 'aberta' ? 'A sala já está aberta. O chat funciona desde agora.' : 'A sala abre às ' + esc(hora(s.abre_em)) + ', dez minutos antes. O chat abre junto.') + '</p>' +
          replayInfo + '</div>');
        atualizarContagem();
      } else if (est === 'ao_vivo') {
        chip('Em transmissão', true);
        if (!E.player || !E.tocouUmaVez) {
          var p = criarPlayer();
          if (!p) { camada('<div><h1>A sala ainda não está pronta</h1><p>Volte no horário da transmissão.</p></div>'); atualizarChat(); return; }
          var min = Math.floor(pontoTransmissao() / 60);
          camada('<div><h2>A transmissão começou às ' + esc(hora(s.inicio_em)) + '</h2>' +
            '<p>' + (min > 0 ? 'Você entra no minuto ' + min + ', o ponto em que a transmissão está agora.' : 'Você entra no início.') + '</p>' +
            '<button class="web-btn web-btn--gold btn-assistir" id="btn-assistir" type="button">Assistir à transmissão</button></div>');
          $('btn-assistir').onclick = comecarAoVivo;
        }
      } else if (est === 'perguntas') {
        chip('Perguntas até ' + hora(s.fim_sala_em), true);
        fecharPlayer();
        camada('<div><h1>A transmissão terminou</h1><p>O chat segue aberto até ' + esc(hora(s.fim_sala_em)) + ' para as suas perguntas.</p>' +
          '<p>O replay abre ' + esc(quando(s.replay_abre_em)) + ' e fica disponível até ' + esc(quando(s.replay_fecha_em)) + '.</p></div>');
      } else {
        chip('Transmissão encerrada', false);
        fecharPlayer();
        camada('<div><h1>A transmissão desta semana terminou</h1>' +
          '<p>O replay abre ' + esc(quando(s.replay_abre_em)) + ' e fica disponível até ' + esc(quando(s.replay_fecha_em)) + '.</p>' +
          '<p><a href="' + linkReplay() + '">Abrir o replay</a></p></div>');
      }
      atualizarChat();
    } else {
      if (est === 'replay') {
        chip('Replay', false);
        if (!E.player) {
          var pr = criarPlayer();
          if (!pr) { camada('<div><h1>O replay ainda não está pronto</h1><p>Volte mais tarde.</p></div>'); return; }
          camada(null);
        }
      } else if (est === 'encerrada') {
        chip('Replay em breve', false);
        camada('<div><h1>O replay abre ' + esc(quando(s.replay_abre_em)) + '</h1><p>Ele fica disponível até ' + esc(quando(s.replay_fecha_em)) + '.</p></div>');
      } else {
        chip('Replay encerrado', false);
        fecharPlayer();
        var px = d.proxima;
        camada('<div><h1>O replay deste webinário já fechou</h1><p>Ele ficou disponível até ' + esc(quando(s.replay_fecha_em)) + '.</p>' +
          (px ? '<p>A próxima transmissão é ' + esc(quando(px.inicio_em)) + '.</p><p><a href="' + linkSala() + '">Guardar o link da sala</a></p>' : '') + '</div>');
      }
      $('replay-prazo').textContent = est === 'replay' ? 'Disponível até ' + quando(s.replay_fecha_em) + '. Depois disso o replay fecha.' : '';
    }
    atualizarControles();
  }

  function fecharPlayer() {
    if (E.player) { E.player.destruir(); E.player = null; }
    $('controles').hidden = true;
  }

  function comecarAoVivo() {
    var p = criarPlayer(); if (!p) return;
    p.pronto.then(function () {
      p.irPara(pontoTransmissao());
      var t = p.tocar();
      if (t && t.catch) t.catch(function () { /* navegador recusou o som: tenta mudo, o botão Som liga */ p.mudo(true); p.tocar(); });
      camada(null);
      E.tocouUmaVez = true;
      $('controles').hidden = false;
      atualizarControles();
      bater();
    });
  }

  function atualizarContagem() {
    var el = $('contagem'); if (!el || !E.sessao) return;
    var alvo = Date.parse(E.estado === 'antes' ? E.sessao.abre_em : E.sessao.inicio_em);
    el.innerHTML = relogioTexto(alvo - agoraServ()) + '<small>' + (E.estado === 'antes' ? 'para a sala abrir' : 'para a transmissão começar') + '</small>';
  }

  // controles próprios (ao vivo): tocar/pausar, som, tela cheia e voltar ao ponto
  function atualizarControles() {
    var c = $('controles'); if (!c) return;
    if (MODO !== 'ao_vivo' || !E.player || E.estado !== 'ao_vivo' || !E.tocouUmaVez) { c.hidden = true; return; }
    c.hidden = false;
    var pausado = E.player.pausado();
    $('btn-tocar').textContent = pausado ? 'Continuar' : 'Pausar';
    $('btn-som').textContent = E.player.mudo() ? 'Ligar o som' : 'Som ligado';
    var atraso = pontoTransmissao() - E.player.tempo();
    $('btn-ponto').hidden = !(atraso > 8);
    c.setAttribute('data-fixo', (pausado || atraso > 8 || E.player.mudo()) ? '1' : '0');
  }
  function ligarControles() {
    $('btn-tocar').onclick = function () { if (!E.player) return; if (E.player.pausado()) E.player.tocar(); else E.player.pausar(); setTimeout(atualizarControles, 50); };
    $('btn-som').onclick = function () { if (!E.player) return; E.player.mudo(!E.player.mudo()); atualizarControles(); };
    $('btn-ponto').onclick = function () { if (!E.player) return; E.player.irPara(pontoTransmissao()); E.player.tocar(); setTimeout(atualizarControles, 50); };
    $('btn-tela').onclick = function () { var p = $('palco'); if (document.fullscreenElement) document.exitFullscreen(); else if (p.requestFullscreen) p.requestFullscreen(); };
  }

  // ---------- 9. oferta ----------
  function conferirOferta() {
    if (E.ofertaFeita || !E.sessao) return;
    var chegou = false;
    if (MODO === 'ao_vivo') chegou = (E.estado === 'ao_vivo' || E.estado === 'perguntas') && agoraServ() >= Date.parse(E.sessao.inicio_em) + E.sessao.oferta_seg * 1000;
    else chegou = E.estado === 'replay' && ((E.player && E.player.tempo() >= E.sessao.oferta_seg) || (E.dados.ja && E.dados.ja.max_seg_replay >= E.sessao.oferta_seg));
    if (!chegou) return;
    E.ofertaFeita = true;
    var a = $('btn-oferta');
    a.href = E.dados.config.ligacao_url;
    $('oferta').hidden = false;
    api({ acao: 'evento', t: TOKEN, sessao: E.sessao.id, tipo: 'web_oferta_vista', modo: MODO }).then(function (j) {
      if (j && j.ok && j.novo) R.ev('web_oferta_vista', 'WebOfertaVista', j.event_id);
    });
  }
  function ligarOferta() {
    $('btn-oferta').addEventListener('click', function () {
      // abre em nova aba (a aula continua aqui); o registro vai com keepalive
      api({ acao: 'evento', t: TOKEN, sessao: E.sessao.id, tipo: 'web_oferta_clique', modo: MODO }, { keepalive: true }).then(function (j) {
        if (j && j.ok && j.novo) R.ev('web_oferta_clique', 'WebOfertaClique', j.event_id);
      });
    });
  }

  // ---------- 10. presença (30 s) ----------
  function bater(opc) {
    if (!E.sessao) return;
    var ok = MODO === 'ao_vivo' ? janelaAoVivo(E.estado) : E.estado === 'replay';
    if (!ok) return;
    api({ acao: 'presenca', t: TOKEN, sessao: E.sessao.id, modo: MODO,
          seg: Math.floor(E.player ? E.player.tempo() : 0),
          tocando: !!(E.player && E.tocouUmaVez && !E.player.pausado()),
          visivel: document.visibilityState === 'visible' }, opc).then(function (j) {
      if (!j || !j.ok) { if (j && j.erro === 'fora_da_janela') entrar(); return; }
      (j.marcos || []).forEach(function (m) {
        if (E.marcosVistos[m.marco]) return; E.marcosVistos[m.marco] = 1;
        R.ev('web_assistiu_' + m.marco, 'WebAssistiu' + m.marco, m.event_id);
      });
    });
  }

  // ---------- 11. chat ----------
  var ERROS_CHAT = {
    chat_fechado: 'O chat funciona das {abre} às {fim}.',
    devagar: 'Espere alguns segundos para mandar a próxima mensagem.',
    sem_links: 'Links não são aceitos no chat.',
    longa_demais: 'Mensagem longa demais. Encurte um pouco.',
    chat_bloqueado: 'Seu chat foi pausado pela equipe.',
    sem_ingresso: 'O chat é para quem está com o ingresso pago.',
    limite_por_pessoa: 'Você chegou ao limite de mensagens deste webinário. Na ligação com a consultora dá para tirar o resto das dúvidas.',
    vazia: 'Escreva a sua mensagem.',
    rede: 'Sem conexão agora. Tente de novo em instantes.'
  };
  function chatFechado(texto) {
    $('chat-form').hidden = true; var f = $('chat-fechado'); f.hidden = false; f.textContent = texto;
    var v = $('chat-vazio'); if (v) v.textContent = 'As mensagens aparecem aqui enquanto o chat estiver aberto.';
  }
  function chatAberto() {
    $('chat-form').hidden = false; $('chat-fechado').hidden = true;
    var v = $('chat-vazio'); if (v) v.textContent = 'Ainda não há mensagens. Pode mandar a sua pergunta.';
  }
  function atualizarChat() {
    if (MODO !== 'ao_vivo') return;
    var s = E.sessao;
    if (!s) { chatFechado('O chat abre quando a sala abrir.'); return; }
    if (janelaAoVivo(E.estado) && E.dados.config.chat_aberto !== false) {
      if (E.dados.ja && E.dados.ja.chat_bloqueado) chatFechado(ERROS_CHAT.chat_bloqueado);
      else chatAberto();
      assinar();
    } else if (E.estado === 'antes') {
      chatFechado('O chat abre às ' + hora(s.abre_em) + ', junto com a sala.');
    } else {
      chatFechado('O chat desta transmissão foi encerrado às ' + hora(s.fim_sala_em) + '.');
      desassinar();
    }
  }
  function nomeExibido(m) { return m.autor_tipo === 'pessoa' && E.minhas[m.id] ? 'Você' : m.autor_nome_exibido; }
  function adicionarMsg(m, minha) {
    if (!m || !m.id) return;
    if (E.ids[m.id]) {
      // a cópia do tempo real pode chegar antes da resposta do envio: marca como "Você" depois
      if (minha && !E.minhas[m.id]) {
        E.minhas[m.id] = 1;
        var ja = $('m-' + m.id);
        if (ja) { ja.setAttribute('data-minha', '1'); var nm = ja.querySelector('.msg-nome'); if (nm) nm.textContent = 'Você'; }
      }
      return;
    }
    E.ids[m.id] = 1;
    if (minha || m.minha) E.minhas[m.id] = 1;
    var lista = $('chat-lista'), vazio = $('chat-vazio');
    if (vazio) vazio.remove();
    var perto = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
    var li = document.createElement('li');
    li.className = 'msg'; li.id = 'm-' + m.id;
    li.setAttribute('data-autor', m.autor_tipo);
    li.setAttribute('data-vis', m.visibilidade || 'publica');
    if (E.minhas[m.id]) li.setAttribute('data-minha', '1');
    var cab = document.createElement('div'); cab.className = 'msg-cab';
    var nome = document.createElement('span'); nome.className = 'msg-nome'; nome.textContent = nomeExibido(m); cab.appendChild(nome);
    if (m.autor_tipo === 'assistente_ia') { var b = document.createElement('span'); b.className = 'web-badge-ia'; b.textContent = 'IA'; b.title = 'Assistente virtual da FF AI'; cab.appendChild(b); }
    if (m.autor_tipo === 'equipe') { var q = document.createElement('span'); q.className = 'selo-equipe'; q.textContent = 'Equipe'; cab.appendChild(q); }
    var h = document.createElement('span'); h.textContent = hora(m.criado_em); cab.appendChild(h);
    if (m.visibilidade === 'privada') { var pv = document.createElement('span'); pv.className = 'msg-priv'; pv.textContent = '· só você e a equipe veem'; cab.appendChild(pv); }
    var p = document.createElement('p'); p.className = 'msg-texto'; p.textContent = m.texto;
    li.appendChild(cab); li.appendChild(p);
    lista.appendChild(li);
    if (perto || minha) lista.scrollTop = lista.scrollHeight;
  }
  function removerMsg(id) { var el = $('m-' + id); if (el) el.remove(); delete E.ids[id]; }
  function aoEventoRt(evento, payload) {
    if (evento === 'msg') adicionarMsg(payload);
    else if (evento === 'ocultar' && payload) removerMsg(payload.id);
  }
  function assinar() {
    var t = E.dados.topicos; if (!t) return;
    var chave = t.sala + '|' + t.privado;
    if (E.rtTopicos === chave) return;
    desassinar(); E.rtTopicos = chave;
    var topicos = [t.sala, t.privado];
    if (LOCAL) {
      var es = new EventSource('/prova/rt?topicos=' + encodeURIComponent(topicos.join(',')));
      es.onmessage = function (e) { var d = JSON.parse(e.data); aoEventoRt(d.evento, d.payload); };
      es.onerror = function () { E.rtFalhou = true; };
      es.onopen = function () { E.rtFalhou = false; };
      E.rtFechar = function () { es.close(); };
      return;
    }
    carregarScript(CFG.sbJs).then(function () {
      var sb = window.__webSb || (window.__webSb = window.supabase.createClient(CFG.sbUrl, CFG.sbKey, { auth: { persistSession: false, autoRefreshToken: false } }));
      // token no socket ANTES de assinar (canal privado; memória: realtime assina antes do token vira anon morto)
      return Promise.resolve(sb.realtime.setAuth()).then(function () {
        var canais = topicos.map(function (tp) {
          return sb.channel(tp, { config: { private: true } })
            .on('broadcast', { event: '*' }, function (x) { aoEventoRt(x.event, x.payload); })
            .subscribe(function (st) { E.rtFalhou = (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT'); });
        });
        E.rtFechar = function () { canais.forEach(function (c) { sb.removeChannel(c); }); };
      });
    }).catch(function () { E.rtFalhou = true; });
  }
  function desassinar() { if (E.rtFechar) { E.rtFechar(); E.rtFechar = null; } E.rtTopicos = ''; }

  function ligarChat() {
    var form = $('chat-form'), txt = $('chat-texto'), erro = $('chat-erro'), btn = $('chat-enviar');
    txt.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var texto = txt.value.trim(); if (!texto || !E.sessao) return;
      btn.disabled = true; erro.textContent = '';
      api({ acao: 'chat', t: TOKEN, sessao: E.sessao.id, texto: texto, privada: $('chat-privada').checked }).then(function (j) {
        btn.disabled = false;
        if (j && j.ok) { txt.value = ''; adicionarMsg(j.mensagem, true); return; }
        var m = ERROS_CHAT[(j && j.erro) || 'rede'] || 'Não foi possível enviar. Tente de novo.';
        erro.textContent = m.replace('{abre}', hora(E.sessao.abre_em)).replace('{fim}', hora(E.sessao.fim_sala_em));
        if (j && j.erro === 'chat_bloqueado') chatFechado(ERROS_CHAT.chat_bloqueado);
      });
    });
  }

  // ---------- 12. entrada e laço ----------
  var primeiraEntrada = true;
  function entrar() {
    return api({ acao: 'entrar', t: TOKEN, modo: MODO }).then(function (j) {
      if (!j || !j.ok) {
        if (j && j.erro === 'token_invalido') telaErro('Este link não é válido', 'Use o link que chegou no seu WhatsApp ou e-mail. Se não encontrar, faça a inscrição em <a href="/aula">ffai.ia.br/aula</a>.');
        else telaErro('Não conseguimos abrir a sala agora', 'Confira a sua conexão. A página tenta de novo sozinha.');
        return;
      }
      if (j.estado === 'sem_ingresso') {
        // ingresso ligado e ainda não pago: a porta fica fechada e a página do pagamento confere na hora
        if (primeiraEntrada) { primeiraEntrada = false; R.init(); }
        E.dados = j; E.sessao = null; E.estado = 'sem_ingresso'; aviso();
        telaErro('Falta o pagamento do ingresso', (MODO === 'replay' ? 'O replay abre' : 'A sala abre') + ' para quem está com o ingresso pago. <a href="/aula/checkout?t=' + encodeURIComponent(TOKEN) + '">Concluir o pagamento</a>. Se você já pagou, essa página confere na hora.');
        return;
      }
      E.dados = j;
      var mudouSessao = !E.sessao || !j.sessao || E.sessao.id !== j.sessao.id;
      if (mudouSessao && E.sessao && MODO === 'ao_vivo' && E.assistiuNaSessao) {
        // a transmissão em que a pessoa estava acabou: fica na tela de fim (com o replay), não pula para a próxima
        E.estado = estadoLocal(E.sessao, agoraServ());
        renderizar();
        return;
      }
      E.sessao = j.sessao || null;
      E.estado = j.estado;
      if (mudouSessao) { $('chat-lista').innerHTML = '<li class="chat-vazio" id="chat-vazio">Ainda não há mensagens. Pode mandar a sua pergunta.</li>'; E.ids = {}; }
      (j.mensagens || []).forEach(function (m) { adicionarMsg(m); });
      if (MODO === 'ao_vivo' && janelaAoVivo(j.estado)) E.assistiuNaSessao = true;
      if (primeiraEntrada) {
        primeiraEntrada = false;
        R.init();
        // só quando o servidor gravou a entrada agora (par exato com a CAPI; recarregar não repete)
        if (j.evento_entrada_novo) R.ev('web_sala_entrou', 'WebSalaEntrou', j.event_id_entrada);
      }
      renderizar();
      conferirOferta();
      bater();
    });
  }

  function laco() {
    if (!E.sessao) return;
    var est = estadoLocal(E.sessao, agoraServ());
    if (est !== E.estado) {
      var anterior = E.estado; E.estado = est;
      if (MODO === 'ao_vivo' && (est === 'aberta' || est === 'ao_vivo') && anterior !== est) { entrar(); return; }
      if (est === 'fechada' && MODO === 'replay') { fecharPlayer(); }
      renderizar();
    }
    if (est === 'antes' || est === 'aberta') atualizarContagem();
    if (MODO === 'ao_vivo' && est === 'ao_vivo') travarAdiante();
    if (MODO === 'replay' && est !== 'replay' && E.player) { fecharPlayer(); renderizar(); }  // prazo real: fecha na hora
    atualizarControles();
    conferirOferta();
  }

  // ---------- 13. início ----------
  function iniciar() {
    ligarControles(); ligarOferta();
    if (MODO === 'ao_vivo') ligarChat();
    if (!TOKEN) {
      R.init();
      telaErro('Falta o seu código de acesso', 'Abra a sala pelo link que chegou no seu WhatsApp ou e-mail. Ainda não se inscreveu? <a href="/aula">Faça a inscrição</a>.');
      return;
    }
    entrar();
    setInterval(laco, 500);
    setInterval(function () { bater(); }, CFG.batidaMs);
    // sem tempo real: recarrega o histórico a cada 15 s enquanto a aba está à vista (e avisa no console)
    setInterval(function () {
      if (E.rtFalhou && document.visibilityState === 'visible' && MODO === 'ao_vivo' && janelaAoVivo(E.estado)) {
        console.warn('[sala] tempo real indisponível; atualizando o chat pela edge');
        entrar();
      }
    }, 15000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { entrar(); } else { bater({ keepalive: true }); } });
    window.addEventListener('pagehide', function () { bater({ keepalive: true }); });
  }

  // gancho só da prova local: expõe o estado para o roteiro de prova ler (nunca em produção)
  if (LOCAL) window.__salaProva = { E: E, ponto: pontoTransmissao, agoraServ: agoraServ };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
