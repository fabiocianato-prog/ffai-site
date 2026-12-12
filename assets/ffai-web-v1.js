/* Adaptacoes de navegacao do guia visual. Nao envia dados nem eventos. */
(function(){
 'use strict';
 var eco=document.querySelector('.ff-eco-toggle'),panel=document.getElementById('ff-eco-menu');
 if(eco&&panel){eco.addEventListener('click',function(){var open=eco.getAttribute('aria-expanded')!=='true';eco.setAttribute('aria-expanded',String(open));panel.classList.toggle('ff-open',open)});panel.addEventListener('click',function(e){if(e.target.closest('a')&&eco.getAttribute('aria-expanded')==='true')eco.click()})}
 document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;var b=document.querySelector('#navToggle[aria-expanded="true"],#nav-toggle[aria-expanded="true"],.ff-eco-toggle[aria-expanded="true"]');if(b){b.click();b.focus()}});
 var query=new URLSearchParams(location.search),keys=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','fbclid'];
 document.querySelectorAll('a[href]').forEach(function(a){var u;try{u=new URL(a.getAttribute('href'),location.origin)}catch(e){return}if(u.origin!==location.origin||!/^\/(diagnostico|demonstracao)\/?$/.test(u.pathname))return;var changed=false;keys.forEach(function(k){if(query.get(k)&&!u.searchParams.has(k)){u.searchParams.set(k,query.get(k));changed=true}});if(changed)a.setAttribute('href',u.pathname+u.search+u.hash)});
})();
