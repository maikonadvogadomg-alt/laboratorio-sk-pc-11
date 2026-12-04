/* =========================================================================
   Caça-Bug 2.0 — 47-abrir-github.js (03/12)
   ▶ ABRIR O APP: roda um projeto guardado (HTML, como o jurídico) aqui dentro,
     sem servidor: os arquivos vão para um "disco de mentira" que o service
     worker entrega (vfs/<projeto>/...). Funciona no celular (página/APK) e no PC.
   ☁️ GUARDAR NO GITHUB: manda o projeto para um repositório SEU (privado),
     como cópia de segurança. Não é para virar APK: é backup. Cada envio vira
     um "commit" (dá para voltar a qualquer versão pelo site do GitHub).
     O token fica só neste aparelho. Senhas (.env) nunca vão.
   ========================================================================= */
(function (SK) {
  'use strict';
  const VFS = 'cb-vfs';
  const MIME = { html: 'text/html', htm: 'text/html', js: 'text/javascript', mjs: 'text/javascript', cjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json',
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
    txt: 'text/plain', md: 'text/plain', wasm: 'application/wasm', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', pdf: 'application/pdf', xml: 'application/xml', map: 'application/json' };
  const tipo = (n) => MIME[(n.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  const raizDe = (nomes) => { const p = nomes.map((n) => n.split('/')); if (!p.length || p.some((x) => x.length < 2)) return ''; const r = p[0][0]; return p.every((x) => x[0] === r) ? r + '/' : ''; };
  const PULAR = /(^|\/)(node_modules|\.git|\.cache|\.local|\.upm|__pycache__|\.pythonlibs)\//;
  const SEGREDO = /(^|\/)(\.env(\.[\w-]+)?|local\.config\.json|.*\.pem|.*\.key|id_rsa)$/i;

  // ── ▶ Abrir o app ──────────────────────────────────────────────────────────
  function escolherIndex(nomes) {
    const idx = nomes.filter((n) => /(^|\/)index\.html?$/i.test(n) && !PULAR.test(n));
    if (!idx.length) return null;
    const peso = (n) => (/(^|\/)(dist|build|public|www|out)\//i.test(n) ? -5 : 0) + n.split('/').length + (/(^|\/)(ferramentas|node_modules|test|exemplo|docs?)\//i.test(n) ? 10 : 0);
    return idx.sort((a, b) => peso(a) - peso(b))[0];
  }
  async function swPronto() {
    if (!('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0) return false;
    try { await navigator.serviceWorker.register('sw.js'); const r = await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 4000))]); return !!(r && r.active); } catch (e) { return false; }
  }
  async function abrirApp(id) {
    const reg = await SK.projeto.pegar(id); if (!reg) return;
    SK.toast('Preparando o app…');
    const ent = await SK.projeto.entradasDe(id);
    const raiz = raizDe(ent.map((e) => e.name));
    const nomes = ent.map((e) => e.name.slice(raiz.length));
    const idx = escolherIndex(nomes);
    if (!idx) { SK.toast('Este projeto não tem index.html: não é um app de tela que abre sozinho (talvez precise de servidor ou de "npm run build").', 'error'); return; }
    if (await swPronto()) {
      const base = new URL('vfs/' + id + '/', location.href).href;
      const c = await caches.open(VFS);
      for (const k of await c.keys()) if (k.url.indexOf('/vfs/') >= 0 && k.url.indexOf(base) !== 0) await c.delete(k); // só um app de cada vez no "disco"
      let n = 0;
      for (const e of ent) {
        const p = e.name.slice(raiz.length); if (!p || PULAR.test(p)) continue;
        await c.put(new Request(base + p.split('/').map(encodeURIComponent).join('/')), new Response(new Blob([e.data], { type: tipo(p) }), { headers: { 'Content-Type': tipo(p) } }));
        n++;
      }
      mostrar(reg.nome, base + idx.split('/').map(encodeURIComponent).join('/'), null, n);
    } else {
      // sem service worker (aberto como arquivo): junta o index com o CSS e o JS dele num HTML só
      const mapa = new Map(nomes.map((p, i) => [p, ent[i].data]));
      const dir = idx.includes('/') ? idx.slice(0, idx.lastIndexOf('/') + 1) : '';
      const dec = new TextDecoder();
      const ler = (rel) => { if (!rel || /^(https?:|data:|\/\/)/i.test(rel)) return null; const p = new URL(rel, 'http://x/' + dir).pathname.slice(1); return mapa.get(decodeURIComponent(p)) || null; };
      let h = dec.decode(mapa.get(idx));
      h = h.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, (t) => { const m = t.match(/href=["']([^"']+)["']/i); const d = m && ler(m[1]); return d ? '<style>' + dec.decode(d) + '</style>' : t; });
      h = h.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, (t, a, src, b) => { const d = ler(src); return d ? '<script' + a + b + '>' + dec.decode(d).replace(/<\/script/gi, '<\\/script') + '</script>' : t; });
      mostrar(reg.nome, null, h, nomes.length);
      SK.toast('Aberto do jeito simples (sem service worker): telas que carregam outros arquivos podem não abrir. Pela página publicada, no APK ou no PC abre completo.', 'error');
    }
  }
  function mostrar(nome, url, html, n) {
    let v = document.getElementById('cb-app');
    if (!v) {
      v = document.createElement('div'); v.id = 'cb-app';
      v.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#0f1115);display:flex;flex-direction:column';
      v.innerHTML = '<div style="display:flex;gap:8px;align-items:center;padding:8px 10px;padding-top:calc(8px + env(safe-area-inset-top));border-bottom:1px solid #2a2f3a"><button class="btn" id="cb-app-voltar">← Voltar</button><b id="cb-app-nome" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><button class="btn" id="cb-app-recarregar" title="Recarregar">⟳</button><button class="btn" id="cb-app-fora" title="Abrir em outra janela">↗</button></div><iframe id="cb-app-frame" style="flex:1;border:0;width:100%;background:#fff" allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"></iframe>';
      document.body.appendChild(v);
      v.querySelector('#cb-app-voltar').onclick = () => { v.hidden = true; v.style.display = 'none'; v.querySelector('#cb-app-frame').src = 'about:blank'; };
      v.querySelector('#cb-app-recarregar').onclick = () => { const f = v.querySelector('#cb-app-frame'); if (f.dataset.url) f.src = f.dataset.url; };
      v.querySelector('#cb-app-fora').onclick = () => { const f = v.querySelector('#cb-app-frame'); if (f.dataset.url) window.open(f.dataset.url, '_blank'); else SK.toast('Só dá para abrir fora pela página publicada, no APK ou no PC.', 'error'); };
    }
    v.hidden = false; v.style.display = 'flex';
    v.querySelector('#cb-app-nome').textContent = '▶ ' + nome + ' · ' + n + ' arquivos';
    const f = v.querySelector('#cb-app-frame');
    if (url) { f.removeAttribute('srcdoc'); f.dataset.url = url; f.src = url; } else { f.dataset.url = ''; f.srcdoc = html; }
  }

  // ── ☁️ Guardar no GitHub ───────────────────────────────────────────────────
  const API = 'https://api.github.com';
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  async function gh(token, metodo, caminho, corpo) {
    const r = await fetch(API + caminho, { method: metodo, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) { const e = new Error((j && j.message) || ('HTTP ' + r.status)); e.status = r.status; e.escopos = r.headers.get('x-oauth-scopes'); throw e; }
    return j;
  }
  const slug = (s) => String(s || 'projeto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\.zip$/i, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'projeto';

  function formGithub(reg) {
    return new Promise((ok) => {
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
      const tok = SK.pref.get('gh:token', '');
      o.innerHTML = '<div class="card" style="width:100%;max-width:620px;max-height:90vh;overflow:auto;margin:0;border-radius:14px 14px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom))">' +
        '<h3>☁️ Guardar "' + SK.esc(reg.nome) + '" no GitHub</h3>' +
        '<p class="muted small">Vai para um repositório <b>seu</b>, como cópia de segurança. Cada envio vira uma versão guardada no GitHub. Não é para gerar APK.</p>' +
        '<label class="small">Token do GitHub (fica só neste aparelho)<input id="gh-tok" type="password" autocomplete="off" style="width:100%" placeholder="ghp_… ou github_pat_…" value="' + SK.esc(tok) + '"></label>' +
        '<p class="muted small">Crie em github.com → foto → Settings → Developer settings → Personal access tokens → Tokens (classic), marcando <b>repo</b> (e <b>workflow</b> se o projeto tiver a pasta .github). Não cole o token em chat nenhum.</p>' +
        '<label class="small">Nome do repositório<input id="gh-repo" style="width:100%" value="' + SK.esc(SK.pref.get('gh:repo:' + reg.id, slug(reg.nome))) + '"></label>' +
        '<label class="small" style="display:block;margin-top:8px"><input type="checkbox" id="gh-priv" checked> Privado (só você vê) — recomendado</label>' +
        '<label class="small" style="display:block"><input type="checkbox" id="gh-wf"> Mandar também a pasta .github (precisa do token com <b>workflow</b>)</label>' +
        '<label class="small" style="display:block"><input type="checkbox" id="gh-dist"> Mandar também dist/build (pastas geradas)</label>' +
        '<p class="muted small">Ficam de fora sempre: node_modules, .git, restos da Replit e arquivos de senha (.env).</p>' +
        '<div class="row wrap" style="margin-top:10px"><button class="btn primary" id="gh-ir">☁️ Enviar</button><button class="btn" id="gh-nao">Cancelar</button><button class="btn" id="gh-esquecer">Esquecer o token</button></div></div>';
      document.body.appendChild(o);
      const fim = (v) => { o.remove(); ok(v); };
      o.querySelector('#gh-nao').onclick = () => fim(null);
      o.querySelector('#gh-esquecer').onclick = () => { SK.pref.set('gh:token', ''); o.querySelector('#gh-tok').value = ''; SK.toast('Token apagado deste aparelho.'); };
      o.querySelector('#gh-ir').onclick = () => {
        const token = o.querySelector('#gh-tok').value.trim(), repo = slug(o.querySelector('#gh-repo').value);
        if (!token) return SK.toast('Cole o token do GitHub.', 'error');
        SK.pref.set('gh:token', token); SK.pref.set('gh:repo:' + reg.id, repo);
        fim({ token, repo, privado: o.querySelector('#gh-priv').checked, wf: o.querySelector('#gh-wf').checked, dist: o.querySelector('#gh-dist').checked });
      };
    });
  }

  async function guardarGithub(id) {
    const reg = await SK.projeto.pegar(id); if (!reg) return;
    const op = await formGithub(reg); if (!op) return;
    const { token, repo } = op;
    const passo = (t) => SK.toast(t);
    try {
      passo('Conferindo o token…');
      const eu = await gh(token, 'GET', '/user');
      let info;
      try { info = await gh(token, 'GET', '/repos/' + eu.login + '/' + repo); }
      catch (e) {
        if (e.status !== 404) throw e;
        passo('Criando o repositório ' + repo + '…');
        info = await gh(token, 'POST', '/user/repos', { name: repo, private: op.privado, auto_init: true, description: 'Cópia de segurança feita pelo Caça-Bug' });
        await new Promise((r) => setTimeout(r, 1500));
      }
      const ramo = info.default_branch || 'main';
      let base = null;
      try { base = (await gh(token, 'GET', '/repos/' + eu.login + '/' + repo + '/git/ref/heads/' + ramo)).object.sha; } catch (e) { if (e.status !== 404 && e.status !== 409) throw e; }
      const ent = await SK.projeto.entradasDe(id);
      const raiz = raizDe(ent.map((e) => e.name));
      const pular = [], grandes = [];
      const lista = ent.filter((e) => {
        const p = e.name.slice(raiz.length);
        if (!p || PULAR.test(p) || /(^|\/)(\.replit|replit\.nix|\.breakpoints)$/.test(p)) return false;
        if (SEGREDO.test(p)) { pular.push(p); return false; }
        if (!op.wf && /^\.github\//.test(p)) return false;
        if (!op.dist && /(^|\/)(dist|build|\.next)\//.test(p)) return false;
        if (e.data.length > 50 * 1048576) { grandes.push(p); return false; }
        return true;
      });
      if (!lista.length) { SK.toast('Não sobrou nenhum arquivo para enviar.', 'error'); return; }
      const arvore = []; let feitos = 0;
      const fila = lista.slice();
      const trabalhar = async () => { while (fila.length) { const e = fila.shift(); const b = await gh(token, 'POST', '/repos/' + eu.login + '/' + repo + '/git/blobs', { content: b64(e.data), encoding: 'base64' }); arvore.push({ path: e.name.slice(raiz.length), mode: '100644', type: 'blob', sha: b.sha }); feitos++; if (feitos % 20 === 0 || feitos === lista.length) passo('Enviando ' + feitos + ' de ' + lista.length + ' arquivos…'); } };
      await Promise.all([trabalhar(), trabalhar(), trabalhar(), trabalhar()]);
      passo('Fechando a versão…');
      const tree = await gh(token, 'POST', '/repos/' + eu.login + '/' + repo + '/git/trees', { tree: arvore });
      const quando = new Date().toLocaleString('pt-BR');
      const commit = await gh(token, 'POST', '/repos/' + eu.login + '/' + repo + '/git/commits', { message: 'Cópia de segurança pelo Caça-Bug — ' + reg.nome + ' — ' + quando, tree: tree.sha, parents: base ? [base] : [] });
      if (base) await gh(token, 'PATCH', '/repos/' + eu.login + '/' + repo + '/git/refs/heads/' + ramo, { sha: commit.sha, force: false });
      else await gh(token, 'POST', '/repos/' + eu.login + '/' + repo + '/git/refs', { ref: 'refs/heads/' + ramo, sha: commit.sha });
      const url = 'https://github.com/' + eu.login + '/' + repo;
      SK.pref.set('gh:ultimo:' + id, { url, quando, n: lista.length });
      await SK.confirm('✅ Guardado no GitHub: ' + lista.length + ' arquivos em ' + url + (info.private ? ' (privado)' : ' (PÚBLICO)') + '.' +
        (pular.length ? '\n\n🔑 Ficaram de fora por segurança: ' + pular.join(', ') + '.' : '') + (grandes.length ? '\n\n📦 Grandes demais para o GitHub (acima de 50 MB): ' + grandes.join(', ') + '.' : ''), { okText: 'OK' });
    } catch (e) {
      let m = e.message;
      if (e.status === 401) m = 'O GitHub não aceitou o token (vencido ou errado). Crie outro e cole de novo.';
      else if (/workflow/i.test(m)) m = 'O token não tem a permissão "workflow". Desmarque "Mandar também a pasta .github" ou crie um token com workflow marcado.';
      else if (e.status === 403 || e.status === 404) m = 'O token não tem permissão para isso (precisa de "repo"). ' + (e.escopos ? 'Permissões do token: ' + e.escopos + '.' : '');
      SK.toast('GitHub: ' + m, 'error');
    }
  }

  SK.abrirApp = abrirApp;
  SK.github = { guardar: guardarGithub, ultimo: (id) => SK.pref.get('gh:ultimo:' + id, null) };
})(window.SK);
