/* V&M Mode · idioma. La app se escribe en español; en inglés este archivo traduce lo que aparece en pantalla.
   Cómo funciona: busca cada texto en el diccionario (en.js). Si no está igual, cambia los números por "#",
   busca ese molde y vuelve a poner los números en orden. Los nombres de personas y negocios no se traducen. */
(() => {
  const CLAVE = 'vmmode.lang';
  let lang = 'es'; try { lang = localStorage.getItem(CLAVE) === 'en' ? 'en' : 'es'; } catch (e) { /* sin almacenamiento */ }
  /* ?lang=en o ?lang=es en el enlace elige el idioma y lo recuerda */
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'es') { lang = q; localStorage.setItem(CLAVE, q); } } catch (e) { /* sin almacenamiento */ }
  const recoger = (() => { try { return localStorage.getItem('vmmode.recoger') === '1'; } catch (e) { return false; } })();
  const vistos = new Set(); window.__vistos = vistos;
  function guardarVistos() { try { const prev = JSON.parse(localStorage.getItem('vmmode.vistos') || '[]'); localStorage.setItem('vmmode.vistos', JSON.stringify([...new Set([...prev, ...vistos])])); } catch (e) { /* nada */ } }
  if (recoger) addEventListener('pagehide', guardarVistos);
  const NUM = /\d[\d,.:]*/g;
  const D = () => window.VM_EN || {};
  const PATRONES = () => window.VM_EN_RE || [];
  /* Busca un texto: igual, con números como "#", o con un patrón. */
  function buscar(s) {
    const d = D(); let r = d[s];
    if (r === undefined) {
      const nums = s.match(NUM);
      if (nums) { const m = d[s.replace(NUM, '#')]; if (m !== undefined) { let i = 0; r = m.replace(/#/g, () => nums[i++] ?? '#'); } }
    }
    if (r === undefined) for (const [re, rep] of PATRONES()) { if (re.test(s)) { r = s.replace(re, rep); break; } }
    return r;
  }
  /* Si no está entero, lo parte por " · ", ": ", ", " o ". " y traduce cada pedazo. */
  const SEPS = [' · ', ' — ', '. ', ': ', ', ', ' y '];
  function trozo(s, n) {
    let r = buscar(s); if (r !== undefined) return r;
    const fin = s.match(/[.:]$/); if (fin) { r = buscar(s.slice(0, -1)); if (r !== undefined) return r + fin[0]; }
    else { r = buscar(s + '.'); if (r !== undefined) return r.replace(/\.$/, ''); }
    if (n > 4) return undefined;
    for (const sep of SEPS) {
      if (!s.includes(sep)) continue;
      let cambio = false;
      const partes = s.split(sep).map(p => { const v = p.trim() ? trozo(p, n + 1) : undefined; if (v !== undefined) { cambio = true; return v; } return p; });
      if (cambio) return partes.join(sep === ' y ' ? ' and ' : sep);
    }
    return undefined;
  }
  function t(txt) {
    const s = txt.trim(); if (!s || !/[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]/.test(s)) return txt;
    if (recoger) vistos.add(s);
    if (lang !== 'en') return txt;
    const r = trozo(s, 0);
    if (r === undefined) return txt;
    const a = txt.match(/^\s*/)[0], z = txt.match(/\s*$/)[0];
    return a + r + z;
  }
  const ATTR = ['placeholder', 'title', 'aria-label'];
  function nodo(n) {
    if (n.nodeType === 3) { const p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA')) return; const v = t(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1) return;
    for (const a of ATTR) { const v = n.getAttribute(a); if (v) { const w = t(v); if (w !== v) n.setAttribute(a, w); } }
    if (n.nodeName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value) n.value = t(n.value);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let x; while ((x = w.nextNode())) {
      if (x.nodeType === 3) { const p = x.parentNode; if (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA') continue; const v = t(x.nodeValue); if (v !== x.nodeValue) x.nodeValue = v; }
      else for (const a of ATTR) { const v = x.getAttribute(a); if (v) { const u = t(v); if (u !== v) x.setAttribute(a, u); } }
    }
  }
  let ocupado = false;
  const obs = new MutationObserver(lista => {
    if (ocupado) return; ocupado = true;
    try {
      for (const m of lista) {
        if (m.type === 'characterData') nodo(m.target);
        else if (m.type === 'attributes') nodo(m.target);
        else m.addedNodes.forEach(nodo);
      }
    } finally { obs.takeRecords(); ocupado = false; }
  });
  function iniciar() {
    document.documentElement.lang = lang;
    if (lang === 'en' || recoger) { nodo(document.body); obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR }); }
    const tt = document.title; if (lang === 'en') document.title = t(tt);
  }
  window.VMI18N = {
    get lang() { return lang; },
    t,
    cambiar(l) { try { localStorage.setItem(CLAVE, l); } catch (e) { /* sin almacenamiento */ } location.reload(); },
    vistos: () => [...vistos],
    guardarVistos
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
