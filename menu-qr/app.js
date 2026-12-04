/* V&M Menú · demo de menú por QR para restaurantes (V&M Projects).
   Tres vistas: cliente (#mesa=5), cocina (#cocina) y dueño (#admin).
   Todo se guarda en el navegador (localStorage). Un pedido hecho en una pestaña llega al instante a la
   pestaña de cocina por el evento "storage" y por BroadcastChannel. El pago en línea es SIMULADO. */
(() => {
'use strict';
const KEY = 'vmmenu.datos', KLANG = 'vmmenu.lang', KSON = 'vmmenu.sonido';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ss = {
  get(k, d) { try { const v = JSON.parse(sessionStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin espacio */ } }
};

/* ---------- Idioma ---------- */
let lang = 'es'; try { lang = localStorage.getItem(KLANG) === 'en' ? 'en' : 'es'; } catch (e) { /* nada */ }
const faltan = new Set(); window.__faltan = faltan;
const t = s => {
  if (lang !== 'en') return s;
  const r = (window.VMMENU_EN || {})[s];
  if (r === undefined) { faltan.add(s); return s; }
  return r;
};

/* ---------- Formatos ---------- */
const money = n => 'L ' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dia = (ts = Date.now()) => new Date(ts).toDateString();
const esHoy = ts => dia(ts) === dia();
const hora = ts => new Date(ts).toLocaleTimeString(lang === 'en' ? 'en-US' : 'es-HN', { hour: 'numeric', minute: '2-digit' });
const dur = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(s % 60).padStart(2, '0')}`;
};
const ESTC = { nuevo: 'Recibido', prep: 'En cocina', listo: 'Listo', entregado: 'Entregado' };
const ESTK = { nuevo: 'Nuevo', prep: 'En preparación', listo: 'Listo', entregado: 'Entregado' };
const SIG = { nuevo: 'prep', prep: 'listo', listo: 'entregado' };
const ANT = { prep: 'nuevo', listo: 'prep', entregado: 'listo' };
const NOTAS = ['Sin cebolla', 'Sin chile', 'Sin aguacate', 'Bien cocido', 'Para llevar'];

/* ---------- Datos de ejemplo (restaurante ficticio) ---------- */
function semilla() {
  const cats = [
    { id: 'desayunos', nombre: 'Para empezar', en: 'To begin' },
    { id: 'antojitos', nombre: 'Del mar', en: 'From the sea' },
    { id: 'fuertes', nombre: 'Del fuego', en: 'From the fire' },
    { id: 'bebidas', nombre: 'Barra', en: 'Bar' },
    { id: 'postres', nombre: 'Dulce final', en: 'Sweet finale' }
  ];
  const P = (id, cat, nombre, precio, desc, en, foto = id, extra = {}) =>
    ({ id, cat, nombre, precio, desc, desc_en: en, foto: foto ? `img/${foto}.webp` : '', agotado: false, ...extra });
  const platos = [
    P('baleada', 'desayunos', 'Cóctel de camarón del Golfo', 295, 'Camarón del Golfo de Fonseca, salsa de tomate asado, limón mandarina y cilantro.', 'Gulf of Fonseca shrimp, roasted tomato sauce, mandarin lime and cilantro.'),
    P('baleada-todo', 'desayunos', 'Tiradito de salmón', 345, 'Salmón curado en sal de mar, costra de quinoa, tomate amarillo y eneldo.', 'Sea-salt cured salmon, quinoa crust, yellow tomato and dill.'),
    P('desayuno', 'desayunos', 'Jardín de la huerta', 280, 'Burrata, calabacín a la brasa, romanesco, aguacate y flores de capuchina.', 'Burrata, charred zucchini, romanesco, avocado and nasturtium flowers.'),
    P('tajadas', 'antojitos', 'Pargo de Roatán', 540, 'Pargo dorado en mantequilla de achiote, espárragos y emulsión de limón.', 'Roatán snapper seared in annatto butter, asparagus and lime emulsion.'),
    P('nacatamal', 'antojitos', 'Langostinos en kataifi', 560, 'Langostinos envueltos en masa crujiente, ensalada de pepino y alioli de coco.', 'Prawns wrapped in crisp kataifi, cucumber salad and coconut aioli.'),
    P('enchiladas', 'antojitos', 'Langosta del Caribe', 890, 'Langosta de La Mosquitia con su bisque, aceite de hierbas y pan de coco.', 'Mosquitia lobster with its own bisque, herb oil and coconut bread.', 'enchiladas', { agotado: true }),
    P('tipico', 'fuertes', 'Lomito a la leña', 640, 'Lomito de res madurado, demi-glace de café, espárragos y tomate gratinado.', 'Aged beef tenderloin, coffee demi-glace, asparagus and gratin tomato.'),
    P('chuleta', 'fuertes', 'Pato a la brasa', 590, 'Pechuga de pato, reducción de tamarindo y zanahorias glaseadas con miel.', 'Duck breast, tamarind reduction and honey-glazed carrots.'),
    P('asada', 'fuertes', 'Rib eye de Olancho', 720, 'Corte de 400 g a la parrilla, papas rústicas y chimichurri de culantro.', '400 g grilled cut, rustic potatoes and culantro chimichurri.'),
    P('caracol', 'fuertes', 'Sopa de caracol de autor', 420, 'Caracol y langosta en leche de coco, yuca tierna y cilantro. Receta de la costa norte.', 'Conch and lobster in coconut milk, tender cassava and cilantro. A north-coast recipe.'),
    P('horchata', 'bebidas', 'Gin tonic de la casa', 185, 'Gin, tónica artesanal, limón mandarina y pimienta rosa.', 'Gin, craft tonic, mandarin lime and pink pepper.'),
    P('licuado', 'bebidas', 'Mojito de hierbabuena', 165, 'Ron hondureño de siete años, hierbabuena, limón y caña.', 'Seven-year Honduran rum, mint, lime and cane sugar.'),
    P('cafe', 'bebidas', 'Café de Marcala', 85, 'Microlote de altura, en espresso, cortado o latte.', 'Highland micro-lot, as espresso, cortado or latte.'),
    P('tresleches', 'postres', 'Tres leches de autor', 195, 'Bizcocho de tres leches, cerezas al ron, frutos rojos y helado de vainilla.', 'Three-milk sponge, rum cherries, red berries and vanilla ice cream.')
  ];
  const mesas = Array.from({ length: 8 }, (_, i) => ({ n: i + 1 }));
  const ahora = Date.now(), min = 60000;
  const desdeMedianoche = Math.floor((ahora - new Date(new Date().setHours(0, 0, 0, 0)).getTime()) / min);
  const it = (id, cant, nota = '') => { const p = platos.find(x => x.id === id); return { id, nombre: p.nombre, precio: p.precio, cant, nota }; };
  const ped = (num, mesa, hace, estado, pago, pagado, items) => {
    hace = Math.min(hace, Math.max(1, desdeMedianoche - 1));
    const creado = ahora - hace * min, tiempos = { nuevo: creado };
    const pasos = ['prep', 'listo', 'entregado'], marcas = [2, 14, 18];
    pasos.slice(0, ['nuevo', 'prep', 'listo', 'entregado'].indexOf(estado)).forEach((s, i) => { tiempos[s] = Math.min(ahora, creado + marcas[i] * min); });
    return { id: `s${num}`, num, mesa, creado, estado, pago, pagado, items, total: items.reduce((a, x) => a + x.precio * x.cant, 0), tiempos };
  };
  const pedidos = [
    ped(101, 2, 190, 'entregado', 'linea', true, [it('baleada', 2), it('cafe', 2)]),
    ped(102, 4, 150, 'entregado', 'caja', true, [it('tipico', 1), it('horchata', 1)]),
    ped(103, 7, 75, 'entregado', 'linea', true, [it('caracol', 2), it('licuado', 2, 'Uno de mango')]),
    ped(104, 1, 16, 'listo', 'caja', false, [it('asada', 1), it('horchata', 2)]),
    ped(105, 3, 7, 'prep', 'linea', true, [it('chuleta', 1, 'Sin repollo'), it('licuado', 1)]),
    ped(106, 6, 1, 'nuevo', 'caja', false, [it('baleada-todo', 3, 'Una sin aguacate'), it('cafe', 1)])
  ];
  return { v: 2, rev: 1, cfg: { nombre: 'Casa Ceiba', lugar: 'Cocina hondureña de autor · Tegucigalpa' }, cats, platos, mesas, pedidos };
}

/* ---------- Guardar y sincronizar ---------- */
function cargar() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 2) return d; } catch (e) { /* datos dañados */ }
  const d = semilla(); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* nada */ }
  return d;
}
let D = cargar();
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('vmmenu') : null;
function guardar() {
  D.rev = (D.rev || 0) + 1;
  if (D.pedidos.length > 600) D.pedidos = D.pedidos.slice(-600);
  try { localStorage.setItem(KEY, JSON.stringify(D)); }
  catch (e) { toast(t('No hay espacio para guardar más fotos en este demo.')); return false; }
  if (bc) bc.postMessage(D.rev);
  return true;
}
/* Siempre parte de lo último guardado (otra pestaña pudo cambiarlo), aplica el cambio y avisa. */
function cambiar(fn) { D = cargar(); fn(D); const ok = guardar(); pintar(); return ok; }

/* ---------- Acceso: el dueño tiene su contraseña y asigna la de la cocina ----------
   Demo: se guarda solo el resumen (hash) de cada contraseña, nunca la contraseña. En la versión real esto va en el servidor. */
const KSD = 'vmmenu.ses.dueno', KSC = 'vmmenu.ses.cocina';
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* nada */ } };
const seg = () => D.seg || {};
const esDueno = () => !!(seg().dueno && lsGet(KSD) === seg().dueno.h);
const esCocina = () => esDueno() || !!(seg().cocina && lsGet(KSC) === seg().cocina.h);
const nuevaSal = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
async function hashClave(clave, sal) {
  const txt = sal + '|' + clave;
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5; for (const ch of txt) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return 'f' + h.toString(16);
}
let fallos = 0, bloqueoHasta = 0;

const flash = new Set();
function alCambiar() {
  const nuevo = cargar(); if (nuevo.rev === D.rev) return;
  const antes = new Map(D.pedidos.map(p => [p.id, p.estado]));
  D = nuevo;
  const r = ruta();
  const nuevos = D.pedidos.filter(p => !antes.has(p.id));
  if (r.v === 'cocina' && esCocina() && nuevos.length) {
    nuevos.forEach(p => flash.add(p.id));
    setTimeout(() => nuevos.forEach(p => flash.delete(p.id)), 5000);
    sonar();
    window.__avisos = (window.__avisos || 0) + nuevos.length;
    toast(`${t('Nuevo pedido')} · ${t('Mesa')} ${nuevos[nuevos.length - 1].mesa}`, 'nuevo');
    if (document.hidden) { pendientesTitulo += nuevos.length; document.title = `(${pendientesTitulo}) ${t('Nuevo pedido')} · V&M Menú`; }
  }
  if (r.v === 'cliente') {
    misPedidos(r.mesa).forEach(p => {
      const a = antes.get(p.id);
      if (a && a !== p.estado) {
        if (p.estado === 'listo') { toast(t('¡Tu pedido está listo!'), 'ok'); try { navigator.vibrate && navigator.vibrate(200); } catch (e) { /* nada */ } }
        else if (p.estado === 'prep') toast(t('Tu pedido ya se está cocinando.'));
      }
    });
  }
  pintar();
}
addEventListener('storage', e => { if (e.key === KEY) alCambiar(); else if (e.key === KSD || e.key === KSC) pintar(); });
if (bc) bc.onmessage = () => alCambiar();
let pendientesTitulo = 0;
document.addEventListener('visibilitychange', () => { if (!document.hidden && pendientesTitulo) { pendientesTitulo = 0; ponerTitulo(); } });

/* ---------- Sonido de cocina ---------- */
let actx = null;
const sonidoOn = () => { try { return localStorage.getItem(KSON) !== '0'; } catch (e) { return true; } };
function desbloquearAudio() {
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* sin audio */ }
}
function sonar() {
  if (!sonidoOn()) return;
  window.__sonidos = (window.__sonidos || 0) + 1;
  try {
    desbloquearAudio(); if (!actx) return;
    const t0 = actx.currentTime;
    [880, 1175, 1568].forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), s = t0 + i * 0.16;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.28, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
      o.connect(g).connect(actx.destination); o.start(s); o.stop(s + 0.55);
    });
  } catch (e) { /* sin audio */ }
}
addEventListener('pointerdown', () => { if (ruta().v === 'cocina' && esCocina()) { const antes = actx && actx.state; desbloquearAudio(); if (antes !== 'running' && actx && actx.state === 'running') pintar(); } }, { capture: true });

/* ---------- Utilidades ---------- */
const plato = id => D.platos.find(p => p.id === id);
const descDe = p => (lang === 'en' && p.desc_en) ? p.desc_en : p.desc;
const catNom = c => (lang === 'en' && c.en) ? c.en : c.nombre;
const fotoHtml = (p, cls = '') => p.foto
  ? `<img src="${esc(p.foto)}" alt="${esc(p.nombre)}" width="640" height="480" loading="lazy" class="${cls}">`
  : `<div class="sin-foto" aria-hidden="true">${esc(p.nombre.slice(0, 1))}</div>`;
const carKey = n => 'vmmenu.carrito.' + n;
const carrito = n => ss.get(carKey(n), []).filter(l => plato(l.id));
const totalCar = car => car.reduce((a, l) => a + plato(l.id).precio * l.cant, 0);
const misIds = n => ss.get('vmmenu.mios.' + n, []);
const misPedidos = n => misIds(n).map(id => D.pedidos.find(p => p.id === id)).filter(Boolean);
const urlMesa = n => location.origin + location.pathname + '#mesa=' + n;
function qrSvg(txt) {
  try { const q = window.qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: `QR ${txt}` }); }
  catch (e) { return ''; }
}

function ruta() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('mesa=')) { const q = new URLSearchParams(h); return { v: 'cliente', mesa: parseInt(q.get('mesa'), 10), ver: q.get('ver') || 'menu' }; }
  const [v, sub] = h.split('/');
  if (v === 'cocina') return { v };
  if (v === 'admin') return { v, tab: sub || 'ventas' };
  return { v: 'inicio' };
}

/* ---------- Avisos y ventanas ---------- */
function toast(msg, cls = '') {
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = msg;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), 3200);
}
let antesDelModal = null;
function abrir(html, cls = '') {
  const c = $('#capa');
  if (c.hidden) antesDelModal = document.activeElement;
  c.innerHTML = `<div class="fondo" data-a="cerrar"></div><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  c.hidden = false; document.body.classList.add('con-modal');
  const f = c.querySelector('[autofocus]') || c.querySelector('.modal button:not(.cerrar-x), .modal input, .modal a');
  if (f) f.focus({ preventScroll: true });
}
function cerrar() {
  const c = $('#capa'); c.hidden = true; c.innerHTML = ''; document.body.classList.remove('con-modal');
  if (antesDelModal && document.contains(antesDelModal)) antesDelModal.focus({ preventScroll: true });
  antesDelModal = null;
}
const abierto = () => !$('#capa').hidden;

/* ---------- Pintar ---------- */
function ponerTitulo() {
  const r = ruta();
  const sub = { cliente: D.cfg.nombre + ' · ' + t('Menú'), cocina: t('Cocina') + ' · ' + D.cfg.nombre, admin: t('Panel del dueño') + ' · ' + D.cfg.nombre, inicio: t('Menú por QR para restaurantes') }[r.v];
  document.title = `V&M Menú · ${sub}`;
}
let ultimoHtml = '';
/* Cada campo de contraseña lleva un botón con un ojo para mostrarla u ocultarla. */
const OJO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const OJO_NO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function botonesVerClave(raiz = document) {
  raiz.querySelectorAll('input[type=password]:not([data-ojo])').forEach(inp => {
    inp.dataset.ojo = '1';
    const caja = document.createElement('span'); caja.className = 'clave-caja';
    inp.replaceWith(caja); caja.appendChild(inp);
    caja.insertAdjacentHTML('beforeend', `<button type="button" class="ver-clave" data-a="verClave" aria-pressed="false" aria-label="${t('Mostrar contraseña')}" title="${t('Mostrar contraseña')}">${OJO}</button>`);
  });
}
function pintar() {
  const r = ruta();
  document.body.dataset.vista = r.v;
  document.documentElement.lang = lang;
  const cuerpo = r.v === 'cliente' ? vCliente(r) : r.v === 'cocina' ? (esCocina() ? vCocina() : vEntrarCocina())
    : r.v === 'admin' ? (esDueno() ? vAdmin(r) : vEntrarDueno()) : vInicio();
  /* El cliente que escanea el QR solo ve el menú: sin enlaces a cocina ni al panel. */
  const html = (r.v === 'cliente' ? '' : barra(r)) + cuerpo;
  /* Si nada cambió (por ejemplo, una pantalla de contraseña mientras llegan pedidos), no se toca: no se borra lo escrito. */
  if (html !== ultimoHtml) {
    ultimoHtml = html; $('#app').innerHTML = html; botonesVerClave();
    const af = $('#app [autofocus]'); if (af && !abierto()) af.focus({ preventScroll: true });
  }
  if (!pendientesTitulo) ponerTitulo();
  tic();
}
const btnIdioma = (cls = '') => `<button type="button" class="idioma ${cls}" data-a="idioma" aria-label="${lang === 'en' ? 'Cambiar a español' : 'Switch to English'}">${lang === 'en' ? 'ES' : 'EN'}</button>`;
const barra = r => {
  const d = esDueno(), enlaces = [];
  if (r.v === 'admin' && d) enlaces.push(['#cocina', 'Ver cocina']);
  if (r.v === 'cocina' && d) enlaces.push(['#admin', 'Panel del dueño']);
  const salir = (r.v === 'admin' && d) || (r.v === 'cocina' && esCocina());
  return `<header class="demo"><a class="marca" href="#"><span>V<i>&amp;</i>M</span> ${t('Menú')}</a>
  <nav>${enlaces.map(([h, l]) => `<a href="${h}">${t(l)}</a>`).join('')}${salir ? `<button type="button" class="salir" data-a="salir">${t('Salir')}</button>` : ''}</nav>
  ${btnIdioma()}</header>`;
};

/* ---------- Pantallas para entrar ---------- */
function vEntrarDueno() {
  const nueva = !seg().dueno;
  return `<main class="entrar"><form class="caja-entrar" data-f="${nueva ? 'crearDueno' : 'entrarDueno'}">
    <p class="sup">${t('Panel del dueño')}</p><h1>${nueva ? t('Crea tu contraseña de dueño') : t('Entrar como dueño')}</h1>
    <p class="nota-chica">${nueva ? t('Solo tú podrás ver las ventas, editar el menú y dar acceso a la cocina.') : esc(D.cfg.nombre)}</p>
    <input type="text" name="usuario" value="dueno" autocomplete="username" hidden>
    <label class="campo">${t('Contraseña')}<input type="password" name="clave" required autocomplete="${nueva ? 'new-password' : 'current-password'}" autofocus></label>
    ${nueva ? `<label class="campo">${t('Repite la contraseña')}<input type="password" name="clave2" required autocomplete="new-password"></label><p class="nota-chica">${t('Mínimo 6 caracteres.')}</p>` : ''}
    <p class="error" role="alert"></p>
    <button class="btn grande" type="submit">${nueva ? t('Crear y entrar') : t('Entrar')}</button>
    ${nueva ? '' : `<p class="nota-chica">${t('¿La olvidaste? En el demo puedes volver a los datos de ejemplo.')} <button type="button" class="enlace" data-a="restaurar">${t('Restaurar')}</button></p>`}
  </form></main>`;
}
function vEntrarCocina() {
  const hay = !!seg().cocina;
  return `<main class="entrar"><form class="caja-entrar" data-f="entrarCocina">
    <p class="sup">${esc(D.cfg.nombre)}</p><h1>${t('Entrar a la cocina')}</h1>
    ${hay ? `<p class="nota-chica">${t('Escribe la contraseña que te dio el dueño.')}</p>
      <input type="text" name="usuario" value="cocina" autocomplete="username" hidden>
      <label class="campo">${t('Contraseña de la cocina')}<input type="password" name="clave" required autocomplete="current-password" autofocus></label>
      <p class="error" role="alert"></p><button class="btn grande" type="submit">${t('Entrar')}</button>`
    : `<p class="sin-clave">${t('El dueño todavía no ha asignado la contraseña de la cocina.')}</p><p class="nota-chica">${t('Se asigna en el Panel del dueño, en Ajustes.')}</p>`}
    <a class="enlace" href="#admin">${t('Soy el dueño')}</a>
  </form></main>`;
}

/* ---------- Inicio ---------- */
function vInicio() {
  const tarjeta = (href, img, tit, txt) => `<a class="ini-t" href="${href}"><img src="img/${img}.webp" alt="" width="640" height="480"><div><h2>${t(tit)}</h2><p>${t(txt)}</p><span class="ir">${t('Abrir')} →</span></div></a>`;
  return `<main class="inicio"><section class="ini-hero">
    <p class="sup">${t('Demo · V&M Projects')}</p>
    <h1>${t('Tu menú en un código QR. Los pedidos llegan solos a la cocina.')}</h1>
    <p>${t('El cliente escanea el QR de su mesa, ordena y paga desde su celular. La cocina lo ve al instante y el dueño ve las ventas del día.')}</p></section>
    <div class="ini-tarjetas">
      ${tarjeta('#mesa=5', 'baleada-todo', 'Cliente · Mesa 5', 'Lo que ve quien escanea el QR: solo el menú, su pedido y el pago.')}
      ${tarjeta('#cocina', 'caracol', 'Pantalla de cocina', 'Entra con la contraseña que asigna el dueño. Cada pedido aparece al instante.')}
      ${tarjeta('#admin', 'tipico', 'Panel del dueño', 'Con su propia contraseña: edita el menú, crea mesas con QR, ve las ventas y da acceso a la cocina.')}
    </div>
    <div class="ini-juntos"><p>${t('Prueba la magia: entra como dueño, asigna la contraseña de la cocina, abre la cocina en otra pestaña y haz un pedido como cliente.')}</p>
      <button type="button" class="btn" data-a="juntos">${t('Abrir cliente y cocina')}</button></div>
  </main>`;
}

/* ---------- Cliente ---------- */
function vCliente(r) {
  const mesa = D.mesas.find(m => m.n === r.mesa);
  if (!mesa) return `<main class="cli"><div class="vacio"><h1>${t('Esta mesa no existe')}</h1><p>${t('Pide ayuda al mesero o escanea otra vez el código QR.')}</p></div></main>`;
  if (r.ver === 'pedido') return vEstado(mesa.n);
  const car = carrito(mesa.n), cant = car.reduce((a, l) => a + l.cant, 0);
  const activos = misPedidos(mesa.n).filter(p => p.estado !== 'entregado').sort((a, b) => b.creado - a.creado);
  const cats = D.cats.filter(c => D.platos.some(p => p.cat === c.id));
  const tarjeta = p => `<article class="plato${p.agotado ? ' agotado' : ''}" data-a="${p.agotado ? '' : 'ver'}" data-id="${esc(p.id)}">
      <div class="foto">${fotoHtml(p)}</div>
      <div class="info"><h3>${esc(p.nombre)}</h3><p>${esc(descDe(p))}</p>
        <div class="pie"><b>${money(p.precio)}</b>${p.agotado ? `<span class="etq-agotado">${t('Agotado')}</span>` : `<button type="button" class="btn chica" data-a="ver" data-id="${esc(p.id)}" aria-label="${t('Agregar')}: ${esc(p.nombre)}">${t('Agregar')}</button>`}</div></div></article>`;
  return `<main class="cli">
    <section class="cli-cab"><img src="img/sala.webp" alt="" width="960" height="540">${btnIdioma('cab-idioma')}<div class="cab-txt"><span class="mesa-chip">${t('Mesa')} ${mesa.n}</span><h1>${esc(D.cfg.nombre)}</h1><p>${esc(D.cfg.lugar)}</p></div></section>
    ${activos.length ? `<a class="aviso-pedido" href="#mesa=${mesa.n}&ver=pedido"><span class="punto"></span><span>${t('Pedido')} #${activos[0].num} · ${t(ESTC[activos[0].estado])}</span><b>${t('Ver')} →</b></a>` : ''}
    <nav class="cats" aria-label="${t('Categorías')}">${cats.map((c, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-a="irCat" data-id="${esc(c.id)}">${esc(catNom(c))}</button>`).join('')}</nav>
    ${cats.map(c => `<section class="cat" id="cat-${esc(c.id)}"><h2>${esc(catNom(c))}</h2><div class="platos">${D.platos.filter(p => p.cat === c.id).map(tarjeta).join('')}</div></section>`).join('')}
    <p class="pie-cli">${t('Precios en lempiras, con ISV incluido.')}</p>
    ${cant ? `<div class="barra-car"><button type="button" class="btn grande" data-a="carrito"><span class="n">${cant}</span> ${t('Ver mi pedido')} <b>${money(totalCar(car))}</b></button></div>` : ''}
  </main>`;
}

function vEstado(n) {
  const mios = misPedidos(n).sort((a, b) => b.creado - a.creado);
  const pasos = ['nuevo', 'prep', 'listo', 'entregado'];
  const MSG = { nuevo: 'La cocina ya recibió tu pedido.', prep: 'Tu comida se está preparando.', listo: '¡Listo! En un momento te lo llevan a la mesa.', entregado: '¡Buen provecho!' };
  const tarjeta = p => {
    const i = pasos.indexOf(p.estado);
    return `<article class="est-ped" data-id="${esc(p.id)}" data-estado="${p.estado}">
      <header><b>${t('Pedido')} #${p.num}</b><span>${hora(p.creado)}</span></header>
      <ol class="pasos">${pasos.map((s, j) => `<li class="${j < i ? 'hecho' : j === i ? 'actual' : ''}"${j === i ? ' aria-current="step"' : ''}><span class="bola">${j < i ? '✓' : j + 1}</span><span>${t(ESTC[s])}</span></li>`).join('')}</ol>
      <p class="est-msg">${t(MSG[p.estado])}</p>
      <ul class="items">${p.items.map(x => `<li><b>${x.cant}×</b><span>${esc(x.nombre)}${x.nota ? `<em>${esc(x.nota)}</em>` : ''}</span></li>`).join('')}</ul>
      <footer><b>${money(p.total)}</b>${p.pagado ? `<span class="sello ok">${t('Pagado')}</span>` : `<span class="sello pend">${t('Pagas en caja')}</span><button type="button" class="btn chica" data-a="pagarLuego" data-id="${esc(p.id)}">${t('Pagar ahora en línea')}</button>`}</footer>
    </article>`;
  };
  return `<main class="cli estado">
    <div class="est-cab"><div class="est-arriba"><a class="volver" href="#mesa=${n}">← ${t('Volver al menú')}</a>${btnIdioma('claro')}</div><h1>${t('Tu pedido')}</h1><p>${t('Mesa')} ${n} · ${esc(D.cfg.nombre)}</p></div>
    ${mios.length ? mios.map(tarjeta).join('') : `<div class="vacio"><p>${t('Todavía no has hecho un pedido.')}</p></div>`}
    <a class="btn sec ancho" href="#mesa=${n}">${t('Pedir algo más')}</a>
  </main>`;
}

function mPlato(id) {
  const p = plato(id); if (!p || p.agotado) return;
  abrir(`<button type="button" class="cerrar-x" data-a="cerrar" aria-label="${t('Cerrar')}">×</button>
    ${p.foto ? fotoHtml(p, 'm-foto') : ''}
    <form class="m-cuerpo" data-f="agregar" data-id="${esc(p.id)}">
      <h2>${esc(p.nombre)}</h2><p class="desc">${esc(descDe(p))}</p><p class="precio">${money(p.precio)}</p>
      <input type="hidden" name="cant" value="1">
      <div class="cant" role="group" aria-label="${t('Cantidad')}"><button type="button" data-a="menos" aria-label="${t('Quitar uno')}">−</button><output name="ver">1</output><button type="button" data-a="mas" aria-label="${t('Agregar uno')}">+</button></div>
      <fieldset class="chips"><legend>${t('Notas para la cocina')}</legend>${NOTAS.map(x => `<button type="button" class="chip" data-a="chip" data-n="${esc(t(x))}" aria-pressed="false">${t(x)}</button>`).join('')}</fieldset>
      <textarea name="nota" rows="2" maxlength="140" aria-label="${t('Notas para la cocina')}" placeholder="${t('Ej.: sin cebolla, salsa aparte')}"></textarea>
      <button class="btn grande" type="submit">${t('Agregar al pedido')} · <span class="m-total">${money(p.precio)}</span></button>
    </form>`, 'hoja');
}

function mCarrito(n) {
  const car = carrito(n); if (!car.length) { cerrar(); return; }
  const pago = ss.get('vmmenu.pago', 'linea'), total = totalCar(car);
  abrir(`<div class="m-cab"><h2>${t('Tu pedido')}</h2><span class="mesa-chip">${t('Mesa')} ${n}</span></div>
    <ul class="car-lista">${car.map((l, i) => { const p = plato(l.id); return `<li>
      <div><b>${esc(p.nombre)}</b>${l.nota ? `<em>${esc(l.nota)}</em>` : ''}<span>${money(p.precio)} ${t('c/u')}</span></div>
      <div class="cant chica" role="group" aria-label="${t('Cantidad')}"><button type="button" data-a="carMenos" data-i="${i}" aria-label="${t('Quitar uno')}">−</button><output>${l.cant}</output><button type="button" data-a="carMas" data-i="${i}" aria-label="${t('Agregar uno')}">+</button></div>
      ${p.agotado ? `<em>${t('Se acabó: quítalo para seguir')}</em>` : ''}<b class="sub">${money(p.precio * l.cant)}</b></li>`; }).join('')}</ul>
    <div class="car-total"><span>${t('Total')}</span><b>${money(total)}</b></div>
    <p class="nota-chica">${t('Precios con ISV incluido.')}</p>
    <fieldset class="pago-opc"><legend>${t('¿Cómo quieres pagar?')}</legend>
      <label class="opc"><input type="radio" name="pago" value="linea"${pago === 'linea' ? ' checked' : ''} data-c="pago"><span><b>${t('Pagar en línea')}</b><small>${t('Con tarjeta, desde tu celular')}</small></span></label>
      <label class="opc"><input type="radio" name="pago" value="caja"${pago === 'caja' ? ' checked' : ''} data-c="pago"><span><b>${t('Pagar en caja')}</b><small>${t('Al final, en efectivo o tarjeta')}</small></span></label>
    </fieldset>
    <div class="m-enviar"><button type="button" class="btn grande" data-a="enviar">${t('Enviar pedido a cocina')} · ${money(total)}</button>
    <button type="button" class="enlace" data-a="cerrar" style="display:block;margin:10px auto 0">${t('Seguir viendo el menú')}</button></div>`, 'hoja');
}

function mPago(n, total, idPedido = '') {
  abrir(`<div class="m-cab"><h2>${t('Pago en línea')}</h2></div>
    <div class="pago-demo"><p class="nota-chica">${t('Total a pagar')}</p><p class="monto">${money(total)}</p>
      <div class="tarjeta-falsa"><span>VISA</span><span>Mastercard</span><span>Tigo Money</span></div>
      <p>${t('Demo: el pago es simulado. Aquí no se piden ni se guardan datos de tarjeta.')}</p>
      <p class="nota-chica">${t('En la versión real se abre la página de pago segura de la pasarela.')}</p></div>
    <div class="m-pie"><button type="button" class="btn sec" data-a="${idPedido ? 'cerrar' : 'carrito'}">${t('Volver')}</button>
      <button type="button" class="btn" data-a="pagarSim" data-n="${n}" data-id="${esc(idPedido)}">${t('Simular pago aprobado')}</button></div>`, 'hoja');
}

function crearPedido(n, pago) {
  const car = carrito(n); if (!car.length) return;
  let nuevo = null;
  const ok = cambiar(d => {
    const deHoy = d.pedidos.filter(p => esHoy(p.creado));
    const num = deHoy.length ? Math.max(...deHoy.map(p => p.num)) + 1 : 101;
    const items = car.map(l => { const p = d.platos.find(x => x.id === l.id); return { id: p.id, nombre: p.nombre, precio: p.precio, cant: l.cant, nota: l.nota || '' }; });
    nuevo = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), num, mesa: n, creado: Date.now(), estado: 'nuevo',
      pago, pagado: pago === 'linea', items, total: items.reduce((a, x) => a + x.precio * x.cant, 0), tiempos: { nuevo: Date.now() } };
    d.pedidos.push(nuevo);
  });
  if (!ok || !nuevo) return;
  ss.set('vmmenu.mios.' + n, [...misIds(n), nuevo.id]);
  ss.set(carKey(n), []);
  cerrar();
  location.hash = `#mesa=${n}&ver=pedido`;
  toast(t('¡Pedido enviado a la cocina!'), 'ok');
}

/* ---------- Cocina ---------- */
function vCocina() {
  const vivos = D.pedidos.filter(p => esHoy(p.creado) || p.estado !== 'entregado');
  const son = sonidoOn(), bloqueado = !actx || actx.state !== 'running';
  const SIGT = { nuevo: 'Empezar a cocinar', prep: 'Marcar como listo', listo: 'Marcar entregado' };
  const tarjeta = p => `<article class="ped${flash.has(p.id) ? ' flash' : ''}" data-id="${esc(p.id)}" data-estado="${p.estado}" data-desde="${p.creado}">
      <header><span class="ped-mesa">${t('Mesa')} ${p.mesa}</span><span class="ped-num">#${p.num}</span><span class="ped-t" title="${t('Tiempo desde que se pidió')}">${dur(Date.now() - p.creado)}</span></header>
      <p class="ped-hora">${t('Pedido a las')} ${hora(p.creado)}</p>
      <ul>${p.items.map(x => `<li><b>${x.cant}×</b><span>${esc(x.nombre)}${x.nota ? `<em>${esc(x.nota)}</em>` : ''}</span></li>`).join('')}</ul>
      <div class="ped-pago ${p.pagado ? 'ok' : 'pend'}"><span>${p.pagado ? (p.pago === 'linea' ? t('Pagado en línea') : t('Pagado en caja')) : t('Por cobrar en caja')} · ${money(p.total)}</span>${p.pagado ? '' : `<button type="button" data-a="cobrar" data-id="${esc(p.id)}">${t('Ya pagó')}</button>`}</div>
      <footer>${ANT[p.estado] ? `<button type="button" class="btn-atras" data-a="atras" data-id="${esc(p.id)}" aria-label="${t('Regresar al paso anterior')}">←</button>` : ''}<button type="button" class="btn" data-a="avanzar" data-id="${esc(p.id)}">${t(SIGT[p.estado])}</button></footer>
    </article>`;
  const col = (est, tit) => {
    const ps = vivos.filter(p => p.estado === est).sort((a, b) => a.creado - b.creado);
    return `<section class="col col-${est}" aria-label="${t(tit)}"><h2>${t(tit)} <span class="n">${ps.length}</span></h2><div class="col-lista">${ps.length ? ps.map(tarjeta).join('') : `<p class="col-vacia">${t('Sin pedidos')}</p>`}</div></section>`;
  };
  const entregados = vivos.filter(p => p.estado === 'entregado').sort((a, b) => (b.tiempos.entregado || 0) - (a.tiempos.entregado || 0));
  return `<main class="coc">
    <div class="coc-cab"><div><h1>${t('Cocina')}</h1><p>${esc(D.cfg.nombre)} · <span data-reloj>${hora(Date.now())}</span></p></div>
      <div class="coc-acc"><button type="button" class="btn-son${son ? ' on' : ''}" data-a="sonido" aria-pressed="${son}">${son ? t('Sonido activado') : t('Sonido apagado')}</button></div></div>
    ${son && bloqueado ? `<button type="button" class="aviso-son" data-a="probarSonido">${t('Toca aquí una vez para permitir el sonido de pedidos nuevos')}</button>` : ''}
    <div class="tablero">${col('nuevo', 'Nuevos')}${col('prep', 'En preparación')}${col('listo', 'Listos para entregar')}</div>
    <details class="entregados"><summary>${t('Entregados hoy')} (${entregados.length})</summary>
      <ul>${entregados.map(p => `<li>#${p.num} · ${t('Mesa')} ${p.mesa} · ${p.items.reduce((a, x) => a + x.cant, 0)} ${t('platos')} · ${t('entregado a las')} ${hora(p.tiempos.entregado || p.creado)}</li>`).join('')}</ul></details>
  </main>`;
}
/* Reloj y tiempos transcurridos: solo cambia el texto, sin volver a pintar todo. */
function tic() {
  const ahora = Date.now();
  $$('[data-desde]').forEach(el => {
    const ms = ahora - +el.dataset.desde, tt = el.querySelector('.ped-t');
    if (tt) tt.textContent = dur(ms);
    const activo = el.dataset.estado === 'nuevo' || el.dataset.estado === 'prep';
    el.classList.toggle('tarde', activo && ms >= 10 * 60000 && ms < 20 * 60000);
    el.classList.toggle('muy-tarde', activo && ms >= 20 * 60000);
  });
  const r = $('[data-reloj]'); if (r) r.textContent = hora(ahora);
}
setInterval(tic, 1000);

/* ---------- Dueño ---------- */
const TABS = [['ventas', 'Ventas de hoy'], ['menu', 'Menú'], ['mesas', 'Mesas y QR'], ['ajustes', 'Ajustes']];
function vAdmin(r) {
  const tab = TABS.some(x => x[0] === r.tab) ? r.tab : 'ventas';
  const cuerpo = tab === 'menu' ? aMenu() : tab === 'mesas' ? aMesas() : tab === 'ajustes' ? aAjustes() : aVentas();
  return `<main class="adm"><div class="adm-cab"><p class="sup">${t('Panel del dueño')}</p><h1>${esc(D.cfg.nombre)}</h1></div>
    ${seg().cocina || tab === 'ajustes' ? '' : `<a class="aviso-clave" href="#admin/ajustes">${t('Asigna la contraseña de la cocina para que tu equipo pueda entrar.')} <b>${t('Ir a Ajustes')} →</b></a>`}
    <nav class="tabs">${TABS.map(([id, l]) => `<a href="#admin/${id}" class="${tab === id ? 'on' : ''}"${tab === id ? ' aria-current="page"' : ''}>${t(l)}</a>`).join('')}</nav>
    <div class="adm-cuerpo" data-tab="${tab}">${cuerpo}</div></main>`;
}
function aVentas() {
  const hoy = D.pedidos.filter(p => esHoy(p.creado)).sort((a, b) => b.creado - a.creado);
  const suma = f => hoy.filter(f).reduce((a, p) => a + p.total, 0);
  const vendido = suma(() => true), linea = suma(p => p.pagado && p.pago === 'linea'), caja = suma(p => p.pagado && p.pago === 'caja'), porCobrar = suma(p => !p.pagado);
  const activos = hoy.filter(p => p.estado !== 'entregado').length;
  const top = {}; hoy.forEach(p => p.items.forEach(x => { top[x.nombre] = top[x.nombre] || { cant: 0, total: 0 }; top[x.nombre].cant += x.cant; top[x.nombre].total += x.cant * x.precio; }));
  const tops = Object.entries(top).sort((a, b) => b[1].cant - a[1].cant).slice(0, 5), maxT = tops.length ? tops[0][1].cant : 1;
  const pct = v => vendido ? (v / vendido * 100).toFixed(1) + '%' : '0';
  return `<div class="kpis">
      <div class="kpi" data-k="vendido"><span>${t('Vendido hoy')}</span><b>${money(vendido)}</b></div>
      <div class="kpi" data-k="pedidos"><span>${t('Pedidos')}</span><b>${hoy.length}</b><small>${activos} ${t('en curso')}</small></div>
      <div class="kpi"><span>${t('Ticket promedio')}</span><b>${money(hoy.length ? vendido / hoy.length : 0)}</b></div>
      <div class="kpi" data-k="porcobrar"><span>${t('Por cobrar')}</span><b>${money(porCobrar)}</b></div></div>
    <div class="adm-dos">
      <div class="panel"><h2>${t('Cómo pagaron')}</h2>
        <div class="reparto"><i style="width:${pct(linea)};background:var(--verde)"></i><i style="width:${pct(caja)};background:var(--maiz)"></i><i style="width:${pct(porCobrar)};background:var(--barro)"></i></div>
        <div class="leyenda"><span style="--c:var(--verde)">${t('En línea')} ${money(linea)}</span><span style="--c:var(--maiz)">${t('En caja')} ${money(caja)}</span><span style="--c:var(--barro)">${t('Por cobrar')} ${money(porCobrar)}</span></div>
        <h2 style="margin-top:22px">${t('Lo más vendido')}</h2>
        ${tops.length ? `<ol class="top">${tops.map(([n, v]) => `<li><span>${esc(n)}</span><b>${v.cant}</b><span class="barra"><i style="width:${(v.cant / maxT * 100).toFixed(0)}%"></i></span></li>`).join('')}</ol>` : `<p class="nota-chica">${t('Todavía no hay ventas hoy.')}</p>`}
      </div>
      <div class="panel"><h2>${t('Pedidos de hoy')}</h2>
        ${hoy.length ? `<ul class="lista-ped">${hoy.map(p => `<li data-id="${esc(p.id)}"><b class="c-num">#${p.num}</b><span class="c-mesa">${t('Mesa')} ${p.mesa}</span><span class="pl">${hora(p.creado)} · ${esc(p.items.map(x => `${x.cant} ${x.nombre}`).join(', '))}</span><b class="c-total">${money(p.total)}</b><span class="c-est"><span class="est ${p.pagado ? 'est-listo' : 'est-nuevo'}">${p.pagado ? t('Pagado') : t('Por cobrar')}</span> <span class="est est-${p.estado}">${t(ESTK[p.estado])}</span></span></li>`).join('')}</ul>` : `<p class="nota-chica">${t('Todavía no hay pedidos hoy.')}</p>`}
      </div></div>`;
}
function aMenu() {
  return `<div class="adm-acc"><button type="button" class="btn" data-a="nuevoPlato">+ ${t('Nuevo plato')}</button><button type="button" class="btn sec" data-a="nuevaCat">+ ${t('Nueva categoría')}</button></div>
    ${D.cats.map(c => { const ps = D.platos.filter(p => p.cat === c.id); return `<section class="adm-cat" data-cat="${esc(c.id)}">
      <header><h2>${esc(catNom(c))}</h2><span>${ps.length} ${ps.length === 1 ? t('plato') : t('platos')}</span><span class="acc"><button type="button" class="enlace" data-a="editCat" data-id="${esc(c.id)}">${t('Renombrar')}</button><button type="button" class="enlace" data-a="borrarCat" data-id="${esc(c.id)}">${t('Eliminar')}</button></span></header>
      <ul class="adm-platos">${ps.map(p => `<li data-id="${esc(p.id)}"><div class="mini">${fotoHtml(p)}</div><div class="nom"><b>${esc(p.nombre)}</b><span>${money(p.precio)}</span></div>
        <label class="switch"><input type="checkbox" data-c="agotado" data-id="${esc(p.id)}"${p.agotado ? ' checked' : ''}><span>${t('Agotado')}</span></label>
        <button type="button" class="btn sec chica" data-a="editPlato" data-id="${esc(p.id)}">${t('Editar')}</button></li>`).join('') || `<li><span class="nota-chica">${t('Sin platos en esta categoría.')}</span></li>`}</ul></section>`; }).join('')}`;
}
let fotoTmp = null;
function mEditPlato(id) {
  const p = id ? plato(id) : { id: '', nombre: '', cat: (D.cats[0] || {}).id, precio: '', desc: '', foto: '', agotado: false };
  fotoTmp = p.foto;
  abrir(`<div class="m-cab"><h2>${id ? t('Editar plato') : t('Nuevo plato')}</h2></div>
    <form class="m-pad" data-f="plato" data-id="${esc(p.id)}">
      <label class="campo">${t('Nombre del plato')}<input type="text" name="nombre" required maxlength="60" value="${esc(p.nombre)}" autofocus></label>
      <div class="fila2"><label class="campo">${t('Categoría')}<select name="cat">${D.cats.map(c => `<option value="${esc(c.id)}"${c.id === p.cat ? ' selected' : ''}>${esc(catNom(c))}</option>`).join('')}</select></label>
        <label class="campo">${t('Precio (L)')}<input type="number" name="precio" required min="0" step="0.01" inputmode="decimal" value="${esc(p.precio)}"></label></div>
      <label class="campo">${t('Descripción')}<textarea name="desc" rows="3" maxlength="200">${esc(p.desc)}</textarea></label>
      <div class="campo"><span>${t('Foto')}</span><div class="foto-edit"><div class="prev" data-prev>${p.foto ? `<img src="${esc(p.foto)}" alt="">` : '<div class="sin-foto">+</div>'}</div>
        <div class="bts"><span class="btn sec chica subir">${t('Subir foto')}<input type="file" accept="image/*" data-c="foto" aria-label="${t('Subir foto')}"></span><button type="button" class="enlace" data-a="quitarFoto">${t('Quitar foto')}</button></div></div></div>
      <label class="switch"><input type="checkbox" name="agotado"${p.agotado ? ' checked' : ''}><span>${t('Agotado (no se puede pedir)')}</span></label>
      <div class="m-pie" style="padding:6px 0 0">${id ? `<button type="button" class="enlace" data-a="borrarPlato" data-id="${esc(p.id)}" style="margin-right:auto">${t('Eliminar plato')}</button>` : ''}<button type="button" class="btn sec" data-a="cerrar">${t('Cancelar')}</button><button type="submit" class="btn">${t('Guardar')}</button></div>
    </form>`);
}
function mCat(id) {
  const c = id ? D.cats.find(x => x.id === id) : { nombre: '' };
  abrir(`<div class="m-cab"><h2>${id ? t('Renombrar categoría') : t('Nueva categoría')}</h2></div>
    <form class="m-pad" data-f="cat" data-id="${esc(id || '')}"><label class="campo">${t('Nombre')}<input type="text" name="nombre" required maxlength="40" value="${esc(c.nombre)}" autofocus></label>
    <div class="m-pie" style="padding:0"><button type="button" class="btn sec" data-a="cerrar">${t('Cancelar')}</button><button type="submit" class="btn">${t('Guardar')}</button></div></form>`);
}
function leerFoto(file) {
  return new Promise((ok, mal) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 480;
      const x = c.getContext('2d'), k = Math.max(640 / img.width, 480 / img.height), w = img.width * k, h = img.height * k;
      x.drawImage(img, (640 - w) / 2, (480 - h) / 2, w, h); URL.revokeObjectURL(url);
      let d = c.toDataURL('image/webp', 0.78); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.78);
      ok(d);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('foto')); };
    img.src = url;
  });
}
function aMesas() {
  return `<div class="adm-acc"><button type="button" class="btn" data-a="nuevaMesa">+ ${t('Agregar mesa')}</button><button type="button" class="btn sec" data-a="imprimir" data-n="todas">${t('Imprimir todos los QR')}</button></div>
    <p class="nota-chica" style="margin-bottom:14px">${t('Cada código abre el menú de su mesa. Imprímelo y pégalo en la mesa. En la versión real apunta a la dirección web del restaurante.')}</p>
    <div class="qr-grid">${D.mesas.map(m => `<article class="qr-card" data-mesa="${m.n}"><div class="qr-hoja"><p class="qr-rest">${esc(D.cfg.nombre)}</p>
      <div class="qr">${qrSvg(urlMesa(m.n))}</div><p class="qr-mesa">${t('Mesa')} ${m.n}</p><p class="qr-txt">${t('Escanea para ver el menú y ordenar')}</p></div>
      <div class="qr-acc"><a class="enlace" href="#mesa=${m.n}">${t('Abrir')}</a><button type="button" class="enlace" data-a="imprimir" data-n="${m.n}">${t('Imprimir')}</button><button type="button" class="enlace" data-a="borrarMesa" data-n="${m.n}">${t('Eliminar')}</button></div></article>`).join('')}</div>`;
}
function aAjustes() {
  return `<form class="panel form-panel" data-f="ajustes">
      <label class="campo">${t('Nombre del restaurante')}<input type="text" name="nombre" required maxlength="40" value="${esc(D.cfg.nombre)}"></label>
      <label class="campo">${t('Frase o ciudad (aparece bajo el nombre)')}<input type="text" name="lugar" maxlength="60" value="${esc(D.cfg.lugar)}"></label>
      <div><button type="submit" class="btn">${t('Guardar cambios')}</button></div></form>
    <div class="panel form-panel" style="margin-top:14px" data-panel="cocina"><h2>${t('Acceso de la cocina')}</h2>
      <p class="nota-chica">${seg().cocina ? t('La cocina entra con su propia contraseña. Si la cambias, se cierra la sesión en las pantallas de cocina.') : t('La cocina todavía no tiene contraseña: nadie puede entrar a la pantalla de cocina.')}</p>
      <p><span class="sello ${seg().cocina ? 'ok' : 'pend'}">${seg().cocina ? t('Contraseña asignada') : t('Sin contraseña')}</span></p>
      <form data-f="claveCocina" class="form-panel"><input type="text" name="usuario" value="cocina" autocomplete="username" hidden>
        <div class="fila2"><label class="campo">${seg().cocina ? t('Nueva contraseña de la cocina') : t('Contraseña de la cocina')}<input type="password" name="clave" required autocomplete="new-password"></label>
        <label class="campo">${t('Repite la contraseña')}<input type="password" name="clave2" required autocomplete="new-password"></label></div>
        <p class="nota-chica">${t('Mínimo 4 caracteres. Dásela solo a tu equipo de cocina.')}</p><p class="error" role="alert"></p>
        <div class="adm-acc" style="margin:0"><button type="submit" class="btn">${seg().cocina ? t('Cambiar contraseña') : t('Asignar contraseña')}</button>${seg().cocina ? `<button type="button" class="btn sec" data-a="quitarCocina">${t('Quitar acceso')}</button>` : ''}</div></form></div>
    <div class="panel form-panel" style="margin-top:14px"><h2>${t('Mi contraseña de dueño')}</h2>
      <form data-f="claveDueno" class="form-panel"><input type="text" name="usuario" value="dueno" autocomplete="username" hidden>
        <div class="fila2"><label class="campo">${t('Contraseña actual')}<input type="password" name="actual" required autocomplete="current-password"></label>
        <label class="campo">${t('Nueva contraseña')}<input type="password" name="clave" required autocomplete="new-password"></label></div>
        <p class="error" role="alert"></p><div><button type="submit" class="btn sec">${t('Cambiar mi contraseña')}</button></div></form></div>
    <div class="panel form-panel" style="margin-top:14px"><h2>${t('Datos del demo')}</h2>
      <p class="nota-chica">${t('Este demo guarda todo en este navegador. Puedes volver a los datos de ejemplo cuando quieras.')}</p>
      <div class="adm-acc" style="margin:0"><button type="button" class="btn sec" data-a="restaurar">${t('Restaurar datos de ejemplo')}</button><button type="button" class="btn sec" data-a="creditos">${t('Créditos de las fotos')}</button></div></div>`;
}

/* ---------- Clics ---------- */
const acciones = {
  cerrar: () => cerrar(),
  verClave(el) {
    const inp = el.parentElement.querySelector('input'), ver = inp.type === 'password';
    inp.type = ver ? 'text' : 'password';
    el.setAttribute('aria-pressed', ver); el.innerHTML = ver ? OJO_NO : OJO;
    const txt = ver ? t('Ocultar contraseña') : t('Mostrar contraseña'); el.setAttribute('aria-label', txt); el.title = txt;
  },
  idioma() { lang = lang === 'en' ? 'es' : 'en'; try { localStorage.setItem(KLANG, lang); } catch (e) { /* nada */ } const m = abierto(); cerrar(); pintar(); if (m) toast(lang === 'en' ? 'English' : 'Español'); },
  juntos() { window.open(location.pathname + '#cocina', 'vmmenu-cocina'); location.hash = '#mesa=5'; },
  ver: el => mPlato(el.dataset.id),
  irCat(el) {
    $$('.cats button').forEach(b => b.classList.toggle('on', b === el));
    const s = document.getElementById('cat-' + el.dataset.id); if (s) s.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  },
  menos: el => ajustarCant(el, -1),
  mas: el => ajustarCant(el, 1),
  chip(el) {
    const ta = el.closest('form').nota, n = el.dataset.n, on = !el.classList.contains('on');
    el.classList.toggle('on', on); el.setAttribute('aria-pressed', on);
    let partes = ta.value.split(',').map(s => s.trim()).filter(Boolean);
    partes = on ? [...partes, n] : partes.filter(s => s.toLowerCase() !== n.toLowerCase());
    ta.value = partes.join(', ');
  },
  carrito: () => mCarrito(ruta().mesa),
  carMenos: el => cambiarLinea(+el.dataset.i, -1),
  carMas: el => cambiarLinea(+el.dataset.i, 1),
  enviar() {
    const n = ruta().mesa, car = carrito(n);
    const agotados = car.filter(l => plato(l.id).agotado);
    if (agotados.length) { toast(`${t('Se acabó')}: ${agotados.map(l => plato(l.id).nombre).join(', ')}`); return; }
    if (ss.get('vmmenu.pago', 'linea') === 'linea') mPago(n, totalCar(car));
    else crearPedido(n, 'caja');
  },
  pagarLuego(el) { const p = D.pedidos.find(x => x.id === el.dataset.id); if (p) mPago(p.mesa, p.total, p.id); },
  pagarSim(el) {
    el.disabled = true; el.innerHTML = `<span class="girando" aria-hidden="true"></span> ${t('Procesando…')}`;
    const n = +el.dataset.n, id = el.dataset.id;
    setTimeout(() => {
      if (id) { cambiar(d => { const p = d.pedidos.find(x => x.id === id); if (p) { p.pagado = true; p.pago = 'linea'; } }); cerrar(); toast(t('Pago aprobado. ¡Gracias!'), 'ok'); }
      else crearPedido(n, 'linea');
    }, 900);
  },
  sonido() { try { localStorage.setItem(KSON, sonidoOn() ? '0' : '1'); } catch (e) { /* nada */ } if (sonidoOn()) { desbloquearAudio(); sonar(); } pintar(); },
  probarSonido() { desbloquearAudio(); sonar(); setTimeout(pintar, 120); },
  avanzar: el => moverPedido(el.dataset.id, SIG),
  atras: el => moverPedido(el.dataset.id, ANT),
  cobrar: el => cambiar(d => { const p = d.pedidos.find(x => x.id === el.dataset.id); if (p) { p.pagado = true; p.pago = 'caja'; } }),
  nuevoPlato: () => mEditPlato(''),
  editPlato: el => mEditPlato(el.dataset.id),
  quitarFoto() { fotoTmp = ''; const pv = $('[data-prev]'); if (pv) pv.innerHTML = '<div class="sin-foto">+</div>'; },
  borrarPlato(el) {
    const p = plato(el.dataset.id); if (!p) return;
    abrir(`<div class="m-cab"><h2>${t('¿Eliminar este plato?')}</h2></div><div class="m-pad"><p>${esc(p.nombre)}</p></div>
      <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">${t('Cancelar')}</button><button type="button" class="btn" data-a="borrarPlatoSi" data-id="${esc(p.id)}">${t('Sí, eliminar')}</button></div>`);
  },
  borrarPlatoSi(el) { cambiar(d => { d.platos = d.platos.filter(p => p.id !== el.dataset.id); }); cerrar(); toast(t('Plato eliminado')); },
  nuevaCat: () => mCat(''),
  editCat: el => mCat(el.dataset.id),
  borrarCat(el) {
    if (D.platos.some(p => p.cat === el.dataset.id)) { toast(t('Primero mueve o elimina los platos de esta categoría.')); return; }
    cambiar(d => { d.cats = d.cats.filter(c => c.id !== el.dataset.id); }); toast(t('Categoría eliminada'));
  },
  nuevaMesa() { let n = 0; cambiar(d => { n = d.mesas.reduce((a, m) => Math.max(a, m.n), 0) + 1; d.mesas.push({ n }); }); toast(`${t('Mesa')} ${n} ${t('creada')}`); },
  borrarMesa(el) { const n = +el.dataset.n; cambiar(d => { d.mesas = d.mesas.filter(m => m.n !== n); }); toast(`${t('Mesa')} ${n} ${t('eliminada')}`); },
  imprimir(el) {
    const n = el.dataset.n;
    $$('.qr-card').forEach(c => c.classList.toggle('imp', n === 'todas' || c.dataset.mesa === n));
    window.__impreso = n; window.print();
  },
  restaurar() {
    abrir(`<div class="m-cab"><h2>${t('¿Restaurar datos de ejemplo?')}</h2></div><div class="m-pad"><p>${t('Se borran los cambios del menú, las mesas y los pedidos hechos en este navegador.')}</p></div>
      <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">${t('Cancelar')}</button><button type="button" class="btn" data-a="restaurarSi">${t('Sí, restaurar')}</button></div>`);
  },
  salir() { if (ruta().v === 'admin') lsSet(KSD, ''); else { lsSet(KSC, ''); lsSet(KSD, ''); } pintar(); toast(t('Sesión cerrada')); },
  quitarCocina() { cambiar(d => { d.seg = d.seg || {}; d.seg.cocina = null; }); toast(t('La cocina ya no puede entrar hasta que asignes una contraseña.')); },
  restaurarSi() {
    lsSet(KSD, ''); lsSet(KSC, '');
    try { localStorage.removeItem(KEY); Object.keys(sessionStorage).filter(k => k.startsWith('vmmenu.')).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* nada */ }
    const r = D.rev; D = cargar(); D.rev = r; guardar(); cerrar(); pintar(); toast(t('Datos de ejemplo restaurados'));
  },
  async creditos() {
    let lista = {}; try { lista = await (await fetch('img/creditos.json')).json(); } catch (e) { /* sin red */ }
    abrir(`<div class="m-cab"><h2>${t('Créditos de las fotos')}</h2><button type="button" class="btn-icono enlace" data-a="cerrar">${t('Cerrar')}</button></div>
      <p class="nota-chica" style="padding:0 20px 10px">${t('Fotos de stock con licencia CC0 (dominio público), de rawpixel y StockSnap. El restaurante del demo es ficticio.')}</p>
      <ul class="creditos">${Object.values(lista).map(c => `<li><a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.archivo.replace(/^File:/, ''))}</a> · ${esc(c.autor)} · ${esc(c.licencia)}</li>`).join('')}</ul>`);
  }
};
function ajustarCant(el, d) {
  const f = el.closest('form'), n = Math.max(1, Math.min(20, +f.cant.value + d));
  f.cant.value = n; f.querySelector('output').textContent = n;
  f.querySelector('.m-total').textContent = money(plato(f.dataset.id).precio * n);
}
function cambiarLinea(i, d) {
  const n = ruta().mesa, car = carrito(n); if (!car[i]) return;
  car[i].cant += d; if (car[i].cant <= 0) car.splice(i, 1);
  ss.set(carKey(n), car); pintar(); mCarrito(n);
}
function moverPedido(id, mapa) {
  cambiar(d => { const p = d.pedidos.find(x => x.id === id); if (p && mapa[p.estado]) { p.estado = mapa[p.estado]; p.tiempos[p.estado] = Date.now(); } });
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || !el.dataset.a) return;
  const fn = acciones[el.dataset.a]; if (!fn) return;
  e.preventDefault(); fn(el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && abierto()) cerrar();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('article.plato[data-a="ver"]')) { e.preventDefault(); mPlato(e.target.dataset.id); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.c === 'pago') ss.set('vmmenu.pago', el.value);
  if (el.dataset.c === 'agotado') { cambiar(d => { const p = d.platos.find(x => x.id === el.dataset.id); if (p) p.agotado = el.checked; }); toast(el.checked ? t('Marcado como agotado') : t('Disponible otra vez')); }
  if (el.dataset.c === 'foto' && el.files && el.files[0]) {
    try { fotoTmp = await leerFoto(el.files[0]); const pv = $('[data-prev]'); if (pv) pv.innerHTML = `<img src="${fotoTmp}" alt="">`; }
    catch (err) { toast(t('No se pudo leer esa foto.')); }
  }
});
async function formClave(f) {
  const err = m => { const p = f.querySelector('.error'); if (p) p.textContent = m; };
  const tipo = f.dataset.f;
  if (tipo === 'entrarDueno' || tipo === 'entrarCocina') {
    if (Date.now() < bloqueoHasta) { err(t('Demasiados intentos. Espera 30 segundos.')); return; }
    const quien = tipo === 'entrarDueno' ? seg().dueno : seg().cocina; if (!quien) return;
    const h = await hashClave(f.clave.value, quien.s);
    if (h !== quien.h) { fallos++; if (fallos >= 5) { fallos = 0; bloqueoHasta = Date.now() + 30000; } err(t('Contraseña incorrecta.')); f.clave.select(); return; }
    fallos = 0; lsSet(tipo === 'entrarDueno' ? KSD : KSC, h); pintar(); toast(t('Bienvenido'), 'ok'); return;
  }
  if (tipo === 'crearDueno' || tipo === 'claveCocina') {
    const min = tipo === 'crearDueno' ? 6 : 4, c = f.clave.value;
    if (c.length < min) { err(`${t('Usa al menos')} ${min} ${t('caracteres')}.`); return; }
    if (c !== f.clave2.value) { err(t('Las contraseñas no son iguales.')); return; }
    const sal = nuevaSal(), h = await hashClave(c, sal);
    if (tipo === 'crearDueno') { lsSet(KSD, h); cambiar(d => { d.seg = d.seg || {}; d.seg.dueno = { h, s: sal }; }); toast(t('Contraseña creada'), 'ok'); }
    else { cambiar(d => { d.seg = d.seg || {}; d.seg.cocina = { h, s: sal }; }); toast(t('Contraseña de la cocina guardada. Dásela a tu equipo de cocina.'), 'ok'); }
    return;
  }
  if (tipo === 'claveDueno') {
    const q = seg().dueno; if (!q) return;
    if (await hashClave(f.actual.value, q.s) !== q.h) { err(t('La contraseña actual no es correcta.')); return; }
    if (f.clave.value.length < 6) { err(`${t('Usa al menos')} 6 ${t('caracteres')}.`); return; }
    const sal = nuevaSal(), h = await hashClave(f.clave.value, sal);
    lsSet(KSD, h); cambiar(d => { d.seg.dueno = { h, s: sal }; }); toast(t('Tu contraseña cambió'), 'ok');
  }
}
document.addEventListener('submit', e => {
  const f = e.target; if (!f.dataset.f) return; e.preventDefault();
  if (['entrarDueno', 'entrarCocina', 'crearDueno', 'claveCocina', 'claveDueno'].includes(f.dataset.f)) { formClave(f); return; }
  if (f.dataset.f === 'agregar') {
    const n = ruta().mesa, car = carrito(n), id = f.dataset.id, cant = +f.cant.value, nota = f.nota.value.trim().slice(0, 140);
    const igual = car.find(l => l.id === id && (l.nota || '') === nota);
    if (igual) igual.cant += cant; else car.push({ id, cant, nota });
    ss.set(carKey(n), car); cerrar(); pintar(); toast(t('Agregado a tu pedido'));
  }
  if (f.dataset.f === 'plato') {
    const id = f.dataset.id, precio = Math.round(parseFloat(f.precio.value) * 100) / 100;
    if (!(precio >= 0)) { toast(t('Escribe un precio válido.')); return; }
    const datos = { nombre: f.nombre.value.trim(), cat: f.cat.value, precio, desc: f.desc.value.trim(), foto: fotoTmp || '', agotado: f.agotado.checked };
    const ok = cambiar(d => {
      if (id) { const p = d.platos.find(x => x.id === id); if (p) { if (p.desc !== datos.desc) p.desc_en = ''; Object.assign(p, datos); } }
      else d.platos.push({ id: 'pl' + Date.now().toString(36), desc_en: '', ...datos });
    });
    if (ok) { cerrar(); toast(id ? t('Plato guardado') : t('Plato agregado al menú')); }
  }
  if (f.dataset.f === 'cat') {
    const id = f.dataset.id, nombre = f.nombre.value.trim(); if (!nombre) return;
    cambiar(d => { if (id) { const c = d.cats.find(x => x.id === id); if (c) { c.nombre = nombre; c.en = ''; } } else d.cats.push({ id: 'c' + Date.now().toString(36), nombre, en: '' }); });
    cerrar(); toast(t('Categoría guardada'));
  }
  if (f.dataset.f === 'ajustes') {
    cambiar(d => { d.cfg.nombre = f.nombre.value.trim() || d.cfg.nombre; d.cfg.lugar = f.lugar.value.trim(); });
    toast(t('Cambios guardados'));
  }
});
addEventListener('hashchange', () => { if (abierto()) cerrar(); pintar(); scrollTo(0, 0); });
addEventListener('afterprint', () => $$('.qr-card.imp').forEach(c => c.classList.remove('imp')));

window.VMMENU = { estado: () => D, faltan: () => [...faltan] };
pintar();
})();
