/* Laboratório — 96e-editar.js: ✏️ EDITAR (04/12)
   O que faltava para CONSERTAR sozinho: abrir qualquer arquivo do projeto, mudar, salvar,
   procurar e trocar em TODOS os arquivos, criar/renomear/apagar arquivo, ver na 🧪 Prévia
   e BAIXAR O PROJETO CONSERTADO (.zip).
   - ↩ Desfazer volta o arquivo para como estava quando você abriu.
   - Antes de trocar em tudo, mostra quantas vezes vai trocar e em quais arquivos.
   - Imagens e outros binários não ficam guardados no Laboratório (só o tamanho): o .zip leva os arquivos de texto. */
(function (LB) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  let atual = null; // caminho aberto
  const originais = {}; // pid|caminho -> texto quando abriu
  const el = () => $('#panel-editar');
  const proj = () => LB.projeto(LB.atual);
  const textos = (p) => Object.keys(p.arquivos || {}).filter((k) => p.arquivos[k] && p.arquivos[k].t != null).sort();

  async function salvarProjeto(p, msg) {
    await LB.banco.salvar(p); await LB.carregarProjetos();
    window.dispatchEvent(new CustomEvent('lab-projeto-mudou', { detail: p.id }));
    if (msg) LB.aviso(msg, 'ok');
  }

  function tela() {
    const box = el(); if (!box) return;
    const p = proj();
    if (!p) { box.innerHTML = '<div class="card"><h2>✏️ Editar</h2><p class="muted">Escolha ou importe um projeto lá em cima.</p></div>'; return; }
    const L = textos(p);
    if (!atual || !p.arquivos[atual] || p.arquivos[atual].t == null) atual = L.find((k) => /(^|\/)index\.html?$/i.test(k)) || L[0] || null;
    box.innerHTML =
      '<div class="card"><h2>✏️ Editar — ' + LB.esc(p.nome) + '</h2>' +
      '<div class="linha" style="gap:6px;flex-wrap:wrap"><input type="search" id="ed-busca" placeholder="🔎 achar arquivo" style="flex:1 1 9em;min-width:0"><select id="ed-arq" style="flex:2 1 14em;min-width:0"></select></div>' +
      '<div class="linha" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-primary" id="ed-salvar">💾 Salvar</button><button class="btn" id="ed-desfazer">↩ Desfazer</button><button class="btn" id="ed-novo">＋ Novo</button><button class="btn" id="ed-renomear">✏️ Renomear</button><button class="btn" id="ed-apagar">🗑 Apagar</button></div>' +
      '<p class="muted" id="ed-info" style="margin:6px 0;font-size:13px"></p>' +
      '<textarea id="ed-txt" spellcheck="false" autocapitalize="off" autocomplete="off" style="width:100%;min-height:55vh;font:13px/1.5 ui-monospace,Consolas,monospace;white-space:pre;overflow:auto;tab-size:2;overscroll-behavior:contain"></textarea>' +
      '<div class="linha" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn" id="ed-previa">🧪 Ver na Prévia</button><button class="btn" id="ed-ia">📋 Copiar para a IA</button><button class="btn btn-primary" id="ed-zip">⬇ Baixar o projeto consertado (.zip)</button></div></div>' +
      '<div class="card"><h2>🔁 Procurar e trocar em todo o projeto</h2>' +
      '<input id="ed-de" placeholder="procurar (ex.: replit.com)" style="width:100%"><input id="ed-para" placeholder="trocar por (pode ficar vazio para apagar)" style="width:100%;margin-top:6px">' +
      '<label class="muted" style="display:block;margin-top:6px;font-size:13px"><input type="checkbox" id="ed-so"> só no arquivo aberto</label>' +
      '<div class="linha" style="gap:6px;margin-top:6px"><button class="btn" id="ed-contar">🔎 Contar</button><button class="btn btn-primary" id="ed-trocar">🔁 Trocar</button></div><p class="muted" id="ed-res" style="font-size:13px;white-space:pre-wrap"></p></div>';
    const sel = $('#ed-arq', box), ta = $('#ed-txt', box);
    const pintarLista = () => { const q = $('#ed-busca', box).value.toLowerCase().trim(); const v = textos(p).filter((k) => !q || k.toLowerCase().includes(q)); sel.innerHTML = v.map((k) => '<option' + (k === atual ? ' selected' : '') + '>' + LB.esc(k) + '</option>').join('') || '<option value="">(nenhum)</option>'; };
    const abrir = (k) => {
      atual = k; if (!k) { ta.value = ''; $('#ed-info', box).textContent = 'Este projeto não tem arquivos de texto.'; return; }
      const t = p.arquivos[k].t; const chave = p.id + '|' + k; if (!(chave in originais)) originais[chave] = t;
      ta.value = t; $('#ed-info', box).textContent = k + ' · ' + t.split('\n').length + ' linhas · ' + Math.round(t.length / 1024) + ' KB' + (originais[chave] !== t ? ' · mudado (não salvo)' : '');
    };
    pintarLista(); abrir(atual);
    $('#ed-busca', box).oninput = () => { pintarLista(); if (sel.value && sel.value !== atual) abrir(sel.value); };
    sel.onchange = () => { if (ta.value !== (p.arquivos[atual] || {}).t && !confirm('Este arquivo tem mudança não salva. Trocar mesmo assim?')) { sel.value = atual; return; } abrir(sel.value); };
    ta.onkeydown = (e) => { if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); } if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); $('#ed-salvar', box).click(); } };
    ta.oninput = () => { $('#ed-info', box).textContent = atual + ' · ' + ta.value.split('\n').length + ' linhas · mudado (não salvo)'; };
    $('#ed-salvar', box).onclick = async () => { if (!atual) return; p.arquivos[atual] = { t: ta.value }; await salvarProjeto(p, '💾 ' + atual + ' salvo'); abrir(atual); };
    $('#ed-desfazer', box).onclick = () => { const o = originais[p.id + '|' + atual]; if (o == null) return; ta.value = o; LB.aviso('↩ Voltou para como estava quando você abriu (toque 💾 para salvar assim).'); };
    $('#ed-novo', box).onclick = async () => { const c = await LB.pedir('Nome do arquivo novo (com a pasta, ex.: js/novo.js):', 'novo.js'); if (!c) return; if (p.arquivos[c]) return LB.aviso('Já existe um arquivo com esse nome.', 'erro'); p.arquivos[c] = { t: '' }; atual = c; await salvarProjeto(p, '＋ ' + c + ' criado'); tela(); };
    $('#ed-renomear', box).onclick = async () => { if (!atual) return; const c = await LB.pedir('Novo nome para ' + atual + ':', atual); if (!c || c === atual) return; if (p.arquivos[c]) return LB.aviso('Já existe um arquivo com esse nome.', 'erro'); p.arquivos[c] = p.arquivos[atual]; delete p.arquivos[atual]; atual = c; await salvarProjeto(p, '✏️ Renomeado para ' + c); tela(); };
    $('#ed-apagar', box).onclick = async () => { if (!atual) return; if (!(await LB.confirmar('Apagar ' + atual + ' deste projeto? (o arquivo original no seu aparelho não é tocado)', 'Apagar'))) return; delete p.arquivos[atual]; atual = null; await salvarProjeto(p, '🗑 Apagado'); tela(); };
    $('#ed-previa', box).onclick = () => LB.irAba('previa');
    $('#ed-ia', box).onclick = async () => { const t = 'Arquivo: ' + atual + ' (projeto ' + p.nome + ')\n```\n' + ta.value + '\n```\n'; try { await navigator.clipboard.writeText(t); LB.aviso('📋 Copiado (~' + Math.ceil(t.length / 4) + ' tokens). Cole no chat.', 'ok'); } catch (e) { ta.select(); LB.aviso('Não consegui copiar sozinho: o texto ficou selecionado, copie com o dedo.', 'erro'); } };
    $('#ed-zip', box).onclick = async () => {
      if (!window.JSZip) return LB.aviso('O leitor de zip não carregou.', 'erro');
      const z = new JSZip(); const L2 = textos(p); L2.forEach((k) => z.file(k, p.arquivos[k].t));
      const bins = Object.keys(p.arquivos).filter((k) => p.arquivos[k] && p.arquivos[k].t == null);
      const b = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      LB.baixar(p.nome.replace(/[^\w.\- ]+/g, '_') + '-consertado.zip', b);
      if (bins.length) LB.aviso('⚠ ' + bins.length + ' imagem(ns)/binário(s) não vão no zip (o Laboratório só guarda texto). Copie essas do projeto original.', 'erro');
    };
    const achar = () => {
      const de = $('#ed-de', box).value; if (!de) { $('#ed-res', box).textContent = 'Escreva o que procurar.'; return null; }
      const L3 = $('#ed-so', box).checked ? [atual] : textos(p);
      const r = []; let total = 0;
      for (const k of L3) { const t = k === atual ? ta.value : p.arquivos[k].t; const n = t.split(de).length - 1; if (n) { r.push([k, n]); total += n; } }
      $('#ed-res', box).textContent = total ? total + ' vez(es) em ' + r.length + ' arquivo(s):\n' + r.slice(0, 30).map(([k, n]) => '• ' + k + ' (' + n + ')').join('\n') : 'Não achei.';
      return { de, L3: r.map((x) => x[0]), total };
    };
    $('#ed-contar', box).onclick = achar;
    $('#ed-trocar', box).onclick = async () => {
      const a = achar(); if (!a || !a.total) return;
      if (!(await LB.confirmar('Trocar ' + a.total + ' vez(es) em ' + a.L3.length + ' arquivo(s)?', 'Trocar'))) return;
      const para = $('#ed-para', box).value;
      for (const k of a.L3) { const t = k === atual ? ta.value : p.arquivos[k].t; p.arquivos[k] = { t: t.split(a.de).join(para) }; }
      await salvarProjeto(p, '🔁 Trocado ' + a.total + ' vez(es). Para voltar, use ↩ em cada arquivo ou troque de volta.'); abrir(atual); achar();
    };
  }

  window.addEventListener('lab-aba', (e) => { if (e.detail === 'editar') tela(); });
  window.addEventListener('lab-projeto', () => { const s = el() && el().closest('section'); if (s && !s.hidden) { atual = null; tela(); } });
  LB.editar = { tela, abrir: (caminho) => { atual = caminho; LB.irAba('editar'); } };
})(window.LB);
