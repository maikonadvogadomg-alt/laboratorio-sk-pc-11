/* Laboratório — 96f-ponte-studio.js (04/12-C)
   Deixa o 💬 AI Studio (aba 🤖 IA) pegar o PROJETO ESCOLHIDO aqui em cima,
   do mesmo jeito que pega o do Caça-Bug: no código, 📦 Projeto → "📁 O projeto em uso".
   Só texto vai (o Laboratório não guarda imagens, só o tamanho delas). */
(function (LB) {
  'use strict';
  if (!LB || window.SK) return;
  const enc = new TextEncoder();
  window.SK = {
    projeto: {
      get ativo() { const p = LB.projeto(LB.atual); return p ? { id: p.id, nome: p.nome } : null; },
      async entradasDe(id) {
        const p = LB.projeto(id); if (!p) return [];
        return Object.keys(p.arquivos || {}).filter((k) => p.arquivos[k] && p.arquivos[k].t != null)
          .map((k) => ({ name: k, data: enc.encode(p.arquivos[k].t) }));
      },
    },
    toast: (m, t) => LB.aviso(m, t === 'error' ? 'erro' : t),
  };
})(window.LB);
