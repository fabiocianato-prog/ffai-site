/* Plantão da aula: a pessoa da equipe vê todas as mensagens (inclusive privadas), responde em público
   ou em privado, oculta e pausa o chat de alguém. Login do FF.AI CRM; a edge web-sala confere o JWT e a
   lista web_config.equipe_emails. Sem pixel, sem rastreio. */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var CFG = {
    api: LOCAL ? '/functions/v1/web-sala' : 'https://qoaanghwludaicceugsa.supabase.co/functions/v1/web-sala',
    sbUrl: 'https://qoaanghwludaicceugsa.supabase.co',
    sbKey: 'sb_publishable_MPtr5RVu9DUPTAGGmsT9Dw_CA4IcVUd',
    sbJs: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js'
  };
  var jwt = '', sb = null, sessao = null, alvo = null, itens = {}, fecharRt = null;
  function $(id) { return document.getElementById(id); }
  function hora(iso) {
    var p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
    return p.hour + 'h' + p.minute;
  }
  function carregarScript(src) { return new Promise(function (ok, f) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = f; document.head.appendChild(s); }); }
  function api(corpo) {
    return fetch(CFG.api, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + jwt }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, erro: 'rede' }; });
  }

  $('login').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('email').value.trim(), senha = $('senha').value;
    $('login-erro').textContent = '';
    var p;
    if (LOCAL) {
      p = fetch('/prova/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error('login'); jwt = j.jwt; });
    } else {
      p = carregarScript(CFG.sbJs).then(function () {
        sb = window.supabase.createClient(CFG.sbUrl, CFG.sbKey, { auth: { persistSession: false } });
        return sb.auth.signInWithPassword({ email: email, password: senha });
      }).then(function (r) {
        if (r.error || !r.data.session) throw new Error('login');
        jwt = r.data.session.access_token;
        return sb.realtime.setAuth(jwt);   // token no socket antes de assinar
      });
    }
    p.then(abrirPainel).catch(function () { $('login-erro').textContent = 'Não foi possível entrar. Confira e-mail e senha.'; });
  });

  function abrirPainel() {
    return api({ acao: 'equipe_sessao' }).then(function (j) {
      if (!j.ok) { $('login-erro').textContent = j.erro === 'fora_da_lista_do_plantao' ? 'Seu login não está na lista do plantão do webinário.' : 'Não foi possível abrir o plantão.'; return; }
      $('login').hidden = true; $('painel').hidden = false;
      if (!j.sessao) { $('titulo').textContent = 'Nenhuma transmissão marcada'; return; }
      sessao = j.sessao;
      $('titulo').textContent = 'Transmissão ' + sessao.id.replace('web_', '').replace(/(\d{4})(\d{2})(\d{2})/, '$3/$2/$1') + ' às ' + hora(sessao.inicio_em);
      $('resumo').innerHTML = '<span>Estado: <b>' + j.estado + '</b></span><span>Sala abre: <b>' + hora(sessao.abre_em) + '</b></span>' +
        '<span>Oferta no minuto <b>' + (sessao.oferta_seg / 60) + '</b></span><span>Chat até <b>' + hora(sessao.fim_sala_em) + '</b></span>' +
        '<span>Inscritos nesta sessão: <b>' + j.inscritos + '</b></span>';
      var chip = $('estado'); chip.querySelector('span:last-child').textContent = 'Plantão · ' + j.estado; chip.setAttribute('data-vivo', /ao_vivo|aberta|perguntas/.test(j.estado) ? '1' : '0');
      return api({ acao: 'equipe_historico', sessao: sessao.id }).then(function (h) {
        $('lista').innerHTML = ''; itens = {};
        (h.mensagens || []).forEach(desenhar);
        assinar(j.topico);
      });
    });
  }

  function desenhar(m) {
    var li = itens[m.id];
    if (!li) { li = document.createElement('li'); li.className = 'msg'; itens[m.id] = li; $('lista').appendChild(li); }
    li.setAttribute('data-autor', m.autor_tipo);
    li.setAttribute('data-vis', m.visibilidade);
    li.setAttribute('data-oculta', m.oculta ? '1' : '0');
    li.innerHTML = '';
    var cab = document.createElement('div'); cab.className = 'msg-cab';
    var n = document.createElement('span'); n.className = 'msg-nome'; n.textContent = m.autor_nome_exibido; cab.appendChild(n);
    if (m.autor_tipo === 'assistente_ia') { var b = document.createElement('span'); b.className = 'web-badge-ia'; b.textContent = 'IA'; cab.appendChild(b); }
    if (m.autor_tipo === 'equipe') { var q = document.createElement('span'); q.className = 'selo-equipe'; q.textContent = 'Equipe'; cab.appendChild(q); }
    if (m.qualificado && m.autor_tipo === 'pessoa') { var e = document.createElement('span'); e.className = 'etq'; e.textContent = 'qualificado'; cab.appendChild(e); }
    var h = document.createElement('span'); h.textContent = hora(m.criado_em); cab.appendChild(h);
    if (m.visibilidade === 'privada') { var pv = document.createElement('span'); pv.className = 'msg-priv'; pv.textContent = '· privada'; cab.appendChild(pv); }
    if (m.oculta) { var oc = document.createElement('span'); oc.className = 'msg-priv'; oc.textContent = '· oculta da sala'; cab.appendChild(oc); }
    var p = document.createElement('p'); p.className = 'msg-texto'; p.textContent = m.texto;
    var ac = document.createElement('div'); ac.className = 'acoes';
    function botao(t, fn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.onclick = fn; ac.appendChild(x); }
    if (m.autor_tipo === 'pessoa') {
      botao('Responder', function () { responder(m, false); });
      botao('Responder em privado', function () { responder(m, true); });
      if (m.inscricao_id) botao(m.chat_bloqueado ? 'Liberar o chat desta pessoa' : 'Pausar o chat desta pessoa', function () {
        api({ acao: 'equipe_bloquear', inscricao: m.inscricao_id, bloqueado: !m.chat_bloqueado }).then(function (r) { if (r.ok) { m.chat_bloqueado = !m.chat_bloqueado; desenhar(m); } });
      });
    }
    botao(m.oculta ? 'Mostrar de novo' : 'Ocultar da sala', function () {
      api({ acao: 'equipe_ocultar', mensagem: m.id, oculta: !m.oculta }).then(function (r) { if (r.ok) { m.oculta = !m.oculta; desenhar(m); } });
    });
    li.appendChild(cab); li.appendChild(p); li.appendChild(ac);
    li._m = m;
    var l = $('lista'); l.scrollTop = l.scrollHeight;
  }

  function responder(m, privada) {
    alvo = m; $('privada').checked = privada;
    $('respondendo').textContent = (privada ? 'Resposta PRIVADA para ' : 'Resposta pública a ') + m.autor_nome_exibido + ': "' + m.texto.slice(0, 80) + '"';
    $('texto').focus();
  }
  $('cancelar').onclick = function () { alvo = null; $('privada').checked = false; $('texto').value = ''; $('respondendo').textContent = 'Mensagem pública para todos na sala.'; };
  $('compor').addEventListener('submit', function (e) {
    e.preventDefault();
    var privada = $('privada').checked;
    if (privada && !alvo) { $('erro').textContent = 'Para responder em privado, clique em "Responder em privado" na mensagem da pessoa.'; return; }
    $('erro').textContent = '';
    api({ acao: 'equipe_enviar', sessao: sessao.id, texto: $('texto').value, privada: privada, responde_a: alvo ? alvo.id : null, nome: $('meu-nome').value })
      .then(function (r) { if (r.ok) $('cancelar').onclick(); else $('erro').textContent = 'Não enviou (' + (r.erro || 'erro') + ').'; });
  });

  function aoEvento(ev, payload) {
    if (!payload || !payload.id) return;
    var atual = itens[payload.id] && itens[payload.id]._m;
    var m = Object.assign({}, atual || {}, payload);
    desenhar(m);
  }
  function assinar(topico) {
    if (fecharRt) fecharRt();
    if (LOCAL) {
      var es = new EventSource('/prova/rt?topicos=' + encodeURIComponent(topico) + '&jwt=' + encodeURIComponent(jwt));
      es.onmessage = function (e) { var d = JSON.parse(e.data); aoEvento(d.evento, d.payload); };
      fecharRt = function () { es.close(); };
      return;
    }
    var ch = sb.channel(topico, { config: { private: true } })
      .on('broadcast', { event: '*' }, function (x) { aoEvento(x.event, x.payload); })
      .subscribe();
    fecharRt = function () { sb.removeChannel(ch); };
  }
})();
