/* =========================================================================
   Caça-Bug — 40-ferramentas.js
   Abre cada ferramenta (Cirurgião, Projeto Lab, Triagem, Perito…) DENTRO do app,
   sem mexer no jeito delas funcionarem:
   - entrega o projeto ativo automaticamente (não precisa importar de novo);
   - faz "baixar" funcionar dentro delas (no celular e no APK);
   - "📌 Guardar relatório" guarda o resultado na aba 📋 Relatórios.
   Cada ferramenta fica em ferramentas/<nome>.js e se registra em
   window.CB_FERRAMENTAS (dá para acrescentar outras depois).
   A ferramenta continua aberta quando você troca de aba (não perde o que fez).
   ========================================================================= */
(function (SK) {
  'use strict';
  const REG = () => window.CB_FERRAMENTAS || [];
  const abertas = new Map(); // id -> { frame, alimentado }
  let atual = null;

  // Entra no começo de cada ferramenta: faz "baixar" passar pelo app
  const KIT = '<script>(function(){var H;try{H=parent.SK}catch(e){}if(!H||!H.download)return;' +
    'function baixar(n,d){var b=(d&&typeof d.size==="number"&&typeof d.slice==="function")?d:new Blob([d]);if(H.ferramentas&&H.ferramentas.baixou)H.ferramentas.baixou(n||"arquivo",b);else H.download(n||"arquivo",b);}' +
    'window.claude=window.claude||{use:function(n){return Promise.resolve(n==="downloads"?{save:function(o){baixar(o.filename,o.data);return Promise.resolve();}}:null);}};' +
    'var G={},C=URL.createObjectURL;URL.createObjectURL=function(o){var u=C.apply(URL,arguments);try{if(o&&typeof o.size==="number")G[u]=o;}catch(e){}return u;};' +
    'function tenta(a){var h=a.href||"";if(!a.hasAttribute("download"))return false;var n=a.getAttribute("download")||h.split("/").pop()||"arquivo";' +
    'if(G[h]){baixar(n,G[h]);return true;}if(h.indexOf("data:")===0){fetch(h).then(function(r){return r.blob();}).then(function(b){baixar(n,b);});return true;}return false;}' +
    'var K=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(tenta(this))return;return K.apply(this,arguments);};' +
    'document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[download]");if(a&&tenta(a)){e.preventDefault();e.stopPropagation();}},true);' +
    '})();<\/script>';

  function comKit(html) {
    const i = html.search(/<head[^>]*>/i);
    if (i < 0) return KIT + html;
    const f = html.indexOf('>', i) + 1;
    return html.slice(0, f) + KIT + html.slice(f);
  }

  function lista() { return REG(); }
  function porId(id) { return REG().find((f) => f.id === id); }

  /** Espera a ferramenta ficar pronta (o __hub aparece depois que ela carrega). */
  function esperarHub(frame, ms) {
    return new Promise((ok) => {
      const t0 = Date.now();
      (function olha() {
        let h = null;
        try { h = frame.contentWindow && frame.contentWindow.__hub; } catch {}
        if (h) return ok(h);
        if (Date.now() - t0 > (ms || 15000)) return ok(null);
        setTimeout(olha, 150);
      })();
    });
  }

  function criarFrame(f) {
    const host = SK.$('#ferr-host');
    const frame = document.createElement('iframe');
    frame.className = 'ferr-frame';
    frame.title = f.nome;
    frame.setAttribute('allow', 'clipboard-read; clipboard-write; microphone; camera; fullscreen');
    frame.srcdoc = comKit(f.html);
    host.appendChild(frame);
    const reg = { frame, alimentado: null };
    abertas.set(f.id, reg);
    return reg;
  }

  /** Recria o arquivo DENTRO da janela da ferramenta (algumas bibliotecas recusam arquivo vindo de fora). */
  async function noFrame(frame, arq) {
    const W = frame.contentWindow;
    const bytes = new W.Uint8Array(await arq.arrayBuffer());
    return new W.File([bytes], arq.name, { type: arq.type || 'application/zip' });
  }

  async function alimentar(id, forcar) {
    const f = porId(id), reg = abertas.get(id), P = SK.projeto.ativo;
    if (!f || !reg || !f.alimenta || !P) return;
    if (!forcar && reg.alimentado === P.id) return;
    const hub = await esperarHub(reg.frame);
    if (!hub || !hub.abrir) { SK.toast('Esta ferramenta não recebeu o projeto sozinha: use o botão de importar dela.', 'error'); return; }
    const arq = await SK.projeto.arquivoZip(P.id);
    try { await hub.abrir(await noFrame(reg.frame, arq), 'A'); reg.alimentado = P.id; SK.toast('Projeto "' + P.nome + '" entregue ao ' + f.nome + '.'); }
    catch (e) { SK.toast('Não consegui entregar o projeto: ' + e.message, 'error'); }
  }

  async function abrir(id) {
    const f = porId(id);
    if (!f) return;
    SK.app.irPara('ferramenta');
    atual = id;
    SK.$('#ferr-titulo').textContent = f.icone + ' ' + f.nome;
    SK.$('#ferr-mandar').hidden = !f.alimenta;
    for (const [k, r] of abertas) r.frame.hidden = k !== id;
    const reg = abertas.get(id) || criarFrame(f);
    reg.frame.hidden = false;
    if (f.alimenta && SK.projeto.ativo) alimentar(id);
  }

  /** Projeto Lab com duas versões (A e B): Comparar A × B dele, linha por linha. */
  async function abrirComparacao(idA, idB) {
    await abrir('projeto-lab');
    const reg = abertas.get('projeto-lab');
    const hub = await esperarHub(reg.frame);
    if (!hub) { SK.toast('O Projeto Lab não carregou.', 'error'); return; }
    await hub.abrir(await noFrame(reg.frame, await SK.projeto.arquivoZip(idA)), 'A');
    await hub.abrir(await noFrame(reg.frame, await SK.projeto.arquivoZip(idB)), 'B');
    reg.alimentado = null;
    SK.toast('Projeto Lab: versão A e versão B carregadas.');
  }

  async function guardarRelatorio() {
    const f = porId(atual), reg = abertas.get(atual);
    if (!f || !reg) return;
    let texto = '';
    try { const h = reg.frame.contentWindow.__hub; if (h && h.relatorio) texto = String(await h.relatorio() || ''); } catch {}
    if (!texto.trim()) {
      let corpo = '';
      try { corpo = reg.frame.contentDocument.body.innerText || ''; } catch {}
      if (!corpo.trim()) { SK.toast('Ainda não há resultado para guardar nesta ferramenta.', 'error'); return; }
      const ok = await SK.confirm('Esta ferramenta ainda não gerou um relatório próprio. Guardar o TEXTO DA TELA como está?', { okText: 'Guardar a tela' });
      if (!ok) return;
      texto = corpo;
    }
    const P = SK.projeto.ativo;
    await SK.relatorios.guardar({ ferramenta: f.icone + ' ' + f.nome, projeto: P ? P.id : null, projetoNome: P ? P.nome : '(sem projeto)', texto });
  }

  // 2.0: quando uma ferramenta gera um .zip, ele pode virar projeto do Caça-Bug e seguir para outra ferramenta
  async function baixou(nome, blob) {
    SK.download(nome, blob);
    if (!/\.zip$/i.test(nome) || !window.__receber) return;
    const ok = await SK.confirm('A ferramenta gerou "' + nome + '". Guardar também como projeto do Caça-Bug, para usar nas outras ferramentas?', { okText: 'Guardar como projeto' });
    if (ok) { try { await window.__receber(new File([blob], nome, { type: 'application/zip' })); } catch (e) { SK.toast('Não consegui guardar: ' + e.message, 'error'); } }
  }
  const GRUPOS = [['erros', '🐞 Achar e consertar erros'], ['entender', '🔍 Entender o projeto'], ['arquivos', '📂 Arquivos e zip'], ['publicar', '🚀 Preparar e publicar'], ['banco', '🗄️ Banco de dados'], ['codigo', '💬 IA e código'], ['outras', '🧰 Outras']];
  const GRUPO_ANTIGAS = { cirurgiao: 'erros', triagem: 'erros', 'projeto-lab': 'entender', 'analisador-universal': 'entender', raiox: 'arquivos', desembrulhar: 'arquivos', 'gerador-eas': 'publicar', 'ai-code-studio': 'codigo', perito: 'outras' };
  function montarLista(box) {
    const P = SK.projeto.ativo;
    box.innerHTML = (P ? '<p class="muted">As ferramentas recebem o projeto <b>' + SK.esc(P.nome) + '</b> sozinhas.</p>' : '<p class="aviso">Nenhum projeto escolhido: as ferramentas abrem vazias (você importa dentro delas). Para elas receberem sozinhas, escolha um projeto na aba 📁 Projetos.</p>') +
      '<input type="search" id="ferr-busca" placeholder="🔎 Procurar ferramenta" style="width:100%;margin:6px 0 4px;padding:10px 12px;font-size:16px;border-radius:10px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit">' +
      '<div id="ferr-grupos"></div>' +
      '<p class="muted small">As ferramentas buscam alguns componentes na internet na primeira vez (leitor de .zip). Depois de abertas, continuam abertas enquanto o app estiver aberto.</p>';
    const cartao = (f) => '<button class="cartao-ferr" data-ferr="' + f.id + '"><span class="ic">' + f.icone + '</span><b>' + SK.esc(f.nome) + '</b><span class="muted small">' + SK.esc(f.desc) + '</span>' + (f.alimenta ? '<span class="tag">recebe o projeto</span>' : '') + '</button>';
    const pintar = () => {
      const q = (SK.$('#ferr-busca').value || '').toLowerCase().trim();
      const L = lista().filter((f) => !q || (f.nome + ' ' + f.desc).toLowerCase().includes(q));
      SK.$('#ferr-grupos').innerHTML = GRUPOS.map(([g, t]) => { const it = L.filter((f) => (f.grupo || GRUPO_ANTIGAS[f.id] || 'outras') === g); return it.length ? '<h3 class="sub">' + t + ' (' + it.length + ')</h3><div class="grade">' + it.map(cartao).join('') + '</div>' : ''; }).join('') || '<div class="vazio">Nenhuma ferramenta com essa busca.</div>';
    };
    SK.$('#ferr-busca').oninput = pintar; pintar();
    box.onclick = (e) => { const b = e.target.closest('[data-ferr]'); if (b) abrir(b.dataset.ferr); };
  }

  SK.ferramentas = { lista, abrir, baixou, abrirComparacao, alimentar: () => alimentar(atual, true), guardarRelatorio, montarLista, comKit, get atual() { return atual; } };
})(window.SK);
