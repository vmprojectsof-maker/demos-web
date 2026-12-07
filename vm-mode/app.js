/* V&M Mode · CRM demo (V&M Projects). Todo se guarda en este navegador (localStorage). */
'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const L = VMIA.L;
const CLAVE = 'vmmode.v1', CLAVE_C = 'vmmode.cuenta.v1', SESK = 'vmmode.ses';
const COL = ['#B89B7E', '#6F8F7E', '#8E7F9C', '#6F879E', '#A97C6B', '#8D8A6A', '#7E8C9A', '#9A7F8A'];
/* precios por agente: Esencial $8 y Pro $15 al mes, mínimo 3 agentes; prueba gratis de 14 días con todo */
const PLANES = [
  { id: 'esencial', nombre: 'Esencial', precio: 8, ia: 0, res: 0, txt: 'Para supervisar a tu equipo',
    incl: ['Panel en vivo y ranking', 'Lista del agente y volver a llamar', 'Historial y No llamar', 'Horas y pagos', 'Reporte diario', 'Llamadas y chats'] },
  { id: 'pro', nombre: 'Pro', precio: 15, ia: 300, res: 100, top: true, txt: 'Todo, con IA y supervisión en vivo',
    incl: ['Todo lo de Esencial', 'Marcador automático', 'Escuchar en vivo y susurrar', 'Calificar grabaciones', 'Resúmenes con IA (100 por agente)', '300 prospectos de IA por agente', 'Automatizaciones, integraciones y embudo'] }
];
const MIN_AG = 3, DIAS_PRUEBA = 14, LIM_PRUEBA = 5, IA_PRUEBA = 100, RES_PRUEBA = 50;
const FUNDADOR = { codigo: 'FUNDADOR', desc: 0.3, meses: 12 };
/* reglas de pago por defecto: turno, tolerancia, inactividad, sin conexión y máximos de pausa (en minutos) */
const PAGO_BASE = { turnoOn: true, ini: '08:00', fin: '17:00', tol: 15, cierre: true, inact: 20, aviso: 2, conex: 5, breakMax: 15, lunchMax: 60 };
const rp = (d = S) => ({ ...PAGO_BASE, ...((d && d.reglasPago) || {}) });
const DIAS_N = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], ORDEN_D = [1, 2, 3, 4, 5, 6, 0];
const diasDe = (lista, ini, fin) => Object.fromEntries(lista.map(d => [d, { ini, fin }]));
const aMin = x => { const [h, m] = String(x || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
/* ---------- zona horaria de la empresa: días, turnos y horas se calculan en esta zona, no en la de cada computadora ---------- */
const ZLOCAL = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Tegucigalpa'; } catch (e) { return 'America/Tegucigalpa'; } })();
let ZACT = ZLOCAL;
const zonaOk = z => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch (e) { return false; } };
const ZF = {}, DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/* partes de una fecha en una zona: año, mes, día, hora, minuto y día de la semana (0 = domingo) */
function zp(t, z = ZACT) {
  const f = ZF[z] || (ZF[z] = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }));
  const o = {}; f.formatToParts(new Date(t)).forEach(x => { o[x.type] = x.value; });
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, dow: DOW.indexOf(o.weekday) };
}
/* el instante que corresponde a una fecha y hora de reloj en una zona */
function zt(y, m, d, h = 0, mi = 0, z = ZACT) {
  const meta = Date.UTC(y, m - 1, d, h, mi); let t = meta;
  for (let i = 0; i < 3; i++) { const p = zp(t, z), dif = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - meta; if (!dif) break; t -= dif; }
  return t;
}
/* medianoche del día de t (más k días) en la zona */
const dia0 = (t = Date.now(), k = 0, z = ZACT) => { const p = zp(t, z), u = new Date(Date.UTC(p.y, p.m - 1, p.d + k)); return zt(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), 0, 0, z); };
const pad2 = n => String(n).padStart(2, '0');
const hhmm = (t, z = ZACT) => { const p = zp(t, z); return pad2(p.h) + ':' + pad2(p.mi); };
const deClave = (k, hm = '00:00', z = ZACT) => { const [y, m, d] = String(k).split('-').map(Number), [h, mi] = String(hm).split(':').map(Number); return zt(y, m, d, h || 0, mi || 0, z); };
const PERMISOS = {
  estadisticas: { t: 'Ver sus propias estadísticas', c: 'Estadísticas' },
  chats: { t: 'Atender chats', c: 'Chats' },
  grabaciones: { t: 'Escuchar sus grabaciones', c: 'Grabaciones' },
  todos: { t: 'Ver contactos de todo el equipo', c: 'Todo el equipo' }
};
const CUENTA = { cita: 'Cuenta como cita', contacto: 'Habló con el cliente', nada: 'No hubo contacto' };
const TIPOS_EST = { trabajo: 'Trabajando', pausa: 'En pausa', off: 'Desconectado' };
const TIPOS_CAMPO = { texto: 'Texto', numero: 'Número', sino: 'Sí o no', fecha: 'Fecha' };
const AUTOS = [
  { t: 'Buscar negocios en Google Maps', d: 'Junta nombre, teléfono, reseñas y sitio web de los negocios de una zona.', f: 'buscar_prospectos.py' },
  { t: 'Revisar quién no tiene página web', d: 'Visita cada sitio y marca los que no tienen o están caídos.', f: 'revisar_webs.py' },
  { t: 'Limpiar y repartir contactos', d: 'Quita duplicados y reparte 50 números a cada agente.', f: 'repartir.py' },
  { t: 'Resumen diario por correo', d: 'Cada tarde envía llamadas, citas y buzones de cada agente.', f: 'resumen_diario.py' }
];

const ICON = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  headset: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17v1a3 3 0 0 1-3 3h-3"/>',
  spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/><path d="M19 3v3M17.5 4.5h3"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  voz: '<circle cx="6" cy="12" r="3.5"/><circle cx="18" cy="12" r="3.5"/><path d="M6 15.5h12"/>',
  trend: '<path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M17 6l3 3M15 8l2 2"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  pausa: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  subir: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  bajar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  colgar: '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19 19 0 0 1-3.3-2.6M5.2 13.4A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9M23 1L1 23"/>',
  copiar: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  enviar: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  campana: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  estrella: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/>',
  embudo: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
  enlace: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  corona: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor" stroke="none"/>'
};
function lk() { return pagado() ? '' : ic('lock', 'mini'); }
function lkPro() { return conPro() || ses.demo ? '' : ic('lock', 'mini'); }
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

/* ---------- utilidades ---------- */
const ini = n => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const primer = n => String(n || '').split(' ')[0];
const LOC = () => (window.VMI18N && VMI18N.lang === 'en') ? 'en-US' : 'es-HN';
const fmt = n => Number(n).toLocaleString(LOC());
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const hora = (t, z = ZACT) => new Date(t).toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit', timeZone: z });
const fechaLarga = () => { const s = new Date().toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZACT }); return s[0].toUpperCase() + s.slice(1); };
const claveAzar = () => { const a = 'abcdefghjkmnpqrstuvwxyz', A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = A[Math.floor(Math.random() * A.length)]; for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)]; return s + '-' + String(Math.floor(1000 + Math.random() * 9000)); };
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'x';

/* ---------- datos ---------- */
function estadosBase() {
  return [
    { id: 'llamadas', nombre: 'En llamadas', color: '#4F9D7A', tipo: 'trabajo' },
    { id: 'chats', nombre: 'En chats', color: '#4E95A0', tipo: 'trabajo' },
    { id: 'break', nombre: 'Break', color: '#D9A441', tipo: 'pausa' },
    { id: 'meeting', nombre: 'Meeting', color: '#5B7DB1', tipo: 'pausa' },
    { id: 'lunch', nombre: 'Lunch', color: '#C8775B', tipo: 'pausa', pagado: false },
    { id: 'capacitacion', nombre: 'Capacitación', color: '#8A7BB8', tipo: 'pausa' },
    { id: 'off', nombre: 'Desconectado', color: '#8C8F98', tipo: 'off' }
  ];
}
function dispBase() {
  return [
    { id: 'cita', nombre: 'Cita completada', color: '#4F9D7A', cuenta: 'cita' },
    { id: 'interesado', nombre: 'Interesado, volver a llamar', color: '#5B7DB1', cuenta: 'contacto', volver: true },
    { id: 'buzon', nombre: 'Buzón de voz', color: '#7C8AA5', cuenta: 'nada' },
    { id: 'nocontesto', nombre: 'No contestó', color: '#9A9CA3', cuenta: 'nada' },
    { id: 'nointeresado', nombre: 'No interesado', color: '#C8665B', cuenta: 'contacto' },
    { id: 'noencargado', nombre: 'No está el encargado', color: '#D9A441', cuenta: 'nada' },
    { id: 'colgo', nombre: 'Colgó', color: '#A35D57', cuenta: 'nada' },
    { id: 'tieneweb', nombre: 'Ya tiene sitio web', color: '#8A7BB8', cuenta: 'contacto' }
  ];
}
const PESO = { cita: 7, interesado: 9, buzon: 20, nocontesto: 28, nointeresado: 14, noencargado: 10, colgo: 7, tieneweb: 5 };
function pesoDisp(R, lista) { const tot = lista.reduce((s, d) => s + (PESO[d.id] || 5), 0); let x = R() * tot; for (const d of lista) { x -= PESO[d.id] || 5; if (x <= 0) return d; } return lista[0]; }

function nuevoCliente(R, ag) {
  const p = a => a[Math.floor(R() * a.length)];
  const rub = p(L.RUBROS);
  return { id: uid(), contacto: p(L.NOM) + ' ' + p(L.APE), negocio: rub + ' ' + p(L.NNEG), rubro: rub, ciudad: p(L.CIUD),
    tel: '+504 ' + (R() < 0.5 ? '9' : '3') + String(Math.floor(R() * 1000)).padStart(3, '0') + '-' + String(Math.floor(R() * 10000)).padStart(4, '0'),
    correo: '', agente: ag, estado: 'pendiente', nota: '', extra: {} };
}

function transcripcion(dId, c, a, emp) {
  const n = primer(c.contacto), ag = primer(a.nombre), neg = c.negocio;
  const sal = ['A', `Buenas, ¿hablo con ${n}, de ${neg}? Le saluda ${ag}, de ${emp}.`];
  const T = {
    cita: [sal, ['C', 'Sí, con gusto. ¿En qué le puedo ayudar?'], ['A', 'Ayudamos a negocios como el suyo a conseguir más clientes desde internet. ¿Tiene un minuto?'], ['C', 'Sí, dígame.'],
      ['A', '¿Hoy sus clientes lo encuentran en Google o más que todo por recomendación?'], ['C', 'Por recomendación, la verdad. En internet casi no aparecemos.'],
      ['A', 'Le puedo mostrar en quince minutos cómo se vería su negocio con una página propia. ¿Le queda bien el jueves a las diez?'], ['C', 'El jueves a las diez me queda bien.'],
      ['A', `Listo, ${n}, queda agendado. Le mando la confirmación por WhatsApp. ¡Gracias!`]],
    interesado: [sal, ['C', 'Sí, pero ahorita estoy ocupado.'], ['A', 'Entiendo. Es sobre cómo conseguir más clientes desde internet. ¿Cuándo le puedo llamar?'], ['C', 'Llámeme el lunes en la mañana.'], ['A', 'Perfecto, el lunes le llamo. ¡Buen día!']],
    buzon: [['A', `Hola, ${n}, le habla ${ag}, de ${emp}. Le llamaba para mostrarle cómo atraer más clientes a ${neg}. Le escribo por WhatsApp. ¡Bonito día!`]],
    nointeresado: [sal, ['C', 'Mire, no me interesa, gracias.'], ['A', 'Entiendo. ¿Le puedo dejar mi número por si cambia de idea?'], ['C', 'Está bien, mándemelo.'], ['A', 'Con gusto. ¡Que le vaya bien!']],
    noencargado: [['A', `Buenas, ¿se encuentra ${n}?`], ['C', 'No, ahorita no está. Viene después del mediodía.'], ['A', 'Muchas gracias, le llamo en la tarde.']],
    colgo: [sal, ['C', 'No, gracias.'], ['A', '(El cliente colgó la llamada.)']],
    tieneweb: [sal, ['C', 'Ya tenemos página web, gracias.'], ['A', '¡Qué bueno! ¿Le llegan clientes por ahí? Se la podemos revisar sin costo.'], ['C', 'Por ahora no, gracias.'], ['A', 'Con gusto. ¡Buen día!']]
  };
  return T[dId] || [sal, ['C', 'Ajá, dígame.'], ['A', 'Le comento rápido sobre nuestro servicio.'], ['C', 'Está bien, mándeme la información por WhatsApp.']];
}
const RESP = ['Sí, mañana en la tarde puedo.', 'Déjeme pensarlo y le aviso.', '¿Tienen ejemplos de otros negocios?', '¿Cuánto tiempo tardan en hacerla?', 'Me interesa, ¿qué necesitan de mí?', 'Perfecto, quedo pendiente.'];
function chatEjemplo(R, c, a, emp, t) {
  const p = x => x[Math.floor(R() * x.length)];
  return [
    { de: 'c', txt: p(['Hola, vi su anuncio. ¿Cuánto cuesta una página web?', 'Buenas, ¿ustedes hacen páginas para negocios?', 'Hola, me pasaron este número. Quiero información.']), t: t },
    { de: 'a', txt: `¡Hola, ${primer(c.contacto)}! Soy ${primer(a.nombre)}, de ${emp}. ¿Es para ${c.negocio}?`, t: t + 60e3 },
    { de: 'c', txt: 'Sí, para el negocio.', t: t + 150e3 },
    { de: 'a', txt: 'Tenemos planes desde 299 dólares. ¿Le gustaría una llamada de 15 minutos para mostrarle ejemplos?', t: t + 210e3 },
    { de: 'c', txt: p(RESP), t: t + 300e3 }
  ];
}

function crearDatos() {
  const R = VMIA.rng(20261202);
  const d = { v: 2, empresa: 'Nexo Digital', plan: null, dia: '', estados: estadosBase(), disposiciones: dispBase(),
    campos: [{ id: 'presupuesto', nombre: 'Presupuesto aproximado', tipo: 'texto' }, { id: 'redes', nombre: '¿Tiene redes sociales?', tipo: 'sino' }],
    vista: { telefono: true, correo: false, ciudad: true, rubro: true, notas: true, campos: true, meta: 80 },
    agentes: [], clientes: [], actividad: [], llamadas: [], chats: [], guion: null, pago: { tarifa: 7 }, registro: {} };
  [['Andrea Mejía', 'andrea'], ['Carlos Rivera', 'carlos'], ['Daniela Flores', 'daniela'], ['Luis Martínez', 'luis'], ['Sofía Castro', 'sofia'], ['Marco Paz', 'marco']].forEach(([n, u], i) => {
    d.agentes.push({ id: 'a' + (i + 1), nombre: n, correo: u + '@nexo.example', clave: claveAzar(), estado: 'llamadas', desde: Date.now(), activo: true, color: COL[i],
      permisos: { estadisticas: true, chats: true, grabaciones: i % 2 === 0, todos: false } });
  });
  d.agentes.forEach(a => { for (let k = 0; k < 50; k++) d.clientes.push(nuevoCliente(R, a.id)); });
  d.clientes.forEach(c => { if (R() < 0.3) c.estado = pesoDisp(R, d.disposiciones).id; });
  const now = Date.now();
  const hechos = d.clientes.filter(c => c.estado !== 'pendiente' && c.estado !== 'nocontesto');
  hechos.slice(0, 24).forEach((c, i) => {
    const a = d.agentes.find(x => x.id === c.agente);
    const lin = transcripcion(c.estado, c, a, d.empresa);
    d.llamadas.push({ id: uid(), ag: a.id, cli: c.id, disp: c.estado, t: now - (i + 1) * 23 * 60e3, dur: 25 + lin.length * 14 + Math.floor(R() * 40), lineas: lin });
  });
  d.agentes.forEach((a, i) => {
    d.clientes.filter(c => c.agente === a.id).slice(0, 3).forEach((c, k) => {
      d.chats.push({ id: uid(), ag: a.id, cli: c.id, msgs: chatEjemplo(R, c, a, d.empresa, now - (i * 3 + k + 1) * 41 * 60e3) });
    });
  });
  d.guion = VMIA.guion({ texto: '', rubros: [], senales: ['sinweb'] }, d.empresa);
  /* ejemplos de las funciones nuevas: volver a llamar, citas en el embudo, grabaciones calificadas, reglas y avisos */
  const hoy0 = new Date(); hoy0.setHours(0, 0, 0, 0);
  d.clientes.filter(c => c.estado === 'interesado').forEach((c, i) => { c.volver = { t: hoy0.getTime() + (9 + (i * 3) % 9) * 3600e3 + (i % 2) * 30 * 60e3 }; });
  const etapas = ['cita', 'propuesta', 'ganado', 'cita', 'propuesta', 'perdido'];
  d.clientes.filter(c => c.estado === 'cita').forEach((c, i) => {
    const f = new Date(hoy0); f.setDate(f.getDate() + 1 + i % 6);
    c.cita = { fecha: claveDia(f), hora: ['09:00', '10:30', '14:00', '16:00'][i % 4], modo: ['Videollamada', 'Presencial', 'Llamada'][i % 3], detalle: '', recordar: true };
    c.etapa = etapas[i % etapas.length];
  });
  d.llamadas.slice(0, 6).forEach((l, i) => { l.cal = { n: [5, 4, 3, 5, 4, 2][i], txt: ['Muy buen cierre.', 'Buen tono; pregunta antes por el encargado.', 'Faltó proponer fecha.', 'Excelente manejo de la objeción.', 'Bien, pero habla un poco rápido.', 'No siguió el guion.'][i], t: l.t + 3600e3 }; });
  d.reglas = reglasBase();
  /* cada agente con su turno: la mayoría en General, uno en Mañana y una con turno propio */
  d.turnos = turnosBase();
  d.agentes.forEach((a, i) => { a.turnoId = i === 2 ? 'manana' : 'general'; a.avisoMon = Date.now(); });
  d.legal = { ...LEGAL_BASE, pais: 'HN', zona: ZLOCAL, tipo: 'ambos' };
  d.clientes.forEach(c => { c.tipo = 'empresa'; c.base = 'prospecto'; });
  d.agentes[4].turnoPropio = { ...diasDe([1, 2, 3, 4], '09:00', '18:00'), 5: { ini: '09:00', fin: '15:00' }, 0: { ini: '10:00', fin: '14:00' } };
  /* si el demo se abre en el día libre de alguien, sus horas de hoy salen como extra aprobada para que el ejemplo no quede vacío */
  const hoyD = new Date().getDay(), hoyK = claveDia(new Date()); d.extras = d.extras || {};
  d.agentes.forEach(a => { if (!turnoAg(a, d.turnos).dias[hoyD]) (d.extras[a.id] = d.extras[a.id] || {})[hoyK] = 'ok'; });
  d.avisos = [{ id: uid(), t: Date.now() - 50 * 60e3, txt: 'Andrea agendó una cita con Restaurante El Buen Sabor', leido: false }, { id: uid(), t: Date.now() - 95 * 60e3, txt: 'Carlos agendó una cita con Barbería Don Chema', leido: true }];
  return d;
}
function reglasBase() { return [{ id: uid(), disp: 'cita', acc: 'avisar', dias: 0 }, { id: uid(), disp: 'nointeresado', acc: 'recordar', dias: 60 }]; }
const BUZON_BASE = 'Hola, {cliente}, le habla {agente}, de {empresa}. Le llamaba para mostrarle cómo conseguir más clientes para {negocio}. Le escribo por WhatsApp. ¡Bonito día!';
/* completa los datos guardados con versiones anteriores para que nada falle */
function asegurarCampos(d) {
  if (d.plan && !['esencial', 'pro'].includes(d.plan.id)) d.plan.id = ['pro', 'empresa'].includes(d.plan.id) ? 'pro' : 'esencial';
  if (!d.creada && d.cuenta) d.creada = (d.usuario && d.usuario.desde) || Date.now();
  d.noLlamar = Array.isArray(d.noLlamar) ? d.noLlamar : [];
  d.reglas = Array.isArray(d.reglas) ? d.reglas : [];
  d.avisos = Array.isArray(d.avisos) ? d.avisos : [];
  d.susurros = Array.isArray(d.susurros) ? d.susurros : [];
  d.integ = d.integ || {};
  d.reglasPago = { ...PAGO_BASE, ...(d.reglasPago || {}) };
  if (!Array.isArray(d.turnos) || !d.turnos.length) {
    d.turnos = turnosBase();
    const R0 = d.reglasPago; if (R0.ini && R0.fin && (R0.ini !== '08:00' || R0.fin !== '17:00')) d.turnos[0].dias = diasDe([1, 2, 3, 4, 5], R0.ini, R0.fin);
  }
  (d.agentes || []).forEach(a => { if (a.turno && a.turno.ini) { a.turnoPropio = diasDe([1, 2, 3, 4, 5], a.turno.ini, a.turno.fin); } delete a.turno; });
  d.extras = d.extras || {};
  d.ajustes = Array.isArray(d.ajustes) ? d.ajustes : [];
  d.reporte = d.reporte || { on: false, correo: '', hora: '17:00' };
  d.vista = d.vista || {};
  if (typeof d.vista.buzon !== 'string') d.vista.buzon = BUZON_BASE;
  if (d.vista.grabar === undefined) d.vista.grabar = true;
  d.legal = { ...LEGAL_BASE, ...(d.legal || {}) };
  if (!zonaOk(d.legal.zona)) d.legal.zona = ZLOCAL;
  d.legal.registros = d.legal.registros || {}; d.legal.feriados = Array.isArray(d.legal.feriados) ? d.legal.feriados : [];
  ZACT = d.legal.zona;
  d.bitacora = Array.isArray(d.bitacora) ? d.bitacora : [];
  limpiarViejos(d);
  return d;
}

function generarEventos(R, ini, fin, [mn, mx], d) {
  const out = [];
  d.agentes.forEach(a => { const n = mn + Math.floor(R() * (mx - mn + 1)); for (let i = 0; i < n; i++) out.push(eventoAzar(R, a.id, ini + R() * (fin - ini), d)); });
  return out.sort((x, y) => x.t - y.t);
}
function eventoAzar(R, ag, t, d = S) {
  const p = a => a[Math.floor(R() * a.length)];
  const canal = R() < 0.8 ? 'llamada' : 'chat';
  return { id: uid(), t: Math.round(t), ag, cli: p(L.NOM) + ' ' + p(L.APE), neg: p(L.RUBROS) + ' ' + p(L.NNEG), disp: pesoDisp(R, d.disposiciones).id, canal, dur: canal === 'llamada' ? 20 + Math.floor(R() * 380) : 60 + Math.floor(R() * 600) };
}
function asegurarHoy(d) {
  const k = new Date().toDateString();
  if (d.dia === k) return;
  d.dia = k;
  const now = Date.now(), i8 = new Date(); i8.setHours(8, 0, 0, 0);
  let i0 = i8.getTime(); if (now - i0 < 3 * 3600e3) i0 = now - 5 * 3600e3;
  const R = VMIA.rng(VMIA.hash(k + 'hoy'));
  d.actividad = generarEventos(R, i0, now - 60e3, [18, 44], d);
  const ini = ['llamadas', 'llamadas', 'chats', 'break', 'llamadas', 'meeting'];
  d.agentes.forEach((a, i) => { a.desde = now - Math.floor(R() * 35 * 60e3); a.estado = d.estados.find(e => e.id === ini[i % 6]) ? ini[i % 6] : d.estados[0].id; });
  generarRegistro(d, R, now);
}
/* historial de estados del día (ejemplo): cuánto estuvo cada agente en llamadas, break, lunch, etc. */
function generarRegistro(d, R, now) {
  d.registro = {};
  const hay = id => d.estados.some(e => e.id === id);
  const i8 = new Date(); i8.setHours(8, 0, 0, 0);
  d.agentes.forEach((a, i) => {
    let ini = i8.getTime() + Math.floor(R() * 25) * 60e3;
    if (now - ini > 9.6 * 3600e3) ini = now - (8.1 + R() * 1.3) * 3600e3;
    if (now - ini < 2 * 3600e3) ini = now - (3 + R()) * 3600e3;
    const fin = a.desde, out = []; let t = ini, lunch = false, off = i % 3 === 1, n = 0;
    const pon = (e, min) => { if (t >= fin) return; if (hay(e)) out.push({ e, t: Math.round(t) }); t += min * 60e3; };
    while (t < fin && n++ < 60) {
      pon(R() < 0.75 ? 'llamadas' : 'chats', 35 + R() * 50);
      if (!lunch && t - ini > 3.6 * 3600e3) { pon('lunch', 60 + Math.floor(R() * 16)); lunch = true; continue; }
      if (off && t - ini > 5.5 * 3600e3) { pon('off', 10 + Math.floor(R() * 16)); off = false; continue; }
      const r = R(); pon(r < 0.55 ? 'break' : r < 0.85 ? 'meeting' : 'capacitacion', r < 0.55 ? 10 + R() * 6 : 15 + R() * 15);
    }
    out.push({ e: a.estado, t: fin });
    /* ejemplo: a un agente se le olvidó y el sistema lo desconectó por inactividad */
    if (i === 3) { const k = out.findIndex((x, j) => j > 2 && x.e === 'llamadas' && j + 1 < out.length && out[j + 1].t - x.t > 40 * 60e3); if (k > 0) out.splice(k + 1, 0, { e: 'off', t: out[k].t + 25 * 60e3, motivo: 'inactivo' }); }
    d.registro[a.id] = out;
  });
}
function cargarDemo() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CLAVE)); if (!(d && d.v === 2 && Array.isArray(d.agentes))) d = null; } catch (e) { d = null; /* datos dañados: se crean de nuevo */ }
  if (!d) d = crearDatos();
  asegurarHoy(d); if (!d.pago) d.pago = { tarifa: 7 };
  d.estados.forEach(e => { if (e.id === 'lunch' && e.pagado === undefined) e.pagado = false; });
  if (!d.registro) generarRegistro(d, VMIA.rng(7), Date.now());
  d.plan = null; d.negocio = null; /* el demo nunca tiene plan */
  return asegurarCampos(d);
}
function crearCuenta() {
  return { v: 1, cuenta: true, empresa: 'Mi empresa', plan: null, dia: '', estados: estadosBase(), disposiciones: dispBase(), campos: [],
    vista: { telefono: true, correo: false, ciudad: true, rubro: true, notas: true, campos: true, meta: 80 },
    agentes: [], clientes: [], actividad: [], llamadas: [], chats: [], guion: null, pago: { tarifa: 7 }, registro: {}, historial: {}, reglas: [{ id: uid(), disp: 'cita', acc: 'avisar', dias: 0 }], creada: Date.now() };
}
function cargarCuenta() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CLAVE_C)); if (!(d && d.v === 1 && d.cuenta)) d = null; } catch (e) { d = null; }
  if (!d) d = crearCuenta();
  if (!d.guion) d.guion = VMIA.guion({ texto: '', rubros: [], senales: ['sinweb'] }, d.empresa);
  asegurarCampos(d); hoyCuenta(d); return d;
}
const claveDia = (f, z = ZACT) => { const p = zp(+f, z); return p.y + '-' + pad2(p.m) + '-' + pad2(p.d); };
/* cuenta propia: al cambiar de día se guarda el resumen de horas de ayer y el registro empieza de nuevo */
function hoyCuenta(d) {
  const now = Date.now(), k = claveDia(now);
  if (d.dia === k) return;
  if (d.dia) {
    const t0v = /^\d{4}-\d{2}-\d{2}$/.test(d.dia) ? deClave(d.dia) : new Date(d.dia).getTime(), fin = dia0(t0v, 1) - 1;
    const est = id => d.estados.find(e => e.id === id) || { tipo: 'off' }, h = {};
    d.agentes.forEach(a => { const r = calcSeg(d.registro[a.id] || [], fin, est, { a, reglas: rp(d), extras: d.extras, turnos: d.turnos && d.turnos.length ? d.turnos : turnosBase(), modo: (d.legal || {}).fuera }); if (r.pag || r.nop) h[a.id] = { pag: r.pag, lunch: r.lunch, off: r.off, fuera: r.fuera + r.quitado, extra: r.extra || 0 }; });
    (d.historial = d.historial || {})[claveDia(t0v)] = h;
  }
  d.dia = k; const t0 = dia0(now); d.registro = {};
  d.agentes.forEach(a => { d.registro[a.id] = [{ e: a.estado, t: Math.max(t0, a.desde || 0) }]; });
}
/* ---------- cumplimiento: país, horario legal, permisos, registros oficiales y derechos sobre los datos ----------
   Reglas resumidas de cada país. No sustituyen la revisión de un abogado: la app aplica lo más estricto que conocemos. */
const LEGAL_BASE = { pais: 'HN', zona: ZLOCAL, tipo: 'b2b', fuera: 'pagar', recargo: 0, retGrab: 90,
  avisoGrab: 'Le informamos que esta llamada puede ser grabada para fines de calidad. Si prefiere que no se grabe, me avisa.', feriados: [], registros: {}, terminos: null };
const PAISES = {
  HN: { n: 'Honduras', pref: '504', z: [['America/Tegucigalpa', 'Honduras']] }, GT: { n: 'Guatemala', pref: '502', z: [['America/Guatemala', 'Guatemala']] },
  SV: { n: 'El Salvador', pref: '503', z: [['America/El_Salvador', 'El Salvador']] }, NI: { n: 'Nicaragua', pref: '505', z: [['America/Managua', 'Nicaragua']], sinPago: true },
  CR: { n: 'Costa Rica', pref: '506', z: [['America/Costa_Rica', 'Costa Rica']] }, PA: { n: 'Panamá', pref: '507', z: [['America/Panama', 'Panamá']] },
  BZ: { n: 'Belice', pref: '501', z: [['America/Belize', 'Belice']] }, DO: { n: 'República Dominicana', pref: '1', z: [['America/Santo_Domingo', 'Santo Domingo']] },
  PR: { n: 'Puerto Rico', pref: '1', z: [['America/Puerto_Rico', 'Puerto Rico']] },
  MX: { n: 'México', pref: '52', z: [['America/Mexico_City', 'Centro (CDMX)'], ['America/Cancun', 'Quintana Roo'], ['America/Chihuahua', 'Chihuahua'], ['America/Mazatlan', 'Pacífico'], ['America/Hermosillo', 'Sonora'], ['America/Tijuana', 'Baja California']] },
  CO: { n: 'Colombia', pref: '57', z: [['America/Bogota', 'Colombia']] }, PE: { n: 'Perú', pref: '51', z: [['America/Lima', 'Perú']] },
  EC: { n: 'Ecuador', pref: '593', z: [['America/Guayaquil', 'Ecuador']] }, CL: { n: 'Chile', pref: '56', z: [['America/Santiago', 'Chile']] },
  AR: { n: 'Argentina', pref: '54', z: [['America/Argentina/Buenos_Aires', 'Argentina']] }, UY: { n: 'Uruguay', pref: '598', z: [['America/Montevideo', 'Uruguay']] },
  PY: { n: 'Paraguay', pref: '595', z: [['America/Asuncion', 'Paraguay']] }, BO: { n: 'Bolivia', pref: '591', z: [['America/La_Paz', 'Bolivia']] },
  VE: { n: 'Venezuela', pref: '58', z: [['America/Caracas', 'Venezuela']], sinPago: true }, CU: { n: 'Cuba', pref: '53', z: [['America/Havana', 'Cuba']], sinPago: true },
  BR: { n: 'Brasil', pref: '55', z: [['America/Sao_Paulo', 'Brasilia'], ['America/Manaus', 'Amazonas']] },
  US: { n: 'Estados Unidos', pref: '1', z: [['America/New_York', 'Este'], ['America/Chicago', 'Centro'], ['America/Denver', 'Montaña'], ['America/Phoenix', 'Arizona'], ['America/Los_Angeles', 'Pacífico'], ['America/Anchorage', 'Alaska'], ['Pacific/Honolulu', 'Hawái']] },
  CA: { n: 'Canadá', pref: '1', z: [['America/Toronto', 'Este'], ['America/Winnipeg', 'Centro'], ['America/Edmonton', 'Montaña'], ['America/Vancouver', 'Pacífico'], ['America/Halifax', 'Atlántico'], ['America/St_Johns', 'Terranova']] },
  ES: { n: 'España', pref: '34', z: [['Europe/Madrid', 'Península'], ['Atlantic/Canary', 'Canarias']] }, FR: { n: 'Francia', pref: '33', z: [['Europe/Paris', 'Francia']] },
  DE: { n: 'Alemania', pref: '49', z: [['Europe/Berlin', 'Alemania']] }, IT: { n: 'Italia', pref: '39', z: [['Europe/Rome', 'Italia']] },
  PT: { n: 'Portugal', pref: '351', z: [['Europe/Lisbon', 'Portugal']] }, GB: { n: 'Reino Unido', pref: '44', z: [['Europe/London', 'Reino Unido']] }
};
/* códigos de área de Canadá (el resto del +1 que no es Dominicana ni Puerto Rico se toma como Estados Unidos) */
const AC_CA = '204 226 236 249 250 263 289 306 343 354 365 367 368 382 387 403 416 418 428 431 437 438 450 460 468 474 506 514 519 537 548 568 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 782 807 819 825 867 873 879 902 905 942'.split(' ');
/* estados de EE. UU.: nombre y zona (E este, C centro, M montaña, A Arizona, P pacífico, K Alaska, H Hawái) */
const ZUS = { E: 'America/New_York', C: 'America/Chicago', M: 'America/Denver', A: 'America/Phoenix', P: 'America/Los_Angeles', K: 'America/Anchorage', H: 'Pacific/Honolulu' };
const ESTADOS_US = Object.fromEntries('AL Alabama C|AK Alaska K|AZ Arizona A|AR Arkansas C|CA California P|CO Colorado M|CT Connecticut E|DE Delaware E|DC Washington D. C. E|FL Florida E|GA Georgia E|HI Hawái H|ID Idaho M|IL Illinois C|IN Indiana E|IA Iowa C|KS Kansas C|KY Kentucky E|LA Luisiana C|ME Maine E|MD Maryland E|MA Massachusetts E|MI Míchigan E|MN Minnesota C|MS Misisipi C|MO Misuri C|MT Montana M|NE Nebraska C|NV Nevada P|NH Nuevo Hampshire E|NJ Nueva Jersey E|NM Nuevo México M|NY Nueva York E|NC Carolina del Norte E|ND Dakota del Norte C|OH Ohio E|OK Oklahoma C|OR Oregón P|PA Pensilvania E|RI Rhode Island E|SC Carolina del Sur E|SD Dakota del Sur C|TN Tennessee C|TX Texas C|UT Utah M|VT Vermont E|VA Virginia E|WA Washington P|WV Virginia Occidental E|WI Wisconsin C|WY Wyoming M'
  .split('|').map(x => { const p = x.split(' '); return [p[0], [p.slice(1, -1).join(' '), p[p.length - 1]]]; }));
/* estados con horario más corto que la ley federal (8 a. m. a 9 p. m.) */
const US_ESP = { FL: ['08:00', '20:00'], OK: ['08:00', '20:00'], MD: ['09:00', '20:00'], WA: ['08:00', '20:00'], OR: ['08:00', '20:00'], CT: ['09:00', '20:00'], UT: ['08:00', '20:00'], NV: ['09:00', '20:00'], IN: ['09:00', '20:00'] };
/* estados donde todas las personas de la llamada deben saber que se graba */
const DOS_PARTES = 'CA CT DE FL IL MD MA MI MT NV NH OR PA WA'.split(' ');
const DEF_H = { lv: ['08:00', '20:00'], s: ['09:00', '14:00'], d: null };
const TODO_DIA = h => ({ lv: h, s: h, d: h });
const RG = {
  US: { fuente: 'TCPA (ley federal) y las leyes de cada estado', h: TODO_DIA(['08:00', '21:00']), max: 3, reg: 'National Do Not Call Registry y listas estatales', regDias: 31, buzon: true },
  CA: { fuente: 'Reglas de telemarketing de la CRTC', h: { lv: ['09:00', '21:30'], s: ['10:00', '18:00'], d: ['10:00', '18:00'] }, reg: 'National Do Not Call List (DNCL)', regDias: 31, buzon: true },
  CO: { fuente: 'Ley 2300 de 2023 ("Dejen de fregar")', h: { lv: ['07:00', '19:00'], s: ['08:00', '15:00'], d: null }, max: 1, feriados: true },
  PE: { fuente: 'Código de Protección al Consumidor, art. 58 (Ley 32323 de 2025)', persona: 'permiso', buzon: true },
  ES: { fuente: 'Ley General de Telecomunicaciones, art. 66, y Circular 1/2023 de la AEPD', persona: 'permiso_o_cliente', reg: 'Lista Robinson', regDias: 30, buzon: true },
  FR: { fuente: 'Código de Consumo, art. L223-1 (desde el 11 de agosto de 2026)', persona: 'permiso', vence: 365, buzon: true },
  DE: { fuente: 'Ley contra la Competencia Desleal (UWG), art. 7', persona: 'permiso', buzon: true },
  GB: { fuente: 'PECR, reglas de llamadas de marketing', reg: 'TPS y CTPS', regDias: 28, regEmpresas: true, buzon: true },
  IT: { fuente: 'Registro pubblico delle opposizioni', reg: 'Registro pubblico delle opposizioni', regDias: 15, buzon: true },
  MX: { fuente: 'Ley Federal de Protección al Consumidor (REPEP de Profeco)', reg: 'REPEP (Profeco)', regDias: 30 },
  AR: { fuente: 'Ley 26.951 (Registro Nacional No Llame)', reg: 'Registro Nacional No Llame', regDias: 30, regEmpresas: true },
  CL: { fuente: 'Ley del Consumidor (No Molestar del SERNAC)', reg: 'No Molestar (SERNAC)', regDias: 30 },
  BR: { fuente: 'LGPD y la lista Não Me Perturbe', reg: 'Não Me Perturbe', regDias: 30 }
};
const BASES = { '': 'Sin registrar', prospecto: 'Prospecto (dato público o de una lista)', cliente: 'Ya es cliente', pidio: 'Pidió que lo llamaran', permiso: 'Dio permiso para llamarle' };
const TIPOS_C = { '': 'Sin marcar', empresa: 'Empresa', persona: 'Persona' };
const lg = () => S.legal || LEGAL_BASE;
const zonaNombre = () => { const L = lg(), z = ((PAISES[L.pais] || {}).z || []).find(x => x[0] === L.zona); return z ? z[1] : L.zona; };
const PAIS_EN = { HN: 'Honduras', MX: 'Mexico', CO: 'Colombia', PE: 'Peru', ES: 'Spain', FR: 'France', DE: 'Germany', IT: 'Italy', GB: 'the United Kingdom', US: 'the United States', CA: 'Canada', BR: 'Brazil', AR: 'Argentina', CL: 'Chile', PA: 'Panama', DO: 'the Dominican Republic' };
const nomPais = P => (EN() && PAIS_EN[P]) || (PAISES[P] || { n: P || 'Sin país' }).n;
function paisTel(tel) {
  const t = String(tel || '').trim(); if (!t.startsWith('+')) return null;
  const dg = t.replace(/\D/g, '');
  if (dg[0] === '1') { const ac = dg.slice(1, 4); return ['809', '829', '849'].includes(ac) ? 'DO' : ['787', '939'].includes(ac) ? 'PR' : AC_CA.includes(ac) ? 'CA' : 'US'; }
  for (const n of [3, 2]) { const k = dg.slice(0, n), f = Object.keys(PAISES).find(c => PAISES[c].pref === k && c !== 'US'); if (f) return f; }
  return null;
}
const paisDe = c => c.pais || paisTel(c.tel) || lg().pais;
const tipoDe = c => c.tipo || ({ b2b: 'empresa', b2c: 'persona' })[lg().tipo] || '';
/* zonas en las que se revisa el horario del contacto (en EE. UU. sin estado: todas las del continente) */
function zonasDe(c) {
  const P = paisDe(c);
  if (c.zona && zonaOk(c.zona)) return [c.zona];
  if (P === 'US') return c.region && ESTADOS_US[c.region] ? [ZUS[ESTADOS_US[c.region][1]]] : [ZUS.E, ZUS.C, ZUS.M, ZUS.P];
  if (P === lg().pais) return [lg().zona];
  const z = (PAISES[P] || {}).z; return [z ? z[0][0] : lg().zona];
}
function horarioDe(c) {
  const P = paisDe(c), R = RG[P] || {};
  if (P === 'US') { if (c.region === 'ME') return { lv: ['09:00', '17:00'], s: null, d: null }; const e = c.region ? US_ESP[c.region] : ['09:00', '20:00']; return e ? TODO_DIA(e) : R.h; }
  return R.h || lg().horario || DEF_H;
}
const ventanaDia = (H, dow) => dow === 0 ? H.d : dow === 6 ? H.s : H.lv;
const EN = () => !!(window.VMI18N && VMI18N.lang === 'en');
const tx = (es, en) => EN() ? en : es;
const txtHorario = H => [[tx('Lun a Vie', 'Mon–Fri'), H.lv], [tx('Sáb', 'Sat'), H.s], [tx('Dom', 'Sun'), H.d]].map(([d, w]) => `${d} ${w ? horaTxt(w[0]) + tx(' a ', '–') + horaTxt(w[1]) : 'no'}`).join(' · ');
const tienePermiso = c => ['permiso', 'pidio'].includes(c.base) && !(RG[paisDe(c)] && RG[paisDe(c)].vence && c.consent && Date.now() - c.consent.t > RG[paisDe(c)].vence * 864e5);
const intentos24 = (c, now = Date.now()) => S.actividad.filter(e => e.cid === c.id && e.canal === 'llamada' && now - e.t < 864e5).length;
/* ¿se puede llamar a este contacto ahora? devuelve los motivos que lo impiden, avisos y cuándo se puede */
function revisar(c, now = Date.now()) {
  const L = lg(), P = paisDe(c), R = RG[P] || {}, tipo = tipoDe(c), bloq = [], avisos = []; let prox = 0;
  if (bloqueado(c)) bloq.push('Está en tu lista de No llamar.');
  const regAplica = R.reg && (tipo !== 'empresa' || R.regEmpresas);
  const reg = (L.registros || {})[P];
  if (regAplica && !tienePermiso(c)) {
    if (reg && reg.nums.includes(telNorm(c.tel))) bloq.push(tx(`Está inscrito en ${R.reg}.`, `This number is on ${R.reg}.`));
    else if (!reg) bloq.push(tx(`Antes de llamar a ${tipo === 'empresa' ? 'empresas' : 'personas'} de ${nomPais(P)} tienes que revisar ${R.reg}. Sube la lista en Personalizar › Empresa y leyes.`, `Before calling ${tipo === 'empresa' ? 'businesses' : 'people'} in ${nomPais(P)} you must check ${R.reg}. Upload the list in Customize › Company & laws.`));
    else if (now - reg.t > R.regDias * 864e5) bloq.push(tx(`Tu copia de ${R.reg} tiene más de ${R.regDias} días. Sube una nueva.`, `Your copy of ${R.reg} is more than ${R.regDias} days old. Upload a new one.`));
  }
  if (R.persona && tipo !== 'empresa') {
    const ok = R.persona === 'permiso_o_cliente' ? tienePermiso(c) || c.base === 'cliente' : tienePermiso(c);
    if (!tipo) bloq.push(tx(`Marca si es empresa o persona: en ${nomPais(P)} se necesita permiso previo para llamar a personas.`, `Mark it as a business or a person: ${nomPais(P)} requires prior consent to call people.`));
    else if (!ok) bloq.push(c.consent && ['permiso', 'pidio'].includes(c.base) ? tx(`El permiso venció (en ${nomPais(P)} dura ${Math.round(R.vence / 30)} meses).`, `Consent expired (it lasts ${Math.round(R.vence / 30)} months in ${nomPais(P)}).`) : tx(`En ${nomPais(P)} solo se puede llamar a personas que dieron permiso${R.persona === 'permiso_o_cliente' ? ' o que ya son clientes' : ''}.`, `In ${nomPais(P)} you can only call people who gave consent${R.persona === 'permiso_o_cliente' ? ' or existing customers' : ''}.`));
  }
  const H = horarioDe(c), zs = zonasDe(c), fer = (P === L.pais || R.feriados) ? L.feriados || [] : [];
  zs.forEach(z => {
    const p = zp(now, z), w = ventanaDia(H, p.dow), m = p.h * 60 + p.mi, festivo = fer.includes(claveDia(now, z));
    const dentro = w && !festivo && m >= aMin(w[0]) && m < aMin(w[1]);
    if (!dentro) {
      for (let k = 0; k < 9; k++) { const d0 = dia0(now, k, z), q = zp(d0 + 3600e3, z), ww = ventanaDia(H, q.dow); if (!ww || fer.includes(claveDia(d0 + 3600e3, z))) continue;
        const ini = zt(q.y, q.m, q.d, ...ww[0].split(':').map(Number), z); if (ini > now) { prox = Math.max(prox, ini); break; } }
      if (!bloq.some(x => x.startsWith('Fuera del horario') || x.startsWith('Outside legal'))) bloq.push(tx(`Fuera del horario para llamar (${festivo ? 'hoy es feriado' : `allá son las ${hora(now, z)}`}${zs.length > 1 ? ' en alguna zona de EE. UU.; marca el estado del contacto' : ''}). Horario permitido: ${txtHorario(H)}`,
        `Outside legal calling hours (${festivo ? 'today is a holiday' : `it's ${hora(now, z)} there`}${zs.length > 1 ? ' in some US time zone; set the contact\'s state' : ''}). Allowed: ${txtHorario(H)}`));
    }
  });
  const max = c.region === 'ME' ? 1 : R.max || 3, n = intentos24(c, now);
  if (n >= max) bloq.push(tx(`Ya se le llamó ${n} ${n === 1 ? 'vez' : 'veces'} en las últimas 24 horas (máximo ${max} en ${nomPais(P)}).`, `Already called ${n} time${n === 1 ? '' : 's'} in the last 24 hours (limit ${max} in ${nomPais(P)}).`));
  if (P === 'US' && c.region && DOS_PARTES.includes(c.region) && S.vista.grabar) avisos.push(tx(`${ESTADOS_US[c.region][0]} exige que todos sepan que la llamada se graba: lee el aviso al empezar.`, `${ESTADOS_US[c.region][0]} requires everyone to know the call is recorded: read the notice at the start.`));
  if (!c.tipo && !L.tipo) avisos.push('Marca si es empresa o persona.');
  return { ok: !bloq.length, bloq, avisos, prox, zona: zs[0], pais: P };
}
const puedeAhora = c => revisar(c).ok;
const buzonOk = c => tienePermiso(c) || !(RG[paisDe(c)] || {}).buzon;
const waOk = c => !!c.wa || tienePermiso(c) || c.base === 'cliente';
function estadoLegalHTML(c) {
  const r = revisar(c), z = r.zona;
  return `<div class="leg-c ${r.ok ? 'ok' : 'no'}"><p>${ic(r.ok ? 'check' : 'lock')}<span><b>${r.ok ? tx('Se puede llamar ahora', 'You can call now') : tx('No se puede llamar ahora', 'You can’t call now')}</b> · ${tx('allá son las', 'local time')} ${hora(Date.now(), z)} (${esc(nomPais(r.pais))}${c.region && ESTADOS_US[c.region] ? ', ' + esc(ESTADOS_US[c.region][0]) : ''})${r.prox ? tx(` · se puede desde ${fechaHora(r.prox)} (hora de tu empresa)`, ` · allowed from ${fechaHora(r.prox)} (your company's time)`) : ''}</span></p>
    ${r.bloq.length || r.avisos.length ? `<ul>${r.bloq.concat(r.avisos).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
}
/* datos legales del contacto que el agente puede corregir en la ficha */
function legalCliHTML(c) {
  const P = paisDe(c), sel = (k, opts, v) => `<select data-c="legalCli" data-k="${k}">${Object.entries(opts).map(([x, t]) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const paises = Object.fromEntries([['', tx(`Según el teléfono (${nomPais(paisTel(c.tel) || lg().pais)})`, `From the phone number (${nomPais(paisTel(c.tel) || lg().pais)})`)]].concat(Object.entries(PAISES).map(([k, v]) => [k, v.n])));
  return `<details class="guion-ag leg-d" ${revisar(c).ok ? '' : 'open'}><summary>Permiso y país</summary>
    ${estadoLegalHTML(c)}
    <div class="leg-g"><label>Es${sel('tipo', TIPOS_C, c.tipo || '')}</label><label>País${sel('pais', paises, c.pais || '')}</label>
    ${P === 'US' ? `<label>${tx('Estado', 'State')}${sel('region', Object.fromEntries([['', 'Sin marcar']].concat(Object.entries(ESTADOS_US).map(([k, v]) => [k, v[0]]))), c.region || '')}</label>` : (PAISES[P] || {}).z && PAISES[P].z.length > 1 ? `<label>Zona${sel('zona', Object.fromEntries([['', 'La principal']].concat(PAISES[P].z)), c.zona || '')}</label>` : ''}
    <label>Permiso${sel('base', BASES, c.base || '')}</label></div>
    ${c.consent ? `<p class="nota">Permiso registrado ${fechaHora(c.consent.t)} por ${esc(primer(agente(c.consent.ag).nombre))}${c.consent.nota ? ': ' + esc(c.consent.nota) : ''}.</p>` : ''}
    <p class="nota">WhatsApp: ${c.wa ? `aceptó mensajes (${fechaHora(c.wa.t)})` : waOk(c) ? 'se puede escribir' : `<button type="button" class="enlace" data-a="waPermiso" data-id="${c.id}">Aceptó recibir WhatsApp</button>`}</p></details>`;
}
/* lo que pasa en cada país: se muestra en Personalizar › Empresa y leyes */
function reglasPaisHTML(P) {
  const R = RG[P] || {}, H = R.h || lg().horario || DEF_H, reg = (lg().registros || {})[P];
  return `<tr><td><b>${esc(nomPais(P))}</b><small>${esc(R.fuente || 'Sin reglas especiales que conozcamos: se usa un horario prudente')}</small></td><td>${txtHorario(H).split(' · ').join('<br>')}${P === 'US' ? '<small>Algunos estados: 8 o 9 p. m. Maine: L a V de 9 a 5</small>' : ''}</td>
    <td>${R.persona ? (R.persona === 'permiso' ? 'Personas: solo con permiso previo' : 'Personas: con permiso o si ya son clientes') : 'No pide permiso previo'}${R.buzon ? '<small>Mensaje grabado: solo con permiso</small>' : ''}</td>
    <td>${R.reg ? `${esc(R.reg)}${R.regEmpresas ? ' (también empresas)' : ''}<small>${reg ? `${fmt(reg.nums.length)} números · subida ${fechaHora(reg.t)}${Date.now() - reg.t > R.regDias * 864e5 ? ' · <b>vencida</b>' : ''}` : 'Sin subir'}</small>
      <span class="acc-p"><label class="btn sec chico">Subir lista<input type="file" accept=".csv,.txt" data-c="regArchivo" data-p="${P}" hidden></label>${reg ? `<button type="button" class="btn-icono" data-a="quitarRegistro" data-v="${P}" aria-label="Quitar lista">${ic('x')}</button>` : ''}</span>` : '—'}</td></tr>`;
}
function vLegal() {
  const L = lg(), enUso = [...new Set([L.pais].concat(S.clientes.map(paisDe)))].filter(Boolean).sort((a, b) => (a === L.pais ? -1 : b === L.pais ? 1 : nomPais(a).localeCompare(nomPais(b))));
  const zs = (PAISES[L.pais] || {}).z || [[L.zona, L.zona]];
  return `<div class="cuenta-g legal-g"><form class="tarj form" data-f="legal"><h2 class="tit-sec">Tu empresa</h2>
    <div class="dos"><label>País<select name="pais" data-c="paisEmp">${Object.entries(PAISES).map(([k, v]) => `<option value="${k}" ${k === L.pais ? 'selected' : ''} ${v.sinPago ? 'disabled' : ''}>${esc(v.n)}${v.sinPago ? ' (no disponible)' : ''}</option>`).join('')}</select></label>
      <label>Zona horaria<select name="zona" id="zonaEmp">${zs.map(([z, n]) => `<option value="${z}" ${z === L.zona ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
    <p class="nota">Hora de la empresa ahora: <b>${hora(Date.now())}</b> · Turnos, horas y pagos se calculan con esta hora aunque un agente trabaje desde otro país.</p>
    <label>¿A quién llaman tus agentes?<select name="tipo">${[['b2b', 'A empresas'], ['b2c', 'A personas'], ['ambos', 'A los dos (el agente lo marca en cada contacto)']].map(([v, t]) => `<option value="${v}" ${v === L.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <fieldset><legend>Horario para llamar a países sin horario en su ley</legend><p class="nota" style="margin:0 0 6px">En EE. UU., Canadá y Colombia manda la ley. Para el resto se usa este horario, en la hora del contacto.</p>
      ${[['lv', 'Lunes a viernes'], ['s', 'Sábado'], ['d', 'Domingo']].map(([k, t]) => { const w = (L.horario || DEF_H)[k]; return `<div class="dia-t ${w ? '' : 'libre'}"><label class="check"><input type="checkbox" name="hOn_${k}" data-c="diaOn" ${w ? 'checked' : ''}><span>${t}</span></label><input type="time" name="hI_${k}" value="${w ? w[0] : '09:00'}" ${w ? '' : 'disabled'} aria-label="Desde"><span class="a-t">a</span><input type="time" name="hF_${k}" value="${w ? w[1] : '17:00'}" ${w ? '' : 'disabled'} aria-label="Hasta"></div>`; }).join('')}</fieldset>
    <label>Feriados (no se llama a tu país ese día)<textarea name="feriados" rows="2" placeholder="2026-12-25, 2027-01-01">${esc((L.feriados || []).join(', '))}</textarea></label>
    <fieldset><legend>Grabación</legend><label>Aviso que lee el agente al empezar (o que suena solo en la versión publicada)<textarea name="avisoGrab" rows="2" maxlength="300">${esc(L.avisoGrab)}</textarea></label>
      <label>Borrar grabaciones y transcripciones después de<span class="con-u"><input type="number" name="retGrab" min="7" max="1095" value="${L.retGrab}"> días</span></label></fieldset>
    <fieldset><legend>Tiempo trabajado fuera del turno</legend>
      <label class="check"><input type="radio" name="fuera" value="pagar" ${L.fuera !== 'aprobar' ? 'checked' : ''}><span><b>Se paga y te avisamos</b> (recomendado). En muchos países, como Honduras o EE. UU., el tiempo trabajado se paga aunque nadie lo haya autorizado; puedes llamarle la atención al agente, pero no descontárselo.</span></label>
      <label class="check"><input type="radio" name="fuera" value="aprobar" ${L.fuera === 'aprobar' ? 'checked' : ''}><span><b>No se paga hasta que lo apruebes.</b> Úsalo solo si tu contrato con los agentes lo permite (por ejemplo, contratistas que cobran por hora acordada).</span></label>
      <label>Recargo de horas extra<span class="con-u"><input type="number" name="recargo" min="0" max="200" value="${L.recargo || 0}"> %</span><small class="ayuda">Se suma al pago por hora del tiempo fuera del turno. En Honduras la hora extra de día lleva 25 % más; en EE. UU., 50 % más después de 40 horas a la semana.</small></label></fieldset>
    <p class="error" role="alert" hidden></p><div class="m-pie"><button class="btn" type="submit">Guardar</button></div></form>
  <div class="tarj"><h2 class="tit-sec">Reglas para llamar en cada país</h2><p class="nota">Se aplican solas: si un contacto está fuera de horario, sin permiso o en una lista oficial, el botón Llamar se bloquea y el marcador automático lo salta. Los países salen de los teléfonos de tus contactos.</p>
    <div class="tabla-scroll"><table class="tabla reglas-p"><thead><tr><th>País</th><th>Horario (hora del contacto)</th><th>Permiso</th><th>Lista oficial de No llamar</th></tr></thead><tbody>${enUso.map(reglasPaisHTML).join('')}</tbody></table></div>
    <p class="nota-legal">${ic('lock')}Las listas oficiales las descargas tú del sitio de cada gobierno con tu cuenta de empresa (CSV con un teléfono por línea). Estas reglas son un resumen y no sustituyen a un abogado.</p></div>
  <div class="tarj"><h2 class="tit-sec">Siempre, en todos los países</h2><ul class="lista-leg">
    <li>Máximo 3 intentos de llamada por contacto en 24 horas (1 en Colombia).</li>
    <li>Si alguien pide que no lo llamen, se bloquea al instante en todo tu equipo.</li>
    <li>Las llamadas grabadas empiezan con el aviso de grabación, y el agente puede dejar de grabar si el cliente no acepta.</li>
    <li>WhatsApp solo a quien aceptó recibir mensajes de tu empresa (regla de Meta).</li>
    <li>La IA no analiza emociones de tus agentes ni de tus clientes (está prohibido en el trabajo en Europa).</li>
    <li>Los agentes ven qué mide el sistema de ellos, y pueden reclamar si los desconectó estando trabajando.</li></ul></div></div>`;
}
/* derecho de acceso y de borrado de un contacto */
function datosCliente(c) {
  return { contacto: { negocio: c.negocio, persona: c.contacto, telefono: c.tel, correo: c.correo, ciudad: c.ciudad, pais: nomPais(paisDe(c)), tipo: TIPOS_C[c.tipo || ''], permiso: BASES[c.base || ''], permiso_fecha: c.consent ? new Date(c.consent.t).toISOString() : null, nota: c.nota, cita: c.cita || null },
    actividad: S.actividad.filter(e => e.cid === c.id).map(e => ({ fecha: new Date(e.t).toISOString(), canal: e.canal, resultado: disp(e.disp).nombre })),
    llamadas: S.llamadas.filter(l => l.cli === c.id).map(l => ({ fecha: new Date(l.t).toISOString(), segundos: l.dur, transcripcion: (l.lineas || []).map(x => x.join(': ')) })),
    chats: S.chats.filter(x => x.cli === c.id).map(x => x.msgs) };
}
function borrarDatosCliente(c) {
  const n = telNorm(c.tel);
  S.llamadas = S.llamadas.filter(l => l.cli !== c.id); S.chats = S.chats.filter(x => x.cli !== c.id);
  S.actividad.forEach(e => { if (e.cid === c.id) { e.cli = 'Contacto borrado'; e.neg = 'Contacto borrado'; } });
  /* el número queda en No llamar para no volver a contactarlo por error: guardar eso está permitido */
  if (n && !S.noLlamar.includes(n)) S.noLlamar.push(n);
  S.clientes = S.clientes.filter(x => x.id !== c.id);
  (S.bitacora = S.bitacora || []).unshift({ t: Date.now(), txt: 'Se borraron los datos de un contacto a su pedido (el número quedó en No llamar).' });
}
/* borra grabaciones y transcripciones viejas según lo que eligió la empresa */
function limpiarViejos(d) {
  const lim = Date.now() - ((d.legal || LEGAL_BASE).retGrab || 90) * 864e5; let n = 0;
  (d.llamadas || []).forEach(l => { if (l.t < lim && l.lineas && l.lineas.length) { l.lineas = []; l.resumen = null; l.purgada = true; n++; } });
  return n;
}
/* aviso al agente: qué mide el sistema de él */
function modalMonitoreo(a, leer) {
  const R = rp();
  modal(`${cabModal('Antes de empezar', 'Lo que V&M Mode mide de tu trabajo', `<p class="sub">Tu empresa usa V&M Mode para contar tus horas y tu trabajo. Esto es todo lo que se guarda:</p>`)}
    <ul class="lista-leg"><li>Los estados que eliges (en llamadas, break, lunch…) y a qué hora los cambias: con eso se calculan tus horas y tu pago.</li>
    <li>Si usas la app o no${R.inact ? ` (después de ${R.inact} min sin actividad te preguntamos si sigues)` : ''}. <b>No</b> se toman capturas de pantalla, no se leen tus teclas ni se usa tu cámara.</li>
    <li>Las llamadas y chats que haces desde aquí${S.vista.grabar ? ', con su grabación y transcripción' : ''}, y el resultado que marcas.</li>
    <li>Tu turno: ${esc(turnoAg(a).nombre)} (${esc(resumenTurno(turnoAg(a).dias))}).</li></ul>
    <p class="nota">Si el sistema te desconecta y estabas trabajando, en <b>Mi día</b> puedes reclamar ese tiempo. Puedes pedirle a tu manager una copia de tus datos.</p>
    <div class="m-pie"><button type="button" class="btn" data-a="${leer ? 'cerrar' : 'monitoreoOk'}">${leer ? 'Cerrar' : 'Entendido'}</button></div>`);
}
/* desconexiones de hoy que el agente puede reclamar */
function cortesHoy(a) { return (S.registro[a.id] || []).map((x, i) => ({ x, i })).filter(({ x }) => x.motivo && x.motivo !== 'ajuste'); }
function reclamosHTML(a) {
  const cs = cortesHoy(a); if (!cs.length) return '';
  return `<section class="tarj"><div class="t-cab"><h2>El sistema te desconectó</h2><span class="nota">Ese tiempo no se cuenta, salvo que tu manager lo acepte</span></div><ul class="pend-l">${cs.map(({ x, i }) => `<li><p>A las <b>${hora(x.t)}</b>: ${MOTIVOS[x.motivo].toLowerCase()}.${x.reclamo ? ` <span class="nota">Reclamaste: “${esc(x.reclamo.nota)}”${x.reclamo.res === 'ok' ? ' · aceptado' : x.reclamo.res === 'no' ? ' · no aceptado' : ' · esperando a tu manager'}</span>` : ''}</p>${x.reclamo ? '' : `<button type="button" class="btn sec chico" data-a="reclamar" data-v="${i}">Estaba trabajando</button>`}</li>`).join('')}</ul></section>`;
}
function modalReclamo(i) {
  modal(`<form class="form" data-f="reclamo" data-v="${i}">${cabModal('Reclamar ese tiempo', 'Mi día', '<p class="sub">Cuéntale a tu manager qué estabas haciendo. Si lo acepta, ese tiempo se paga.</p>')}
    <label>¿Qué estabas haciendo?<input name="nota" required maxlength="160" placeholder="Ej.: estaba en una llamada desde mi celular"></label>
    <p class="error" role="alert" hidden></p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">Enviar</button></div></form>`);
}
function modalBloqLlamada(c, r) {
  modal(`${cabModal('Ahora no se puede llamar', esc(c.negocio), '<p class="sub">Para cuidar a tu empresa de multas, el sistema no deja hacer esta llamada:</p>')}
    <ul class="lista-leg">${r.bloq.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${r.prox ? `<p class="nota">${tx('Se puede llamar desde', 'You can call from')} <b>${fechaHora(r.prox)}</b> ${tx('(hora de tu empresa)', "(your company's time)")}.</p>` : ''}
    <div class="m-pie">${r.prox ? `<button type="button" class="btn sec" data-a="volverProx" data-v="${r.prox}">Agendar para esa hora</button>` : ''}<button type="button" class="btn" data-a="cerrar">Entendido</button></div>`);
}

const claveAct = () => ses.demo ? CLAVE : CLAVE_C;
const cargar = () => ses.demo ? cargarDemo() : cargarCuenta();
let ses = {}; try { ses = JSON.parse(sessionStorage.getItem(SESK) || '{}') || {}; } catch (e) { ses = {}; }
let S = cargar();
function guardar() { try { localStorage.setItem(claveAct(), JSON.stringify(S)); } catch (e) { aviso('No se pudo guardar en este navegador'); } }
let guardarT = 0;
function guardarLuego() { if (guardarT) return; const f = () => { guardarT = 0; guardar(); }; guardarT = window.requestIdleCallback ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 800); }
function guardarSes() { try { sessionStorage.setItem(SESK, JSON.stringify(ses)); } catch (e) { /* sin sesión */ } }
guardar();

/* el plan se cobra por agente activo, con un mínimo de 3; el anual son 10 meses (2 gratis) */
/* se cobran los agentes contratados al pagar o los activos, lo que sea mayor (mínimo 3) */
const agCobro = () => Math.max(MIN_AG, (S.plan && S.plan.agentes) || 0, S.agentes.filter(a => a.activo).length);
const descAct = () => S.plan && S.plan.desc && Date.now() < (S.plan.descHasta || 0) ? S.plan.desc : 0;
const monto = (p, ciclo, n = agCobro(), desc = 0) => Math.round(p.precio * Math.max(MIN_AG, n) * (ciclo === 'anual' ? 10 : 1) * (1 - desc) * 100) / 100;
const porAgMes = (p, ciclo, desc = 0) => Math.round(p.precio * (ciclo === 'anual' ? 10 / 12 : 1) * (1 - desc) * 100) / 100;
const ahorro = (p, n = agCobro()) => Math.round(p.precio * 2 * Math.max(MIN_AG, n) * 100) / 100;
const cicloAct = () => ses.ciclo || 'anual';
const precioPlan = (p, c) => `$${monto(p, c, agCobro(), descAct()).toFixed(2)} ${c === 'anual' ? 'al año' : 'al mes'} (${agCobro()} agentes × $${porAgMes(p, c, descAct()).toFixed(2)})`;
/* prueba gratis: 14 días desde que se creó la cuenta, con todo lo de Pro y hasta 5 agentes */
const inicioPrueba = () => S.creada || (S.usuario && S.usuario.desde) || Date.now();
const diasPrueba = () => Math.max(0, Math.ceil((inicioPrueba() + DIAS_PRUEBA * 864e5 - Date.now()) / 864e5));
const enPrueba = () => !ses.demo && !S.plan && diasPrueba() > 0;
const pruebaTerminada = () => !ses.demo && !S.plan && diasPrueba() <= 0;
const pagado = () => !!S.plan || enPrueba();
const conPro = () => (S.plan && S.plan.id === 'pro') || enPrueba();

/* ---------- límites de IA, extras, facturas ---------- */
const EXTRA_IA = { cant: 1000, precio: 5 }, PUENTE = 3;
const mesAct = () => new Date().toISOString().slice(0, 7);
function iaUso() { if (!S.iaUso || S.iaUso.mes !== mesAct()) S.iaUso = { mes: mesAct(), n: 0, extra: 0 }; return S.iaUso; }
const iaLimite = () => { const p = plan(); return (p ? p.ia * agCobro() : enPrueba() ? IA_PRUEBA : 0) + iaUso().extra; };
const EXTRA_RES = { cant: 100, precio: 2 };
function resUso() { if (!S.resUso || S.resUso.mes !== mesAct()) S.resUso = { mes: mesAct(), n: 0, extra: 0 }; return S.resUso; }
const resLimite = () => { const p = plan(); return (p ? p.res * agCobro() : enPrueba() ? RES_PRUEBA : 0) + resUso().extra; };
const resQuedan = () => ses.demo ? Infinity : Math.max(0, resLimite() - resUso().n);
const iaQuedan = () => Math.max(0, iaLimite() - iaUso().n);
const fechaL = d => new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric' });
function finPlan() { const d = new Date(S.plan.desde); if (S.plan.ciclo === 'anual') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return d; }
function facturar(concepto, monto) {
  S.facturas = S.facturas || [];
  S.facturas.unshift({ n: 'VM-' + String(S.facturas.length + 1).padStart(4, '0'), fecha: Date.now(), concepto, monto });
}
const usoIA = () => conPro() ? `<div class="uso-ia" id="usoIA"><span>Prospectos de IA este mes: <b>${fmt(iaUso().n)}</b> de ${fmt(iaLimite())}</span><button type="button" class="btn sec chico" data-a="comprarIA">Comprar ${fmt(EXTRA_IA.cant)} más · $${EXTRA_IA.precio}</button></div>` : '';
const usoRes = () => conPro() ? `<div class="uso-ia" id="usoRes"><span>Resúmenes con IA este mes: <b>${fmt(resUso().n)}</b> de ${fmt(resLimite())}</span><button type="button" class="btn sec chico" data-a="comprarRes">Comprar ${EXTRA_RES.cant} más · $${EXTRA_RES.precio}</button></div>` : '';
const puenteTxt = () => { const n = S.agentes.length; return `Puente V&M para tu compañía SIP: $${PUENTE} por agente al mes (${n} ${n === 1 ? 'agente' : 'agentes'} = $${(n * PUENTE).toFixed(2)})`; };
const legales = () => `<button type="button" class="enlace" data-a="terminos">Términos de uso</button> · <button type="button" class="enlace" data-a="privacidad">Privacidad</button>`;
const LEGAL = {
  terminos: ['Términos de uso', [
    ['Quiénes somos', 'V&M Mode es un servicio de software de V&M Projects (Honduras). Al crear una cuenta aceptas estos términos. Los pagos los procesa Paddle, que es quien te vende la suscripción y maneja los impuestos de tu país.'],
    ['Tu cuenta', 'Eres responsable de lo que hagan tus agentes y de mantener seguras tus contraseñas. Avísanos si alguien entra sin permiso.'],
    ['Planes y pagos', 'Los planes se cobran por adelantado, cada mes o cada año. Puedes cancelar cuando quieras: tu plan sigue activo hasta el final del periodo pagado y no se hacen devoluciones parciales, salvo cuando la ley de tu país dé derecho a una.'],
    ['Llamadas y tu proveedor', 'V&M Mode no vende líneas ni minutos. Conectas tu propio proveedor (Twilio, Telnyx, Plivo o una compañía SIP), que te cobra los minutos y verifica tus números. Tu número debe mostrarse siempre: está prohibido ocultarlo o usar uno falso.'],
    ['Tú decides a quién llamar', 'Tu empresa es la responsable de los datos de sus contactos y de tener una razón legal para llamarles. V&M Mode solo los guarda y procesa por encargo tuyo.'],
    ['Uso prohibido', 'No puedes usar V&M Mode para: llamar a quien está en una lista oficial de No llamar sin su permiso; llamar fuera del horario legal del país del contacto; mandar mensajes masivos o no deseados; llamadas con voz grabada o robot sin permiso; cobranzas abusivas; engaños o fraudes; o analizar las emociones de tus agentes o clientes. Si lo haces podemos suspender tu cuenta.'],
    ['Herramientas de cumplimiento', 'La app bloquea llamadas fuera de horario, sin permiso o a números de listas oficiales, según las reglas de cada país que conocemos. Son una ayuda, no asesoría legal: revisa con un abogado las leyes de los países a los que llamas.'],
    ['Grabaciones', 'Si grabas llamadas, debes avisar al empezar. La app muestra el aviso y deja de grabar si el cliente no acepta.'],
    ['Tus agentes', 'Debes informar a tus agentes qué mide la app (la app se lo muestra la primera vez) y pagarles según la ley de tu país. Los cálculos de horas y pago son una herramienta; la nómina final es responsabilidad tuya.'],
    ['Prospectos de IA', 'La IA busca negocios en fuentes públicas (por ejemplo, Google). Úsalos solo para contactar empresas de forma legal.'],
    ['Disponibilidad', 'Hacemos todo lo posible para que el servicio funcione siempre, pero puede haber pausas por mantenimiento o fallas.'],
    ['Cambios', 'Si cambiamos estos términos te avisaremos por correo con al menos 30 días de anticipación.']]],
  privacidad: ['Política de privacidad', [
    ['Quién es quién', 'Para los datos de tu cuenta, V&M Projects es el responsable. Para los datos de tus contactos y agentes, tu empresa es la responsable y V&M Projects trata esos datos solo por encargo tuyo (con un acuerdo de encargo de tratamiento).'],
    ['Qué guardamos', 'Tu cuenta (nombre, empresa, correo y país); tus agentes y sus horas; tus contactos, su país y si dieron permiso; las llamadas, grabaciones, transcripciones y chats.'],
    ['Para qué', 'Solo para darte el servicio: tu panel, horas y pagos, llamadas, chats, resúmenes con IA y búsqueda de prospectos. No usamos tus datos para entrenar modelos de IA y nunca los vendemos.'],
    ['Con quién lo compartimos', 'Solo con los proveedores necesarios: Supabase (servidores), Paddle (pagos), tu proveedor de llamadas, Meta (WhatsApp), Deepgram (transcripción), Anthropic (resúmenes con IA) y Google (prospectos). Algunos están en Estados Unidos; cuando la ley lo pide usamos cláusulas de protección para esas transferencias.'],
    ['Cuánto tiempo', 'Las grabaciones y transcripciones se borran solas en el plazo que elija tu empresa (90 días si no elige otro). Si cancelas, borramos tus datos 30 días después, salvo lo que la ley nos obligue a guardar.'],
    ['Seguridad', 'Las contraseñas y claves se guardan cifradas. Cada empresa solo ve sus propios datos.'],
    ['Derechos de las personas', 'Cualquier contacto o agente puede pedir una copia de sus datos, corregirlos o borrarlos. Tu empresa lo hace desde la ficha del contacto (Exportar o Borrar sus datos); también puedes escribirnos a V&M Projects y te ayudamos en un máximo de 30 días.'],
    ['Agentes', 'La app no toma capturas de pantalla, no lee teclas ni usa la cámara. Solo registra estados, actividad en la app y las llamadas y chats hechos desde ella.']]]
};

const plan = () => S.plan ? PLANES.find(p => p.id === S.plan.id) : null;
const limiteAgentes = () => S.plan ? Infinity : ses.demo ? S.agentes.length : LIM_PRUEBA;
const estado = id => S.estados.find(e => e.id === id) || { id, nombre: 'Sin estado', color: '#8C8F98', tipo: 'off' };
const disp = id => S.disposiciones.find(d => d.id === id) || (id === 'pendiente' ? { id, nombre: 'Pendiente', color: '#B9B4AC', cuenta: 'nada' } : { id, nombre: 'Resultado eliminado', color: '#8C8F98', cuenta: 'nada' });
const agente = id => S.agentes.find(a => a.id === id) || { id, nombre: 'Sin agente', color: '#8C8F98', permisos: {} };
const cliente = id => S.clientes.find(c => c.id === id);
const yo = () => S.agentes.find(a => a.id === ses.yo);

/* ---------- volver a llamar, No llamar, historial, ranking y resumen ---------- */
const telNorm = t => String(t || '').replace(/\D/g, '').slice(-8);
const bloqueado = c => !!c && (!!c.bloqueado || (!!telNorm(c.tel) && S.noLlamar.includes(telNorm(c.tel))));
const vencido = (c, now = Date.now()) => !!(c.volver && c.volver.t <= now);
const porLlamar = (c, now = Date.now()) => !bloqueado(c) && (c.estado === 'pendiente' || vencido(c, now));
const ordenLlamar = lista => lista.slice().sort((x, y) => (vencido(y) - vencido(x)) || ((x.volver ? x.volver.t : 0) - (y.volver ? y.volver.t : 0)));
const fechaHora = (t, z = ZACT) => { const k = claveDia(t, z), hoy = claveDia(Date.now(), z), man = claveDia(dia0(Date.now(), 1, z) + 3600e3, z);
  return (k === hoy ? tx('hoy', 'today') : k === man ? tx('mañana', 'tomorrow') : new Date(t).toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: z })) + ' ' + hora(t, z); };
const esHoy = t => claveDia(t) === claveDia(Date.now());
/* todo lo que pasó con un cliente: llamadas, chats y grabaciones, lo más nuevo primero */
function historial(c) {
  const evs = S.actividad.filter(e => e.cid === c.id).map(e => ({ t: e.t, ag: e.ag, disp: e.disp, canal: e.canal, dur: e.dur }));
  S.llamadas.filter(l => l.cli === c.id).forEach(l => { const m = evs.find(e => e.canal !== 'chat' && Math.abs(e.t - l.t) < 3000); if (m) m.rec = l; else evs.push({ t: l.t, ag: l.ag, disp: l.disp, canal: 'llamada', dur: l.dur, rec: l }); });
  return evs.sort((x, y) => y.t - x.t);
}
function histHTML(c) {
  const h = historial(c);
  if (!h.length) return '<p class="nota">Todavía no hay llamadas ni chats con este cliente.</p>';
  return `<ol class="hist-c">${h.slice(0, 30).map(e => { const d = disp(e.disp), a = agente(e.ag); return `<li><span class="hc-d"><b>${fechaHora(e.t)}</b><small>${e.canal === 'chat' ? 'Chat' : 'Llamada'}${e.dur ? ' · ' + mmss(e.dur) : ''} · ${esc(primer(a.nombre))}</small></span>
    <span class="pill sm" style="--c:${d.color}">${esc(d.nombre)}</span>${e.rec ? `<button type="button" class="btn-icono" data-a="oirLlamada" data-id="${e.rec.id}" aria-label="Escuchar la grabación" title="Escuchar">${ic('play')}</button>` : ''}
    ${e.rec && e.rec.resumen ? `<p class="hc-r">${ic('spark', 'mini')}${esc(e.rec.resumen.txt)}</p>` : ''}</li>`; }).join('')}</ol>`;
}
/* "IA" simulada: lee la transcripción y saca lo importante. En la versión real lo hace un modelo de IA con la grabación. */
function resumenIA(lineas, dId) {
  const d = disp(dId), cl = lineas.filter(l => l[0] === 'C').map(l => l[1]).join(' '), t = cl.toLowerCase(), p = [];
  if (/jueves|martes|me queda bien|puedo/.test(t)) p.push('Aceptó una cita');
  if (/ocupad|llámeme|después|en la tarde/.test(t)) p.push('Pidió que lo llamen en otro momento');
  if (/no me interesa|no, gracias|por ahora no/.test(t)) p.push('No mostró interés por ahora');
  if (/ya tenemos página/.test(t)) p.push('Ya tiene sitio web');
  if (/whatsapp|mándem/.test(t)) p.push('Pidió la información por WhatsApp');
  if (/no está|no se encuentra/.test(t)) p.push('El encargado no estaba');
  if (/recomendación/.test(t)) p.push('Hoy consigue clientes por recomendación');
  if (!cl) p.push('Se dejó un mensaje de voz');
  const paso = d.cuenta === 'cita' ? 'Confirmar la cita un día antes' : d.volver ? 'Volver a llamar en la fecha acordada' : d.cuenta === 'contacto' ? 'Enviar información y dar seguimiento' : 'Intentar otro día a otra hora';
  return { txt: `${d.nombre}. ${p.length ? p.join('. ') + '. ' : ''}Siguiente paso: ${paso.toLowerCase()}.`, t: Date.now() };
}
const textoBuzon = (c, a) => (S.vista.buzon || BUZON_BASE).replace(/\{cliente\}/g, primer(c.contacto) || 'buenas').replace(/\{agente\}/g, primer(a.nombre)).replace(/\{empresa\}/g, S.empresa).replace(/\{negocio\}/g, c.negocio);
const idBuzon = () => (S.disposiciones.find(d => d.id === 'buzon') || S.disposiciones.find(d => /buz[oó]n/i.test(d.nombre)) || S.disposiciones.find(d => d.cuenta === 'nada') || S.disposiciones[0]).id;
/* ranking del día: más citas primero, luego más llamadas y chats */
function ranking(evs) {
  return S.agentes.filter(a => a.activo).map(a => ({ a, c: contar(evs.filter(e => e.ag === a.id)) })).sort((x, y) => (y.c.citas - x.c.citas) || (y.c.total - x.c.total));
}
function rankingHTML(evs) {
  const r = ranking(evs);
  if (!r.length) return '<p class="vacio-chico">Todavía no hay agentes activos.</p>';
  return `<ol class="rank-l">${r.map(({ a, c }, i) => `<li class="${i < 3 && c.total ? 'top' : ''}"><span class="rk">${i + 1}</span><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span><b>${esc(a.nombre)}</b><span class="rk-n"><b>${c.citas}</b> ${c.citas === 1 ? 'cita' : 'citas'}</span><span class="rk-t">${c.total} en total</span></li>`).join('')}</ol>`;
}
/* reglas automáticas: cuando un agente marca un resultado */
const ACCIONES = { avisar: 'Avisarme', recordar: 'Volver a llamar después de', whatsapp: 'Mandarle un WhatsApp al cliente' };
function aplicarReglas(c, d, a) {
  const hechas = [];
  S.reglas.filter(r => r.disp === d.id).forEach(r => {
    if (r.acc === 'avisar') { S.avisos.unshift({ id: uid(), t: Date.now(), txt: `${primer(a.nombre)} marcó "${d.nombre}" con ${c.negocio}`, leido: false }); hechas.push('aviso al manager'); }
    if (r.acc === 'recordar') { const t = Date.now() + Math.max(1, r.dias || 1) * 864e5; c.volver = { t, auto: true }; hechas.push(`volver a llamar el ${fechaL(t)}`); }
    if (r.acc === 'whatsapp' && !waOk(c)) { hechas.push('WhatsApp no enviado: el cliente no ha aceptado mensajes'); }
    else if (r.acc === 'whatsapp') { S.avisos.unshift({ id: uid(), t: Date.now(), txt: `WhatsApp automático a ${c.negocio} (${c.tel}) · simulado`, leido: true }); hechas.push('WhatsApp al cliente (simulado)'); }
  });
  if (S.avisos.length > 200) S.avisos.length = 200;
  return hechas;
}
const sinLeer = () => S.avisos.filter(x => !x.leido).length;
/* cambio de estado: se anota en el registro del día para el tracker de horas */
function ponerEstado(a, id) {
  if (!a || a.estado === id) return;
  a.estado = id; a.desde = Date.now(); a.act = a.desde;
  const r = S.registro[a.id] || (S.registro[a.id] = []); r.push({ e: id, t: a.desde }); if (r.length > 500) r.splice(0, 100);
}
function esPagado(e) { return e.tipo !== 'off' && e.pagado !== false; }
/* suma el tiempo de un registro; no cuenta el desconectado antes de empezar ni después de terminar */
/* suma el tiempo de un registro. Con turno activo, lo que cae fuera del turno (más la tolerancia) no se paga,
   salvo que el manager apruebe horas extra ese día. Un tramo marcado "no pagar" tampoco se paga. */
function calcSeg(r, now, est = estado, o = {}) {
  const por = {}; let pag = 0, lunch = 0, off = 0, fuera = 0, quitado = 0, extra = 0;
  const i0 = r.findIndex(x => est(x.e).tipo !== 'off'); if (i0 < 0) return { por, pag: 0, lunch: 0, off: 0, fuera: 0, quitado: 0, extra: 0, nop: 0, ini: 0 };
  let i1 = r.length - 1; while (i1 > i0 && est(r[i1].e).tipo === 'off') i1--;
  const R = o.reglas;
  for (let i = i0; i <= i1; i++) {
    const x = r[i], fin = i + 1 < r.length ? r[i + 1].t : now, d = Math.max(0, fin - x.t), e = est(x.e); por[x.e] = (por[x.e] || 0) + d;
    if (!esPagado(e)) { if (e.tipo === 'off') off += d; else lunch += d; continue; }
    if (x.noPagar) { quitado += d; continue; }
    if (R && R.turnoOn && o.a) {
      const dentro = dentroDe(o.a, x.t, fin, R, o.turnos);
      const ext = ((o.extras || {})[o.a.id] || {})[claveDia(x.t)];
      /* modo "pagar": lo de fuera del turno se paga como hora extra; modo "aprobar": solo si el manager lo aprueba */
      if (ext === 'ok' || (o.modo !== 'aprobar')) { pag += d; extra += d - dentro; } else { pag += dentro; fuera += d - dentro; }
    } else pag += d;
  }
  return { por, pag, lunch, off, fuera, quitado, extra, nop: lunch + off + fuera + quitado, ini: r[i0].t };
}
/* ---------- reglas de pago ---------- */
const horaTxt = x => { const m = aMin(x); return hora(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60), 'UTC'); };
/* ---------- turnos: cada agente tiene un turno guardado (Mañana, Tarde…) o uno propio, con horario por día ---------- */
function turnosBase() {
  return [
    { id: 'general', nombre: 'General', dias: { ...diasDe([1, 2, 3, 4, 5], '08:00', '17:00'), 6: { ini: '08:00', fin: '12:00' } } },
    { id: 'manana', nombre: 'Mañana', dias: diasDe([1, 2, 3, 4, 5, 6], '06:00', '14:00') },
    { id: 'tarde', nombre: 'Tarde', dias: diasDe([1, 2, 3, 4, 5, 6], '14:00', '22:00') },
    { id: 'noche', nombre: 'Noche', dias: diasDe([1, 2, 3, 4, 5], '22:00', '06:00') }
  ];
}
/* el turno que le toca al agente: el suyo propio, el guardado que tiene asignado o el de la empresa (el primero) */
function turnoAg(a, turnos = S.turnos) {
  if (a && a.turnoPropio) return { id: 'propio', nombre: 'Personalizado', dias: a.turnoPropio };
  return (turnos || []).find(x => a && x.id === a.turnoId) || (turnos || [])[0] || { id: 'general', nombre: 'General', dias: {} };
}
/* ventanas de trabajo de ayer y de hoy (un turno de noche que empezó ayer sigue hoy en la madrugada) */
function ventanas(a, t, turnos) {
  const tu = turnoAg(a, turnos), out = [];
  [-1, 0].forEach(k => { const d0 = dia0(t, k), p = zp(d0 + 3600e3), h = tu.dias[p.dow]; if (!h || !h.ini || !h.fin) return;
    const ini = zt(p.y, p.m, p.d, ...h.ini.split(':').map(Number)); let fin = zt(p.y, p.m, p.d, ...h.fin.split(':').map(Number)); if (fin <= ini) fin = zt(p.y, p.m, p.d + 1, ...h.fin.split(':').map(Number));
    out.push({ ini, fin, txtIni: h.ini, txtFin: h.fin, hoy: k === 0, nombre: tu.nombre }); });
  return out;
}
/* el turno que importa ahora: el que está corriendo, si no el de hoy, si no el de anoche; null = día libre */
function turnoDe(a, t, R, turnos) {
  const ws = ventanas(a, t, turnos);
  return ws.find(w => t >= w.ini && t < w.fin) || ws.find(w => w.hoy) || ws.find(w => t >= w.fin && t - w.fin < 12 * 3600e3) || null;
}
/* cuánto de un tramo cae dentro del turno (con tolerancia antes y después) */
function dentroDe(a, s, e, R, turnos) {
  const tol = (R.tol || 0) * 60e3, ws = ventanas(a, s, turnos).concat(ventanas(a, e, turnos)).map(w => [w.ini - tol, w.fin + tol]).sort((x, y) => x[0] - y[0]);
  const m = []; ws.forEach(w => { const u = m[m.length - 1]; if (u && w[0] <= u[1]) u[1] = Math.max(u[1], w[1]); else m.push([...w]); });
  return m.reduce((sum, [i, f]) => sum + Math.max(0, Math.min(e, f) - Math.max(s, i)), 0);
}
const rangoTxt = h => `${horaTxt(h.ini)} a ${horaTxt(h.fin)}${aMin(h.fin) <= aMin(h.ini) ? ' (del día siguiente)' : ''}`;
/* "Lun a Vie 8:00 a. m. a 5:00 p. m. · Sáb 8:00 a. m. a 12:00 p. m." */
function resumenTurno(dias) {
  const g = []; ORDEN_D.forEach(d => { const h = dias[d], k = h ? h.ini + '-' + h.fin : ''; const u = g[g.length - 1];
    if (u && u.k === k && u.fin === ORDEN_D[ORDEN_D.indexOf(d) - 1]) { u.fin = d; } else g.push({ k, ini: d, fin: d, h }); });
  const txt = g.filter(x => x.k).map(x => `${DIAS_C[x.ini]}${x.fin !== x.ini ? ' a ' + DIAS_C[x.fin] : ''} ${rangoTxt(x.h)}`);
  return txt.length ? txt.join(' · ') : 'Sin días de trabajo';
}
function turnoHoyTxt(a, t = Date.now()) { const w = turnoDe(a, t); return w ? `${hora(w.ini)} a ${hora(w.fin)}` : 'hoy libre'; }
const extraDe = (a, t) => ((S.extras || {})[a.id] || {})[claveDia(new Date(t))];
const idOff = () => (S.estados.find(e => e.tipo === 'off') || S.estados[S.estados.length - 1]).id;
const MOTIVOS = { inactivo: 'Sin actividad', conexion: 'Sin conexión', turno: 'Fin de turno', ajuste: 'Corregido por el manager' };
/* cambia el estado con una hora que puede ser anterior a ahora (por ejemplo, la última vez que hubo actividad) */
function ponerEstadoEn(a, id, t, motivo) {
  const r = S.registro[a.id] || (S.registro[a.id] = []), ult = r.length ? r[r.length - 1].t : 0;
  t = Math.max(t, ult); a.estado = id; a.desde = t; r.push({ e: id, t, motivo });
}
/* desconecta a un agente porque se le olvidó, y deja aviso al manager */
function cortar(a, t, motivo) {
  if (!a || estado(a.estado).tipo === 'off') return;
  ponerEstadoEn(a, idOff(), t, motivo);
  S.avisos.unshift({ id: uid(), t: Date.now(), txt: `${primer(a.nombre)} quedó desconectado: ${MOTIVOS[motivo].toLowerCase()} desde las ${hora(t)}. Ese tiempo no se paga.`, leido: false });
  guardar();
}
const pagoDe = (pag, extra, tarifa) => Math.round((pag + (extra || 0) * (lg().recargo || 0) / 100) / 3600e3 * tarifa * 100) / 100;
const tarifaDe = a => a.tarifa != null ? a.tarifa : S.pago.tarifa;
function horasDe(a, now = Date.now()) {
  const r = calcSeg(S.registro[a.id] || [], now, estado, { a, reglas: rp(), extras: S.extras, turnos: S.turnos, modo: lg().fuera }), tarifa = tarifaDe(a);
  return { ...r, ini: r.ini || now, tarifa, pago: pagoDe(r.pag, r.extra, tarifa) };
}
const RANGOS_H = [['hoy', 'Hoy', 1], ['semana', 'Semanal', 7], ['quincena', 'Bisemanal', 14], ['mes', 'Mensual', 30], ['anio', 'Anual', 365]];
/* días anteriores: en la cuenta propia salen del historial guardado; en el demo son de ejemplo */
function histDia(a, f) {
  if (!ses.demo) { const h = (S.historial || {})[claveDia(f)]; return h && h[a.id] || null; }
  const dw = zp(+f).dow; if (dw === 0 || dw === 6) return null;
  const R = VMIA.rng(VMIA.hash(a.id + claveDia(f))); if (R() < 0.07) return null;
  return { pag: Math.round((7 + R() * 1.4) * 3600e3), lunch: Math.round((60 + R() * 15) * 60e3), off: R() < 0.35 ? Math.round((5 + R() * 25) * 60e3) : 0 };
}
const cacheH = {};
function pasadoDe(a, dias) {
  const k = [a.id, dias, claveDia(Date.now()), ses.demo ? 'd' : Object.keys(S.historial || {}).length].join('|');
  if (cacheH[k]) return cacheH[k];
  const o = { pag: 0, lunch: 0, off: 0, fuera: 0, dias: 0, lista: [] };
  for (let i = 1; i < dias; i++) { const f = new Date(dia0(Date.now(), -i) + 12 * 3600e3); const h = histDia(a, f); if (!h) continue; o.pag += h.pag; o.extra = (o.extra || 0) + (h.extra || 0); o.lunch += h.lunch; o.off += h.off; o.fuera += h.fuera || 0; o.dias++; o.lista.push({ f, pag: h.pag, nop: h.lunch + h.off + (h.fuera || 0) }); }
  return (cacheH[k] = o);
}
function horasRango(a, dias, now = Date.now()) {
  const h = horasDe(a, now); if (dias <= 1) return { ...h, dias: h.pag ? 1 : 0, lista: h.pag ? [{ f: new Date(now), pag: h.pag, nop: h.nop }] : [] };
  const p = pasadoDe(a, dias), pag = h.pag + p.pag, lunch = h.lunch + p.lunch, off = h.off + p.off, fuera = h.fuera + h.quitado + p.fuera;
  return { ...h, pag, lunch, off, fuera, quitado: 0, nop: lunch + off + fuera, dias: p.dias + (h.pag ? 1 : 0), lista: (h.pag ? [{ f: new Date(now), pag: h.pag, nop: h.nop }] : []).concat(p.lista), pago: pagoDe(pag, (h.extra || 0) + (p.extra || 0), h.tarifa) };
}
const diasRango = () => (RANGOS_H.find(r => r[0] === (ses.rangoH || 'hoy')) || RANGOS_H[0])[2];
const hm = ms => { const m = Math.floor(ms / 60e3), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
const dinero = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- estadísticas ---------- */
function contar(evs) {
  const r = { total: evs.length, llamadas: 0, chats: 0, citas: 0, buzon: 0, nocontesto: 0, por: {} };
  evs.forEach(e => { e.canal === 'chat' ? r.chats++ : r.llamadas++; r.por[e.disp] = (r.por[e.disp] || 0) + 1; if (disp(e.disp).cuenta === 'cita') r.citas++; if (e.disp === 'buzon') r.buzon++; if (e.disp === 'nocontesto') r.nocontesto++; });
  r.conv = r.total ? Math.round(r.citas / r.total * 1000) / 10 : 0;
  return r;
}
const cachePas = {};
function diaPasado(n) {
  const f = new Date(); f.setDate(f.getDate() - n);
  const k = f.toDateString() + S.agentes.length;
  if (cachePas[k]) return cachePas[k];
  const a = new Date(f); a.setHours(8, 0, 0, 0); const b = new Date(f); b.setHours(17, 30, 0, 0);
  return (cachePas[k] = generarEventos(VMIA.rng(VMIA.hash(k)), a.getTime(), b.getTime(), [30, 60], S));
}
function eventos(rango, ag) {
  let evs = S.actividad;
  if (!ses.demo) { const h = dia0(), d = 86400e3;
    evs = S.actividad.filter(e => rango === 'ayer' ? e.t >= h - d && e.t < h : rango === '7d' ? e.t >= h - 6 * d : e.t >= h);
    return ag ? evs.filter(e => e.ag === ag) : evs; }
  if (rango === 'ayer') evs = diaPasado(1);
  else if (rango === '7d') { evs = S.actividad.slice(); for (let i = 1; i < 7; i++) evs = evs.concat(diaPasado(i)); }
  return ag ? evs.filter(e => e.ag === ag) : evs;
}

/* ---------- avisos y ventanas ---------- */
function aviso(txt, deshacer) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(txt)}</span>${deshacer ? '<button type="button">Deshacer</button>' : ''}`;
  if (deshacer) t.querySelector('button').onclick = () => { deshacer(); t.remove(); };
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('sale'), deshacer ? 5200 : 3200);
  setTimeout(() => t.remove(), deshacer ? 5500 : 3500);
}
let focoPrevio = null;
function modal(html, cls = '') {
  const c = $('#capa');
  if (!c.classList.contains('abierta')) focoPrevio = document.activeElement;
  c.classList.remove('saliendo');
  c.innerHTML = `<div class="fondo" data-a="cerrar"></div><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  c.classList.add('abierta'); document.body.classList.add('sin-scroll');
  requestAnimationFrame(() => { const f = $('.modal [autofocus]', c) || $('.modal input:not([type=checkbox]),.modal select,.modal textarea', c) || $('.modal button', c); f && f.focus({ preventScroll: true }); });
}
function cerrar() {
  const c = $('#capa'); if (!c.classList.contains('abierta')) return;
  detenerAudio(); c.classList.add('saliendo');
  setTimeout(() => { c.classList.remove('abierta', 'saliendo'); c.innerHTML = ''; document.body.classList.remove('sin-scroll'); focoPrevio && focoPrevio.focus && focoPrevio.focus({ preventScroll: true }); }, 190);
}
const cabModal = (titulo, sup = '', extra = '') => `<div class="m-cab"><div>${sup ? `<p class="sup">${sup}</p>` : ''}<h2>${titulo}</h2>${extra}</div><button type="button" class="btn-icono" data-a="cerrar" aria-label="Cerrar">${ic('x')}</button></div>`;
const libre = fn => fn(); /* funciones incluidas en el plan gratis */
function premium(motivo, fn) { if (pagado()) { fn && fn(); return true; } abrirPlanes(motivo); return false; }
function pro(motivo, fn) { if (conPro()) { fn && fn(); return true; } abrirPlanes(motivo); return false; }

/* ---------- planes y pago simulado ---------- */
function modalRegistro() {
  modal(`${cabModal('Empieza tu prueba gratis', 'Entrar como manager', `<p class="sub">${DIAS_PRUEBA} días con todo lo de Pro, hasta ${LIM_PRUEBA} agentes. No pedimos tarjeta.</p>`)}
  <form class="form" data-f="registro" novalidate>
    <div class="dos"><label>Tu nombre<input name="nombre" autocomplete="name" maxlength="60"></label><label>Nombre de tu empresa<input name="empresa" autocomplete="organization" maxlength="60"></label></div>
    <div class="dos"><label>Correo<input name="correo" type="email" autocomplete="email" maxlength="120"></label><label>País de tu empresa<select name="pais">${Object.entries(PAISES).filter(([, v]) => !v.sinPago).map(([k, v]) => `<option value="${k}" ${k === 'HN' ? 'selected' : ''}>${esc(v.n)}</option>`).join('')}</select></label></div>
    <label>Contraseña (mínimo 8)<input name="clave" type="password" autocomplete="new-password"></label>
    <label class="check"><input type="checkbox" name="acepto"><span>Acepto los ${legales()}</span></label>
    <p class="simulado">${ic('lock')}<span>Demo: la contraseña no se guarda. En la versión real se guarda cifrada.</span></p>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">Crear cuenta</button></div></form>`);
}
function modalLogin(correo) {
  modal(`${cabModal('Entra a tu cuenta', 'Manager')}
  <form class="form" data-f="login" novalidate>
    <label>Correo<input name="correo" type="email" autocomplete="email" value="${esc(correo || '')}"></label>
    <label>Contraseña<input name="clave" type="password" autocomplete="current-password" autofocus></label>
    <p class="nota"><button type="button" class="enlace" data-a="olvide">¿Olvidaste tu contraseña?</button></p>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">Entrar</button></div></form>`);
}
function modalLegal(k) {
  const [t, secs] = LEGAL[k];
  modal(`${cabModal(t, 'V&M Mode')}<p class="motivo">${ic('lock')}Borrador de ejemplo para el demo. Antes de lanzar, revísalo con un abogado.</p>
  <div class="legal">${secs.map(([h, x], i) => `<h3>${i + 1}. ${h}</h3><p>${x}</p>`).join('')}</div>
  <div class="m-pie"><button type="button" class="btn" data-a="cerrar">Entendido</button></div>`, 'ancho');
}
function abrirPlanes(motivo) {
  const act = S.plan && S.plan.id, c = cicloAct();
  modal(`${cabModal('Paga solo por los agentes que usas', 'Planes V&amp;M Mode', motivo ? `<p class="motivo">${ic('lock')}${esc(motivo)}</p>` : `<p class="sub">Precio por agente al mes, mínimo ${MIN_AG} agentes. Cambia de plan o de cantidad cuando quieras.</p>`)}
  <div class="ciclo-w"><div class="segmento" role="radiogroup" aria-label="Forma de pago">${[['mensual', 'Mensual'], ['anual', 'Anual']].map(([v, t]) => `<button type="button" role="radio" aria-checked="${c === v}" class="${c === v ? 'on' : ''}" data-a="ciclo" data-v="${v}">${t}${v === 'anual' ? ' <span class="gratis2">2 meses gratis</span>' : ''}</button>`).join('')}</div></div>
  <div class="planes dos-p">${PLANES.map(p => `<button type="button" class="plan ${p.top ? 'top' : ''} ${act === p.id ? 'actual' : ''}" data-a="elegirPlan" data-id="${p.id}">
    ${p.top ? '<span class="cinta">Más completo</span>' : ''}<span class="pl-n">${p.nombre}</span>
    <span class="pl-p"><b>$${porAgMes(p, c).toFixed(2).replace('.00', '')}</b> /agente al mes</span>${c === 'anual' ? `<span class="pl-anual">$${p.precio * 10} por agente al año · 2 meses gratis</span>` : `<span class="pl-anual">o $${(p.precio * 10 / 12).toFixed(2)} pagando el año</span>`}<span class="pl-a">${p.txt}</span>
    <ul>${p.incl.map(x => `<li>${x}</li>`).join('')}</ul>
    <span class="pl-min">Desde $${monto(p, c, MIN_AG)} ${c === 'anual' ? 'al año' : 'al mes'} con ${MIN_AG} agentes</span>
    <span class="btn chico ${p.top ? '' : 'sec'}">${act === p.id ? 'Tu plan actual' : 'Elegir ' + p.nombre}</span></button>`).join('')}</div>
  <div class="planes-extra"><div class="pe-gratis"><b>Prueba gratis · ${DIAS_PRUEBA} días</b><span>Todo lo de Pro, hasta ${LIM_PRUEBA} agentes. No pedimos tarjeta.</span>${enPrueba() ? `<span class="pill-act">Te quedan ${diasPrueba()} ${diasPrueba() === 1 ? 'día' : 'días'}</span>` : pruebaTerminada() ? '<span class="pill-act">Tu prueba terminó</span>' : ''}</div>
    <div class="pe-ext"><b>Extras</b><span>Prospectos de IA: <b>$${EXTRA_IA.precio}</b> por cada ${fmt(EXTRA_IA.cant)}</span><span>Resúmenes con IA: <b>$${EXTRA_RES.precio}</b> por cada ${EXTRA_RES.cant}</span><span>Puente para Tigo, Claro u otra compañía SIP: <b>$${PUENTE}</b> por agente al mes</span><span>Conectar tu propio Twilio, Telnyx o Plivo: <b>gratis</b> (los minutos se los pagas a ellos)</span></div></div>
  <p class="pie-planes"><b>Precio de fundador:</b> los primeros 10 clientes pagan 30% menos durante 12 meses con el código ${FUNDADOR.codigo}. Precios en dólares (USD). Demo: el pago es simulado y no cobra nada.</p>`, 'planes-m');
}
function pasoPago(id) {
  const p = PLANES.find(x => x.id === id), n = S.negocio || {}, c = cicloAct();
  const sel = (name, ops, v) => `<select name="${name}">${ops.map(o => `<option ${v === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const eq0 = Math.max(S.agentes.filter(a => a.activo).length, n.equipo || 0, MIN_AG);
  $('#capa .modal').innerHTML = `${cabModal('Cuéntanos de tu negocio', 'Paso 2 de 2 · Plan ' + p.nombre, '<p class="sub">Con esto la IA busca los clientes correctos para ti desde el primer día.</p>')}
  <form class="form" data-f="pagar" data-id="${p.id}" data-ciclo="${c}" novalidate>
    <div class="resumen-pago"><div><b>${p.nombre} · ${c === 'anual' ? 'anual' : 'mensual'}</b><p class="nota" id="pagoDet"></p></div><b id="pagoTot"></b></div>
    <div class="dos"><label>Nombre de tu empresa<input name="empresa" required maxlength="60" value="${esc(S.empresa)}" autocomplete="organization"></label>
      <label>¿A qué se dedica tu negocio?<input name="rubro" required maxlength="80" placeholder="Ej.: techos, seguros, páginas web" value="${esc(n.rubro || '')}"></label></div>
    <label>¿Qué tipo de clientes necesitas?<textarea name="clientes" rows="3" required maxlength="300" placeholder="Ej.: dueños de casa en Texas con techos de más de 15 años">${esc(n.clientes || '')}</textarea></label>
    <div class="dos"><label>¿Dónde están tus clientes?${sel('pais', L.PAISES.map(x => x[0]), n.pais || 'Honduras')}</label>
      <label>Tu equipo atiende por${sel('canal', ['Llamadas', 'Chats', 'Llamadas y chats'], n.canal || 'Llamadas y chats')}</label></div>
    <div class="dos"><label>¿Cuántos agentes tienes hoy?<input name="equipo" type="number" min="1" max="5000" value="${eq0}"></label>
      <label>Tu meta principal${sel('meta', ['Agendar más citas', 'Vender por teléfono', 'Atender a mis clientes', 'Cobrar cuentas'], n.meta)}</label></div>
    <label>Código de descuento (opcional)<input name="codigo" maxlength="20" placeholder="Ej.: ${FUNDADOR.codigo}" autocomplete="off" spellcheck="false"></label>
    <p class="simulado">${ic('lock')}<span>Pago simulado: es un demo, no se cobra nada y no se piden datos de tarjeta.</span></p>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="planes">Volver</button><button class="btn" type="submit" id="pagoBtn">Activar plan</button></div>
  </form>`;
  const f = $('#capa form'), calc = () => {
    const nAg = Math.max(1, parseInt(f.elements.equipo.value, 10) || 1), desc = f.elements.codigo.value.trim().toUpperCase() === FUNDADOR.codigo ? FUNDADOR.desc : 0;
    const tot = monto(p, c, nAg, desc), cob = Math.max(MIN_AG, nAg);
    $('#pagoTot').textContent = `$${tot.toFixed(2)}`;
    $('#pagoDet').innerHTML = `${cob} agentes × $${porAgMes(p, c, desc).toFixed(2)} al mes${c === 'anual' ? ' · se cobra el año completo' : ' · se renueva cada mes'}${nAg < MIN_AG ? ` · mínimo ${MIN_AG} agentes` : ''}${desc ? ' · <b>30% de fundador por 12 meses</b>' : ''}`;
    $('#pagoBtn').textContent = `Activar plan · $${tot.toFixed(2)}${c === 'anual' ? '/año' : '/mes'}`;
  };
  f.addEventListener('input', calc); calc();
  $('#capa input[name=empresa]').focus();
}
function fiesta(p) {
  const cols = ['#B89B7E', '#ECE8E3', '#4F9D7A', '#D9C2A7', '#FFFFFF', '#C9AE91'];
  const lento = (navigator.hardwareConcurrency || 8) <= 4 || innerWidth < 700;
  const conf = Array.from({ length: lento ? 40 : 72 }, (_, i) => { const ang = Math.random() * Math.PI * 2, dist = 160 + Math.random() * 460;
    return `<i style="--x:${(Math.cos(ang) * dist).toFixed(0)}px;--y:${(Math.sin(ang) * dist - 140).toFixed(0)}px;--r:${(Math.random() * 900 - 450).toFixed(0)}deg;--c:${cols[i % cols.length]};--dl:${(0.45 + Math.random() * 0.3).toFixed(2)}s;--w:${(6 + Math.random() * 7).toFixed(1)}px"></i>`; }).join('');
  const d = document.createElement('div');
  d.className = 'fiesta'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Plan activado');
  d.innerHTML = `<div class="f-luz"></div><div class="f-anillo"></div><div class="f-anillo a2"></div><div class="f-conf">${conf}</div>
  <div class="f-cont"><div class="f-sello"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.corona}</svg><b>${p.id === 'pro' ? 'PRO' : 'V&amp;M'}</b></div>
    <p class="sup">Plan ${p.nombre} activo · ${esc(S.empresa)}</p>
    <h1>Tu equipo ya trabaja<br><em>en modo productivo</em></h1>
    <p class="f-sub">${p.txt}. Agrega todos los agentes que necesites: pagas solo por los activos.</p>
    <ul class="f-lista">${p.incl.slice(0, 4).map(x => `<li>${x}</li>`).join('')}</ul>
    <button type="button" class="btn grande arena" data-a="finFiesta">Entrar a mi CRM</button></div>`;
  document.body.append(d);
  setTimeout(() => { const b = d.querySelector('button'); b && b.focus({ preventScroll: true }); }, 1400);
}
/* ---------- navegación ---------- */
const NAV_M = [
  { v: 'panel', t: 'Panel en vivo', c: 'Panel', i: 'grid' }, { v: 'agentes', t: 'Agentes', c: 'Agentes', i: 'users' },
  { v: 'horas', t: 'Horas y pagos', c: 'Horas', i: 'reloj' }, { v: 'clientes', t: 'Clientes', c: 'Clientes', i: 'list' }, { v: 'conversaciones', t: 'Llamadas y chats', c: 'Escuchar', i: 'headset' },
  { v: 'ia', t: 'IA y scripts', c: 'IA', i: 'spark', pro: 1 }, { v: 'personalizar', t: 'Personalizar', c: 'Ajustes', i: 'sliders', pro: 1 }
];
function navAgente() {
  const a = yo(); const n = [{ v: 'midia', t: 'Mi día', c: 'Mi día', i: 'sol' }, { v: 'milista', t: 'Mi lista', c: 'Mi lista', i: 'phone' }];
  if (a && a.permisos.chats) n.push({ v: 'chats', t: 'Chats', c: 'Chats', i: 'chat' });
  if (a && a.permisos.grabaciones) n.push({ v: 'misllamadas', t: 'Mis grabaciones', c: 'Grabaciones', i: 'headset' });
  return n;
}
const logo = () => '<span class="logo"><b>V<em>&amp;</em>M</b><span>Mode</span></span>';
function insignia() {
  const p = plan();
  return p ? (p.id === 'pro' ? `<button type="button" class="insignia pro" data-a="planes">${ic('corona')}<span>PRO</span></button>` : `<button type="button" class="insignia ok" data-a="planes"><i></i><span>Esencial</span></button>`)
    : `<button type="button" class="insignia" data-a="planes"><i></i><span>${ses.demo ? 'Demo' : enPrueba() ? `Prueba · ${diasPrueba()} d` : 'Prueba terminada'}</span><span class="txt-largo">· Ver planes</span></button>`;
}
function tplanHTML() {
  const p = plan();
  if (p) return `<b>Plan ${p.nombre}${S.plan.ciclo === 'anual' ? ' anual' : ''}</b>${agCobro()} agentes · ${precioPlan(p, S.plan.ciclo).split(' (')[0]}`;
  if (ses.demo) return `<b>Demo · datos de ejemplo</b><div class="tplan-b"><button type="button" class="btn arena chico" data-a="planes">Planes</button><button type="button" class="btn sec chico" data-a="salirDemo">Salir</button></div>`;
  if (enPrueba()) return `<b>Prueba gratis · ${diasPrueba()} ${diasPrueba() === 1 ? 'día' : 'días'}</b>${S.agentes.length}/${LIM_PRUEBA} agentes<div class="tplan-b"><button type="button" class="btn arena chico" data-a="planes">Elegir plan</button><button type="button" class="btn sec chico" data-a="verDemo">Demo</button></div>`;
  return `<b>Tu prueba terminó</b>Elige un plan para seguir<div class="tplan-b"><button type="button" class="btn arena chico" data-a="planes">Ver planes</button></div>`;
}
function vShell(navs) {
  const p = plan();
  const opc = `<option value="m" ${ses.rol === 'manager' ? 'selected' : ''}>Manager</option>` + S.agentes.filter(a => a.activo).map(a => `<option value="${a.id}" ${ses.rol === 'agente' && ses.yo === a.id ? 'selected' : ''}>Agente: ${esc(a.nombre)}</option>`).join('');
  return `<div class="shell">
  <aside class="lado"><div class="marca">${logo()}</div>
    <nav class="nav" aria-label="Secciones">${navs.map(n => `<button type="button" class="nav-i" data-a="ir" data-v="${n.v}">${ic(n.i)}<span>${n.t}</span>${esPro(n.v) ? '<span class="chip-pro">PRO</span>' : ''}</button>`).join('')}</nav>
    <div class="lado-pie">${ses.rol === 'manager' ? `<div class="tplan">${tplanHTML()}</div>` : ''}
    <p class="firma">Hecho por <b>V&amp;M Projects</b><br>Lleva las metas de tu negocio a la web</p></div>
  </aside>
  <header class="arriba"><div class="marca-movil">${logo()}</div>
    <div class="arriba-d">${instalarEv ? `<button type="button" class="btn sec chico" data-a="instalar">${ic('bajar')} Instalar app</button>` : ''}${ses.rol === 'manager' ? `<button type="button" class="btn-icono campana" data-a="avisos" aria-label="Avisos" title="Avisos">${ic('campana')}${sinLeer() ? `<span class="cnt">${sinLeer()}</span>` : ''}</button>` : ''}<button type="button" class="btn-lang" data-a="idioma" aria-label="${VMI18N.lang === 'en' ? 'Cambiar a español' : 'Switch to English'}">${VMI18N.lang === 'en' ? 'ES' : 'EN'}</button>${insignia()}<label class="ver-como"><span>Ver como</span><select data-c="verComo" aria-label="Ver como">${opc}</select></label>
    <button type="button" class="btn-icono" data-a="salir" title="Salir" aria-label="Salir">${ic('salir')}</button></div></header>
  <main id="vista" class="vista"></main>
  <nav class="abajo" aria-label="Secciones">${navs.map(n => `<button type="button" data-a="ir" data-v="${n.v}">${ic(n.i)}<span>${n.c}</span></button>`).join('')}</nav>
  </div>`;
}
let instalarEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalarEv = e; if (ses.rol) render(); });
window.addEventListener('appinstalled', () => { instalarEv = null; aviso('V&M Mode quedó instalado'); if (ses.rol) render(); });
let entradaInt = 0;
function render() {
  detenerAudio(); clearInterval(entradaInt);
  if (S.plan && S.plan.cancelado && Date.now() > finPlan()) { S.plan = null; guardar(); }
  const app = $('#app');
  if (ses.rol === 'agente' && !(yo() && yo().activo)) { ses.rol = null; guardarSes(); }
  if (!ses.rol) { app.innerHTML = vEntrada(); iniciarEntrada(); return; }
  const navs = ses.rol === 'manager' ? NAV_M : navAgente();
  if (!navs.find(n => n.v === ses.vista)) ses.vista = navs[0].v;
  guardarSes();
  app.innerHTML = vShell(navs);
  pintarVista(true);
}
let animT = 0;
function pintarVista(anim) {
  const m = $('#vista'); if (!m) return;
  const bq = bloqueada(ses.vista);
  const tira = ses.demo ? `<div class="tira-demo"><span>${ic('spark', 'mini')} Estás viendo el <b>demo</b> con datos de ejemplo</span><button type="button" data-a="salirDemo">Salir del demo</button></div>` : '';
  const fin = pruebaTerminada() && !(ses.rol === 'manager' && ses.vista === 'personalizar');
  m.innerHTML = tira + (fin ? vFinPrueba() : bq ? vBloq(ses.vista) : VISTAS[ses.vista]());
  clearTimeout(animT);
  m.classList.toggle('anim', !!anim);
  if (anim) animT = setTimeout(() => m.classList.remove('anim'), 1500);
  $$('[data-a="ir"]').forEach(b => b.classList.toggle('on', b.dataset.v === ses.vista));
  !bq && !fin && DESPUES[ses.vista] && DESPUES[ses.vista]();
  tictac();
}
function ir(v) { ses.vista = v; guardarSes(); detenerAudio(); pintarVista(true); window.scrollTo(0, 0); }

/* ---------- entrada ---------- */
function vEntrada() {
  const ags = [['Andrea Mejía', '#B89B7E'], ['Carlos Rivera', '#6E8B74'], ['Daniela Flores', '#8E7BA6'], ['Luis Martínez', '#6F87A6'], ['Sofía Castro', '#B07B68']].map(([nombre, color]) => ({ nombre, color }));
  return `<div class="entrada">
  <div class="ent-izq"><div class="ent-top">${logo()}<button type="button" class="btn-lang" data-a="idioma" aria-label="${VMI18N.lang === 'en' ? 'Cambiar a español' : 'Switch to English'}">${VMI18N.lang === 'en' ? 'Español' : 'English'}</button></div>
    <p class="sup">CRM para equipos de llamadas y chats</p>
    <h1>Tu equipo de ventas, <em>en modo productivo.</em></h1>
    <p class="lead">Asigna contactos, mira en vivo qué hace cada agente, escucha sus llamadas y encuentra clientes nuevos con IA. Todo en un solo lugar.</p>
    <div class="ent-botones"><button type="button" class="btn grande" data-a="entrarM">${ic('grid')} Entrar como manager</button><button type="button" class="btn grande sec" data-a="elegirAgente">${ic('headset')} Entrar como agente</button></div>
    <div class="ent-demo"><button type="button" class="btn arena" data-a="verDemo">${ic('spark')} Ver demo</button><span>Mira con datos de ejemplo todo lo que hace el plan PRO.</span></div>
    <p><button type="button" class="enlace" data-a="planes">Prueba gratis ${DIAS_PRUEBA} días · desde $${PLANES[0].precio} por agente al mes</button></p>
    <p class="ent-nota">Tus datos se guardan solo en este navegador. · Hecho por V&amp;M Projects · ${legales()}</p>
  </div>
  <div class="ent-der" aria-hidden="true">
    <span class="flota f1">+1 cita completada</span><span class="flota f2">Andrea · 42 llamadas hoy</span>
    <div class="mock"><div class="mock-cab"><b>Panel en vivo</b><span class="pill vivo" style="--c:#4F9D7A"><i></i>En vivo</span></div>
      <div class="mock-k"><div><small>Llamadas</small><b id="mk1">186</b></div><div><small>Citas</small><b id="mk2">12</b></div><div><small>Chats</small><b id="mk3">41</b></div></div>
      ${ags.map((a, i) => { const e = estado(['llamadas', 'chats', 'break', 'llamadas', 'meeting'][i]); return `<div class="mock-f"><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span><span>${esc(a.nombre)}</span><span class="pill sm ${e.tipo === 'trabajo' ? 'vivo' : ''}" style="--c:${e.color}"><i></i>${esc(e.nombre)}</span></div>`; }).join('')}
    </div></div></div>`;
}
function iniciarEntrada() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  entradaInt = setInterval(() => {
    if (document.hidden) return;
    const pills = $$('.mock-f .pill'); if (!pills.length) return clearInterval(entradaInt);
    const p = pills[Math.floor(Math.random() * pills.length)];
    const e = S.estados[Math.floor(Math.random() * 5)];
    p.style.setProperty('--c', e.color); p.className = 'pill sm ' + (e.tipo === 'trabajo' ? 'vivo' : '');
    p.innerHTML = '<i></i>' + esc(e.nombre); void p.offsetWidth; p.classList.add('cambia');
    const k = $('#mk1'); if (k) k.textContent = +k.textContent + 1 + Math.floor(Math.random() * 2);
    if (Math.random() < 0.25) { const c = $('#mk2'); c && (c.textContent = +c.textContent + 1); }
  }, 1700);
}

/* ---------- PANEL EN VIVO ---------- */
const RANGOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7d', '7 días']];
function vPanel() {
  if (!ses.demo && !S.agentes.length) return vSinEquipo();
  const r = ses.rango || 'hoy', evs = eventos(r), c = contar(evs);
  return `<div class="cab"><div><p class="sup"><span class="punto-vivo"></span>En vivo · ${fechaLarga()}</p><h1>Panel del equipo</h1></div>
    <div class="cab-acc"><button type="button" class="btn sec" data-a="reporte">${ic('list')} Reporte del día</button><div class="segmento" role="group" aria-label="Periodo">${RANGOS.map(([v, t]) => `<button type="button" class="${r === v ? 'on' : ''}" data-a="rango" data-v="${v}" aria-pressed="${r === v}">${t}${v !== 'hoy' ? lk() : ''}</button>`).join('')}</div></div></div>
  <section class="kpis" id="kpis">${kpis(c)}</section>
  <div class="rej-panel">
    <section class="tarj"><div class="t-cab"><h2>Agentes ahora</h2><span class="nota" id="resEst">${resumenEstados()}</span></div><div class="ag-vivo" id="agVivo">${agVivo()}</div></section>
    <section class="tarj"><div class="t-cab"><h2>Actividad reciente</h2><span class="nota">Se actualiza sola</span></div><ul class="feed" id="feed">${S.actividad.slice(-12).reverse().map(e => feedItem(e)).join('')}</ul></section>
    <section class="tarj"><div class="t-cab"><h2>Ranking ${r === 'hoy' ? 'de hoy' : r === 'ayer' ? 'de ayer' : 'de 7 días'}</h2><span class="nota">Más citas primero</span></div><div id="ranking">${rankingHTML(evs)}</div></section>
    <section class="tarj"><div class="t-cab"><h2>Resultados</h2></div><div id="dona">${dona(c)}</div></section>
    <section class="tarj t-tabla"><div class="t-cab"><h2>Rendimiento por agente</h2><span class="nota">${r === 'hoy' ? 'Hoy' : r === 'ayer' ? 'Ayer' : 'Últimos 7 días'} · toca un agente para ver su detalle</span></div><div class="tabla-scroll" id="tablaAg">${tablaAgentes(evs)}</div></section>
    <section class="tarj t-tabla"><div class="t-cab"><h2>Llamadas y chats por hora</h2></div><div id="horas">${horas(evs)}</div></section>
  </div>`;
}
function kpis(c) {
  return [['Llamadas', c.llamadas, 'phone', ''], ['Chats', c.chats, 'chat', ''], ['Citas completadas', c.citas, 'check', 'ok'], ['Buzón de voz', c.buzon, 'voz', ''], ['Conversión a cita', c.conv, 'trend', '', '%']]
    .map(([t, n, i, cl, suf = '']) => `<div class="kpi ${cl}">${ic(i)}<span class="kpi-t">${t}</span><b data-n="${n}" data-suf="${suf}">${suf ? n.toFixed(1) : fmt(n)}${suf}</b></div>`).join('');
}
function resumenEstados() {
  const act = S.agentes.filter(a => a.activo);
  const t = act.filter(a => estado(a.estado).tipo === 'trabajo').length, p = act.filter(a => estado(a.estado).tipo === 'pausa').length;
  return `${t} trabajando · ${p} en pausa`;
}
function agVivo() {
  const hoy = S.actividad;
  return S.agentes.filter(a => a.activo).map(a => {
    const e = estado(a.estado), c = contar(hoy.filter(x => x.ag === a.id));
    return `<button type="button" class="agv ${e.tipo === 'off' ? 'off' : ''}" data-a="verAgente" data-id="${a.id}"><span class="av" style="--c:${a.color}">${ini(a.nombre)}</span>
      <span><b>${esc(a.nombre)}</b><small>${c.llamadas} llamadas · ${c.chats} chats · ${c.citas} ${c.citas === 1 ? "cita" : "citas"}</small></span>
      <time data-desde="${a.desde}">${mmss((Date.now() - a.desde) / 1000)}</time>
      <span class="pill ${e.tipo === 'trabajo' ? 'vivo' : ''}" style="--c:${e.color}"><i></i>${esc(e.nombre)}</span></button>`;
  }).join('') || '<p class="vacio-chico">No hay agentes activos.</p>';
}
function feedItem(e, nuevo) {
  const a = agente(e.ag), d = disp(e.disp);
  return `<li class="${nuevo ? 'nuevo' : ''}"><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span><p><b>${esc(primer(a.nombre))}</b> ${e.canal === 'chat' ? 'chateó con' : 'llamó a'} ${esc(e.neg)} <span class="pill sm" style="--c:${d.color}">${esc(d.nombre)}</span></p><time>${hora(e.t)}</time></li>`;
}
function tablaAgentes(evs) {
  const filas = S.agentes.map(a => ({ a, c: contar(evs.filter(e => e.ag === a.id)) }));
  const max = Math.max(1, ...filas.map(f => f.c.total));
  return `<table class="tabla"><thead><tr><th>Agente</th><th>Llamadas</th><th>Chats</th><th>Citas</th><th>Buzón</th><th>No contestó</th><th>Conversión</th><th>Volumen</th></tr></thead><tbody>
  ${filas.map(({ a, c }) => `<tr><td><button type="button" class="quien" data-a="verAgente" data-id="${a.id}"><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span>${esc(a.nombre)}</button></td>
    <td class="num">${c.llamadas}</td><td class="num">${c.chats}</td><td class="num" style="color:#3E8566">${c.citas}</td><td class="num">${c.buzon}</td><td class="num">${c.nocontesto}</td><td class="num">${c.conv.toFixed(1)}%</td>
    <td><div class="barra" title="${c.total} en total"><i style="transform:scaleX(${(c.total / max).toFixed(3)})"></i></div></td></tr>`).join('')}</tbody></table>`;
}
function dona(c) {
  const tot = Math.max(1, c.total); let acc = 0;
  const seg = S.disposiciones.filter(d => c.por[d.id]).map(d => { const p = c.por[d.id] / tot * 100; const s = `<circle r="15.915" cx="18" cy="18" stroke="${d.color}" stroke-dasharray="${p.toFixed(2)} ${(100 - p).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"/>`; acc += p; return s; }).join('');
  return `<div class="dona-w"><svg class="dona" viewBox="0 0 36 36" role="img" aria-label="Reparto de resultados">${seg || '<circle r="15.915" cx="18" cy="18" stroke="#E8E2DA"/>'}</svg>
  <ul class="leyenda">${S.disposiciones.map(d => `<li><i style="background:${d.color}"></i><span>${esc(d.nombre)}</span><b>${c.por[d.id] || 0}</b></li>`).join('')}</ul></div>`;
}
function horas(evs) {
  const b = {}; for (let h = 8; h <= 18; h++) b[h] = 0;
  evs.forEach(e => { const h = new Date(e.t).getHours(); if (h in b) b[h]++; });
  const max = Math.max(1, ...Object.values(b)), pico = Object.keys(b).find(h => b[h] === max);
  return `<div class="horas">${Object.keys(b).map(h => `<div class="hora" title="${b[h]} a las ${h}:00"><div><i class="${h === pico && b[h] ? 'pico' : ''}" style="transform:scaleY(${(b[h] / max).toFixed(3)})"></i></div><small>${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}</small></div>`).join('')}</div>`;
}
function tween(el, to) {
  const from = parseFloat(el.dataset.n) || 0; el.dataset.n = to;
  if (from === to) return;
  const suf = el.dataset.suf || '', t0 = performance.now(), D = 650;
  const paso = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e; el.textContent = (suf ? v.toFixed(1) : fmt(Math.round(v))) + suf; if (k < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
  const k = el.parentElement; k.classList.remove('pulso'); requestAnimationFrame(() => k.classList.add('pulso'));
}
function actualizarPanel(ev) {
  if (ses.vista !== 'panel' || !$('#kpis')) return;
  const r = ses.rango || 'hoy';
  /* se reparte en varios cuadros para no trabar la pantalla en celulares lentos */
  const pasos = [];
  if (ev) pasos.push(() => { const f = $('#feed'); f.insertAdjacentHTML('afterbegin', feedItem(ev, true)); while (f.children.length > 12) f.lastElementChild.remove(); });
  if (r !== 'ayer') {
    let evs, c;
    pasos.push(() => { evs = eventos(r); c = contar(evs); const vals = [c.llamadas, c.chats, c.citas, c.buzon, c.conv]; $$('#kpis b').forEach((b, i) => tween(b, vals[i])); });
    /* tabla y gráficas cambian poco: se redibujan cada tercer aviso */
    actualizarPanel.n = (actualizarPanel.n || 0) + 1;
    if (!ev || actualizarPanel.n % 3 === 0) {
      pasos.push(() => { $('#tablaAg').innerHTML = tablaAgentes(evs); const rk = $('#ranking'); if (rk) rk.innerHTML = rankingHTML(evs); });
      pasos.push(() => { $('#dona').innerHTML = dona(c); });
      pasos.push(() => { $('#horas').innerHTML = horas(evs); });
    }
  }
  pasos.push(() => { $('#agVivo').innerHTML = agVivo(); $('#resEst').textContent = resumenEstados(); });
  const sig = () => { if (ses.vista !== 'panel' || !$('#kpis')) return; const f = pasos.shift(); f && f(); if (pasos.length) setTimeout(() => requestAnimationFrame(sig), 0); };
  requestAnimationFrame(sig);
}
function verAgente(id) {
  const a = agente(id), e = estado(a.estado), c = contar(S.actividad.filter(x => x.ag === id));
  const ult = S.actividad.filter(x => x.ag === id).slice(-6).reverse();
  const asig = S.clientes.filter(x => x.agente === id), pend = asig.filter(x => x.estado === 'pendiente').length;
  modal(`${cabModal(esc(a.nombre), 'Detalle del agente', `<p class="sub">${esc(a.correo)} · ${asig.length} contactos asignados, ${pend} pendientes</p>`)}
  <div class="kpis" style="grid-template-columns:repeat(4,1fr)">${[['Llamadas', c.llamadas], ['Chats', c.chats], ['Citas', c.citas], ['Buzón', c.buzon]].map(([t, n]) => `<div class="kpi"><span class="kpi-t">${t}</span><b>${n}</b></div>`).join('')}</div>
  <div class="form"><label>Estado actual<select data-c="estadoAg" data-id="${a.id}">${S.estados.map(s => `<option value="${s.id}" ${s.id === a.estado ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select></label></div>
  <h2 style="margin:18px 0 6px">Últimos resultados</h2><ul class="feed">${ult.map(x => feedItem(x)).join('') || '<li>Todavía no hay actividad hoy.</li>'}</ul>
  <div class="m-pie">${a.estado === 'llamadas' || /llamad/i.test(e.nombre) ? `<button type="button" class="btn verde" data-a="enVivo" data-id="${a.id}">${ic('voz')} Escuchar en vivo${lkPro()}</button>` : ''}<button type="button" class="btn sec" data-a="convDe" data-id="${a.id}">${ic('headset')} Escuchar sus llamadas</button><button type="button" class="btn" data-a="editarAgente" data-id="${a.id}">${ic('edit')} Editar agente</button></div>`, 'ancho');
}
/* escuchar una llamada en curso y susurrarle al agente (simulado: la conversación es de ejemplo) */
const VIVO = { timer: 0 };
function modalEnVivo(id) {
  const a = agente(id), R = Math.random, mis = S.clientes.filter(c => c.agente === id && !bloqueado(c));
  const c = mis[Math.floor(R() * mis.length)] || { contacto: 'Cliente', negocio: 'Contacto', tel: '' };
  const lin = transcripcion(['cita', 'interesado', 'tieneweb', 'nointeresado'][Math.floor(R() * 4)], c, a, S.empresa), t0 = Date.now();
  modal(`${cabModal(`${esc(primer(a.nombre))} con ${esc(c.contacto)}`, `<span class="punto-vivo"></span> En vivo · ${esc(c.negocio)}`, '<p class="sub">El cliente no oye nada de lo que escribas. Solo el agente ve tus susurros.</p>')}
    <div class="repro"><span class="btn-play">${ic('voz')}</span><div class="onda suena">${Array.from({ length: 46 }, (_, i) => `<i style="--h:${(0.25 + Math.abs(Math.sin(i * 1.3)) * 0.75).toFixed(2)};--dl:${(-(i % 9) * 0.11).toFixed(2)}s"></i>`).join('')}</div><time data-desde="${t0}">0:00</time></div>
    <ol class="transcripcion" id="vivoT"></ol>
    <form class="hilo-form" data-f="susurro" data-id="${a.id}"><input name="txt" placeholder="Susúrrale algo a ${esc(primer(a.nombre))}…" maxlength="200" autocomplete="off" aria-label="Susurro"><button class="btn" type="submit">${ic('enviar')} Susurrar</button></form>
    <p class="nota" style="margin-top:8px">Demo: la llamada es de ejemplo. En la versión publicada escuchas el audio real.</p>`, 'ancho');
  let i = 0;
  const paso = () => { const ol = $('#vivoT'); if (!ol) return clearInterval(VIVO.timer); if (i >= lin.length) { clearInterval(VIVO.timer); ol.insertAdjacentHTML('beforeend', '<li class="fin-v"><b>Fin</b><span>La llamada terminó.</span></li>'); return; }
    const [q, t] = lin[i++]; ol.insertAdjacentHTML('beforeend', `<li class="${q === 'A' ? 'ag' : 'cl'} activa"><b>${esc(q === 'A' ? primer(a.nombre) : primer(c.contacto))}</b><span>${esc(t)}</span></li>`);
    $$('#vivoT li').forEach((li, k, all) => li.classList.toggle('activa', k === all.length - 1)); ol.scrollTop = ol.scrollHeight; };
  clearInterval(VIVO.timer); paso(); VIVO.timer = setInterval(paso, 2600);
}
/* reporte del día: lo mismo que llega por correo cada tarde en la versión publicada */
function datosReporte() {
  const evs = eventos('hoy');
  return S.agentes.map(a => { const c = contar(evs.filter(e => e.ag === a.id)), h = horasDe(a); return { a, c, h }; });
}
function modalReporte() {
  const filas = datosReporte(), tot = filas.reduce((s, f) => ({ ll: s.ll + f.c.llamadas, ch: s.ch + f.c.chats, ci: s.ci + f.c.citas, pag: s.pag + f.h.pag, pago: s.pago + f.h.pago }), { ll: 0, ch: 0, ci: 0, pag: 0, pago: 0 });
  const rp = S.reporte;
  modal(`${cabModal('Reporte del día', fechaLarga(), `<p class="sub">${rp.on && rp.correo ? `Se envía a <b>${esc(rp.correo)}</b> todos los días a las ${esc(rp.hora)} (simulado en el demo).` : 'Actívalo en Personalizar › Automatizaciones para recibirlo por correo cada tarde.'}</p>`)}
    <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Agente</th><th>Llamadas</th><th>Chats</th><th>Citas</th><th>Conversión</th><th>Horas pagadas</th><th>A pagar</th></tr></thead><tbody>
    ${filas.map(({ a, c, h }) => `<tr><td class="quien"><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span>${esc(a.nombre)}</td><td class="num">${c.llamadas}</td><td class="num">${c.chats}</td><td class="num" style="color:#3E8566">${c.citas}</td><td class="num">${c.conv.toFixed(1)}%</td><td class="num">${hm(h.pag)}</td><td class="num">${dinero(h.pago)}</td></tr>`).join('')}
    <tr class="tot"><td><b>Total</b></td><td class="num">${tot.ll}</td><td class="num">${tot.ch}</td><td class="num">${tot.ci}</td><td class="num">${tot.ll + tot.ch ? (tot.ci / (tot.ll + tot.ch) * 100).toFixed(1) : '0.0'}%</td><td class="num">${hm(tot.pag)}</td><td class="num">${dinero(tot.pago)}</td></tr></tbody></table></div>
    <div class="m-pie"><button type="button" class="btn sec" data-a="copiarReporte">${ic('copiar')} Copiar</button><button type="button" class="btn sec" data-a="csvReporte">${ic('bajar')} Descargar CSV${lk()}</button><button type="button" class="btn" data-a="cerrar">Listo</button></div>`, 'ancho');
}
function textoReporte() {
  return `Reporte del día · ${S.empresa} · ${fechaLarga()}\n` + datosReporte().map(({ a, c, h }) => `${a.nombre}: ${c.llamadas} llamadas, ${c.chats} chats, ${c.citas} citas, ${hm(h.pag)} pagadas (${dinero(h.pago)})`).join('\n');
}
function modalAvisos() {
  const l = S.avisos.slice(0, 50);
  modal(`${cabModal('Avisos', 'Manager', '<p class="sub">Los crean tus reglas automáticas. Cámbialas en Personalizar › Automatizaciones.</p>')}
    ${l.length ? `<ul class="feed avisos-l">${l.map(x => `<li class="${x.leido ? '' : 'nuevo-a'}"><span class="punto-a"></span><p>${esc(x.txt)}</p><time>${fechaHora(x.t)}</time></li>`).join('')}</ul>` : '<p class="vacio-chico">No tienes avisos.</p>'}
    <div class="m-pie"><button type="button" class="btn" data-a="cerrar">Listo</button></div>`);
  S.avisos.forEach(x => { x.leido = true; }); guardar();
  const b = $('.campana .cnt'); if (b) b.remove();
}

/* ---------- AGENTES ---------- */
function vAgentes() {
  const lim = limiteAgentes();
  return `<div class="cab"><div><p class="sup">Equipo</p><h1>Agentes</h1><p class="sub">${ses.demo ? `${S.agentes.length} agentes de ejemplo` : (S.plan ? `${S.agentes.filter(a => a.activo).length} activos · pagas $${plan().precio} por cada uno (mínimo ${MIN_AG})` : `${S.agentes.length} de ${lim} en tu prueba`)} · decide qué puede ver cada uno</p></div>
    <div class="cab-acc"><button type="button" class="btn sec" data-a="turnos">${ic('reloj')} Turnos</button><button type="button" class="btn" data-a="nuevoAgente">${ic('plus')} Nuevo agente${ses.demo || S.agentes.length >= lim ? ic('lock', 'mini') : ''}</button></div></div>
  ${ses.demo ? `<div class="aviso-demo">${ic('users')}<p><b>Agentes de ejemplo.</b> Puedes cambiar su estado, editarlos o entrar como uno de ellos para ver su pantalla. Para crear tu propio equipo, sal del demo.</p><button type="button" class="btn arena chico" data-a="salirDemo">Salir del demo</button></div>` : S.plan ? '' : `<div class="aviso-demo">${ic('users')}<p><b>${enPrueba() ? `Prueba gratis: ${S.agentes.length} de ${LIM_PRUEBA} agentes, te quedan ${diasPrueba()} días.` : 'Tu prueba terminó.'}</b> Con un plan agregas todos los agentes que quieras y pagas solo por los activos.</p><button type="button" class="btn arena chico" data-a="planes">Ver planes</button></div>`}
  ${!ses.demo && !S.agentes.length ? '<p class="vacio-chico">Todavía no tienes agentes. Toca <b>Nuevo agente</b> para agregar el primero.</p>' : ''}
  <div class="lista-ag">${S.agentes.map(filaAgente).join('')}</div>`;
}
function filaAgente(a) {
  const e = estado(a.estado), asig = S.clientes.filter(c => c.agente === a.id).length, c = contar(S.actividad.filter(x => x.ag === a.id));
  const per = Object.entries(PERMISOS).filter(([k]) => a.permisos[k]).map(([, p]) => p.c);
  return `<article class="fila-ag ${a.activo ? '' : 'apagado'}" data-ag="${a.id}">
    <div class="fa-quien"><span class="av" style="--c:${a.color}">${ini(a.nombre)}</span><div><b>${esc(a.nombre)}</b><small>${esc(a.correo)}</small></div></div>
    <div class="fa-estado"><span class="mini-l">Estado</span><select data-c="estadoAg" data-id="${a.id}" style="--c:${e.color}" aria-label="Estado de ${esc(a.nombre)}">${S.estados.map(s => `<option value="${s.id}" ${s.id === a.estado ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select></div>
    <div class="fa-num"><b>${asig}</b><small>contactos</small></div>
    <div class="fa-num"><b>${c.total}</b><small>hoy</small></div>
    <div class="fa-num"><b>${c.citas}</b><small>citas</small></div>
    <div class="fa-per"><button type="button" class="chip chip-t" data-a="editarAgente" data-id="${a.id}" title="${esc(resumenTurno(turnoAg(a).dias))}">${ic('reloj', 'mini')}${esc(turnoAg(a).nombre)}</button>${per.map(p => `<span class="chip">${p}</span>`).join('') || '<span class="chip off">Solo su lista</span>'}</div>
    <div class="fa-acc"><label class="interruptor" title="Acceso al CRM"><input type="checkbox" data-c="activoAg" data-id="${a.id}" ${a.activo ? 'checked' : ''} aria-label="Acceso de ${esc(a.nombre)}"><span></span><em>${a.activo ? 'Activo' : 'Suspendido'}</em></label>
      <button type="button" class="btn-icono" data-a="editarAgente" data-id="${a.id}" title="Editar" aria-label="Editar ${esc(a.nombre)}">${ic('edit')}</button>
      <button type="button" class="btn-icono" data-a="claveAgente" data-id="${a.id}" title="Cambiar contraseña" aria-label="Cambiar contraseña de ${esc(a.nombre)}">${ic('key')}</button></div>
  </article>`;
}
function modalAgente(a) {
  const nuevo = !a;
  a = a || { nombre: '', correo: '', permisos: { estadisticas: true, chats: true, grabaciones: false, todos: false } };
  modal(`<form class="form" data-f="agente" data-id="${a.id || ''}" novalidate>${cabModal(nuevo ? 'Nuevo agente' : 'Editar agente', 'Equipo')}
    <label>Nombre completo<input name="nombre" required maxlength="60" value="${esc(a.nombre)}" autocomplete="off"></label>
    <label>Correo para entrar<input name="correo" type="email" required maxlength="80" value="${esc(a.correo)}" autocomplete="off"></label>
    ${nuevo ? `<label>Contraseña<span class="con-boton"><input name="clave" type="text" minlength="8" required autocomplete="new-password" spellcheck="false"><button type="button" class="btn sec" data-a="generarClave">Generar</button></span><small class="ayuda">Mínimo 8 caracteres. Pásasela al agente por mensaje privado. En el demo se guarda solo en este navegador.</small></label>
    ${ses.demo ? '<label>Contactos para asignarle<input name="asignar" type="number" min="0" max="200" value="50"></label>' : ''}` : ''}
    <fieldset><legend>Turno</legend><label>Horario de este agente<select name="turnoSel" data-c="turnoSel">${S.turnos.map((t, k) => `<option value="${t.id}" ${!a.turnoPropio && (a.turnoId || S.turnos[0].id) === t.id ? 'selected' : ''}>${esc(t.nombre)}${k === 0 ? ' (de la empresa)' : ''} · ${esc(resumenTurno(t.dias))}</option>`).join('')}<option value="propio" ${a.turnoPropio ? 'selected' : ''}>Personalizado, solo para este agente</option></select></label>
      <div class="propio-t" ${a.turnoPropio ? '' : 'hidden'}>${editorTurno(a.turnoPropio || (turnoAg(a).dias))}</div>
      <small class="ayuda">¿Varios agentes con el mismo horario? Crea un turno en <button type="button" class="enlace" data-a="turnos">Turnos</button> y asígnalo.</small></fieldset>
    <fieldset><legend>Qué puede ver</legend>${Object.entries(PERMISOS).map(([k, p]) => `<label class="check"><input type="checkbox" name="p_${k}" ${a.permisos[k] ? 'checked' : ''}><span>${p.t}</span></label>`).join('')}</fieldset>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">${nuevo ? 'Crear agente' : 'Guardar cambios'}</button></div></form>`);
}
function modalClave(a) {
  modal(`<form class="form" data-f="clave" data-id="${a.id}" novalidate>${cabModal('Cambiar contraseña', esc(a.nombre))}
    <label>Contraseña nueva<span class="con-boton"><input name="clave" type="text" minlength="8" required autocomplete="new-password" spellcheck="false"><button type="button" class="btn sec" data-a="generarClave">Generar</button></span></label>
    <label>Repite la contraseña<input name="clave2" type="text" minlength="8" required autocomplete="new-password" spellcheck="false"></label>
    <small class="ayuda">El agente usará esta contraseña la próxima vez que entre. En la versión real se guarda cifrada.</small>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">Cambiar contraseña</button></div></form>`);
}
const errorForm = (f, t) => { const e = $('.error', f); e.textContent = t; e.hidden = false; };

/* ---------- CLIENTES ---------- */
function filtrarClientes() {
  const f = ses.fc || {}, q = (f.q || '').toLowerCase().trim();
  return S.clientes.filter(c => (!f.ag || c.agente === f.ag) && (!f.res || c.estado === f.res) &&
    (!q || (c.negocio + ' ' + c.contacto + ' ' + c.ciudad + ' ' + c.tel + ' ' + c.rubro).toLowerCase().includes(q)));
}
function filasClientes() {
  const lista = filtrarClientes(), lim = ses.fcLim || 60;
  const opAg = '<option value="">Sin asignar</option>' + S.agentes.map(a => `<option value="${a.id}">${esc(a.nombre)}</option>`).join('');
  const html = lista.slice(0, lim).map(c => { const d = disp(c.estado); return `<tr class="${bloqueado(c) ? 'bloq' : ''}"><td><button type="button" class="quien" data-a="verCliente" data-id="${c.id}"><span><b>${esc(c.negocio)}</b><small>${esc(c.contacto)} · ${esc(c.rubro)}${bloqueado(c) ? ' · No llamar' : ''}</small></span></button></td>
    <td>${esc(c.tel)}</td><td>${esc(c.ciudad)}</td>
    <td><select data-c="reasignar" data-id="${c.id}" aria-label="Agente asignado">${c.agente ? opAg.replace(`value="${c.agente}"`, `value="${c.agente}" selected`) : opAg.replace('value=""', 'value="" selected')}</select></td>
    <td><span class="pill sm" style="--c:${d.color}">${esc(d.nombre)}</span>${c.cita ? `<small class="nota"> · ${esc(c.cita.fecha)} ${esc(c.cita.hora)}</small>` : ''}${c.volver ? `<small class="nota"> · volver ${fechaHora(c.volver.t)}</small>` : ''}</td></tr>`; }).join('');
  return { html: html || '<tr><td colspan="5" class="vacio-chico">No hay clientes con esos filtros.</td></tr>', total: lista.length, lim };
}
const sinAsignar = () => S.clientes.filter(c => !c.agente || !S.agentes.some(a => a.id === c.agente)).length;
function vSinClientes() {
  return `<section class="tarj opc-cli"><h2>Carga tus clientes</h2><p class="sub">Elige cómo quieres agregarlos. Después los repartes entre tus agentes y ellos los llaman desde su lista.</p>
    <div class="opc-grid">
      <button type="button" class="opc" data-a="nuevoCliente">${ic('plus')}<b>Uno por uno</b><span>Escribe el nombre, el teléfono y a qué agente se lo das.</span></button>
      <button type="button" class="opc" data-a="subirLista">${ic('subir')}<b>Subir una lista</b><span>Un archivo de Excel guardado como CSV, o pega la lista. Se reparte sola.</span></button>
      <button type="button" class="opc" data-a="clientesIA">${ic('spark')}<b>Buscar con IA ${conPro() ? '' : '<em class="chip-pro">PRO</em>'}</b><span>La IA encuentra negocios o personas que te pueden comprar.</span></button>
    </div></section>`;
}
const opcAgentes = (sel = '', sinOpc = true) => (sinOpc ? `<option value="">Sin asignar por ahora</option>` : '') + S.agentes.filter(a => a.activo).map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('');
const formaReparto = (n) => `<fieldset><legend>¿A quién se los das?</legend>
    <label class="op-r"><input type="radio" name="reparto" value="igual" checked><span>Repartir parejo entre todos mis agentes activos${n ? ` (${n})` : ''}</span></label>
    <label class="op-r"><input type="radio" name="reparto" value="uno"><span>Todos a un agente</span></label>
    <select name="agUno" aria-label="Agente">${opcAgentes('', false)}</select>
    <label class="op-r"><input type="radio" name="reparto" value="nadie"><span>Dejarlos sin asignar por ahora</span></label></fieldset>`;
function modalCliente() {
  modal(`<form class="form" data-f="cliente" novalidate>${cabModal('Agregar cliente', 'Clientes')}
    <div class="dos"><label>Negocio o nombre<input name="negocio" required maxlength="80" autocomplete="off"></label><label>Persona de contacto<input name="contacto" maxlength="60" autocomplete="off"></label></div>
    <div class="dos"><label>Teléfono<input name="tel" type="tel" required maxlength="30" autocomplete="off" placeholder="+504 9999-9999"></label><label>Correo (opcional)<input name="correo" type="email" maxlength="80" autocomplete="off"></label></div>
    <div class="dos"><label>Ciudad<input name="ciudad" maxlength="50" autocomplete="off"></label><label>Tipo de negocio<input name="rubro" maxlength="50" autocomplete="off"></label></div>
    <div class="dos"><label>Es<select name="tipo">${Object.entries(TIPOS_C).map(([k, v]) => `<option value="${k}" ${k === tipoDe({}) ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Permiso para llamarle<select name="base">${Object.entries(BASES).map(([k, v]) => `<option value="${k}" ${k === 'prospecto' ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label>Asignar a<select name="agente">${opcAgentes(S.agentes.find(a => a.activo)?.id || '')}</select></label>
    <label>Nota (opcional)<textarea name="nota" rows="2" maxlength="300"></textarea></label>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="submit" class="btn sec" name="otro" value="1">Guardar y agregar otro</button><button class="btn" type="submit">Guardar cliente</button></div></form>`);
}
function modalLista() {
  const act = S.agentes.filter(a => a.activo).length;
  modal(`<form class="form" data-f="lista" novalidate>${cabModal('Subir una lista de clientes', 'Clientes')}
    <p class="sub" style="margin:0">Columnas en este orden: <b>Negocio, Contacto, Teléfono, Ciudad, Tipo</b>. En Excel: Archivo › Guardar como › CSV. <button type="button" class="enlace" data-a="plantilla">Descargar plantilla</button></p>
    <label>Archivo CSV<input type="file" name="archivo" accept=".csv,.txt,text/csv,text/plain"></label>
    <label>O pega la lista aquí (una persona por línea)<textarea name="texto" rows="5" placeholder="Pulpería La Bendición, Doña Marta, +504 9988-7766, Tegucigalpa, Pulpería"></textarea></label>
    ${act ? formaReparto(act) : '<p class="nota">Todavía no tienes agentes: los clientes quedarán sin asignar.</p><input type="hidden" name="reparto" value="nadie">'}
    <div class="dos"><label>Son<select name="tipo">${Object.entries(TIPOS_C).map(([k, v]) => `<option value="${k}" ${k === tipoDe({}) ? 'selected' : ''}>${k ? v + 's' : 'Sin marcar'}</option>`).join('')}</select></label><label>¿De dónde salió la lista?<select name="base">${Object.entries(BASES).filter(([k]) => k).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" name="confirmo"><span>Confirmo que tengo derecho a contactar a estas personas o empresas, y que la lista no se compró sin su permiso.</span></label>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">${ic('subir')} Cargar clientes</button></div></form>`);
}
function modalAsignarSin() {
  modal(`<form class="form" data-f="asignarSin" novalidate>${cabModal(`Asignar ${fmt(sinAsignar())} contactos`, 'Clientes')}
    ${S.agentes.some(a => a.activo) ? formaReparto(S.agentes.filter(a => a.activo).length) : '<p class="nota">Primero agrega un agente en <b>Agentes</b>.</p>'}
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button>${S.agentes.some(a => a.activo) ? '<button class="btn" type="submit">Asignar</button>' : ''}</div></form>`);
}
/* reparte una lista de clientes según lo elegido en el formulario */
function repartirClientes(lista, fd) {
  const act = S.agentes.filter(a => a.activo), modo = fd.get('reparto') || 'nadie';
  lista.forEach((c, i) => { c.agente = modo === 'igual' && act.length ? act[i % act.length].id : modo === 'uno' ? (fd.get('agUno') || '') : ''; });
  return modo === 'igual' && act.length ? `repartidos entre ${act.length} agentes` : modo === 'uno' ? `para ${primer(agente(fd.get('agUno')).nombre)}` : 'sin asignar';
}
function leerLista(txt) {
  const filas = String(txt).split(/\r?\n/).map(l => l.split(/[;,\t]/).map(x => x.replace(/^"|"$/g, '').trim())).filter(x => x[0]);
  if (filas.length && /negocio|nombre/i.test(filas[0][0])) filas.shift();
  return filas.slice(0, 2000).map(f => ({ id: uid(), negocio: f[0], contacto: f[1] || '', tel: f[2] || '', ciudad: f[3] || '', rubro: f[4] || '', correo: '', agente: '', estado: 'pendiente', nota: '', extra: {} }));
}
/* quita los teléfonos que ya están en tus clientes, los repetidos dentro de la misma lista y los de No llamar */
function filtrarNuevos(lista) {
  const ya = new Set(S.clientes.map(c => telNorm(c.tel)).filter(Boolean)), out = []; let rep = 0, bloq = 0;
  lista.forEach(c => { const n = telNorm(c.tel); if (n && S.noLlamar.includes(n)) { bloq++; return; } if (n && ya.has(n)) { rep++; return; } if (n) ya.add(n); out.push(c); });
  return { nuevos: out, rep, bloq, txt: [rep ? `${fmt(rep)} repetidos` : '', bloq ? `${fmt(bloq)} en No llamar` : ''].filter(Boolean).join(' y ') };
}
function vClientes() {
  const f = ses.fc || {}, pend = S.clientes.filter(c => c.estado === 'pendiente').length, r = filasClientes();
  return `<div class="cab"><div><p class="sup">Base de contactos</p><h1>Clientes</h1><p class="sub">${fmt(S.clientes.length)} contactos · ${fmt(pend)} pendientes · agrégalos a mano, sube una lista o búscalos con IA</p></div>
    <div class="cab-acc"><button type="button" class="btn" data-a="nuevoCliente">${ic('plus')} Agregar cliente</button><button type="button" class="btn sec" data-a="subirLista">${ic('subir')} Subir lista</button><button type="button" class="btn sec" data-a="clientesIA">${ic('spark')} Buscar con IA${lk()}</button><button type="button" class="btn sec" data-a="exportar">${ic('bajar')} Exportar${lk()}</button></div></div>
  <div class="segmento seg-h" role="group" aria-label="Vista"><button type="button" class="${ses.cv !== 'embudo' ? 'on' : ''}" data-a="cliVista" data-v="tabla">${ic('list')} Tabla</button><button type="button" class="${ses.cv === 'embudo' ? 'on' : ''}" data-a="cliVista" data-v="embudo">${ic('embudo')} Embudo de ventas</button></div>
  ${ses.cv === 'embudo' ? (ses.demo || conPro() ? vEmbudo() : vLockPro('El embudo de ventas', 'Sigue cada cita hasta que se vuelve cliente: cita, propuesta, ganado o perdido.')) : `${sinAsignar() ? `<div class="aviso-demo">${ic('users')}<p><b>${fmt(sinAsignar())} contactos sin agente.</b> Repártelos entre tu equipo o dáselos a un agente.</p><button type="button" class="btn arena chico" data-a="asignarSin">Asignar</button></div>` : ''}
  ${!S.clientes.length ? vSinClientes() : ''}
  <div class="filtros"><label class="buscar">${ic('search')}<input type="search" placeholder="Buscar por negocio, nombre, ciudad o teléfono" data-i="fcq" value="${esc(f.q || '')}" aria-label="Buscar clientes"></label>
    <select data-c="fcag" aria-label="Filtrar por agente"><option value="">Todos los agentes</option>${S.agentes.map(a => `<option value="${a.id}" ${f.ag === a.id ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select>
    <select data-c="fcres" aria-label="Filtrar por resultado"><option value="">Todos los resultados</option><option value="pendiente" ${f.res === 'pendiente' ? 'selected' : ''}>Pendientes</option>${S.disposiciones.map(d => `<option value="${d.id}" ${f.res === d.id ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></div>
  <div class="tarj sin-p"><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Negocio</th><th>Teléfono</th><th>Ciudad</th><th>Agente</th><th>Resultado</th></tr></thead><tbody id="cliBody">${r.html}</tbody></table></div>
  <div class="mas" id="cliMas">${masBtn(r)}</div></div>`}`;
}
const ETAPAS = [['cita', 'Cita agendada'], ['propuesta', 'Propuesta enviada'], ['ganado', 'Cliente ganado'], ['perdido', 'Perdido']];
/* embudo sencillo: lo que pasa después de la cita */
function vEmbudo() {
  const con = S.clientes.filter(c => c.etapa), n = k => con.filter(c => c.etapa === k).length, total = con.length;
  return `<p class="sub" style="margin:-6px 0 14px">${total ? `${total} clientes con cita · ${n('ganado')} ganados (${Math.round(n('ganado') / total * 100)}% de las citas)` : 'Cuando un agente marca una cita, el cliente entra aquí. Muévelo de etapa cuando avance.'}</p>
  <div class="embudo">${ETAPAS.map(([k, t]) => `<section class="tarj col-e ${k}"><div class="t-cab"><h2>${t}</h2><span class="chip">${n(k)}</span></div>
    ${con.filter(c => c.etapa === k).map(c => `<article class="card-e"><button type="button" class="enlace-n" data-a="verCliente" data-id="${c.id}"><b>${esc(c.negocio)}</b></button><small>${esc(c.contacto)} · ${esc(primer(agente(c.agente).nombre))}</small>${c.cita ? `<small>Cita: ${esc(c.cita.fecha)} ${esc(c.cita.hora)}</small>` : ''}
      <select data-c="etapaCli" data-id="${c.id}" aria-label="Etapa de ${esc(c.negocio)}">${ETAPAS.map(([v, x]) => `<option value="${v}" ${v === c.etapa ? 'selected' : ''}>${x}</option>`).join('')}</select></article>`).join('') || '<p class="nota">Nada aquí.</p>'}</section>`).join('')}</div>`;
}
/* ficha completa de un cliente para el manager: datos, cita, etapa, historial y No llamar */
function verCliente(id) {
  const c = cliente(id); if (!c) return; const d = disp(c.estado), bq = bloqueado(c);
  modal(`${cabModal(esc(c.negocio), 'Cliente', `<p class="sub">${esc(c.contacto)} · ${esc(c.tel)} · ${esc(c.ciudad)}${c.agente ? ' · de ' + esc(agente(c.agente).nombre) : ' · sin agente'}</p>`)}
    <div class="ficha-m"><p><span class="pill" style="--c:${d.color}">${esc(d.nombre)}</span>${bq ? ' <span class="pill" style="--c:#8C8F98">No llamar</span>' : ''}${c.volver && !bq ? ` <span class="pill" style="--c:#5B7DB1">Volver a llamar ${fechaHora(c.volver.t)}</span>` : ''}</p>
    ${citaHTML(c)}
    ${c.etapa ? `<label class="lbl" style="margin-top:12px">Etapa en el embudo<select data-c="etapaCli" data-id="${c.id}" style="margin-top:6px;display:block">${ETAPAS.map(([v, x]) => `<option value="${v}" ${v === c.etapa ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : ''}
    ${c.nota ? `<p class="nota-c"><b>Nota:</b> ${esc(c.nota)}</p>` : ''}
    ${bq ? '' : estadoLegalHTML(c)}
    <p class="nota">${esc(nomPais(paisDe(c)))} · ${esc(TIPOS_C[tipoDe(c)] || 'Sin marcar')} · Permiso: ${esc(BASES[c.base || ''])}</p>
    <span class="lbl" style="margin-top:14px">Historial</span>${histHTML(c)}</div>
    <div class="m-pie"><button type="button" class="btn sec" data-a="exportarCli" data-id="${c.id}" title="Si la persona pide una copia de sus datos">Exportar sus datos</button><button type="button" class="btn sec rojo-t" data-a="borrarCli" data-id="${c.id}" title="Si la persona pide que borres sus datos">Borrar sus datos</button><button type="button" class="btn sec ${bq ? '' : 'rojo-t'}" data-a="bloquear" data-id="${c.id}">${bq ? 'Quitar de No llamar' : 'No volver a llamar'}</button><button type="button" class="btn" data-a="cerrar">Listo</button></div>`, 'ancho');
}
const masBtn = r => r.total > r.lim ? `<button type="button" class="btn sec chico" data-a="cliMas">Mostrar más (${fmt(r.total - r.lim)} restantes)</button>` : `<span class="nota">${fmt(r.total)} contactos</span>`;
function refrescarClientes() { const r = filasClientes(); $('#cliBody').innerHTML = r.html; $('#cliMas').innerHTML = masBtn(r); }
function exportarCSV(filas, nombre) {
  const csv = filas.map(f => f.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- LLAMADAS Y CHATS ---------- */
function itemLlamada(l, bloq) {
  const c = cliente(l.cli) || { negocio: 'Contacto', contacto: '' }, a = agente(l.ag), d = disp(l.disp);
  return `<button type="button" class="conv ${bloq ? 'bloq' : ''}" data-a="${bloq ? 'bloqueado' : 'oirLlamada'}" data-id="${l.id}"><span class="play">${ic(bloq ? 'lock' : 'play')}</span><span><b>${esc(c.negocio)}</b><small>${esc(c.contacto)} · atendió ${esc(a.nombre)}</small></span>
    <span class="pill sm" style="--c:${d.color}">${l.cal ? `<span class="estr-p">★ ${l.cal.n}</span> · ` : ''}${esc(d.nombre)}</span><span class="conv-d">${mmss(l.dur)}</span><time>${hora(l.t)}</time></button>`;
}
function itemChat(ch, accion = 'leerChat') {
  const c = cliente(ch.cli) || { negocio: 'Contacto', contacto: '' }, a = agente(ch.ag), u = ch.msgs[ch.msgs.length - 1] || { txt: '', t: Date.now() };
  return `<button type="button" class="conv" data-a="${accion}" data-id="${ch.id}"><span class="play chat">${ic('chat')}</span><span><b>${esc(c.negocio)}</b><small>${esc(u.txt)}</small></span>
    <span class="pill sm" style="--c:${a.color}">${esc(primer(a.nombre))}</span><span class="conv-d">${ch.msgs.length} msj.</span><time>${hora(u.t)}</time></button>`;
}
function vConv() {
  const tab = ses.ct || 'llamadas', ag = ses.convAg || '';
  const ll = S.llamadas.filter(l => !ag || l.ag === ag).sort((x, y) => y.t - x.t), ch = S.chats.filter(c => !ag || c.ag === ag).sort((x, y) => (y.msgs.at(-1)?.t || 0) - (x.msgs.at(-1)?.t || 0));
  return `<div class="cab"><div><p class="sup">Calidad</p><h1>Llamadas y chats</h1><p class="sub">Escucha las grabaciones y lee los chats de tu equipo.${ses.demo && !S.plan ? ' En el demo: 3 grabaciones y 2 chats.' : ''}</p></div>
    <div class="segmento" role="group"><button type="button" class="${tab === 'llamadas' ? 'on' : ''}" data-a="convTab" data-v="llamadas">Llamadas (${ll.length})</button><button type="button" class="${tab === 'chats' ? 'on' : ''}" data-a="convTab" data-v="chats">Chats (${ch.length})</button></div></div>
  <div class="filtros"><select data-c="convAg" aria-label="Filtrar por agente"><option value="">Todo el equipo</option>${S.agentes.map(a => `<option value="${a.id}" ${ag === a.id ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></div>
  <div class="lista-conv">${tab === 'llamadas' ? (ll.map((l, i) => itemLlamada(l, ses.demo && !S.plan && i >= 3)).join('') || '<p class="vacio-chico">Todavía no hay grabaciones. Aparecen aquí cuando tus agentes llaman desde su lista.</p>') : (ch.map((c, i) => itemChat(c, ses.demo && !S.plan && i >= 2 ? 'bloqueado' : 'leerChat')).join('') || '<p class="vacio-chico">Todavía no hay chats.</p>')}</div>`;
}
/* reproductor con voz simulada */
const AU = { on: false, i: 0, l: null, timer: 0 };
function oirLlamada(id) {
  const l = S.llamadas.find(x => x.id === id); if (!l) return;
  const c = cliente(l.cli) || { negocio: 'Contacto', contacto: 'Cliente' }, a = agente(l.ag), d = disp(l.disp);
  AU.l = l; AU.i = 0; AU.on = false;
  const barras = Array.from({ length: 46 }, (_, i) => `<i style="--h:${(0.25 + Math.abs(Math.sin(i * 1.7 + l.dur)) * 0.75).toFixed(2)};--dl:${(-(i % 9) * 0.11).toFixed(2)}s"></i>`).join('');
  modal(`${cabModal(esc(c.negocio), `Grabación · ${hora(l.t)} · ${mmss(l.dur)}`, `<p class="sub">${esc(a.nombre)} con ${esc(c.contacto)} · <span class="pill sm" style="--c:${d.color}">${esc(d.nombre)}</span></p>`)}
  <div class="repro"><button type="button" class="btn-play" data-a="playPausa" aria-label="Reproducir">${ic('play')}</button><div class="onda" id="onda">${barras}</div><time id="tiempo">0:00 / ${mmss(l.dur)}</time></div>
  <div class="prog"><i id="prog"></i></div>
  <label class="check" style="margin-top:8px;font-size:13.5px"><input type="checkbox" id="conVoz" ${'speechSynthesis' in window ? 'checked' : 'disabled'}><span>Escuchar con voz (grabación simulada para el demo)</span></label>
  <ol class="transcripcion" id="trans">${l.lineas.map(([q, t], i) => `<li class="${q === 'A' ? 'ag' : 'cl'}" data-i="${i}"><b>${esc(q === 'A' ? primer(a.nombre) : primer(c.contacto))}</b><span>${esc(t)}</span></li>`).join('')}</ol>
  <div class="resumen-ia" id="resIAl">${l.resumen ? `<span class="lbl">${ic('spark', 'mini')} Resumen de la IA</span><p>${esc(l.resumen.txt)}</p>` : `<button type="button" class="btn sec chico" data-a="resumir" data-id="${l.id}">${ic('spark')} Resumir con IA</button>`}</div>
  ${califHTML(l)}`, 'ancho');
}
const estrellas = (n, edit) => `<span class="estrellas" ${edit ? 'role="radiogroup" aria-label="Calificación"' : ''}>${[1, 2, 3, 4, 5].map(k => edit ? `<button type="button" class="${k <= n ? 'on' : ''}" data-a="calif" data-n="${k}" role="radio" aria-checked="${k === n}" aria-label="${k} de 5">${ic('estrella')}</button>` : `<i class="${k <= n ? 'on' : ''}">${ic('estrella')}</i>`).join('')}</span>`;
function califHTML(l) {
  if (ses.rol === 'manager' && !ses.demo && !conPro()) return `<div class="calif"><span class="lbl">${ic('lock', 'mini')} Calificar grabaciones viene en el plan Pro</span><button type="button" class="btn sec chico" data-a="planes" style="align-self:flex-start">Ver planes</button></div>`;
  if (ses.rol === 'manager') return `<form class="calif form" data-f="calif" data-id="${l.id}"><span class="lbl">Calificación del supervisor</span>${estrellas(l.cal ? l.cal.n : 0, true)}<input type="hidden" name="n" value="${l.cal ? l.cal.n : 0}">
    <label>Comentario para el agente<textarea name="txt" rows="2" maxlength="300" placeholder="Qué hizo bien y qué puede mejorar">${esc(l.cal ? l.cal.txt : '')}</textarea></label><div class="m-pie" style="margin-top:0"><button class="btn chico" type="submit">Guardar calificación</button></div></form>`;
  return l.cal ? `<div class="calif"><span class="lbl">Calificación de tu supervisor</span>${estrellas(l.cal.n)}${l.cal.txt ? `<p>${esc(l.cal.txt)}</p>` : ''}</div>` : '';
}
function vozEs(q) { try { const v = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang)); return q === 'A' ? v[0] : (v[1] || v[0]); } catch (e) { return null; } }
function marcarLinea(i) {
  $$('#trans li').forEach(li => li.classList.toggle('activa', +li.dataset.i === i));
  const li = $(`#trans li[data-i="${i}"]`), box = $('#trans');
  if (li && box) box.scrollTo({ top: li.offsetTop - box.offsetTop - 40, behavior: 'smooth' });
  const n = AU.l.lineas.length, k = Math.min(1, Math.max(0, i) / n);
  const p = $('#prog'); if (p) p.style.transform = `scaleX(${i < 0 ? 1 : k})`;
  const t = $('#tiempo'); if (t) t.textContent = `${mmss(AU.l.dur * (i < 0 ? 1 : k))} / ${mmss(AU.l.dur)}`;
}
function botonPlay() { const b = $('.btn-play'); if (b) { b.innerHTML = ic(AU.on ? 'pausa' : 'play'); b.setAttribute('aria-label', AU.on ? 'Pausar' : 'Reproducir'); } $('#onda') && $('#onda').classList.toggle('suena', AU.on); }
function lineaAudio() {
  if (!AU.on || !AU.l) return;
  const L2 = AU.l.lineas;
  if (AU.i >= L2.length) { AU.on = false; AU.i = 0; botonPlay(); marcarLinea(-1); return; }
  marcarLinea(AU.i);
  const [q, t] = L2[AU.i], ms = Math.max(1700, t.length * 58);
  const sig = () => { if (!AU.on) return; AU.i++; lineaAudio(); };
  const voz = $('#conVoz');
  if (voz && voz.checked && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(t.replace(/[()]/g, ''));
    u.lang = 'es-MX'; const v = vozEs(q); if (v) u.voice = v; u.pitch = q === 'A' ? 1.08 : 0.82; u.rate = 1.04;
    let hecho = false; const fin = () => { if (hecho) return; hecho = true; clearTimeout(AU.timer); sig(); };
    u.onend = fin; u.onerror = fin;
    speechSynthesis.speak(u);
    AU.timer = setTimeout(fin, ms + 4000);
  } else AU.timer = setTimeout(sig, ms);
}
function detenerAudio() { AU.on = false; clearTimeout(AU.timer); clearInterval(VIVO.timer); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* sin voz */ } }
function leerChat(id) {
  const ch = S.chats.find(x => x.id === id); if (!ch) return;
  const c = cliente(ch.cli) || { negocio: 'Contacto', contacto: '' }, a = agente(ch.ag);
  modal(`${cabModal(esc(c.negocio), 'Chat · solo lectura', `<p class="sub">${esc(a.nombre)} con ${esc(c.contacto)}</p>`)}
  <div class="burbujas" id="burM">${burbujas(ch)}</div>
  <div class="m-pie">${pagado() ? `<form class="hilo-form" data-f="msgM" data-id="${ch.id}" style="flex:1"><input name="txt" placeholder="Escribe como manager…" maxlength="400" autocomplete="off" aria-label="Mensaje"><button class="btn" type="submit">${ic('enviar')} Enviar</button></form>` : `<button type="button" class="btn sec" data-a="intervenir">${ic('lock')} Intervenir en el chat</button>`}</div>`, 'ancho');
}
const burbujas = ch => ch.msgs.map(m => `<div class="bur ${m.de === 'c' ? '' : m.de}">${esc(m.txt)}<small>${m.de === 'm' ? 'Manager · ' : ''}${hora(m.t)}</small></div>`).join('');

/* ---------- IA Y SCRIPTS ---------- */
function perfilIA() {
  if (ses.iaPerfil) return ses.iaPerfil;
  const n = S.negocio || {};
  return { modo: 'negocio', texto: n.clientes || '', rubros: [], rubroOtro: '', personas: [], personaOtro: '', pais: n.pais || '', ciudad: '', tam: L.TAM[0], senales: ['sinweb'], senalOtra: '', cantidad: 15 };
}
const chipsSel = (name, lista, sel) => lista.map(([v, t]) => `<label class="chip-sel"><input type="checkbox" name="${name}" value="${esc(v)}" ${(sel || []).includes(v) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('');
function vIA() {
  const p = perfilIA(), g = ses.guionTmp || S.guion || VMIA.guion(p, S.empresa), modo = p.modo || 'negocio';
  return `<div class="cab"><div><p class="sup">IA y scripts</p><h1>Encuentra clientes para tu empresa</h1><p class="sub">Negocios o personas en toda América y España, ordenados por probabilidad de compra.</p></div>
    <span class="insignia-ia" title="Hoy usa datos de ejemplo. Se puede conectar a una IA real o a scripts de Python.">${ic('spark')}${VMIA.cfg.endpoint ? 'IA conectada' : 'IA simulada · lista para conectar'}</span></div>
  ${conPro() ? usoIA() : `<div class="aviso-demo"><span>${ic('lock', 'mini')} Modo demo: puedes ver cómo funciona. Para buscar clientes con IA necesitas el plan Pro.</span><button type="button" class="btn arena chico" data-a="planes">Ver planes</button></div>`}
  <div class="rej-ia">
    <form class="tarj form" data-f="ia" data-modo="${modo}">
      <div><span class="lbl">¿Qué buscas?</span><div class="segmento" role="radiogroup" aria-label="Qué buscas">
        <label class="seg-r"><input type="radio" name="modo" value="negocio" data-c="iaModo" ${modo === 'negocio' ? 'checked' : ''}><span>Negocios</span></label>
        <label class="seg-r"><input type="radio" name="modo" value="persona" data-c="iaModo" ${modo === 'persona' ? 'checked' : ''}><span>Personas</span></label></div></div>
      <label>Descríbelo con tus palabras<textarea name="texto" rows="3" maxlength="500" placeholder="Ej.: dueños de casa en Houston con casas de más de 15 años, o restaurantes en Madrid sin página web.">${esc(p.texto)}</textarea></label>
      <div class="solo-negocio"><span class="lbl">Tipo de negocio</span><div class="chips-sel">${chipsSel('rubro', L.RUBROS.map(r => [r, r]), p.rubros)}</div>
        <label class="otro">Otro tipo de negocio<input name="rubroOtro" maxlength="60" placeholder="Escríbelo: constructoras, abogados, iglesias…" value="${esc(p.rubroOtro || '')}"></label></div>
      <div class="solo-persona"><span class="lbl">Tipo de persona</span><div class="chips-sel">${chipsSel('persona', L.PERSONAS, p.personas)}</div>
        <label class="otro">Otro tipo de persona<input name="personaOtro" maxlength="60" placeholder="Escríbelo: maestros, enfermeras, dueños de camión…" value="${esc(p.personaOtro || '')}"></label>
        <p class="nota-legal">${ic('lock')}Solo registros públicos y directorios legales. Se quitan los números que están en listas de "No llamar".</p></div>
      <div class="dos"><label>País<select name="pais"><option value="">Toda América y España</option>${L.PAISES.map(([x]) => `<option ${p.pais === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Ciudad, estado o código postal<input name="ciudad" maxlength="60" placeholder="Opcional" value="${esc(p.ciudad || '')}"></label></div>
      <div class="dos"><label class="solo-negocio">Tamaño<select name="tam">${L.TAM.map(t => `<option ${p.tam === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="cant-ia"><label>Cuántos buscar<input type="number" name="cantidad" min="1" step="1" inputmode="numeric" value="${p.cantidad}"></label>
          <div class="rapidos" role="group" aria-label="Cantidades rápidas">${[15, 50, 100, 500, VMIA.cfg.max].map(x => `<button type="button" data-a="cantRapida" data-v="${x}">${fmt(x)}</button>`).join('')}</div>
          <small class="nota">Escribe cualquier número, hasta ${fmt(VMIA.cfg.max)} por búsqueda.</small></div></div>
      <div><span class="lbl">Señales de que te pueden comprar</span>
        <div class="chips-sel solo-negocio">${chipsSel('senal', L.SENALES, p.senales)}</div>
        <div class="chips-sel solo-persona">${chipsSel('senalp', L.SENALES_P, p.senales)}</div>
        <label class="otro">Otra señal (escríbela y la IA la interpreta)<input name="senalOtra" maxlength="120" data-i="senalOtra" placeholder="Ej.: que tengan piscina, techo viejo, que paguen anuncios" value="${esc(p.senalOtra || '')}"></label>
        <p class="interpreta" id="interp">${p.senalOtra ? 'La IA entiende: <b>' + esc(VMIA.interpretar(p.senalOtra)) + '</b>' : ''}</p></div>
      <button class="btn grande" type="submit">${conPro() ? ic('spark') : ic('lock')} Buscar prospectos</button>
    </form>
    <section class="tarj res-ia" id="resIA" aria-live="polite">${!conPro() ? bloqueoIA() : ses.iaRes ? resultadosIA(ses.iaRes) : `<div class="vacio"><span class="orbe">${ic('spark')}</span><h2>Tu lista aparecerá aquí</h2><p>Elige si buscas negocios o personas, la zona y las señales, y toca <b>Buscar prospectos</b>.</p></div>`}</section>
  </div>
  <section class="bloque"><div class="t-cab"><h2>Guion para tu equipo</h2><div class="cab-acc"><button type="button" class="btn sec chico" data-a="generarGuion">${ic('spark')} Crear con el perfil de arriba${lkPro()}</button><button type="button" class="btn sec chico" data-a="copiarGuion">${ic('copiar')} Copiar${lkPro()}</button><button type="button" class="btn chico" data-a="enviarGuion">${ic('enviar')} Enviar a los agentes${lkPro()}</button></div></div>
    <div class="guion tarj" id="guion">${guionHTML(g)}</div></section>
  <section class="bloque"><div class="t-cab"><h2>Automatizaciones con Python</h2><span class="nota">Scripts que buscan, limpian y reparten contactos solos</span></div>
    <div class="autos">${AUTOS.map((x, i) => `<div class="auto"><b>${x.t}</b><code>${x.f}</code><p>${x.d}</p><span class="estado-auto"><i></i>Listo para conectar</span><button type="button" class="btn sec chico" data-a="conectarAuto" data-i="${i}">Conectar${lkPro()}</button></div>`).join('')}</div></section>`;
}
const guionHTML = g => `<ol>${g.llamada.map(([t, x]) => `<li><span><b>${esc(t)}</b>${esc(x)}</span></li>`).join('')}</ol><div><span class="lbl">Primer mensaje por chat</span><p class="burbuja-guion">${esc(g.chat)}</p></div>`;
function bloqueoIA() {
  return `<div class="bloqueo"><div class="bloqueo-fondo" aria-hidden="true">${resultadosIA(VMIA.muestra(), true)}</div>
    <div class="bloqueo-carta"><span class="orbe">${ic('lock')}</span><h2>La IA está en el plan Pro</h2><p>Encuentra negocios o personas, como dueños de casa de registros públicos, en toda América y España. Puntuados y listos para repartir entre tus agentes.</p><button type="button" class="btn grande arena" data-a="planes">Desbloquear desde $${PLANES[1].precio} por agente</button></div></div>`;
}
function resultadosIA(res, vista) {
  const ps = res.prospectos || [], libres = ps.filter(p => !p.asignado).length;
  const opAg = S.agentes.filter(a => a.activo).map(a => `<option value="${a.id}">${esc(a.nombre)}</option>`).join('');
  const ver = Math.min(ps.length, ses.iaVer || 100);
  return `<div class="t-cab"><div><h2>${fmt(ps.length)} prospectos encontrados</h2><span class="nota">Ordenados por puntuación · ${esc(res.fuente || '')}${libres < ps.length ? ` · ${libres} sin asignar` : ''}</span></div>
    ${vista ? '' : `<div class="cab-acc"><button type="button" class="btn chico" data-a="repartir">${ic('users')} Repartir entre mi equipo</button><button type="button" class="btn sec chico" data-a="exportarIA">${ic('bajar')} Exportar</button></div>`}</div>
  <ol class="pros-lista">${ps.slice(0, ver).map((p, i) => { const col = p.puntuacion >= 80 ? '#4F9D7A' : p.puntuacion >= 65 ? '#B89B7E' : '#9A9CA3'; return `<li class="pros" style="--d:${Math.min(i, 12) * 40}ms"><span class="rank">${i + 1}</span>
    <div><b>${esc(p.nombre)}</b><small>${esc(p.rubro)} · ${esc(p.ciudad)}${p.pais ? ', ' + esc(p.pais) : ''} · ${esc(p.tel)}</small>${p.detalle ? `<small class="det">${esc(p.detalle)}</small>` : ''}<div class="razones">${(p.razones || []).map(r => `<span class="chip">${esc(r)}</span>`).join('')}</div></div>
    <div class="score" title="Puntuación ${p.puntuacion} de 100"><svg viewBox="0 0 36 36"><circle r="15.915" cx="18" cy="18" stroke="#EDE7E0"/><circle r="15.915" cx="18" cy="18" stroke="${col}" stroke-dasharray="${p.puntuacion} 100" stroke-linecap="round"/></svg><b>${p.puntuacion}</b></div>
    ${vista ? '' : p.asignado ? `<span class="asignado">${ic('check')} ${esc(p.asignado)}</span>` : `<select class="asignar-sel" data-c="asignarA" data-i="${i}" aria-label="Asignar a un agente"><option value="">Asignar a…</option>${opAg}</select>`}</li>`; }).join('')}</ol>
  ${ver < ps.length ? `<div class="mas"><button type="button" class="btn sec chico" data-a="iaMas">Mostrar más (${fmt(ps.length - ver)} restantes)</button></div>` : ''}`;
}
function asignarProspecto(p, agId) {
  const a = S.agentes.find(x => x.id === agId); if (!a) return null;
  const n = telNorm(p.tel); if (n && (S.noLlamar.includes(n) || S.clientes.some(c => telNorm(c.tel) === n))) { p.asignado = 'Ya estaba en tus clientes'; return a; }
  S.clientes.unshift({ id: uid(), contacto: p.contacto || p.nombre, negocio: p.nombre, rubro: p.rubro, ciudad: p.ciudad + (p.pais && p.pais !== 'Honduras' ? ', ' + p.pais : ''), tel: p.tel, correo: '', agente: a.id, estado: 'pendiente',
    nota: 'Prospecto de IA · ' + [p.detalle, ...(p.razones || [])].filter(Boolean).join(' · '), extra: {} });
  p.asignado = primer(a.nombre);
  return a;
}
function modalRepartir() {
  const ps = ses.iaRes ? ses.iaRes.prospectos : [], libres = ps.filter(p => !p.asignado).length, act = S.agentes.filter(a => a.activo);
  if (!libres) return aviso('Ya repartiste todos. Busca más prospectos.');
  const cada = Math.max(1, Math.min(5, Math.floor(libres / Math.max(1, act.length))));
  modal(`<form class="form" data-f="repartir" novalidate>${cabModal('Repartir prospectos', 'IA y scripts', `<p class="sub">${libres} sin asignar. Los mejores se reparten primero y parejo entre los agentes.</p>`)}
    <label>¿Cuántos a cada agente?<select name="cada">${[1, 2, 3, 5, 10, 15, 20, 25].map(n => `<option value="${n}" ${n === cada ? 'selected' : ''}>${n} cada uno</option>`).join('')}<option value="p">Personalizado (uno por uno)</option></select></label>
    <fieldset><legend>Agentes</legend>${act.map(a => `<div class="rep-fila"><label class="check"><input type="checkbox" name="ag" value="${a.id}" checked><span>${esc(a.nombre)}</span></label><input type="number" name="n_${a.id}" min="0" max="500" value="${cada}" aria-label="Cantidad para ${esc(a.nombre)}"></div>`).join('')}</fieldset>
    <p class="nota" id="repTot"></p><p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">${ic('users')} Repartir</button></div></form>`);
  const f = $('#capa form'), tot = () => {
    if (!f.isConnected) return;
    let t = 0; $$('input[name=ag]', f).forEach(c => { const n = $(`input[name="n_${c.value}"]`, f); n.disabled = !c.checked; if (c.checked) t += Math.max(0, parseInt(n.value, 10) || 0); });
    $('#repTot', f).innerHTML = t > libres ? `Pediste <b>${t}</b> pero hay <b>${libres}</b>: se repartirán ${libres}.` : `Se repartirán <b>${t}</b> de ${libres} prospectos.`;
  };
  f.addEventListener('change', e => { if (e.target.name === 'cada' && e.target.value !== 'p') $$('input[type=number]', f).forEach(n => { n.value = e.target.value; }); tot(); });
  f.addEventListener('input', e => { if (e.target.type === 'number') $('select[name=cada]', f).value = 'p'; tot(); });
  tot();
}


/* ---------- DIALER PROPIO (el manager conecta su proveedor; él paga sus minutos) ---------- */
const DIALERS = {
  twilio: { nombre: 'Twilio', ej: 'EE. UU., Canadá, España', campos: [['cuenta', 'Account SID', 'AC…', 'text'], ['clave', 'Auth Token', '', 'password']],
    valida: v => /^AC[0-9a-f]{32}$/i.test(v.cuenta) && v.clave.length >= 32 ? '' : 'El Account SID empieza con "AC" y tiene 34 caracteres; el Auth Token tiene 32.',
    conectar: ['Entra a <b>console.twilio.com</b> con tu cuenta.', 'En la página de inicio, en "Account Info", copia el <b>Account SID</b> y el <b>Auth Token</b> (pulsa "Show" para verlo).', 'Ve a <b>Phone Numbers › Manage › Active numbers</b> y copia el número que vas a usar para llamar (con el + y el código del país).', 'En <b>Voice › Settings › Geo permissions</b> activa los países a los que van a llamar tus agentes.', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['Crea tu cuenta en <b>twilio.com</b> (botón "Sign up") y verifica tu correo y tu teléfono.', 'Pulsa <b>Upgrade</b> para pasar a cuenta pagada y carga saldo (con $20 puedes empezar).', 'En <b>Phone Numbers › Buy a number</b> compra un número del país desde donde quieres que te vean llamar, con la casilla "Voice".', 'Para números de España o Latinoamérica Twilio pide documentos (dirección e identificación); súbelos en <b>Regulatory Compliance</b>.', 'Listo: sigue los pasos de "Conectar mi cuenta".'] },
  telnyx: { nombre: 'Telnyx', ej: 'EE. UU. (la más barata), México', campos: [['cuenta', 'API Key', 'KEY…', 'password'], ['clave', 'Connection ID', 'número de la conexión', 'text']],
    valida: v => /^KEY/.test(v.cuenta) && v.cuenta.length >= 20 && /^\d{6,}$/.test(v.clave) ? '' : 'La API Key empieza con "KEY" y el Connection ID son solo números.',
    conectar: ['Entra a <b>portal.telnyx.com</b>.', 'En <b>Account Settings › Keys & Credentials › API Keys</b> crea una clave y cópiala.', 'En <b>Voice › Programmable Voice</b> crea una aplicación (o abre la que tengas) y copia su <b>Connection ID</b>.', 'En <b>Voice › Outbound Voice Profiles</b> permite los países a los que van a llamar.', 'Pega los datos aquí con tu número y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['Crea tu cuenta en <b>telnyx.com</b> y completa la verificación de identidad que te piden.', 'Carga saldo en <b>Billing</b>.', 'Compra un número en <b>Numbers › Search & Buy</b> (con voz).', 'Crea una aplicación de voz en <b>Voice › Programmable Voice</b> y asígnale tu número.', 'Listo: sigue los pasos de "Conectar mi cuenta".'] },
  plivo: { nombre: 'Plivo', ej: 'México, Colombia', campos: [['cuenta', 'Auth ID', 'MA…', 'text'], ['clave', 'Auth Token', '', 'password']],
    valida: v => /^[MS]A[A-Z0-9]{18}$/i.test(v.cuenta) && v.clave.length >= 20 ? '' : 'El Auth ID empieza con "MA" (20 caracteres) y el Auth Token es largo.',
    conectar: ['Entra a <b>console.plivo.com</b>.', 'En la página de inicio copia el <b>Auth ID</b> y el <b>Auth Token</b>.', 'En <b>Phone Numbers › Your Numbers</b> copia el número que vas a usar.', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['Crea tu cuenta en <b>plivo.com</b> y verifica tu correo y teléfono.', 'Carga crédito en <b>Billing</b>.', 'Compra un número en <b>Phone Numbers › Buy Numbers</b> (con voz). Para algunos países piden documentos.', 'Listo: sigue los pasos de "Conectar mi cuenta".'] },
  sip: { nombre: 'Otra compañía (SIP)', ej: 'Tigo, Claro, Movistar y otras', campos: [['servidor', 'Servidor SIP', 'p. ej. sip.tucompania.com', 'text'], ['usuario', 'Usuario', '', 'text'], ['clave', 'Contraseña', '', 'password']],
    valida: v => /^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$|^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/i.test(v.servidor) && v.usuario && v.clave ? '' : 'Revisa el servidor (una dirección como sip.compania.com o una IP), el usuario y la contraseña.',
    conectar: ['Busca los datos que te entregó tu compañía al contratar la troncal SIP: <b>servidor</b>, <b>puerto</b>, <b>usuario</b>, <b>contraseña</b> y <b>número de salida</b>.', 'Si la compañía te pidió una IP para autorizar las llamadas, dale la de V&M Mode: aparece aquí al conectar.', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>.', 'V&M Mode enlaza tu línea con el navegador de tus agentes por medio de su puente; tú no instalas nada.', 'Haz una llamada de prueba desde la vista de un agente.'],
    conseguir: ['Llama o escribe a <b>ventas empresariales</b> de tu compañía (Tigo Empresas, Claro Empresas, etc.).', 'Pide una <b>troncal SIP</b> (no una línea normal ni una centralita).', 'Diles <b>cuántos agentes llamarán al mismo tiempo</b>: esos son los "canales" (10 agentes = 10 canales).', 'Pide la <b>tarifa por minuto a celulares y a fijos</b>, el costo mensual por canal y un <b>número de salida</b> (DID).', 'Pide que funcione con <b>registro por usuario y contraseña</b> y códec <b>G.711</b>, y confirma que permiten grabar llamadas.', 'Cuando te entreguen los datos, sigue los pasos de "Conectar mi cuenta".'] }
};
const dialerTxt = () => S.dialer ? `${DIALERS[S.dialer.prov].nombre} · ${S.dialer.numero}` : 'Línea de prueba de V&M (llamadas simuladas)';
function vDialer() {
  const d = S.dialer, prov = ses.dprov || (d && d.prov) || 'twilio', P = DIALERS[prov];
  const pasos = l => `<ol class="pasos-g">${l.map(t => `<li>${t}</li>`).join('')}</ol>`;
  return `<div class="dialer">
  <div class="tarj dial-estado ${d ? 'ok' : ''}"><div><span class="lbl">Línea de llamadas</span><b>${esc(dialerTxt())}</b>
    <p class="nota">${d ? `Conectado el ${new Date(d.fecha).toLocaleDateString(LOC())} · cuenta ${esc(d.mask)}. Los minutos los cobra ${esc(DIALERS[d.prov].nombre)} directo a tu cuenta.` : 'Conecta tu propio proveedor: tú le pagas los minutos directo y V&M Mode solo usa tu línea para que tus agentes llamen desde aquí.'}</p>${d && d.prov === 'sip' ? `<p class="nota puente">${esc(puenteTxt())}</p>` : ''}</div>
    ${d ? '<button type="button" class="btn sec chico" data-a="dialerQuitar">Desconectar</button>' : ''}</div>
  <h2 class="tit-sec">1. Elige tu proveedor</h2>
  <div class="dial-provs" role="radiogroup" aria-label="Proveedor">${Object.entries(DIALERS).map(([k, v]) => `<button type="button" role="radio" aria-checked="${k === prov}" class="opc ${k === prov ? 'on' : ''}" data-a="dialerProv" data-v="${k}"><b>${v.nombre}</b><span class="nota">${v.ej}</span></button>`).join('')}</div>
  <div class="rej-dial">
    <form class="tarj form" data-f="dialer" autocomplete="off"><h2 class="tit-sec" style="margin:0">2. Pega tus datos de ${esc(P.nombre)}</h2>
      ${P.campos.map(([n, t, ph, ty]) => `<label>${t}<input name="${n}" type="${ty}" placeholder="${ph}" autocomplete="off" spellcheck="false"></label>`).join('')}
      ${prov === 'sip' ? `<p class="nota puente">El puente de V&M cuesta $${PUENTE} por agente al mes. Los minutos te los cobra tu compañía.</p>` : ''}
      ${prov === 'sip' ? '<div class="dos"><label>Puerto<input name="puerto" type="number" value="5060" min="1" max="65535"></label><label>Transporte<select name="transporte"><option>UDP</option><option>TCP</option><option>TLS</option></select></label></div>' : ''}
      <label>Número de salida (con + y código de país)<input name="numero" inputmode="tel" placeholder="p. ej. +504 2200 0000"></label>
      <p class="nota-legal">${ic('lock')}En este demo no se guarda ninguna clave. En la versión real se guardan cifradas y nunca se vuelven a mostrar.</p>
      <div class="m-pie"><button class="btn" type="submit">Probar y conectar</button></div></form>
    <div class="guias">
      <details class="tarj guia" open><summary>Conectar mi cuenta de ${esc(P.nombre)}, paso a paso</summary>${pasos(P.conectar)}</details>
      <details class="tarj guia"><summary>¿No tienes ${prov === 'sip' ? 'troncal SIP' : 'cuenta de ' + esc(P.nombre)}? Cómo conseguirla</summary>${pasos(P.conseguir)}</details>
      <details class="tarj guia"><summary>¿Cuál me conviene según mi país?</summary><ul class="pasos-g">
        <li><b>EE. UU. y Canadá:</b> Telnyx (la más barata) o Twilio.</li><li><b>México y Colombia:</b> Plivo o Telnyx.</li>
        <li><b>España:</b> Twilio o Telnyx con número español.</li><li><b>Honduras y Centroamérica:</b> una troncal SIP de Tigo o Claro Empresas; llamar dentro del país suele salir mucho más barato que con proveedores de afuera.</li></ul>
        <p class="nota">Los precios cambian: compáralos en la página de cada proveedor antes de contratar.</p></details>
    </div></div></div>`;
}

/* ---------- CHATS PROPIOS (el manager conecta sus canales; los mensajes los cobra cada proveedor, si cobra) ---------- */
const TOKEN_OK = t => t.length >= 40 ? '' : 'El token es largo (más de 40 caracteres). Cópialo completo.';
const CANALES = {
  whatsapp: { nombre: 'WhatsApp', ej: 'Tu número de WhatsApp Business', costo: 'Contestar dentro de 24 horas es gratis. Si tu agente escribe primero, Meta cobra unos centavos por mensaje directo a tu tarjeta.',
    campos: [['numero', 'Número de WhatsApp (con + y código de país)', 'p. ej. +504 9999 0000', 'tel'], ['cuenta', 'ID de la cuenta de WhatsApp Business', 'solo números', 'text'], ['clave', 'Token de acceso', '', 'password']],
    valida: v => !/^\+\d{8,15}$/.test((v.numero || '').replace(/[\s()-]/g, '')) ? 'Escribe el número con + y el código del país, por ejemplo +504 9999 0000.' : !/^\d{10,20}$/.test(v.cuenta) ? 'El ID de la cuenta de WhatsApp Business son solo números (unos 15).' : TOKEN_OK(v.clave),
    ver: v => v.numero,
    conectar: ['Entra a <b>business.facebook.com</b> con la cuenta de Facebook de tu negocio.', 'Ve a <b>WhatsApp Manager › Números de teléfono</b> y copia tu número y el <b>ID de la cuenta de WhatsApp Business</b>.', 'En <b>Configuración del negocio › Usuarios del sistema</b> crea un usuario llamado "V&M Mode", dale acceso a tu cuenta de WhatsApp y pulsa <b>Generar token</b> con los permisos <b>whatsapp_business_messaging</b> y <b>whatsapp_business_management</b>.', 'En <b>WhatsApp Manager › Pagos</b> agrega tu tarjeta: Meta te cobra a ti directo, no a V&M.', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>. En la versión real basta con el botón "Conectar con Facebook" y estos datos se llenan solos.'],
    conseguir: ['Elige un número que <b>no esté</b> en la app de WhatsApp del celular (o bórralo de ahí primero). Puede ser un fijo de la empresa o uno comprado en Twilio o Telnyx.', 'Crea la cuenta de tu negocio en <b>business.facebook.com</b>.', 'En <b>WhatsApp Manager</b> pulsa <b>Agregar número de teléfono</b>, escribe el nombre que verán tus clientes y confírmalo con el código que te llega por SMS o llamada.', 'Verifica tu negocio en <b>Configuración › Centro de seguridad</b> para poder escribirle a más personas al día.', 'Listo: sigue los pasos de "Conectar".'] },
  messenger: { nombre: 'Messenger', ej: 'Tu página de Facebook', costo: 'Gratis. Facebook no cobra los mensajes.',
    campos: [['nombre', 'Nombre de tu página de Facebook', 'p. ej. Techos del Norte', 'text'], ['cuenta', 'ID de la página', 'solo números', 'text'], ['clave', 'Token de acceso', '', 'password']],
    valida: v => !v.nombre ? 'Escribe el nombre de tu página.' : !/^\d{8,20}$/.test(v.cuenta) ? 'El ID de la página son solo números.' : TOKEN_OK(v.clave),
    ver: v => v.nombre,
    conectar: ['Entra a <b>business.facebook.com</b> con la cuenta que administra tu página.', 'En <b>Configuración del negocio › Cuentas › Páginas</b> abre tu página y copia su <b>ID</b>.', 'En <b>Usuarios del sistema</b> genera un token con acceso a tu página y el permiso <b>pages_messaging</b> (puedes usar el mismo usuario "V&M Mode" de WhatsApp).', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['Necesitas una <b>página</b> de Facebook del negocio, no un perfil personal.', 'Créala en <b>facebook.com/pages/create</b> con el nombre, la categoría y la foto de tu negocio.', 'Agrégala a tu cuenta de <b>business.facebook.com</b> en <b>Cuentas › Páginas › Agregar</b>.', 'Listo: sigue los pasos de "Conectar".'] },
  instagram: { nombre: 'Instagram', ej: 'Mensajes directos', costo: 'Gratis. Instagram no cobra los mensajes.',
    campos: [['usuario', 'Usuario de Instagram', '@tunegocio', 'text'], ['cuenta', 'ID de la cuenta de Instagram', 'solo números', 'text'], ['clave', 'Token de acceso', '', 'password']],
    valida: v => !/^@?[a-z0-9._]{1,30}$/i.test(v.usuario) ? 'Escribe tu usuario de Instagram, por ejemplo @tunegocio.' : !/^\d{8,20}$/.test(v.cuenta) ? 'El ID de la cuenta de Instagram son solo números.' : TOKEN_OK(v.clave),
    ver: v => '@' + v.usuario.replace(/^@/, ''),
    conectar: ['Tu Instagram debe ser <b>cuenta profesional</b> y estar <b>vinculada a la página de Facebook</b> de tu negocio.', 'En <b>business.facebook.com › Cuentas › Cuentas de Instagram</b> copia el <b>ID</b> de tu cuenta.', 'Usa el token del usuario "V&M Mode" con el permiso <b>instagram_manage_messages</b>.', 'En la app de Instagram ve a <b>Configuración › Mensajes</b> y activa <b>Permitir acceso a los mensajes</b>.', 'Pega los datos aquí y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['En la app de Instagram ve a <b>Configuración › Tipo de cuenta</b> y cámbiala a <b>cuenta profesional</b> (Empresa).', 'En <b>Centro de cuentas</b> vincúlala con la página de Facebook de tu negocio.', 'Agrégala a <b>business.facebook.com</b> en <b>Cuentas › Cuentas de Instagram</b>.', 'Listo: sigue los pasos de "Conectar".'] },
  sms: { nombre: 'SMS', ej: 'Con el número de tu dialer', costo: 'Tu proveedor cobra cada mensaje (en EE. UU. cerca de $0.01; en Latinoamérica más).',
    campos: [['numero', 'Número para mensajes (con + y código de país)', 'p. ej. +1 713 555 0100', 'tel']],
    valida: v => !(S.dialer && S.dialer.prov !== 'sip') ? 'Primero conecta tu dialer con Twilio, Telnyx o Plivo en la pestaña Dialer: los SMS salen de esa misma cuenta.' : /^\+\d{8,15}$/.test((v.numero || '').replace(/[\s()-]/g, '')) ? '' : 'Escribe el número con + y el código del país, por ejemplo +1 713 555 0100.',
    ver: v => v.numero,
    conectar: ['Conecta primero tu dialer con <b>Twilio, Telnyx o Plivo</b> en la pestaña <b>Dialer</b>: los SMS salen de esa misma cuenta.', 'Revisa en tu proveedor que tu número tenga la casilla <b>SMS</b> activada.', 'Si vas a escribir a EE. UU., registra tu número para mensajes de empresa (<b>A2P 10DLC</b>) en tu proveedor; sin ese registro los mensajes se bloquean.', 'Escribe el número aquí y pulsa <b>Probar y conectar</b>.'],
    conseguir: ['Si tu número no tiene SMS, compra uno que sí lo tenga en tu proveedor (casillas "Voice" y "SMS").', 'Tigo y Claro por troncal SIP normalmente no envían SMS: para SMS usa Twilio, Telnyx o Plivo.', 'Listo: sigue los pasos de "Conectar".'] },
  web: { nombre: 'Chat de tu página', ej: 'La burbuja de "Escríbenos"', costo: 'Gratis. Es el chat propio de V&M Mode y no usa número de teléfono.',
    campos: [['sitio', 'Dirección de tu página web', 'https://tunegocio.com', 'url']],
    valida: v => /^https?:\/\/[^\s/]+\.[^\s]{2,}$/i.test(v.sitio) ? '' : 'Escribe la dirección completa, por ejemplo https://tunegocio.com',
    ver: v => v.sitio.replace(/^https?:\/\//, '').replace(/\/$/, ''),
    conectar: ['Escribe la dirección de tu página y pulsa <b>Probar y conectar</b>.', 'Aparece un <b>código</b>: cópialo con el botón <b>Copiar</b>.', 'Pégalo en tu página justo antes de <b>&lt;/body&gt;</b>. En WordPress, Wix o Foundable va en <b>Código personalizado</b>.', 'Abre tu página: verás la burbuja de chat. Lo que escriban tus visitantes les llega a tus agentes aquí.'],
    conseguir: ['El chat se pone en cualquier página web donde puedas pegar un código.', '¿No tienes página? <b>V&M Projects</b> te la hace y deja el chat ya instalado.'] }
};
const chatsOn = () => Object.keys(S.canales || {}).filter(k => CANALES[k]);
const chatsTxt = () => chatsOn().length ? chatsOn().map(k => CANALES[k].nombre).join(' · ') : 'Chats de ejemplo (simulados)';
const codigoWeb = () => `<script src="https://chat.vmmode.app/w.js" data-empresa="${(S.empresa || 'mi-empresa').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}" async></script>`;
function vCanales() {
  const C = S.canales || {}, can = ses.ccanal || 'whatsapp', P = CANALES[can], d = C[can];
  const pasos = l => `<ol class="pasos-g">${l.map(t => `<li>${t}</li>`).join('')}</ol>`;
  return `<div class="dialer">
  <div class="tarj dial-estado ${chatsOn().length ? 'ok' : ''}"><div><span class="lbl">Canales de chat</span><b>${esc(chatsTxt())}</b>
    <p class="nota">Conecta los canales de tu negocio. Todos tus agentes contestan desde el mismo número o página, y tú lees todo en Llamadas y chats. V&M no cobra los mensajes.</p></div></div>
  <h2 class="tit-sec">1. Elige el canal</h2>
  <div class="dial-provs canales" role="radiogroup" aria-label="Canal">${Object.entries(CANALES).map(([k, v]) => `<button type="button" role="radio" aria-checked="${k === can}" class="opc ${k === can ? 'on' : ''}" data-a="chatCanal" data-v="${k}"><b>${v.nombre}${C[k] ? ' <span class="pill-ok">Conectado</span>' : ''}</b><span class="nota">${v.ej}</span></button>`).join('')}</div>
  <div class="rej-dial">
    ${d ? `<div class="tarj form canal-ok"><h2 class="tit-sec" style="margin:0">${esc(P.nombre)} conectado</h2>
      <p><b>${esc(d.ver)}</b></p><p class="nota">Conectado el ${new Date(d.fecha).toLocaleDateString(LOC())}${d.mask ? ' · cuenta ' + esc(d.mask) : ''}.</p>
      <p class="nota puente">${esc(P.costo)}</p>
      ${can === 'web' ? `<label>Código para tu página<textarea class="codigo" readonly rows="3">${esc(codigoWeb())}</textarea></label>` : ''}
      <div class="m-pie">${can === 'web' ? '<button type="button" class="btn" data-a="copiarCodigo">Copiar código</button>' : ''}<button type="button" class="btn sec" data-a="chatQuitar" data-v="${can}">Desconectar</button></div></div>`
    : `<form class="tarj form" data-f="chats" autocomplete="off"><h2 class="tit-sec" style="margin:0">2. Conecta ${esc(P.nombre)}</h2>
      ${P.campos.map(([n, t, ph, ty]) => `<label>${t}<input name="${n}" type="${ty === 'tel' ? 'text' : ty}" ${ty === 'tel' ? 'inputmode="tel"' : ''} placeholder="${ph}" autocomplete="off" spellcheck="false"></label>`).join('')}
      <p class="nota puente">${esc(P.costo)}</p>
      ${P.campos.some(c => c[3] === 'password') ? `<p class="nota-legal">${ic('lock')}En este demo no se guarda ningún token. En la versión real se guardan cifrados y nunca se vuelven a mostrar.</p>` : ''}
      <div class="m-pie"><button class="btn" type="submit">Probar y conectar</button></div></form>`}
    <div class="guias">
      <details class="tarj guia" open><summary>Conectar ${esc(P.nombre)}, paso a paso</summary>${pasos(P.conectar)}</details>
      <details class="tarj guia"><summary>${can === 'web' ? '¿Dónde lo puedo poner?' : `¿No tienes ${esc(P.nombre)} para tu negocio? Cómo tenerlo`}</summary>${pasos(P.conseguir)}</details>
      <details class="tarj guia"><summary>¿Cuánto cuesta cada canal?</summary><ul class="pasos-g">
        <li><b>Chat de tu página, Messenger e Instagram:</b> gratis.</li><li><b>WhatsApp:</b> gratis si contestas dentro de 24 horas; si tu agente escribe primero, Meta cobra centavos por mensaje a tu tarjeta.</li>
        <li><b>SMS:</b> lo cobra tu proveedor del dialer por cada mensaje.</li></ul>
        <p class="nota">Los precios los pone cada compañía y pueden cambiar.</p></details>
    </div></div></div>`;
}

/* ---------- PERSONALIZAR ---------- */
const TABS_P = [['legal', 'Empresa y leyes'], ['res', 'Botones de resultado'], ['est', 'Estados'], ['campos', 'Campos'], ['vista', 'Vista del agente'], ['auto', 'Automatizaciones'], ['nollamar', 'No llamar'], ['dialer', 'Dialer'], ['chats', 'Chats'], ['integ', 'Integraciones'], ['cuenta', 'Plan y cuenta']];
function vPers() {
  const t = ses.pt || 'res';
  return `<div class="cab"><div><p class="sup">Personalizar</p><h1>Hazlo a tu medida</h1><p class="sub">Los botones, estados y campos que definas aquí son los que verán tus agentes.</p></div></div>
  <div class="tabs" role="tablist">${TABS_P.map(([v, n]) => `<button type="button" role="tab" aria-selected="${t === v}" class="${t === v ? 'on' : ''}" data-a="persTab" data-v="${v}">${n}</button>`).join('')}</div>
  
  ${PERS[t]()}`;
}
const filaRes = d => `<div class="fila-ed" data-id="${esc(d.id || '')}"><input type="color" value="${d.color}" aria-label="Color"><input class="nom" value="${esc(d.nombre)}" maxlength="40" aria-label="Nombre del botón" placeholder="Nombre del botón">
  <select aria-label="Cómo cuenta">${Object.entries(CUENTA).map(([k, v]) => `<option value="${k}" ${d.cuenta === k ? 'selected' : ''}>${v}</option>`).join('')}</select><label class="check pag-c" title="Al marcarlo, el agente elige cuándo volver a llamar"><input type="checkbox" class="vol" ${d.volver ? 'checked' : ''}><span>Pide fecha</span></label><button type="button" class="btn-icono" data-a="quitarFila" aria-label="Quitar">${ic('x')}</button></div>`;
const filaEst = e => `<div class="fila-ed" data-id="${esc(e.id || '')}"><input type="color" value="${e.color}" aria-label="Color"><input class="nom" value="${esc(e.nombre)}" maxlength="30" aria-label="Nombre del estado" placeholder="Nombre del estado">
  <select aria-label="Tipo">${Object.entries(TIPOS_EST).map(([k, v]) => `<option value="${k}" ${e.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select><label class="check pag-c"><input type="checkbox" class="pag" ${esPagado(e) ? 'checked' : ''}><span>Se paga</span></label><button type="button" class="btn-icono" data-a="quitarFila" aria-label="Quitar">${ic('x')}</button></div>`;
const filaCampo = c => `<div class="fila-ed dos-c" data-id="${esc(c.id || '')}"><input class="nom" value="${esc(c.nombre)}" maxlength="40" aria-label="Nombre del campo" placeholder="Nombre del campo">
  <select aria-label="Tipo de campo">${Object.entries(TIPOS_CAMPO).map(([k, v]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select><button type="button" class="btn-icono" data-a="quitarFila" aria-label="Quitar">${ic('x')}</button></div>`;
const PERS = {
  legal: () => vLegal(),
  dialer: () => vDialer(),
  chats: () => vCanales(),
  res: () => `<div class="rej-pers"><form class="tarj form" data-f="persRes"><div class="editor" id="ed">${S.disposiciones.map(filaRes).join('')}</div>
    <div class="m-pie" style="justify-content:space-between"><button type="button" class="btn sec" data-a="agregarFila" data-t="res">${ic('plus')} Agregar botón</button><button class="btn" type="submit">Guardar cambios</button></div></form>
    <div class="tarj previa"><span class="lbl">Así lo verá el agente</span><div class="disp-grid" id="previa">${previaDisp(S.disposiciones)}</div></div></div>`,
  est: () => `<form class="tarj form" data-f="persEst"><div class="editor" id="ed">${S.estados.map(filaEst).join('')}</div>
    <div class="m-pie" style="justify-content:space-between"><button type="button" class="btn sec" data-a="agregarFila" data-t="est">${ic('plus')} Agregar estado</button><button class="btn" type="submit">Guardar cambios</button></div></form>`,
  campos: () => `<form class="tarj form" data-f="persCampos"><p class="sub" style="margin:0">Datos extra que el agente llena en la ficha de cada cliente.</p><div class="editor" id="ed">${S.campos.map(filaCampo).join('')}</div>
    <div class="m-pie" style="justify-content:space-between"><button type="button" class="btn sec" data-a="agregarFila" data-t="campos">${ic('plus')} Agregar campo</button><button class="btn" type="submit">Guardar cambios</button></div></form>`,
  vista: () => { const v = S.vista; return `<form class="tarj form" data-f="persVista"><fieldset><legend>Datos que ve el agente en cada cliente</legend>
    ${[['telefono', 'Teléfono'], ['correo', 'Correo'], ['ciudad', 'Ciudad'], ['rubro', 'Tipo de negocio'], ['notas', 'Notas'], ['campos', 'Campos personalizados']].map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}" ${v[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
    <label>Meta diaria de llamadas y chats por agente<input type="number" name="meta" min="1" max="500" value="${v.meta}"></label>
    <fieldset><legend>Llamadas</legend><label class="check"><input type="checkbox" name="grabar" ${v.grabar ? 'checked' : ''}><span>Grabar las llamadas (avisa al cliente cuando la ley lo pida)</span></label>
      <label>Mensaje de voz pregrabado<textarea name="buzon" rows="3" maxlength="400">${esc(v.buzon)}</textarea><small class="ayuda">Se deja con el botón "Dejar mensaje" cuando sale el buzón. Puedes usar {cliente}, {agente}, {empresa} y {negocio}. En la versión publicada se graba con tu voz.</small></label></fieldset>
    <div class="m-pie"><button class="btn" type="submit">Guardar cambios</button></div></form>`; },
  auto: () => (ses.demo || conPro()) ? vAuto() : vLockPro('Automatizaciones', 'Reglas que avisan, agendan y mandan WhatsApp solas cada vez que un agente marca un resultado.'),
  nollamar: () => vNoLlamar(),
  integ: () => (ses.demo || conPro()) ? vInteg() : vLockPro('Integraciones', 'Manda cada cita a Google Calendar y cada resultado a tu propio sistema o a Zapier.'),
  cuenta: () => vCuentaPlan()
};
const filaRegla = r => `<div class="fila-regla ${r.acc === 'recordar' ? 'con-dias' : ''}"><span>Cuando marquen</span><select name="disp" aria-label="Resultado">${S.disposiciones.map(d => `<option value="${d.id}" ${d.id === r.disp ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select><span>→</span>
  <select name="acc" aria-label="Acción" data-c="reglaAcc">${Object.entries(ACCIONES).map(([k, t]) => `<option value="${k}" ${k === r.acc ? 'selected' : ''}>${t}</option>`).join('')}</select>
  <label class="dias-r">días<input type="number" name="dias" min="1" max="365" value="${r.dias || 30}" aria-label="Días"></label><button type="button" class="btn-icono" data-a="quitarRegla" aria-label="Quitar regla">${ic('x')}</button></div>`;
const vLockPro = (t, d) => `<section class="tarj bloq-v"><span class="orbe">${ic('lock')}</span><h2>${t} viene con el plan Pro</h2><p>${d}</p><div class="ent-botones"><button type="button" class="btn arena" data-a="planes">${ic('corona')} Ver planes</button></div></section>`;
function vAuto() {
  const rp = S.reporte;
  return `<div class="cuenta-g"><form class="tarj form" data-f="persAuto"><h2 class="tit-sec">Reglas automáticas</h2><p class="nota">Se ejecutan solas cada vez que un agente marca un resultado.</p>
    <div class="editor" id="reglas">${S.reglas.map(filaRegla).join('') || ''}</div>
    <div class="m-pie" style="justify-content:space-between"><button type="button" class="btn sec" data-a="agregarRegla">${ic('plus')} Agregar regla</button><button class="btn" type="submit">Guardar reglas</button></div>
    <p class="nota-legal">${ic('lock')}En el demo los WhatsApp que mandan las reglas son simulados.</p></form>
  <form class="tarj form" data-f="persReporte"><h2 class="tit-sec">Reporte diario por correo</h2><p class="nota">Cada tarde te llega un resumen con llamadas, citas y horas de cada agente.</p>
    <label class="check"><input type="checkbox" name="on" ${rp.on ? 'checked' : ''}><span>Enviarme el reporte todos los días</span></label>
    <div class="dos"><label>Correo<input type="email" name="correo" maxlength="120" value="${esc(rp.correo)}" placeholder="tu@empresa.com"></label><label>Hora<input type="time" name="hora" value="${esc(rp.hora)}"></label></div>
    <div class="m-pie"><button type="button" class="btn sec" data-a="reporte">Ver el reporte de hoy</button><button class="btn" type="submit">Guardar</button></div>
    <p class="nota-legal">${ic('lock')}En el demo no se envía ningún correo.</p></form></div>`;
}
function vNoLlamar() {
  const nombre = n => { const c = S.clientes.find(x => telNorm(x.tel) === n); return c ? `${esc(c.negocio)} · ${esc(c.tel)}` : 'Número ' + n; };
  return `<div class="cuenta-g"><form class="tarj form" data-f="noLlamar"><h2 class="tit-sec">Agregar un número</h2><p class="nota">Nadie de tu equipo lo podrá llamar, y si viene en una lista que subas, se salta.</p>
    <label>Teléfono<input name="tel" inputmode="tel" maxlength="30" placeholder="+504 9999-9999"></label><p class="error" role="alert" hidden></p>
    <div class="m-pie"><button class="btn" type="submit">${ic('lock')} Bloquear número</button></div></form>
  <div class="tarj"><h2 class="tit-sec">Lista de No llamar (${S.noLlamar.length})</h2>
    ${S.noLlamar.length ? `<ul class="nl-l">${S.noLlamar.map(n => `<li><span>${nombre(n)}</span><button type="button" class="btn sec chico" data-a="quitarNoLlamar" data-v="${esc(n)}">Quitar</button></li>`).join('')}</ul>` : '<p class="nota">Todavía no hay números. Los agentes también pueden agregarlos desde la ficha con "No volver a llamar".</p>'}</div></div>`;
}
function vInteg() {
  const I = S.integ, ej = JSON.stringify({ evento: 'cita', empresa: S.empresa, agente: 'Andrea Mejía', cliente: { negocio: 'Restaurante El Buen Sabor', telefono: '+504 9988-7766' }, cita: { fecha: claveDia(new Date()), hora: '10:00', modalidad: 'Videollamada' } }, null, 2);
  return `<div class="cuenta-g">
  <div class="tarj"><h2 class="tit-sec">Google Calendar ${I.gcal ? '<span class="pill-ok">Conectado</span>' : ''}</h2><p class="nota">Cada cita que agenden tus agentes aparece en tu calendario, con el teléfono y los detalles del cliente.</p>
    <div class="m-pie" style="justify-content:flex-start">${I.gcal ? `<span class="nota">Conectado el ${fechaL(I.gcal)}</span><button type="button" class="btn sec chico" data-a="gcal">Desconectar</button>` : `<button type="button" class="btn chico" data-a="gcal">${ic('enlace')} Conectar con Google</button>`}</div>
    <p class="nota-legal">${ic('lock')}En el demo la conexión es simulada.</p></div>
  <form class="tarj form" data-f="webhook"><h2 class="tit-sec">Webhook y Zapier ${I.hook ? '<span class="pill-ok">Activo</span>' : ''}</h2><p class="nota">Manda cada cita o resultado a tu propio sistema, a una hoja de Google o a Zapier.</p>
    <label>Dirección (URL)<input type="url" name="url" placeholder="https://hooks.zapier.com/…" value="${esc(I.hook ? I.hook.url : '')}"></label>
    <fieldset><legend>Cuándo enviar</legend><label class="check"><input type="checkbox" name="cita" ${!I.hook || I.hook.cita ? 'checked' : ''}><span>Cuando se agenda una cita</span></label><label class="check"><input type="checkbox" name="res" ${I.hook && I.hook.res ? 'checked' : ''}><span>Con cada resultado</span></label></fieldset>
    <details class="guia"><summary>Ejemplo de lo que se envía</summary><pre class="codigo-p">${esc(ej)}</pre></details>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie">${I.hook ? '<button type="button" class="btn sec" data-a="hookQuitar">Desactivar</button>' : ''}<button class="btn" type="submit">Guardar</button></div>
    <p class="nota-legal">${ic('lock')}En el demo no se envía nada a esa dirección.</p></form></div>`;
}
function vCuentaPlan() {
  const p = plan(), u = S.usuario, sip = p && S.dialer && S.dialer.prov === 'sip';
  const otro = p && S.plan.ciclo === 'anual' ? 'mensual' : 'anual';
  const estadoPlan = p ? (S.plan.cancelado ? `<p class="nota aviso-c">Cancelado: sigue activo hasta el ${fechaL(finPlan())}. Después tu cuenta queda solo para consultar.</p>` : `<p class="nota">Se renueva el ${fechaL(finPlan())}${descAct() ? ` · 30% de fundador hasta el ${fechaL(S.plan.descHasta)}` : ''}.</p>`) : '';
  const facs = S.facturas || [];
  return `<div class="cuenta-g">
  <div class="tarj"><h2 class="tit-sec">Tu plan</h2>
    <div class="resumen-pago"><div><b>${p ? `Plan ${p.nombre}${S.plan.ciclo === 'anual' ? ' anual' : ''}` : ses.demo ? 'Modo demo' : enPrueba() ? 'Prueba gratis' : 'Prueba terminada'}</b>
      <p class="nota">${p ? `${precioPlan(p, S.plan.ciclo)} · pago simulado` : ses.demo ? 'Puedes recorrer todo con datos de ejemplo' : enPrueba() ? `Todo lo de Pro, hasta ${LIM_PRUEBA} agentes · te quedan ${diasPrueba()} días` : 'Elige un plan para seguir usando V&M Mode'}</p>${estadoPlan}
      ${S.negocio ? `<p class="nota">${esc(S.negocio.rubro)} · busca: ${esc(S.negocio.clientes)} · ${esc(S.negocio.pais)}</p>` : ''}</div></div>
    <div class="acc-plan"><button type="button" class="btn ${p ? 'sec' : 'arena'} chico" data-a="planes">${p ? 'Cambiar de plan' : 'Ver planes'}</button>
      ${p ? `<button type="button" class="btn sec chico" data-a="cambiarCiclo">Cambiar a ${otro}${otro === 'anual' ? ` (ahorras $${ahorro(p).toFixed(2)})` : ''}</button>` : ''}
      ${p && p.id === 'esencial' ? '<button type="button" class="btn chico" data-a="elegirPlan" data-id="pro">Subir a Pro</button>' : ''}
      ${p ? (S.plan.cancelado ? '<button type="button" class="btn chico" data-a="reactivarPlan">Reactivar plan</button>' : '<button type="button" class="btn sec chico rojo-t" data-a="cancelarPlan">Cancelar plan</button>') : ''}</div>
    ${conPro() || sip ? `<div class="uso-c"><span class="lbl">Uso de este mes</span>${usoIA()}${usoRes()}${sip ? `<p class="nota puente">${esc(puenteTxt())}</p>` : ''}</div>` : ''}
    ${p ? '<button type="button" class="enlace" data-a="quitarPlan">Quitar el plan (solo en el demo)</button>' : ''}${enPrueba() ? '<button type="button" class="enlace" data-a="terminarPrueba">Terminar la prueba ahora (solo en el demo)</button>' : ''}</div>
  <form class="tarj form" data-f="persCuenta"><h2 class="tit-sec">Tu cuenta</h2>
    ${u ? `<p class="nota">${esc(u.nombre)} · ${esc(u.correo)}</p>` : ''}
    <label>Nombre de tu empresa<input name="empresa" maxlength="60" value="${esc(S.empresa)}"></label>
    <div class="m-pie"><button class="btn" type="submit">Guardar nombre</button></div></form>
  <div class="tarj"><h2 class="tit-sec">Facturas</h2>
    ${facs.length ? `<table class="t-fac"><thead><tr><th>Fecha</th><th>Concepto</th><th>Monto</th><th></th></tr></thead><tbody>${facs.map((x, i) => `<tr><td>${fechaL(x.fecha)}</td><td>${esc(x.concepto)}</td><td>$${x.monto.toFixed(2)}</td><td><button type="button" class="btn sec chico" data-a="verFactura" data-i="${i}">Ver</button></td></tr>`).join('')}</tbody></table>` : '<p class="nota">Todavía no tienes facturas. Aparecen aquí cuando activas un plan o compras extras.</p>'}</div>
  <div class="tarj"><span class="lbl">Datos de ejemplo</span><p class="nota">Borra todos los cambios hechos en este navegador y vuelve a empezar.</p><button type="button" class="btn sec chico" data-a="reiniciar" style="margin-top:10px">Reiniciar demo</button>
    <p class="nota legales">${legales()}</p></div></div>`;
}
const previaDisp = lista => lista.map((d, i) => `<span class="disp" style="--c:${d.color}"><kbd>${i + 1}</kbd>${esc(d.nombre) || '…'}</span>`).join('');
function leerFilas(tipo) {
  return $$('#ed .fila-ed').map(f => {
    const nom = $('.nom', f).value.trim(), col = $('input[type=color]', f)?.value, sel = $('select', f).value;
    const id = f.dataset.id || slug(nom) + uid().slice(0, 3);
    return tipo === 'res' ? { id, nombre: nom, color: col, cuenta: sel, volver: !!$('.vol', f)?.checked } : tipo === 'est' ? { id, nombre: nom, color: col, tipo: sel, pagado: sel !== 'off' && !!$('.pag', f)?.checked } : { id, nombre: nom, tipo: sel };
  });
}

/* ---------- HORAS Y PAGOS (solo manager) ---------- */
const fechaCorta = f => f.toLocaleDateString(LOC(), { day: 'numeric', month: 'short', timeZone: ZACT });
function vHoras() {
  const r = ses.rangoH || 'hoy', dias = diasRango(), f0 = new Date(dia0(Date.now(), -dias + 1) + 12 * 3600e3);
  return `<div class="cab"><div><p class="sup">Solo lo ves tú</p><h1>Horas y pagos</h1><p class="sub">${r === 'hoy' ? fechaLarga() : `Del ${fechaCorta(f0)} al ${fechaCorta(new Date())} · ${dias} días`} · ${rp().turnoOn ? 'cada agente con su turno' : 'sin turno fijo'} · hora de ${esc(zonaNombre())}.</p></div>
    <div class="cab-acc"><button type="button" class="btn sec" data-a="turnos">${ic('reloj')} Turnos</button><button type="button" class="btn sec" data-a="reglasPago">${ic('sliders')} Reglas de pago</button><div class="form tarifa"><label>Pago por hora (USD)<input type="number" min="0" max="500" step="0.25" value="${S.pago.tarifa}" data-c="tarifa" aria-label="Pago por hora para todo el equipo"></label></div></div></div>
  ${pendientesHTML()}
  <div class="segmento seg-h" role="group" aria-label="Periodo">${RANGOS_H.map(([v, t]) => `<button type="button" class="${r === v ? 'on' : ''}" data-a="rangoH" data-v="${v}" aria-pressed="${r === v}">${t}</button>`).join('')}</div>
  <section class="kpis kpis-h" id="kpisH">${kpisHoras()}</section>
  <section class="tarj t-tabla"><div class="t-cab"><h2>${r === 'hoy' ? 'Tiempo de cada agente hoy' : 'Tiempo de cada agente en el periodo'}</h2><span class="nota">Se actualiza solo · toca un agente para ver el detalle</span></div>
    <div class="tabla-scroll" id="horasT">${tablaHoras()}</div>
    <div class="ley-h">${S.estados.map(e => `<span><i style="--c:${e.color}"></i>${esc(e.nombre)}${esPagado(e) ? '' : ' <em>(no pagado)</em>'}</span>`).join('')}</div></section>
  <section class="tarj como-h"><h2>Cómo se calcula</h2><p>Se suman las horas en llamadas, chats, breaks, meetings y capacitación, y se multiplican por el pago por hora. No se paga: el lunch, el tiempo desconectado${lg().fuera === 'aprobar' ? ', lo que cae fuera del turno sin horas extra aprobadas' : ''} y los tramos que marques como no pagados.</p>
    <ul class="reglas-l">${reglasTxt().map(x => `<li>${x}</li>`).join('')}</ul>
    <p class="ej">8 h × $7.00 = <b>$56.00</b> &nbsp;·&nbsp; 7 h 10 min × $7.00 = <b>$50.17</b></p>
    <p class="nota">¿Quieres que un estado se pague o no? Cámbialo en <b>Personalizar › Estados</b>.</p>
    <button type="button" class="btn sec chico" data-a="exportarHoras">${ic('bajar')} Exportar horas${lk()}</button></section>`;
}
/* lo que el manager tiene que revisar: horas extra pedidas y tramos cortados automáticamente */
function pendientesHTML() {
  const hoy = claveDia(new Date()), pend = S.agentes.filter(a => ((S.extras[a.id] || {})[hoy]) === 'pendiente');
  const cortes = S.agentes.flatMap(a => cortesHoy(a).map(({ x, i }) => ({ a, x, i })));
  if (!pend.length && !cortes.length) return '';
  return `<section class="tarj pend-h"><div class="t-cab"><h2>Por revisar hoy</h2><span class="nota">Lo que el sistema detectó solo</span></div><ul class="pend-l">
    ${pend.map(a => `<li><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span><p><b>${esc(a.nombre)}</b> trabaja fuera de su turno (${turnoHoyTxt(a)}).${lg().fuera === 'aprobar' ? ' Pidió horas extra.' : ' Ese tiempo se paga como hora extra.'}</p><span class="acc-p">${lg().fuera === 'aprobar' ? `<button type="button" class="btn sec chico" data-a="extraNo" data-v="${a.id}|${hoy}">No pagar</button><button type="button" class="btn verde chico" data-a="extraOk" data-v="${a.id}|${hoy}">Aprobar</button>` : `<button type="button" class="btn sec chico" data-a="extraOk" data-v="${a.id}|${hoy}">Visto</button>`}</span></li>`).join('')}
    ${cortes.map(({ a, x, i }) => `<li><span class="av sm" style="--c:${a.color}">${ini(a.nombre)}</span><p><b>${esc(a.nombre)}</b> quedó desconectado a las ${hora(x.t)}: ${MOTIVOS[x.motivo].toLowerCase()}. Ese tiempo no se pagó.${x.reclamo ? `<br><span class="reclamo">Reclama: “${esc(x.reclamo.nota)}”${x.reclamo.res ? (x.reclamo.res === 'ok' ? ' · aceptado' : ' · no aceptado') : ''}</span>` : ''}</p>${x.reclamo && !x.reclamo.res ? `<span class="acc-p"><button type="button" class="btn sec chico" data-a="reclamoNo" data-v="${a.id}|${i}">Mantener</button><button type="button" class="btn verde chico" data-a="reclamoOk" data-v="${a.id}|${i}">Pagar ese tiempo</button></span>` : `<button type="button" class="btn sec chico" data-a="detalleHoras" data-id="${a.id}">Ver detalle</button>`}</li>`).join('')}</ul></section>`;
}
function reglasTxt() {
  const R = rp();
  return [R.turnoOn ? `Cada agente tiene su turno (${S.turnos.map(t => t.nombre).join(', ')} o uno propio), con ${R.tol} min de tolerancia antes y después. ${lg().fuera === 'aprobar' ? 'Lo de fuera de su turno o en su día libre solo se paga si apruebas horas extra.' : `Lo de fuera de su turno se paga como hora extra${lg().recargo ? ` con ${lg().recargo} % de recargo` : ''} y te avisamos.`} Todo se calcula en la hora de la empresa (${esc(zonaNombre())}).` : 'Sin turno fijo: se paga todo el tiempo trabajado.',
    R.turnoOn && R.cierre ? 'Al terminar el turno se le pregunta al agente si terminó; si no responde, se desconecta solo.' : '',
    R.inact ? `Si un agente pasa ${R.inact} min sin actividad, se le pregunta si sigue; si no responde en ${R.aviso} min, se desconecta desde su última actividad.` : '',
    R.conex ? `Si su navegador deja de dar señal ${R.conex} min (cerró la pestaña o se fue el internet), se desconecta desde la última señal.` : '',
    `Break de máximo ${R.breakMax} min y lunch de máximo ${R.lunchMax} min: si se pasa, se le avisa al agente y lo ves marcado.`].filter(Boolean);
}
function kpisHoras() {
  const dias = diasRango(), hs = S.agentes.map(a => horasRango(a, dias)), sum = k => hs.reduce((s, h) => s + (h[k] || 0), 0);
  return [['Horas pagadas del equipo', hm(sum('pag')), 'reloj', 'ok'], [dias > 1 ? 'Total a pagar en el periodo' : 'Total a pagar hoy', dinero(sum('pago')), 'corona', ''], ['Lunch y desconectado', hm(sum('lunch') + sum('off')), 'sol', ''], ['Fuera de turno o quitado', hm(sum('fuera') + sum('quitado')), 'x', '']]
    .map(([t, v, i, cl]) => `<div class="kpi ${cl}">${ic(i)}<span class="kpi-t">${t}</span><b>${v}</b></div>`).join('');
}
function tablaHoras() {
  const now = Date.now(), dias = diasRango();
  if (!S.agentes.length) return '<p class="vacio-chico">Todavía no tienes agentes.</p>';
  return `<table class="tabla t-horas"><thead><tr><th>Agente</th><th>Ahora</th><th>${dias > 1 ? 'Días trabajados' : 'Su día'}</th><th>Pagado</th><th>No pagado</th><th>Pago/hora</th><th>A pagar</th></tr></thead><tbody>${S.agentes.map(a => {
    const h = horasRango(a, dias, now), e = estado(a.estado), r = (S.registro[a.id] || []).filter(x => x.t >= h.ini), tot = Math.max(1, now - h.ini);
    const barra = r.map((x, i) => { const d = (i + 1 < r.length ? r[i + 1].t : now) - x.t, s = estado(x.e); return d > 0 ? `<i style="width:${(d / tot * 100).toFixed(2)}%;--c:${s.color}" title="${esc(s.nombre)} · ${hm(d)}"></i>` : ''; }).join('');
    return `<tr data-a="detalleHoras" data-id="${a.id}"><td class="c-q"><span class="quien"><span class="av" style="--c:${a.color}">${ini(a.nombre)}</span><span>${esc(a.nombre)}<small>${dias > 1 ? `${h.dias} días` : `Turno ${esc(turnoAg(a).nombre)}: ${turnoHoyTxt(a)}`}</small>${dias > 1 ? '' : marcasHoras(a, h)}</span></span></td>
      <td class="c-e"><span class="est-p" style="--c:${e.color}">${esc(e.nombre)}</span></td><td class="c-l">${dias > 1 ? `<span class="dias-t">${h.dias} de ${dias} días</span>` : `<div class="linea-h">${barra}</div>`}</td>
      <td class="num c-p" data-l="Pagado">${hm(h.pag)}</td><td class="num apag c-n" data-l="No pagado">${hm(h.nop)}</td>
      <td class="c-t" data-l="Pago/hora"><input type="number" class="tar-ag" min="0" max="500" step="0.25" value="${h.tarifa}" data-c="tarifaAg" data-id="${a.id}" aria-label="Pago por hora de ${esc(a.nombre)}"></td>
      <td class="num pago c-d">${dinero(h.pago)}</td></tr>`; }).join('')}</tbody></table>`;
}
function marcasHoras(a, h) {
  const m = [], ext = (S.extras[a.id] || {})[claveDia(new Date())], cortes = (S.registro[a.id] || []).filter(x => x.motivo && x.motivo !== 'ajuste').length;
  if (ext === 'pendiente') m.push('<span class="mk am">Extra por aprobar</span>'); if (ext === 'ok') m.push('<span class="mk ok">Extra aprobada</span>');
  if (h.fuera >= 60e3 && ext !== 'ok') m.push(`<span class="mk">${hm(h.fuera)} fuera de turno</span>`);
  if (cortes) m.push(`<span class="mk rj">${cortes === 1 ? 'Desconectado solo' : cortes + ' cortes automáticos'}</span>`);
  if (h.quitado >= 60e3) m.push(`<span class="mk">${hm(h.quitado)} no pagado</span>`);
  return m.length ? `<span class="mks">${m.join('')}</span>` : '';
}
function refrescarHoras(ag) { if ($('#capa .horas-m') && ag) modalHoras(agente(ag)); else if ($('#capa').classList.contains('abierta')) cerrar(); if (ses.vista === 'horas') setTimeout(() => pintarVista(false), $('#capa .horas-m') ? 0 : 200); }
function ajuste(ag, txt, motivo = '') { S.ajustes.unshift({ id: uid(), t: Date.now(), ag, txt, motivo }); if (S.ajustes.length > 300) S.ajustes.length = 300; }
function actualizarHoras() {
  if ($('#capa').classList.contains('abierta') || /INPUT|SELECT/.test((document.activeElement || {}).tagName || '')) return;
  const k = $('#kpisH'), t = $('#horasT'); if (k) k.innerHTML = kpisHoras(); if (t) t.innerHTML = tablaHoras();
}
function modalHoras(a) {
  const dias = diasRango(), h = horasRango(a, dias);
  const det = dias > 1
    ? `<div class="tabla-scroll dias-h"><table class="tabla"><thead><tr><th>Día</th><th>Pagado</th><th>No pagado</th><th>Pago</th></tr></thead><tbody>${h.lista.map(d => `<tr><td>${d.f.toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: ZACT })}</td><td class="num">${hm(d.pag)}</td><td class="num">${hm(d.nop)}</td><td class="num">${dinero(Math.round(d.pag / 3600e3 * h.tarifa * 100) / 100)}</td></tr>`).join('') || '<tr><td colspan="4">Sin días trabajados en este periodo.</td></tr>'}</tbody></table></div>`
    : tramosHTML(a);
  const hoy = claveDia(new Date()), ext = (S.extras[a.id] || {})[hoy], tu = turnoAg(a);
  const aj = dias > 1 ? '' : S.ajustes.filter(x => x.ag === a.id && esHoy(x.t));
  modal(`<div class="horas-m">${cabModal(esc(a.nombre), dias > 1 ? `Horas · ${RANGOS_H.find(x => x[2] === dias)[1].toLowerCase()} (${h.dias} días)` : `Horas de hoy · turno ${esc(tu.nombre)}: ${turnoHoyTxt(a)}`)}
    ${dias > 1 ? '' : ext === 'pendiente' ? `<div class="aviso-demo"><p><b>Pidió horas extra hoy.</b> Lo que trabajó fuera de su turno (${turnoHoyTxt(a)}) solo se paga si lo apruebas.</p><span class="acc-p"><button type="button" class="btn sec chico" data-a="extraNo" data-v="${a.id}|${hoy}">No pagar</button><button type="button" class="btn verde chico" data-a="extraOk" data-v="${a.id}|${hoy}">Aprobar</button></span></div>` : ext ? `<p class="nota">Horas extra de hoy: <b>${ext === 'ok' ? 'aprobadas' : 'no aprobadas'}</b>. <button type="button" class="enlace" data-a="${ext === 'ok' ? 'extraNo' : 'extraOk'}" data-v="${a.id}|${hoy}">${ext === 'ok' ? 'Quitar aprobación' : 'Aprobar'}</button></p>` : ''}
    ${det}
    <div class="cuenta-h"><span>${hm(h.pag)} pagadas × ${dinero(h.tarifa)} la hora</span><b>${dinero(h.pago)}</b></div>
    <p class="nota">No se pagan: ${hm(h.lunch)} de lunch, ${hm(h.off)} desconectado${h.fuera ? `, ${hm(h.fuera)} fuera de turno` : ''}${h.quitado ? `, ${hm(h.quitado)} marcado como no pagado` : ''}.</p>
    ${aj && aj.length ? `<span class="lbl" style="margin-top:14px;display:block">Cambios hechos hoy</span><ul class="hist-h">${aj.map(x => `<li><b>${hora(x.t)}</b> ${esc(x.txt)}${x.motivo ? ` · <i>${esc(x.motivo)}</i>` : ''}</li>`).join('')}</ul>` : ''}
    <div class="m-pie"><button type="button" class="btn" data-a="cerrar">Listo</button></div></div>`, 'planes-m');
}
/* cada tramo del día con lo que se paga y lo que no, y botones para corregir */
function tramosHTML(a) {
  const r = S.registro[a.id] || [], now = Date.now(), R = rp(), ext = extraDe(a, now);
  if (!r.length) return '<p class="nota">Todavía no empieza hoy.</p>';
  return `<div class="tabla-scroll"><table class="tabla tramos"><thead><tr><th>Desde</th><th>Hasta</th><th>Estado</th><th>Tiempo</th><th>Pago</th><th></th></tr></thead><tbody>${r.map((x, i) => {
    const fin = i + 1 < r.length ? r[i + 1].t : now, d = fin - x.t, e = estado(x.e); if (d < 30e3 && i + 1 < r.length) return '';
    const fuera = esPagado(e) && R.turnoOn && ext !== 'ok' ? d - dentroDe(a, x.t, fin, R) : 0;
    const max = x.e === 'break' ? R.breakMax : x.e === 'lunch' ? R.lunchMax : 0, largo = max && d > max * 60e3;
    const pago = !esPagado(e) ? '<span class="chip off">No pagado</span>' : x.noPagar ? '<span class="chip off">Quitado</span>' : fuera >= 60e3 ? `<span class="chip">${hm(d - fuera)} pagado</span><small class="mk">${hm(fuera)} fuera de turno</small>` : '<span class="chip">Pagado</span>';
    return `<tr class="${x.noPagar ? 'quit' : ''}"><td class="num">${hora(x.t)}</td><td class="num">${i + 1 < r.length ? hora(fin) : 'ahora'}</td><td><span class="est-p" style="--c:${e.color}">${esc(e.nombre)}</span>${x.motivo ? `<small class="mk rj">${MOTIVOS[x.motivo]}</small>` : ''}${largo ? `<small class="mk am">Más de ${max} min</small>` : ''}</td><td class="num">${hm(d)}</td><td>${pago}</td>
      <td class="acc-t">${esPagado(e) ? `<button type="button" class="btn sec chico" data-a="noPagarSeg" data-v="${a.id}|${i}">${x.noPagar ? 'Pagar' : 'No pagar'}</button><button type="button" class="btn sec chico" data-a="cortarSeg" data-v="${a.id}|${i}" title="Si se le olvidó desconectarse, indica a qué hora terminó">Corregir</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function modalCortar(a, i) {
  const r = S.registro[a.id], x = r[i], fin = i + 1 < r.length ? r[i + 1].t : Date.now(), f = new Date(Math.min(fin, x.t + 30 * 60e3));
  modal(`<form class="form" data-f="cortar" data-v="${a.id}|${i}">${cabModal('Corregir hora de salida', esc(a.nombre), `<p class="sub">Tramo de ${esc(estado(x.e).nombre)} de ${hora(x.t)} a ${i + 1 < r.length ? hora(fin) : 'ahora'}. Desde la hora que pongas, cuenta como desconectado y no se paga.</p>`)}
    <label>¿A qué hora terminó de verdad?<input type="time" name="hora" required value="${hhmm(f)}"></label>
    <label>Motivo (queda en el historial)<input name="motivo" required maxlength="120" placeholder="Ej.: se le olvidó desconectarse, salió a las 5"></label>
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="detalleHoras" data-id="${a.id}">Volver</button><button class="btn" type="submit">Guardar corrección</button></div></form>`);
}
/* editor de horario por día: cada día trabaja o no, con su entrada y salida */
function editorTurno(dias = {}) {
  return `<div class="ed-turno">${ORDEN_D.map(d => { const h = dias[d]; return `<div class="dia-t ${h ? '' : 'libre'}"><label class="check"><input type="checkbox" name="on${d}" data-c="diaOn" ${h ? 'checked' : ''}><span>${DIAS_N[d]}</span></label>
    <input type="time" name="i${d}" value="${h ? h.ini : '08:00'}" aria-label="Entrada del ${DIAS_N[d]}" ${h ? '' : 'disabled'}><span class="a-t">a</span><input type="time" name="f${d}" value="${h ? h.fin : '17:00'}" aria-label="Salida del ${DIAS_N[d]}" ${h ? '' : 'disabled'}></div>`; }).join('')}
    <div class="ed-acc"><button type="button" class="btn sec chico" data-a="copiarLunes">Copiar el lunes a todos los días que trabaja</button><span class="nota">Si la salida es antes que la entrada, termina al día siguiente (turno de noche).</span></div></div>`;
}
function leerEditor(fd) {
  const dias = {};
  for (const d of ORDEN_D) { if (fd.get('on' + d) !== 'on') continue; const ini = String(fd.get('i' + d) || ''), fin = String(fd.get('f' + d) || '');
    if (!ini || !fin) return { error: `Pon la entrada y la salida del ${DIAS_N[d].toLowerCase()}.` };
    if (ini === fin) return { error: `El ${DIAS_N[d].toLowerCase()} tiene la misma hora de entrada y salida.` };
    dias[d] = { ini, fin }; }
  if (!Object.keys(dias).length) return { error: 'Marca al menos un día de trabajo.' };
  return { dias };
}
const usanTurno = id => S.agentes.filter(a => !a.turnoPropio && (a.turnoId || S.turnos[0].id) === id);
function modalTurnos() {
  modal(`${cabModal('Turnos', 'Horarios de la empresa', '<p class="sub">Crea los turnos que usa tu empresa y asígnale uno a cada agente. El primero es el que se usa si un agente no tiene otro.</p>')}
    <div class="turnos-l">${S.turnos.map((t, k) => { const ag = usanTurno(t.id); return `<article class="turno-c"><div><b>${esc(t.nombre)}${k === 0 ? ' <span class="chip">De la empresa</span>' : ''}</b><p>${esc(resumenTurno(t.dias))}</p>
      <small>${ag.length ? ag.map(a => esc(primer(a.nombre))).join(', ') : 'Ningún agente'}</small></div><span class="acc-p"><button type="button" class="btn sec chico" data-a="editarTurno" data-id="${t.id}">Editar</button>${S.turnos.length > 1 ? `<button type="button" class="btn-icono" data-a="borrarTurno" data-id="${t.id}" aria-label="Borrar ${esc(t.nombre)}">${ic('x')}</button>` : ''}</span></article>`; }).join('')}</div>
    ${S.agentes.some(a => a.turnoPropio) ? `<p class="nota">Con turno personalizado: ${S.agentes.filter(a => a.turnoPropio).map(a => esc(a.nombre)).join(', ')}.</p>` : ''}
    <div class="m-pie" style="justify-content:space-between"><button type="button" class="btn sec" data-a="editarTurno" data-id="">${ic('plus')} Nuevo turno</button><button type="button" class="btn" data-a="cerrar">Listo</button></div>`, 'ancho');
}
function modalTurno(id) {
  const t = S.turnos.find(x => x.id === id) || { id: '', nombre: '', dias: diasDe([1, 2, 3, 4, 5], '08:00', '17:00') }, ag = id ? usanTurno(id) : [];
  modal(`<form class="form" data-f="turno" data-id="${esc(t.id)}">${cabModal(id ? 'Editar turno' : 'Nuevo turno', 'Turnos')}
    <label>Nombre<input name="nombre" required maxlength="30" value="${esc(t.nombre)}" placeholder="Ej.: Mañana, Noche, Fin de semana"></label>
    ${editorTurno(t.dias)}
    ${S.turnos[0] && S.turnos[0].id !== t.id ? '<label class="check"><input type="checkbox" name="defecto"><span>Usarlo como turno de la empresa (para agentes sin otro turno)</span></label>' : ''}
    ${S.agentes.length ? `<fieldset><legend>Agentes con este turno</legend><div class="chips-sel">${S.agentes.filter(a => !a.turnoPropio).map(a => `<label class="chip-sel"><input type="checkbox" name="ag" value="${a.id}" ${ag.includes(a) ? 'checked' : ''}><span>${esc(a.nombre)}</span></label>`).join('')}</div>${S.agentes.some(a => a.turnoPropio) ? '<small class="ayuda">Los agentes con turno personalizado se cambian desde Agentes.</small>' : ''}</fieldset>` : ''}
    <p class="error" role="alert" hidden></p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="turnos">Volver</button><button class="btn" type="submit">Guardar turno</button></div></form>`, 'ancho');
}
function modalReglasPago() {
  const R = rp(), num = (n, t, v, min, max, ayuda) => `<label>${t}<input type="number" name="${n}" min="${min}" max="${max}" value="${v}">${ayuda ? `<small class="ayuda">${ayuda}</small>` : ''}</label>`;
  modal(`<form class="form" data-f="reglasPago">${cabModal('Reglas de pago', 'Horas y pagos', '<p class="sub">Para que nadie cobre tiempo que no trabajó, aunque se le olvide cambiar su estado.</p>')}
    <fieldset><legend>Turno</legend><label class="check"><input type="checkbox" name="turnoOn" ${R.turnoOn ? 'checked' : ''}><span>Pagar solo dentro del turno (lo de fuera necesita tu aprobación como horas extra)</span></label>
      <p class="nota">Los horarios se configuran en <button type="button" class="enlace" data-a="turnos">Turnos</button>: cada agente tiene el suyo.</p>
      ${num('tol', 'Tolerancia (minutos)', R.tol, 0, 120, 'Se paga si entra un poco antes o termina una llamada un poco después.')}
      <label class="check"><input type="checkbox" name="cierre" ${R.cierre ? 'checked' : ''}><span>Al terminar el turno, preguntarle si terminó y desconectarlo si no responde</span></label>
</fieldset>
    <fieldset><legend>Cuando se le olvida</legend><div class="dos">${num('inact', 'Preguntar "¿Sigues ahí?" después de (min sin actividad)', R.inact, 0, 240, '0 = apagado')}${num('aviso', 'Tiempo para responder (min)', R.aviso, 1, 30)}</div>
      ${num('conex', 'Desconectar si el navegador no da señal por (min)', R.conex, 0, 120, 'Cubre cuando cierra la pestaña, apaga la computadora o se va el internet. 0 = apagado.')}</fieldset>
    <fieldset><legend>Pausas</legend><div class="dos">${num('breakMax', 'Máximo de break (min)', R.breakMax, 1, 120)}${num('lunchMax', 'Máximo de lunch (min)', R.lunchMax, 1, 240)}</div></fieldset>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">Guardar reglas</button></div></form>`, 'ancho');
}

/* secciones que el plan gratis no incluye */
const BLOQ = { ia: ['IA y scripts', 'Encuentra clientes nuevos con IA (negocios o personas, en toda América y España) y crea guiones de llamada.'] };
const GRATIS_TXT = `El plan Esencial ($${PLANES[0].precio} por agente) trae panel en vivo, lista del agente, horas y pagos, clientes y llamadas y chats. Pro ($${PLANES[1].precio} por agente) suma la IA, escuchar en vivo y las automatizaciones.`;
const bloqueada = v => !ses.demo && !conPro() && !!BLOQ[v];
const esPro = v => !conPro() && !ses.demo && v === 'ia';
function vBloq(v) {
  const [t, d] = BLOQ[v];
  return `<div class="cab"><div><p class="sup">Plan PRO</p><h1>${t}</h1></div></div>
  <section class="tarj bloq-v"><span class="orbe">${ic('lock')}</span><h2>Esto viene con el plan Pro</h2><p>${d}</p>
    <p class="nota">${GRATIS_TXT}</p>
    <div class="ent-botones"><button type="button" class="btn arena" data-a="planes">${ic('corona')} Ver planes</button><button type="button" class="btn sec" data-a="verDemo" data-v="${v}">Verlo en el demo</button></div></section>`;
}
function vFinPrueba() {
  if (ses.rol !== 'manager') return `<section class="tarj bloq-v"><span class="orbe">${ic('lock')}</span><h2>La prueba de tu empresa terminó</h2><p>Avísale a tu manager para que elija un plan. Tus contactos y resultados siguen guardados.</p></section>`;
  return `<div class="cab"><div><p class="sup">Prueba gratis</p><h1>Tu prueba de ${DIAS_PRUEBA} días terminó</h1></div></div>
  <section class="tarj bloq-v"><span class="orbe">${ic('corona')}</span><h2>Elige un plan para seguir</h2><p>No se borró nada: tus agentes, clientes, grabaciones y horas siguen aquí. Desde $${PLANES[0].precio} por agente al mes, pagando solo por los agentes activos.</p>
    <div class="ent-botones"><button type="button" class="btn arena" data-a="planes">${ic('corona')} Ver planes</button><button type="button" class="btn sec" data-a="ir" data-v="personalizar">Plan y cuenta</button></div></section>`;
}
function vSinEquipo() {
  return `<div class="cab"><div><p class="sup">${fechaLarga()}</p><h1>Bienvenido a V&amp;M Mode</h1><p class="sub">Tu cuenta está lista. Empieza agregando a tu equipo.</p></div></div>
  <section class="tarj bloq-v"><span class="orbe">${ic('users')}</span><h2>Todavía no tienes agentes</h2><p>Tu prueba gratis dura ${DIAS_PRUEBA} días (te quedan ${diasPrueba()}) y trae todo lo de Pro, hasta ${LIM_PRUEBA} agentes. Agrega a tu equipo y pruébalo con llamadas de verdad.</p>
    <div class="ent-botones"><button type="button" class="btn" data-a="nuevoAgente">${ic('plus')} Agregar agente</button><button type="button" class="btn sec" data-a="verDemo">Ver demo</button></div></section>`;
}

/* ---------- VISTAS DEL AGENTE ---------- *//* ---------- VISTAS DEL AGENTE ---------- */
function vMiDia() {
  const a = yo(), e = estado(a.estado), mis = S.actividad.filter(x => x.ag === a.id), c = contar(mis);
  const meta = S.vista.meta || 80, hechos = c.total, pct = Math.min(100, Math.round(hechos / meta * 100));
  const mios = S.clientes.filter(x => x.agente === a.id), pend = mios.filter(x => porLlamar(x)).length;
  const vuelta = mios.filter(x => x.volver && esHoy(x.volver.t) && !bloqueado(x)).sort((x, y) => x.volver.t - y.volver.t);
  const rk = ranking(S.actividad), pos = rk.findIndex(r => r.a.id === a.id) + 1;
  return `<div class="cab"><div><p class="sup">${fechaLarga()}</p><h1>Hola, ${esc(primer(a.nombre))}</h1><p class="sub">Elige tu estado. Tu manager lo ve en vivo.${rp().turnoOn ? ` Tu turno hoy: <b>${turnoHoyTxt(a)}</b> (${esc(turnoAg(a).nombre)}).` : ''}</p></div>
    <button type="button" class="btn grande" data-a="ir" data-v="milista">${ic('phone')} Ir a mi lista · ${pend} por llamar</button></div>
  <section class="tarj estado-yo"><div class="ey-actual"><span class="pill grande ${e.tipo === 'trabajo' ? 'vivo' : ''}" style="--c:${e.color}"><i></i>${esc(e.nombre)}</span><span class="ey-t">desde hace <time data-desde="${a.desde}">${mmss((Date.now() - a.desde) / 1000)}</time></span></div>
    <div class="estados-sel">${S.estados.map(s => `<button type="button" class="est-btn ${s.id === a.estado ? 'on' : ''}" style="--c:${s.color}" data-a="miEstado" data-id="${s.id}" aria-pressed="${s.id === a.estado}"><i></i>${esc(s.nombre)}</button>`).join('')}</div></section>
  ${reclamosHTML(a)}
  <section class="tarj vuelta"><div class="t-cab"><h2>Volver a llamar hoy</h2><span class="nota">${vuelta.length ? vuelta.filter(x => vencido(x)).length + ' ya toca' : ''}</span></div>
    ${vuelta.length ? `<ul class="vuelta-l">${vuelta.map(x => `<li><button type="button" class="cli-it" data-a="irCliente" data-id="${x.id}"><span class="vt ${vencido(x) ? 'ya' : ''}">${hora(x.volver.t)}</span><span><b>${esc(x.negocio)}</b><small>${esc(x.contacto)} · ${esc(x.tel)}</small></span>${vencido(x) ? '<span class="pill sm" style="--c:#C8665B">Ya toca</span>' : ''}</button></li>`).join('')}</ul>` : '<p class="nota">No tienes llamadas agendadas para hoy.</p>'}</section>
  ${a.permisos.estadisticas ? `<section class="kpis">${kpis(c)}</section>
  <section class="tarj meta"><div class="anillo"><svg viewBox="0 0 36 36"><circle r="15.915" cx="18" cy="18" stroke="#EDE7E0"/><circle r="15.915" cx="18" cy="18" stroke="#B89B7E" stroke-dasharray="${pct} 100" stroke-linecap="round"/></svg><b>${pct}%</b></div>
    <div><h2>Meta del día</h2><p class="sub">${hechos} de ${meta} llamadas y chats. ${pct >= 100 ? '¡Meta cumplida!' : `Te faltan ${meta - hechos}.`}</p>${pos ? `<p class="pos-rk">${ic('corona', 'mini')} Vas en el puesto <b>${pos}</b> de ${rk.length} en citas hoy</p>` : ''}</div></section>`
    : '<p class="aviso-perm">Tu manager no activó tus estadísticas. Puedes seguir con tu lista.</p>'}
  <p class="fi-pie"><button type="button" class="enlace" data-a="verMonitoreo">Qué mide el sistema de mi trabajo</button>${ZACT !== ZLOCAL ? ` · Horas en hora de la empresa (${esc(zonaNombre())})` : ''}</p>`;
}
function listaAgente() {
  const a = yo(), todos = a.permisos.todos && ses.verTodos;
  return S.clientes.filter(c => todos || c.agente === a.id);
}
/* lista del agente según el filtro: "por llamar" pone primero las llamadas que ya tocan */
function listaFiltrada(base, f, q) {
  let lista = f === 'pend' ? ordenLlamar(base.filter(c => porLlamar(c))) : f === 'hechos' ? base.filter(c => !porLlamar(c) && c.estado !== 'pendiente') : base;
  q = (q || '').toLowerCase().trim();
  if (q) lista = lista.filter(c => (c.negocio + ' ' + c.contacto + ' ' + c.tel + ' ' + c.ciudad).toLowerCase().includes(q));
  return lista;
}
function vMiLista() {
  const a = yo(), base = listaAgente(), f = ses.lf || 'pend';
  const pend = base.filter(c => porLlamar(c)).length, ya = base.filter(c => vencido(c) && !bloqueado(c)).length;
  const lista = listaFiltrada(base, f, ses.lq);
  let sel = cliente(ses.sel); if (!sel || !base.includes(sel)) sel = ordenLlamar(base.filter(c => porLlamar(c)))[0] || base[0];
  ses.sel = sel ? sel.id : null;
  return `<div class="cab"><div><p class="sup">Mi lista</p><h1>${pend} por llamar</h1><p class="sub">${ya ? `<b>${ya} para volver a llamar ya</b> · ` : ''}${base.filter(c => c.estado !== 'pendiente').length} de ${base.length} contactos ya tienen resultado</p></div>
    <div class="cab-acc"><label class="interruptor" title="Al marcar un resultado, llama solo al siguiente"><input type="checkbox" data-c="autoDial" ${ses.auto ? 'checked' : ''}><span></span>Marcador automático</label>
    ${a.permisos.todos ? `<label class="interruptor"><input type="checkbox" data-c="verTodos" ${ses.verTodos ? 'checked' : ''}><span></span>Ver todo el equipo</label>` : ''}</div></div>
  <div class="rej-lista"><section class="tarj ficha" id="ficha">${sel ? ficha(sel) : '<p class="vacio-chico">No tienes contactos asignados.</p>'}</section>
    <section class="tarj lista-c"><div class="filtros"><div class="segmento">${[['pend', 'Por llamar'], ['hechos', 'Hechos'], ['todos', 'Todos']].map(([v, t]) => `<button type="button" class="${f === v ? 'on' : ''}" data-a="lf" data-v="${v}">${t}</button>`).join('')}</div>
      <label class="buscar">${ic('search')}<input type="search" placeholder="Buscar" data-i="lq" value="${esc(ses.lq || '')}" aria-label="Buscar en mi lista"></label></div>
      <ul id="listaC">${itemsLista(lista, sel)}</ul></section></div>`;
}
const itemsLista = (lista, sel) => lista.slice(0, 120).map(c => { const d = disp(c.estado), bq = bloqueado(c);
  const marca = bq ? '<span class="pill sm" style="--c:#8C8F98">No llamar</span>' : !puedeAhora(c) ? `<span class="pill sm" style="--c:#8C8F98">${ic('lock', 'mini')}Ahora no</span>` : c.volver ? `<span class="pill sm" style="--c:${vencido(c) ? '#C8665B' : '#5B7DB1'}">${ic('reloj', 'mini')}${vencido(c) ? 'Ya toca' : fechaHora(c.volver.t)}</span>` : `<span class="pill sm" style="--c:${d.color}">${esc(d.nombre)}</span>`;
  return `<li><button type="button" class="cli-it ${sel && sel.id === c.id ? 'on' : ''} ${bq ? 'bloq' : ''}" data-a="selCli" data-id="${c.id}"><span class="av sm" style="--c:${d.color}">${ini(c.contacto)}</span><span><b>${esc(c.negocio)}</b><small>${esc(c.contacto)} · ${esc(c.ciudad)}</small></span>${marca}</button></li>`; }).join('') || '<li class="vacio-chico">Nada por aquí.</li>';
function barraLlamada() {
  const ll = ses.llamada, c = cliente(ses.sel), ac = ses.autoCuenta;
  if (c && bloqueado(c)) return `<div class="en-llamada" style="background:var(--l2);color:var(--t2)">${ic('lock')} Este número está en la lista de No llamar</div>`;
  if (ll && ll.cli === ses.sel && !ll.fin) return `<div class="en-llamada"><span class="punto-vivo"></span>En llamada · <time data-desde="${ll.t0}">0:00</time>${S.vista.grabar ? (ll.noGrab ? '<span class="grabando off">Sin grabar</span>' : '<span class="grabando">● Grabando</span>') : ''}</div>${c && buzonOk(c) ? `<button type="button" class="btn sec grande" data-a="buzonDrop" title="Deja el mensaje grabado y pasa al siguiente">${ic('voz')} Dejar mensaje</button>` : ''}<button type="button" class="btn rojo grande" data-a="colgar">${ic('colgar')} Colgar</button>
    ${S.vista.grabar && !ll.noGrab ? `<p class="aviso-grab">${ic('voz')}<span>Di al empezar: «${esc(lg().avisoGrab)}»</span><button type="button" class="enlace" data-a="noGrabar">No acepta, dejar de grabar</button></p>` : ''}`;
  if (ll && ll.cli === ses.sel && ll.fin) return `<div class="en-llamada" style="background:var(--l2);color:var(--t2)">Llamada de ${mmss(ll.fin)} · marca el resultado</div>`;
  if (ac && ac.cli === ses.sel) return `<div class="en-llamada auto">${ic('phone')} Llamando en <time data-hasta="${ac.fin}">${Math.max(0, Math.ceil((ac.fin - Date.now()) / 1000))}</time> s</div><button type="button" class="btn sec grande" data-a="autoPausa">${ic('pausa')} Pausar</button>`;
  if (c && !puedeAhora(c)) return `<button type="button" class="btn sec grande" data-a="llamar">${ic('lock')} No se puede llamar ahora</button><button type="button" class="btn sec grande" data-a="chatear" title="Canales: ${esc(chatsTxt())}">${ic('chat')} Escribir</button>`;
  return `<button type="button" class="btn verde grande" data-a="llamar" title="Línea: ${esc(dialerTxt())}">${ic('phone')} Llamar</button><button type="button" class="btn sec grande" data-a="chatear" title="Canales: ${esc(chatsTxt())}">${ic('chat')} Escribir</button>`;
}
function ficha(c) {
  const v = S.vista, d = disp(c.estado), g = S.guion, bq = bloqueado(c), h = historial(c);
  const datos = [v.telefono && ['Teléfono', `<a href="tel:${esc(c.tel.replace(/[^+\d]/g, ''))}">${esc(c.tel)}</a>`], v.ciudad && ['Ciudad', esc(c.ciudad)], v.rubro && ['Negocio', esc(c.rubro)], v.correo && ['Correo', esc(c.correo || 'Sin correo')]].filter(Boolean);
  return `<div class="fi-cab"><span class="av grande" style="--c:#1E2026">${ini(c.contacto)}</span><div><h2>${esc(c.negocio)}</h2><p>${esc(c.contacto)}${c.agente !== ses.yo ? ' · de ' + esc(primer(agente(c.agente).nombre)) : ''}</p></div><span class="pill" style="--c:${d.color}">${esc(d.nombre)}</span></div>
  ${c.volver && !bq ? `<p class="volver-b ${vencido(c) ? 'ya' : ''}">${ic('reloj')}<span>${vencido(c) ? 'Toca volver a llamar' : 'Volver a llamar'}: <b>${fechaHora(c.volver.t)}</b>${c.volver.auto ? ' · puesto por una regla' : ''}</span></p>` : ''}
  ${datos.length ? `<dl class="fi-datos">${datos.map(([t, x]) => `<div><dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>` : ''}
  ${v.campos && S.campos.length ? `<div class="fi-campos">${S.campos.map(k => { const val = (c.extra || {})[k.id] ?? ''; const nm = `data-c="campoCli" data-k="${esc(k.id)}"`;
    return `<label>${esc(k.nombre)}${k.tipo === 'sino' ? `<select ${nm}><option value=""></option><option ${val === 'Sí' ? 'selected' : ''}>Sí</option><option ${val === 'No' ? 'selected' : ''}>No</option></select>` : `<input ${nm} type="${k.tipo === 'numero' ? 'number' : k.tipo === 'fecha' ? 'date' : 'text'}" value="${esc(val)}" maxlength="80">`}</label>`; }).join('')}</div>` : ''}
  ${bq ? '' : legalCliHTML(c)}
  <div class="llamada-bar" id="llBar">${barraLlamada()}</div>
  ${bq ? '' : `<div><span class="lbl">Resultado <span class="nota">(o teclas 1 a ${Math.min(9, S.disposiciones.length)})</span></span><div class="disp-grid">${S.disposiciones.map((x, i) => `<button type="button" class="disp" style="--c:${x.color}" data-a="marcar" data-id="${x.id}"><kbd>${i + 1}</kbd>${esc(x.nombre)}</button>`).join('')}</div></div>`}
  ${v.notas ? `<label class="notas">Notas<textarea data-c="notaCli" maxlength="600" placeholder="Lo que dijo el cliente, cuándo volver a llamar…">${esc(c.nota)}</textarea></label>` : ''}
  ${citaHTML(c)}
  <details class="guion-ag" ${h.length ? 'open' : ''}><summary>Historial (${h.length})</summary>${histHTML(c)}</details>
  ${g ? `<details class="guion-ag"><summary>Ver guion de llamada</summary><ol>${g.llamada.map(([t, x]) => `<li><b>${esc(t)}:</b> ${esc(x)}</li>`).join('')}</ol></details>` : ''}
  <p class="fi-pie"><button type="button" class="enlace" data-a="bloquear" data-id="${c.id}">${bq ? 'Quitar de la lista de No llamar' : 'No volver a llamar a este número'}</button></p>`;
}
function citaHTML(c) {
  if (!c.cita) return '';
  const r = new Date(c.cita.fecha + 'T' + (c.cita.hora || '10:00')); r.setDate(r.getDate() - 1);
  return `<p class="simulado" style="background:color-mix(in srgb,var(--ok) 12%,#fff);color:#2F6B50">${ic('check')}<span>Cita: ${esc(c.cita.fecha)} a las ${esc(c.cita.hora)} · ${esc(c.cita.modo)}${c.cita.recordar ? `<br><small>Recordatorio por WhatsApp al cliente: ${fechaL(r)} (simulado)</small>` : ''}</span></p>`;
}
function marcarResultado(dId, canal, extra = {}) {
  const a = yo(), c = cliente(ses.sel), d = disp(dId); if (!a || !c) return;
  if (bloqueado(c)) return aviso('Este número está en la lista de No llamar');
  ses.autoCuenta = null;
  const ll = ses.llamada && ses.llamada.cli === c.id ? ses.llamada : null;
  const dur = ll ? (ll.fin || Math.round((Date.now() - ll.t0) / 1000)) : 0;
  const hacer = (cita, volver) => {
    const prev = { estado: c.estado, cita: c.cita, volver: c.volver, etapa: c.etapa };
    c.estado = d.id; c.volver = volver || null;
    if (cita) { c.cita = cita; if (!c.etapa) c.etapa = 'cita'; }
    const ch = canal || 'llamada';
    const ev = { id: uid(), t: Date.now(), ag: a.id, cid: c.id, cli: c.contacto, neg: c.negocio, disp: d.id, canal: ch, dur };
    S.actividad.push(ev);
    let rec = null;
    if (ch === 'llamada' && d.id !== 'nocontesto') {
      const lin = extra.buzon ? [['A', textoBuzon(c, a)]] : transcripcion(d.id, c, a, S.empresa);
      rec = { id: uid(), ag: a.id, cli: c.id, disp: d.id, t: ev.t, dur: Math.max(dur, 20 + lin.length * 12), lineas: lin, buzon: !!extra.buzon, grabada: !!(S.vista.grabar && !(ll && ll.noGrab)) };
      if ((ses.demo || conPro()) && resQuedan() > 0) { rec.resumen = resumenIA(lin, d.id); if (!ses.demo) resUso().n++; }
      S.llamadas.push(rec);
    }
    const reglas = ses.demo || conPro() ? aplicarReglas(c, d, a) : [];
    if (cita && S.integ.gcal) reglas.push('agregada a Google Calendar (simulado)');
    if (S.integ.hook && ((cita && S.integ.hook.cita) || S.integ.hook.res)) reglas.push('enviado a tu webhook (simulado)');
    ses.llamada = null; if (ses.vista === 'milista') ses.sel = null;
    guardar(); guardarSes(); pintarVista(false);
    const extraTxt = [volver ? 'volver a llamar ' + fechaHora(volver.t) : '', extra.buzon ? 'mensaje de voz dejado' : '', ...reglas].filter(Boolean).join(' · ');
    aviso(`${c.negocio}: ${d.nombre}${extraTxt ? ' · ' + extraTxt : ''}`, () => {
      Object.assign(c, prev); S.actividad = S.actividad.filter(x => x.id !== ev.id);
      if (rec) S.llamadas = S.llamadas.filter(x => x.id !== rec.id);
      ses.autoCuenta = null; ses.sel = c.id; guardar(); guardarSes(); pintarVista(false);
    });
    if (ses.auto && ses.vista === 'milista' && ch === 'llamada') siguienteAuto();
  };
  if (d.cuenta === 'cita') modalCita(c, cita => hacer(cita, null));
  else if (d.volver) modalVolver(c, v => hacer(null, v));
  else hacer();
}
/* marcador automático: al marcar un resultado, el siguiente contacto se llama solo en 3 segundos */
function siguienteAuto(saltar) {
  const sig = ordenLlamar(listaAgente().filter(x => porLlamar(x) && x.id !== saltar && puedeAhora(x)))[0];
  if (!sig) { ses.autoCuenta = null; guardarSes(); aviso('Terminaste tu lista por ahora'); return; }
  ses.sel = sig.id; ses.autoCuenta = { cli: sig.id, fin: Date.now() + 3000 }; guardarSes();
  if (ses.vista === 'milista') pintarVista(false);
}
function modalCita(c, cb) {
  const m = dia0(Date.now(), 1) + 12 * 3600e3;
  modal(`<form class="form" data-f="cita">${cabModal('Registrar cita', esc(c.negocio))}
    <div class="dos"><label>Fecha<input type="date" name="fecha" required value="${claveDia(m)}"></label><label>Hora<input type="time" name="hora" required value="10:00"></label></div>
    <label>Modalidad<select name="modo"><option>Videollamada</option><option>Presencial</option><option>Llamada</option></select></label>
    <label>Detalles<textarea name="detalle" rows="3" maxlength="300" placeholder="Qué le interesa al cliente"></textarea></label>
    <label class="check"><input type="checkbox" name="recordar" checked><span>Recordarle al cliente por WhatsApp un día antes</span></label>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn verde" type="submit">${ic('check')} Guardar cita</button></div></form>`);
  modal.cb = cb;
}
function modalVolver(c, cb) {
  const en = (h) => Date.now() + h * 3600e3, man = dia0(Date.now(), 1) + 9 * 3600e3, pasado = dia0(Date.now(), 3) + 10 * 3600e3;
  const sug = c.volver && c.volver.t > Date.now() ? c.volver.t : man;
  modal(`<form class="form" data-f="volver">${cabModal('¿Cuándo volver a llamar?', esc(c.negocio), '<p class="sub">El contacto te aparece arriba en tu lista a esa hora.</p>')}
    <div class="rapidos-v">${[['En 1 hora', en(1)], ['En 3 horas', en(3)], ['Mañana 9 a. m.', man], ['En 3 días', pasado]].map(([t, v]) => `<button type="button" class="btn sec chico" data-a="volverRapido" data-v="${v}">${t}</button>`).join('')}</div>
    <div class="dos"><label>Fecha<input type="date" name="fecha" required value="${claveDia(sug)}"></label><label>Hora<input type="time" name="hora" required value="${hhmm(sug)}"></label></div>
    <div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button class="btn" type="submit">${ic('reloj')} Guardar</button></div></form>`);
  modal.cb = cb;
}
function vChats() {
  const a = yo(), mis = S.chats.filter(c => c.ag === a.id).sort((x, y) => (y.msgs.at(-1)?.t || 0) - (x.msgs.at(-1)?.t || 0));
  let ch = S.chats.find(c => c.id === ses.chatSel && c.ag === a.id) || mis[0];
  ses.chatSel = ch ? ch.id : null;
  const c = ch ? cliente(ch.cli) || { negocio: 'Contacto', contacto: '' } : null;
  return `<div class="cab"><div><p class="sup">Chats</p><h1>Tus conversaciones</h1><p class="sub">Responde y marca el resultado con los mismos botones de tu manager.</p></div></div>
  <div class="rej-chat"><section class="tarj sin-p"><div class="chat-lista">${mis.map(x => { const k = cliente(x.cli) || { negocio: 'Contacto' }; const u = x.msgs.at(-1); return `<button type="button" class="chat-it ${ch && ch.id === x.id ? 'on' : ''}" data-a="chatSel" data-id="${x.id}"><span class="av sm" style="--c:${disp(k.estado).color}">${ini(k.contacto || k.negocio)}</span><span><b>${esc(k.negocio)}</b><small>${esc(u ? u.txt : '')}</small></span></button>`; }).join('') || '<p class="vacio-chico">Aún no tienes chats.</p>'}</div></section>
  ${ch ? `<section class="tarj hilo"><div class="hilo-cab"><div><b>${esc(c.negocio)}</b><p class="nota">${esc(c.contacto)}</p></div>
    <select data-c="resChat" aria-label="Marcar resultado"><option value="">Marcar resultado…</option>${S.disposiciones.map(d => `<option value="${d.id}" ${c.estado === d.id ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></div>
    <div class="hilo-msgs" id="msgs">${burbujas(ch)}</div>
    <form class="hilo-form" data-f="msg"><input name="txt" placeholder="Escribe un mensaje…" maxlength="400" autocomplete="off" aria-label="Mensaje"><button class="btn" type="submit" aria-label="Enviar">${ic('enviar')}</button></form></section>` : ''}</div>`;
}
function vMisLlamadas() {
  const a = yo(), ll = S.llamadas.filter(l => l.ag === a.id).sort((x, y) => y.t - x.t);
  return `<div class="cab"><div><p class="sup">Grabaciones</p><h1>Tus llamadas</h1><p class="sub">Escúchalas para mejorar. Tu manager también puede escucharlas.</p></div></div>
  <div class="lista-conv">${ll.map(l => itemLlamada(l)).join('') || '<p class="vacio-chico">Todavía no tienes grabaciones.</p>'}</div>`;
}

const VISTAS = { panel: vPanel, horas: vHoras, agentes: vAgentes, clientes: vClientes, conversaciones: vConv, ia: vIA, personalizar: vPers, midia: vMiDia, milista: vMiLista, chats: vChats, misllamadas: vMisLlamadas };
const DESPUES = {
  chats: () => { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; },
  personalizar: () => { const e = $('#ed'); if (e && $('#previa')) e.addEventListener('input', () => { $('#previa').innerHTML = previaDisp(leerFilas('res')); }); }
};

/* ---------- acciones (clics) ---------- */
const A = {
  ir: el => ir(el.dataset.v),
  detalleHoras: (el, e) => { if (!e.target.closest('input')) modalHoras(agente(el.dataset.id)); },
  exportarHoras: () => premium('Exportar las horas y pagos es parte de los planes.', () => { exportarCSV([['Agente', 'Horas pagadas', 'Minutos de lunch y desconectado', 'Minutos fuera de turno o quitados', 'Pago por hora', 'A pagar'], ...S.agentes.map(a => { const h = horasRango(a, diasRango()); return [a.nombre, (h.pag / 3600e3).toFixed(2), Math.round((h.lunch + h.off) / 60e3), Math.round(((h.fuera || 0) + (h.quitado || 0)) / 60e3), h.tarifa, h.pago.toFixed(2)]; })], 'horas-y-pagos.csv'); aviso('Archivo descargado'); }),
  cerrar: () => cerrar(),
  planes: () => abrirPlanes(),
  elegirPlan: el => { if (!$('#capa').classList.contains('abierta')) abrirPlanes(); pasoPago(el.dataset.id); },
  idioma: () => VMI18N.cambiar(VMI18N.lang === 'en' ? 'es' : 'en'),
  comprarIA: () => modal(`${cabModal(`Comprar ${fmt(EXTRA_IA.cant)} prospectos extra`, 'IA')}<p>Se suman a tu límite de este mes por <b>$${EXTRA_IA.precio}</b>. Pago simulado: no se cobra nada.</p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="button" class="btn" data-a="comprarIAsi">Comprar · $${EXTRA_IA.precio}</button></div>`),
  comprarIAsi: () => { iaUso().extra += EXTRA_IA.cant; facturar(`${fmt(EXTRA_IA.cant)} prospectos de IA extra`, EXTRA_IA.precio); guardar(); cerrar(); const u = $('#usoIA'); if (ses.vista === 'personalizar') pintarVista(false); else if (u) u.outerHTML = usoIA(); aviso(`Listo: ${fmt(EXTRA_IA.cant)} prospectos más este mes`); },
  buscarQuedan: el => { cerrar(); const i = $('input[name=cantidad]'); if (i) { i.value = el.dataset.v; setTimeout(() => { const f = $('form[data-f=ia]'); f && f.requestSubmit(); }, 220); } },
  cambiarCiclo: () => { const p = plan(), otro = S.plan.ciclo === 'anual' ? 'mensual' : 'anual';
    modal(`${cabModal(`¿Cambiar a pago ${otro}?`, 'Plan ' + p.nombre)}<p>${otro === 'anual' ? `Pagas <b>$${monto(p, 'anual', agCobro(), descAct()).toFixed(2)} al año</b> por ${agCobro()} agentes (2 meses gratis, ahorras $${ahorro(p).toFixed(2)}).` : `Pagas <b>$${monto(p, 'mensual', agCobro(), descAct()).toFixed(2)} al mes</b> por ${agCobro()} agentes.`} El cambio empieza hoy. Pago simulado.</p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="button" class="btn" data-a="cambiarCicloSi">Cambiar a ${otro}</button></div>`); },
  cambiarCicloSi: () => { const p = plan(); S.plan.ciclo = S.plan.ciclo === 'anual' ? 'mensual' : 'anual'; S.plan.desde = Date.now(); S.plan.cancelado = false; facturar(`Plan ${p.nombre} · ${S.plan.ciclo} · ${agCobro()} agentes`, monto(p, S.plan.ciclo, agCobro(), descAct())); guardar(); cerrar(); render(); aviso(`Tu plan ahora es ${S.plan.ciclo}`); },
  cancelarPlan: () => { const p = plan(); modal(`${cabModal(`¿Cancelar el plan ${p.nombre}?`, 'Tu plan')}<p>Tu plan sigue activo hasta el <b>${fechaL(finPlan())}</b>. Después tu cuenta queda en pausa hasta que elijas un plan. No se borra ningún dato.</p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Mantener mi plan</button><button type="button" class="btn rojo" data-a="cancelarSi">Sí, cancelar</button></div>`); },
  cancelarSi: () => { S.plan.cancelado = true; guardar(); cerrar(); pintarVista(false); aviso('Plan cancelado. Sigue activo hasta el ' + fechaL(finPlan())); },
  reactivarPlan: () => { S.plan.cancelado = false; guardar(); pintarVista(false); aviso('Tu plan sigue activo y se renovará'); },
  verFactura: el => { const x = S.facturas[+el.dataset.i]; modal(`${cabModal('Recibo ' + x.n, 'V&M Mode')}<div class="recibo"><p class="marca-demo">RECIBO DE DEMO · no es una factura real</p>
    <dl><dt>Empresa</dt><dd>${esc(S.empresa)}</dd><dt>Fecha</dt><dd>${fechaL(x.fecha)}</dd><dt>Concepto</dt><dd>${esc(x.concepto)}</dd><dt>Monto</dt><dd>$${x.monto.toFixed(2)} USD</dd><dt>Estado</dt><dd>Pagado (simulado)</dd></dl></div>
    <div class="m-pie"><button type="button" class="btn" data-a="cerrar">Cerrar</button></div>`); },
  terminos: () => modalLegal('terminos'),
  privacidad: () => modalLegal('privacidad'),
  olvide: () => modal(`${cabModal('Recupera tu contraseña', 'Tu cuenta', '<p class="sub">Te enviamos un enlace para crear una contraseña nueva.</p>')}<form class="form" data-f="recuperar" novalidate><label>Tu correo<input name="correo" type="email" autocomplete="email" value="${esc((cargarCuenta().usuario || {}).correo || '')}"></label><p class="error" role="alert" hidden></p><div class="m-pie"><button type="button" class="btn sec" data-a="entrarM">Volver</button><button class="btn" type="submit">Enviar enlace</button></div></form>`),
  ciclo: el => { ses.ciclo = el.dataset.v; guardarSes(); abrirPlanes(); },
  entrarM: () => { const c = cargarCuenta(); if (c.usuario) modalLogin(c.usuario.correo); else modalRegistro(); },
  verDemo: el => { ses = { rol: 'manager', vista: (el && el.dataset.v) || 'panel', demo: true }; guardarSes(); S = cargar(); cerrar(); render(); window.scrollTo(0, 0); aviso('Estás viendo el demo con datos de ejemplo'); },
  salirDemo: () => { ses = { rol: 'manager', vista: 'panel' }; guardarSes(); S = cargar(); render(); window.scrollTo(0, 0); aviso('Volviste a tu cuenta'); },
  demoAgente: () => { ses = { rol: 'agente', vista: 'milista', demo: true }; S = cargar(); ses.yo = (S.agentes.find(a => a.activo) || {}).id; guardarSes(); cerrar(); setTimeout(render, 200); },
  cantRapida: el => { const i = $('input[name=cantidad]'); if (i) { i.value = el.dataset.v; i.focus(); } },
  iaMas: () => { ses.iaVer = (ses.iaVer || 100) + 100; guardarSes(); $('#resIA').innerHTML = resultadosIA(ses.iaRes); },
  rangoH: el => { ses.rangoH = el.dataset.v; guardarSes(); pintarVista(false); },
  elegirAgente: () => modal(`${cabModal('¿Quién eres?', 'Entrar como agente', '<p class="sub">En esta prueba no hace falta contraseña.</p>')}${S.agentes.some(a => a.activo) ? '' : `<p class="vacio-chico">Todavía no hay agentes en esta cuenta. El manager los agrega en <b>Agentes</b>.</p><div class="m-pie"><button type="button" class="btn arena" data-a="demoAgente">Ver el demo como agente</button></div>`}<div class="lista-conv">${S.agentes.filter(a => a.activo).map(a => `<button type="button" class="conv" style="grid-template-columns:auto 1fr auto" data-a="entrarA" data-id="${a.id}"><span class="av" style="--c:${a.color}">${ini(a.nombre)}</span><span><b>${esc(a.nombre)}</b><small>${esc(a.correo)}</small></span>${ic('trend')}</button>`).join('')}</div>`),
  entrarA: el => { cerrar(); ses = { rol: 'agente', yo: el.dataset.id, vista: 'midia' }; guardarSes(); setTimeout(render, 200); },
  salir: () => { ses = {}; guardarSes(); S = cargar(); render(); },
  rango: el => { if (el.dataset.v !== 'hoy' && !pagado()) return abrirPlanes('Ver días anteriores y los últimos 7 días es parte de los planes.'); ses.rango = el.dataset.v; guardarSes(); pintarVista(true); },
  verAgente: el => verAgente(el.dataset.id),
  enVivo: el => (ses.demo || conPro()) ? modalEnVivo(el.dataset.id) : abrirPlanes('Escuchar llamadas en vivo y susurrar es parte del plan Pro.'),
  reporte: () => modalReporte(),
  copiarReporte: () => { (navigator.clipboard ? navigator.clipboard.writeText(textoReporte()) : Promise.reject()).then(() => aviso('Reporte copiado'), () => aviso('No se pudo copiar en este navegador')); },
  csvReporte: () => premium('Descargar el reporte es parte de los planes.', () => { exportarCSV([['Agente', 'Llamadas', 'Chats', 'Citas', 'Conversión %', 'Horas pagadas', 'A pagar'], ...datosReporte().map(({ a, c, h }) => [a.nombre, c.llamadas, c.chats, c.citas, c.conv.toFixed(1), (h.pag / 3600e3).toFixed(2), h.pago.toFixed(2)])], 'reporte-' + claveDia(new Date()) + '.csv'); aviso('Archivo descargado'); }),
  avisos: () => modalAvisos(),
  instalar: () => { if (!instalarEv) return; instalarEv.prompt(); instalarEv.userChoice.finally(() => { instalarEv = null; render(); }); },
  convDe: el => { cerrar(); ses.convAg = el.dataset.id; ses.ct = 'llamadas'; ir('conversaciones'); },
  nuevoAgente: () => { if (ses.demo) return abrirPlanes('En el demo los agentes son de ejemplo. Sal del demo para empezar tu prueba gratis de ${DIAS_PRUEBA} días o elige un plan.'); if (pruebaTerminada()) return abrirPlanes('Tu prueba terminó. Elige un plan para seguir agregando agentes.'); if (S.agentes.length >= limiteAgentes()) return abrirPlanes(`En la prueba gratis puedes tener hasta ${LIM_PRUEBA} agentes. Con un plan agregas los que quieras.`); modalAgente(); },
  editarAgente: el => modalAgente(agente(el.dataset.id)),
  claveAgente: el => modalClave(agente(el.dataset.id)),
  generarClave: () => { const k = claveAzar(); $$('#capa input[name^=clave]').forEach(i => { i.value = k; }); },
  cliMas: () => { if (ses.demo && !S.plan) return abrirPlanes('En el demo ves los primeros 60 contactos. Con un plan ves todos.'); ses.fcLim = (ses.fcLim || 60) + 60; guardarSes(); refrescarClientes(); },
  nuevoCliente: () => modalCliente(),
  verCliente: el => verCliente(el.dataset.id),
  cliVista: el => { ses.cv = el.dataset.v; guardarSes(); pintarVista(false); },
  subirLista: () => modalLista(),
  asignarSin: () => modalAsignarSin(),
  clientesIA: () => conPro() ? ir('ia') : abrirPlanes('Buscar clientes con IA es parte del plan Pro. En Esencial puedes agregarlos a mano o subir una lista.'),
  plantilla: () => exportarCSV([['Negocio', 'Contacto', 'Teléfono', 'Ciudad', 'Tipo'], ['Pulpería La Bendición', 'Marta Reyes', '+504 9988-7766', 'Tegucigalpa', 'Pulpería']], 'plantilla-clientes.csv'),
  importar: () => premium('Importar contactos desde Excel o CSV es parte de los planes.', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,text/csv'; i.onchange = () => importarCSV(i.files[0]); i.click(); }),
  exportar: () => premium('Exportar tus contactos es parte de los planes.', () => { exportarCSV([['Negocio', 'Contacto', 'Teléfono', 'Ciudad', 'Tipo', 'Agente', 'Resultado', 'Notas'], ...filtrarClientes().map(c => [c.negocio, c.contacto, c.tel, c.ciudad, c.rubro, agente(c.agente).nombre, disp(c.estado).nombre, c.nota])], 'clientes-vm-mode.csv'); aviso('Archivo descargado'); }),
  convTab: el => { ses.ct = el.dataset.v; guardarSes(); pintarVista(false); },
  oirLlamada: el => oirLlamada(el.dataset.id),
  leerChat: el => leerChat(el.dataset.id),
  intervenir: () => premium('Escribir en los chats de tus agentes es parte de los planes.'),
  resumir: el => { const l = S.llamadas.find(x => x.id === el.dataset.id); if (!l) return;
    if (!ses.demo && !conPro()) return ses.rol === 'manager' ? abrirPlanes('Los resúmenes con IA son parte del plan Pro.') : aviso('Los resúmenes con IA vienen en el plan Pro.');
    if (resQuedan() <= 0) return ses.rol === 'manager' ? A.comprarRes() : aviso('Se acabaron los resúmenes de este mes.');
    if (!ses.demo) resUso().n++; const box = $('#resIAl'); box.innerHTML = `<span class="lbl">${ic('spark', 'mini')} Resumiendo…</span>`;
    setTimeout(() => { l.resumen = resumenIA(l.lineas, l.disp); guardar(); if ($('#resIAl')) $('#resIAl').innerHTML = `<span class="lbl">${ic('spark', 'mini')} Resumen de la IA</span><p>${esc(l.resumen.txt)}</p>`; }, 700); },
  calif: el => { const f = el.closest('form'); if (!f) return; const n = +el.dataset.n; f.elements.n.value = n; $$('.estrellas button', f).forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', i + 1 === n); }); },
  playPausa: () => { if (AU.on) { detenerAudio(); botonPlay(); } else { AU.on = true; botonPlay(); lineaAudio(); } },
  repartir: () => pro('Repartir prospectos entre tus agentes es parte del plan Pro.', modalRepartir),
  bloqueado: () => abrirPlanes('Escuchar todas las grabaciones y leer todos los chats es parte de los planes.'),
  exportarIA: () => pro('Exportar prospectos es parte de los planes.', () => exportarCSV([['Puntuación', 'Negocio', 'Tipo', 'Ciudad', 'Teléfono', 'Razones'], ...ses.iaRes.prospectos.map(p => [p.puntuacion, p.nombre, p.rubro, p.ciudad, p.tel, (p.razones || []).join('; ')])], 'prospectos-vm-mode.csv')),
  generarGuion: () => { if (!conPro()) return abrirPlanes('Crear guiones con IA es parte del plan Pro.'); const f = $('form[data-f="ia"]'); const p = f ? perfilDe(f) : perfilIA(); ses.guionTmp = VMIA.guion(p, S.empresa); guardarSes(); $('#guion').innerHTML = guionHTML(ses.guionTmp); aviso('Guion creado con tu perfil de cliente'); },
  copiarGuion: () => { if (!conPro()) return abrirPlanes('Copiar y enviar guiones es parte del plan Pro.'); const g = ses.guionTmp || S.guion; const txt = g.llamada.map(([t, x], i) => `${i + 1}. ${t}: ${x}`).join('\n') + '\n\nChat: ' + g.chat; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => aviso('Guion copiado'), () => aviso('No se pudo copiar en este navegador')); },
  enviarGuion: () => pro('Enviar guiones a tus agentes es parte de los planes.', () => { if (ses.guionTmp) S.guion = ses.guionTmp; guardar(); aviso('Tus agentes ya ven este guion en su lista'); }),
  conectarAuto: el => pro('Conectar automatizaciones de Python es parte de los planes.', () => { const x = AUTOS[+el.dataset.i]; modal(`${cabModal(esc(x.t), 'Automatización')}<p>${esc(x.d)}</p><ol style="margin:14px 0 0 18px;display:flex;flex-direction:column;gap:8px"><li>V&amp;M Projects instala el script <code>${x.f}</code> en tu computadora o servidor.</li><li>El script trabaja solo y envía los resultados a V&amp;M Mode.</li><li>Los contactos nuevos aparecen en <b>Clientes</b>, listos para repartir.</li></ol><div class="m-pie"><button type="button" class="btn" data-a="cerrar">Entendido</button></div>`); }),
  dialerProv: el => { ses.dprov = el.dataset.v; guardarSes(); pintarVista(false); },
  dialerQuitar: () => { const antes = S.dialer; S.dialer = null; guardar(); pintarVista(false); aviso('Dialer desconectado: se usa la línea de prueba', () => { S.dialer = antes; guardar(); pintarVista(false); }); },
  chatCanal: el => { ses.ccanal = el.dataset.v; guardarSes(); pintarVista(false); },
  chatQuitar: el => { const k = el.dataset.v, antes = S.canales[k]; delete S.canales[k]; guardar(); pintarVista(false); aviso(`${CANALES[k].nombre} desconectado`, () => { S.canales[k] = antes; guardar(); pintarVista(false); }); },
  copiarCodigo: () => { const t = codigoWeb(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => aviso('Código copiado'), () => { const x = $('.codigo'); if (x) { x.select(); document.execCommand('copy'); } aviso('Código copiado'); }); },
  agregarRegla: () => { const ed = $('#reglas'); if (ed) ed.insertAdjacentHTML('beforeend', filaRegla({ disp: S.disposiciones[0].id, acc: 'avisar', dias: 30 })); },
  quitarRegla: el => el.closest('.fila-regla').remove(),
  quitarNoLlamar: el => { const n = el.dataset.v; S.noLlamar = S.noLlamar.filter(x => x !== n); S.clientes.forEach(c => { if (telNorm(c.tel) === n) c.bloqueado = false; }); guardar(); pintarVista(false); aviso('Número quitado de No llamar'); },
  gcal: () => { if (S.integ.gcal) { delete S.integ.gcal; aviso('Google Calendar desconectado'); } else { S.integ.gcal = Date.now(); aviso('Google Calendar conectado (simulado)'); } guardar(); pintarVista(false); },
  hookQuitar: () => { delete S.integ.hook; guardar(); pintarVista(false); aviso('Webhook desactivado'); },
  persTab: el => { ses.pt = el.dataset.v; guardarSes(); pintarVista(false); },
  agregarFila: el => { const t = el.dataset.t, ed = $('#ed'); ed.insertAdjacentHTML('beforeend', t === 'res' ? filaRes({ nombre: '', color: '#B89B7E', cuenta: 'contacto' }) : t === 'est' ? filaEst({ nombre: '', color: '#B89B7E', tipo: 'pausa' }) : filaCampo({ nombre: '', tipo: 'texto' })); ed.lastElementChild.querySelector('.nom').focus(); },
  quitarFila: el => { const f = el.closest('.fila-ed'), ed = $('#ed'); if (ed.children.length <= 2 && !f.classList.contains('dos-c')) return aviso('Deja al menos dos'); f.remove(); ed.dispatchEvent(new Event('input')); },
  quitarPlan: () => { S.plan = null; guardar(); render(); aviso('Plan quitado (solo en el demo)'); },
  terminarPrueba: () => { S.creada = Date.now() - (DIAS_PRUEBA + 1) * 864e5; guardar(); render(); aviso('Prueba terminada (solo para probar cómo se ve)'); },
  comprarRes: () => modal(`${cabModal(`Comprar ${EXTRA_RES.cant} resúmenes extra`, 'IA')}<p>Se suman a tu límite de este mes por <b>$${EXTRA_RES.precio}</b>. Pago simulado: no se cobra nada.</p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="button" class="btn" data-a="comprarResSi">Comprar · $${EXTRA_RES.precio}</button></div>`),
  comprarResSi: () => { resUso().extra += EXTRA_RES.cant; facturar(`${EXTRA_RES.cant} resúmenes con IA extra`, EXTRA_RES.precio); guardar(); cerrar(); if (ses.vista === 'personalizar') pintarVista(false); aviso(`Listo: ${EXTRA_RES.cant} resúmenes más este mes`); },
  reiniciar: () => modal(`${cabModal(ses.demo ? '¿Reiniciar el demo?' : '¿Empezar de cero?', ses.demo ? 'Datos de ejemplo' : 'Tu cuenta')}<p>Se borran los agentes, clientes, resultados y el plan que hayas creado en este navegador. No se puede deshacer.</p><div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="button" class="btn rojo" data-a="reiniciarSi">Sí, reiniciar</button></div>`),
  reiniciarSi: () => { localStorage.removeItem(claveAct()); S = cargar(); guardar(); ses = { rol: 'manager', vista: 'panel', demo: ses.demo }; guardarSes(); cerrar(); setTimeout(render, 200); aviso('Demo reiniciado'); },
  miEstado: el => { const a = yo(); if (a.estado !== el.dataset.id) { ponerEstado(a, el.dataset.id); guardar(); pintarVista(false); aviso('Tu estado: ' + estado(a.estado).nombre); } },
  lf: el => { ses.lf = el.dataset.v; guardarSes(); pintarVista(false); },
  selCli: el => { ses.sel = el.dataset.id; ses.autoCuenta = null; if (ses.llamada && !ses.llamada.fin && ses.llamada.cli !== ses.sel) ses.llamada = null; guardarSes(); pintarVista(false); if (matchMedia('(max-width:960px)').matches) $('#ficha').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  llamar: () => { const c = cliente(ses.sel); if (!c) return; if (bloqueado(c)) return aviso('Este número está en la lista de No llamar');
    const rv = revisar(c); if (!rv.ok) { if (ses.auto) { aviso(`Se saltó ${c.negocio}: ${rv.bloq[0]}`); return siguienteAuto(c.id); } return modalBloqLlamada(c, rv); } ses.autoCuenta = null; ses.llamada = { cli: ses.sel, t0: Date.now() }; guardarSes(); const b = $('#llBar'); if (b) b.innerHTML = barraLlamada(); tictac(); aviso('Llamando a ' + c.tel + ' (simulado)'); },
  buzonDrop: () => { if (!ses.llamada) return; const cb = cliente(ses.llamada.cli); if (cb && !buzonOk(cb)) return aviso(`En ${nomPais(paisDe(cb))} un mensaje grabado necesita permiso previo del cliente`); ses.llamada.fin = Math.max(1, Math.round((Date.now() - ses.llamada.t0) / 1000)); guardarSes(); marcarResultado(idBuzon(), 'llamada', { buzon: true }); },
  autoPausa: () => { ses.autoCuenta = null; ses.auto = false; guardarSes(); pintarVista(false); aviso('Marcador automático en pausa'); },
  irCliente: el => { ses.sel = el.dataset.id; ses.lf = 'todos'; guardarSes(); ir('milista'); },
  volverRapido: el => { const f = +el.dataset.v, m = $('#capa form'); if (!m) return; m.elements.fecha.value = claveDia(f); m.elements.hora.value = hhmm(f); },
  vigSi: () => { const a = yo(); if (a) { a.act = Date.now(); guardar(); } VIG.tipo = null; cerrar(); aviso('Perfecto, sigues contando'); },
  vigNo: () => { const a = yo(); VIG.tipo = null; cerrar(); if (a) { ponerEstado(a, idOff()); guardar(); pintarVista(false); } aviso('Te desconectaste. ¡Buen descanso!'); },
  turnoFin: () => { const a = yo(); VIG.tipo = null; cerrar(); if (a) { ponerEstado(a, idOff()); guardar(); pintarVista(false); } aviso('Turno terminado. ¡Hasta mañana!'); },
  turnoExtra: () => { const a = yo(); VIG.tipo = null; cerrar(); if (!a) return; const k = claveDia(new Date());
    (S.extras[a.id] = S.extras[a.id] || {})[k] = 'pendiente'; a.act = Date.now();
    S.avisos.unshift({ id: uid(), t: Date.now(), txt: `${primer(a.nombre)} sigue trabajando después de su turno y pidió horas extra. Apruébalas en Horas y pagos.`, leido: false });
    guardar(); aviso('Listo. Tu manager tiene que aprobar las horas extra para que se paguen.'); },
  extraOk: el => { const [ag, k] = el.dataset.v.split('|'); (S.extras[ag] = S.extras[ag] || {})[k] = 'ok'; ajuste(ag, `Aprobó las horas extra del ${k}`); guardar(); refrescarHoras(ag); aviso('Horas extra aprobadas: se pagan'); },
  extraNo: el => { const [ag, k] = el.dataset.v.split('|'); (S.extras[ag] = S.extras[ag] || {})[k] = 'no'; ajuste(ag, `No aprobó las horas extra del ${k}`); guardar(); refrescarHoras(ag); aviso('Horas extra rechazadas: no se pagan'); },
  noPagarSeg: el => { const [ag, i] = el.dataset.v.split('|'), x = (S.registro[ag] || [])[+i]; if (!x) return; x.noPagar = !x.noPagar;
    ajuste(ag, `${x.noPagar ? 'Marcó como no pagado' : 'Volvió a pagar'} el tramo de ${estado(x.e).nombre} desde las ${hora(x.t)}`); guardar(); refrescarHoras(ag); },
  cortarSeg: el => { const [ag, i] = el.dataset.v.split('|'), x = (S.registro[ag] || [])[+i]; if (!x) return; modalCortar(agente(ag), +i); },
  reglasPago: () => modalReglasPago(),
  turnos: () => modalTurnos(),
  editarTurno: el => modalTurno(el.dataset.id),
  borrarTurno: el => { const t = S.turnos.find(x => x.id === el.dataset.id); if (!t || S.turnos.length < 2) return; const ag = usanTurno(t.id);
    S.turnos = S.turnos.filter(x => x !== t); ag.forEach(a => { a.turnoId = S.turnos[0].id; });
    ajuste('', `Borró el turno ${t.nombre}${ag.length ? ` (${ag.length} agentes pasan a ${S.turnos[0].nombre})` : ''}`); guardar(); modalTurnos(); if (['horas', 'agentes'].includes(ses.vista)) pintarVista(false); aviso(`Turno ${t.nombre} borrado`); },
  copiarLunes: el => { const f = el.closest('form'); if (!f) return; const i = f.elements.i1.value, fi = f.elements.f1.value; ORDEN_D.forEach(d => { if (f.elements['on' + d].checked) { f.elements['i' + d].value = i; f.elements['f' + d].value = fi; } }); aviso('Horario del lunes copiado'); },
  waPermiso: el => { const c = cliente(el.dataset.id); if (!c) return; c.wa = { t: Date.now(), ag: ses.yo || 'm' }; guardar(); aviso('Anotado: aceptó recibir WhatsApp'); if (el.dataset.abrir) { cerrar(); A.chatear(); } else pintarVista(false); },
  noGrabar: () => { if (!ses.llamada) return; ses.llamada.noGrab = true; guardarSes(); const b = $('#llBar'); if (b) b.innerHTML = barraLlamada(); aviso('Se dejó de grabar esta llamada'); },
  volverProx: el => { const c = cliente(ses.sel); if (!c) return cerrar(); c.volver = { t: +el.dataset.v }; guardar(); cerrar(); pintarVista(false); aviso('Agendado para ' + fechaHora(+el.dataset.v)); },
  monitoreoOk: () => { const a = yo(); if (a) { a.avisoMon = Date.now(); guardar(); } cerrar(); },
  verMonitoreo: () => { const a = yo(); if (a) modalMonitoreo(a, true); },
  reclamar: el => modalReclamo(+el.dataset.v),
  reclamoOk: el => { const [ag, i] = el.dataset.v.split('|'), r = S.registro[ag], x = r && r[+i]; if (!x) return; const a = agente(ag);
    r.splice(+i, 1); (x.reclamo || {}).res = 'ok'; (S.reclamosHechos = S.reclamosHechos || []).push({ ag, t: x.t, nota: (x.reclamo || {}).nota, res: 'ok' });
    if (+i === r.length && r.length) { const u = r[r.length - 1]; a.estado = u.e; a.desde = u.t; }
    ajuste(ag, `Aceptó el reclamo: el tiempo desde las ${hora(x.t)} se paga`, (x.reclamo || {}).nota); guardar(); refrescarHoras(ag); aviso('Reclamo aceptado: ese tiempo se paga'); },
  reclamoNo: el => { const [ag, i] = el.dataset.v.split('|'), x = (S.registro[ag] || [])[+i]; if (!x || !x.reclamo) return; x.reclamo.res = 'no'; ajuste(ag, 'No aceptó el reclamo de tiempo', x.reclamo.nota); guardar(); refrescarHoras(ag); aviso('Reclamo no aceptado'); },
  quitarRegistro: el => { delete lg().registros[el.dataset.v]; guardar(); pintarVista(false); aviso('Lista quitada'); },
  exportarCli: el => { const c = cliente(el.dataset.id); if (!c) return; const b = new Blob([JSON.stringify(datosCliente(c), null, 2)], { type: 'application/json' }), u = URL.createObjectURL(b), x = document.createElement('a'); x.href = u; x.download = 'datos-' + slug(c.negocio || 'contacto') + '.json'; x.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); aviso('Archivo con sus datos descargado'); },
  borrarCli: el => { const c = cliente(el.dataset.id); if (!c) return; modal(`${cabModal('¿Borrar sus datos?', esc(c.negocio), '<p class="sub">Se borran el contacto, sus llamadas, grabaciones y chats. No se puede deshacer. El número queda en No llamar para que nadie lo vuelva a contactar.</p>')}<div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Cancelar</button><button type="button" class="btn rojo" data-a="borrarCliSi" data-id="${c.id}">Borrar para siempre</button></div>`); },
  borrarCliSi: el => { const c = cliente(el.dataset.id); if (!c) return; borrarDatosCliente(c); guardar(); cerrar(); pintarVista(false); aviso('Datos borrados'); },
  bloquear: el => { const c = cliente(el.dataset.id); if (!c) return; const n = telNorm(c.tel), estaba = bloqueado(c);
    if (estaba) { c.bloqueado = false; S.noLlamar = S.noLlamar.filter(x => x !== n); } else { c.bloqueado = true; if (n && !S.noLlamar.includes(n)) S.noLlamar.push(n); c.volver = null; }
    guardar(); if ($('#capa').classList.contains('abierta')) { if ($('#capa .ficha-m')) verCliente(c.id); } pintarVista(false);
    aviso(estaba ? `${c.negocio} se puede volver a llamar` : `${c.negocio} no se volverá a llamar`, () => { if (estaba) { if (n && !S.noLlamar.includes(n)) S.noLlamar.push(n); c.bloqueado = true; } else { c.bloqueado = false; S.noLlamar = S.noLlamar.filter(x => x !== n); } guardar(); pintarVista(false); }); },
  colgar: () => { if (!ses.llamada) return; ses.llamada.fin = Math.max(1, Math.round((Date.now() - ses.llamada.t0) / 1000)); guardarSes(); $('#llBar').innerHTML = barraLlamada(); },
  marcar: el => marcarResultado(el.dataset.id),
  chatear: () => { const a = yo(); if (!a.permisos.chats) return aviso('Tu manager no activó los chats para ti'); const c = cliente(ses.sel); if (!c) return;
    if (!waOk(c) && !S.chats.some(x => x.cli === c.id && x.msgs.some(m => m.de === 'c'))) return modal(`${cabModal('¿Aceptó recibir mensajes?', esc(c.negocio), '<p class="sub">WhatsApp solo deja escribirle primero a quien aceptó recibir mensajes de tu empresa. Pregúntale en la llamada y márcalo.</p>')}<div class="m-pie"><button type="button" class="btn sec" data-a="cerrar">Todavía no</button><button type="button" class="btn" data-a="waPermiso" data-id="${c.id}" data-abrir="1">Sí, aceptó</button></div>`); let ch = S.chats.find(x => x.cli === c.id && x.ag === a.id); if (!ch) { ch = { id: uid(), ag: a.id, cli: c.id, msgs: [] }; S.chats.push(ch); guardar(); } ses.chatSel = ch.id; ir('chats'); },
  chatSel: el => { ses.chatSel = el.dataset.id; guardarSes(); pintarVista(false); }
};
function perfilDe(f) {
  const fd = new FormData(f), modo = fd.get('modo') || 'negocio', g = k => String(fd.get(k) || '').trim();
  return { modo, texto: g('texto'), rubros: fd.getAll('rubro'), rubroOtro: g('rubroOtro'), personas: fd.getAll('persona'), personaOtro: g('personaOtro'),
    pais: g('pais'), ciudad: g('ciudad'), tam: g('tam'), senales: modo === 'negocio' ? fd.getAll('senal') : fd.getAll('senalp'), senalOtra: g('senalOtra'), cantidad: Math.max(1, Math.min(VMIA.cfg.max, parseInt(g('cantidad'), 10) || 15)) };
}
function importarCSV(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    const filas = String(r.result).split(/\r?\n/).map(l => l.split(/[;,]/).map(x => x.replace(/^"|"$/g, '').trim())).filter(x => x[0]);
    if (filas.length && /negocio|nombre/i.test(filas[0][0])) filas.shift();
    const act = S.agentes.filter(a => a.activo); if (!act.length) return aviso('No hay agentes activos');
    const { nuevos, txt } = filtrarNuevos(filas.slice(0, 2000).map((f, i) => ({ id: uid(), negocio: f[0], contacto: f[1] || 'Encargado', tel: f[2] || '', ciudad: f[3] || '', rubro: f[4] || '', correo: '', agente: act[i % act.length].id, estado: 'pendiente', nota: '', extra: {} })));
    S.clientes.push(...nuevos); guardar(); pintarVista(false); aviso(`${nuevos.length} contactos importados y repartidos${txt ? ' · se saltaron ' + txt : ''}`);
  };
  r.readAsText(file);
}

/* ---------- formularios ---------- */
const F = {
  agente: f => {
    const fd = new FormData(f), id = f.dataset.id, nombre = fd.get('nombre').trim(), correo = fd.get('correo').trim().toLowerCase();
    if (nombre.length < 2) return errorForm(f, 'Escribe el nombre del agente.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return errorForm(f, 'El correo no es válido.');
    if (S.agentes.some(a => a.correo === correo && a.id !== id)) return errorForm(f, 'Ya hay un agente con ese correo.');
    const permisos = Object.fromEntries(Object.keys(PERMISOS).map(k => [k, fd.get('p_' + k) === 'on']));
    const sel = fd.get('turnoSel'); let turnoPropio = null;
    if (sel === 'propio') { const r = leerEditor(fd); if (r.error) return errorForm(f, r.error); turnoPropio = r.dias; }
    const turnoId = sel === 'propio' ? null : sel;
    if (id) {
      Object.assign(agente(id), { nombre, correo, permisos, turnoId, turnoPropio });
      guardar(); cerrar(); aviso('Cambios guardados');
    } else {
      const clave = fd.get('clave') || '';
      if (clave.length < 8) return errorForm(f, 'La contraseña debe tener al menos 8 caracteres.');
      const a = { id: 'a' + uid(), nombre, correo, clave, estado: 'off', desde: Date.now(), activo: true, color: COL[S.agentes.length % COL.length], permisos, turnoId, turnoPropio };
      S.agentes.push(a); S.registro[a.id] = [{ e: a.estado, t: a.desde }];
      const n = ses.demo ? Math.max(0, Math.min(200, parseInt(fd.get('asignar'), 10) || 0)) : 0, R = Math.random;
      for (let i = 0; i < n; i++) S.clientes.push(nuevoCliente(R, a.id));
      guardar(); cerrar(); aviso(`${primer(nombre)} ya puede entrar con su correo${n ? ` · ${n} contactos asignados` : ''}`);
    }
    setTimeout(() => ses.rol === 'manager' ? render() : null, 200);
  },
  cliente: (f, e) => {
    const fd = new FormData(f), g = k => String(fd.get(k) || '').trim();
    if (g('negocio').length < 2) return errorForm(f, 'Escribe el nombre del negocio o de la persona.');
    if (g('tel').replace(/\D/g, '').length < 7) return errorForm(f, 'Escribe un teléfono válido.');
    if (S.noLlamar.includes(telNorm(g('tel')))) return errorForm(f, 'Ese número está en la lista de No llamar.');
    const otro = S.clientes.find(x => telNorm(x.tel) === telNorm(g('tel'))); if (otro) return errorForm(f, `Ese teléfono ya es de ${otro.negocio}${otro.agente ? ' (' + primer(agente(otro.agente).nombre) + ')' : ''}.`);
    const c = { id: uid(), negocio: g('negocio'), contacto: g('contacto'), tel: g('tel'), correo: g('correo'), ciudad: g('ciudad'), rubro: g('rubro'), agente: g('agente'), estado: 'pendiente', nota: g('nota'), extra: {}, tipo: g('tipo') || undefined, base: g('base') || undefined };
    if (['permiso', 'pidio'].includes(c.base)) c.consent = { t: Date.now(), ag: 'm', nota: 'Registrado al crear el contacto' };
    S.clientes.unshift(c); guardar();
    aviso(c.agente ? `${c.negocio} agregado para ${primer(agente(c.agente).nombre)}` : `${c.negocio} agregado sin asignar`);
    if (e && e.submitter && e.submitter.name === 'otro') { f.reset(); $('select[name=agente]', f).value = c.agente; $('input[name=negocio]', f).focus(); if (ses.vista === 'clientes') pintarVista(false); return; }
    cerrar(); setTimeout(() => ses.vista === 'clientes' && pintarVista(false), 200);
  },
  lista: f => {
    const fd = new FormData(f), file = fd.get('archivo'), txt = String(fd.get('texto') || '').trim();
    if (fd.get('confirmo') !== 'on') return errorForm(f, 'Confirma que tienes derecho a contactar a estas personas.');
    const cargar = contenido => {
      const leidos = leerLista(contenido);
      if (!leidos.length) return errorForm(f, 'No encontramos clientes. Revisa que cada línea tenga al menos el nombre.');
      const { nuevos: lista, txt: saltados } = filtrarNuevos(leidos);
      if (!lista.length) return errorForm(f, `Todos los contactos se saltaron: ${saltados}.`);
      const tipo = String(fd.get('tipo') || ''), base = String(fd.get('base') || 'prospecto');
      lista.forEach(c => { if (tipo) c.tipo = tipo; c.base = base; if (['permiso', 'pidio'].includes(base)) c.consent = { t: Date.now(), ag: 'm', nota: 'Lista subida con permiso' }; });
      const como = repartirClientes(lista, fd); S.clientes.push(...lista); guardar(); cerrar();
      setTimeout(() => ses.vista === 'clientes' && pintarVista(false), 200); aviso(`${fmt(lista.length)} clientes cargados · ${como}${saltados ? ` · se saltaron ${saltados}` : ''}`);
    };
    if (file && file.size) { const r = new FileReader(); r.onload = () => cargar(r.result); r.readAsText(file); }
    else if (txt) cargar(txt);
    else errorForm(f, 'Elige un archivo o pega la lista.');
  },
  asignarSin: f => {
    const fd = new FormData(f), lista = S.clientes.filter(c => !c.agente || !S.agentes.some(a => a.id === c.agente));
    const como = repartirClientes(lista, fd); guardar(); cerrar(); setTimeout(() => pintarVista(false), 200); aviso(`${fmt(lista.length)} contactos ${como}`);
  },
  clave: f => {
    const fd = new FormData(f), k = fd.get('clave'), k2 = fd.get('clave2');
    if (k.length < 8) return errorForm(f, 'La contraseña debe tener al menos 8 caracteres.');
    if (k !== k2) return errorForm(f, 'Las dos contraseñas no coinciden.');
    const a = agente(f.dataset.id); a.clave = k; guardar(); cerrar(); aviso('Contraseña de ' + primer(a.nombre) + ' cambiada');
  },
  registro: f => {
    const fd = new FormData(f), g = k => String(fd.get(k) || '').trim();
    if (g('nombre').length < 2) return errorForm(f, 'Escribe tu nombre.');
    if (!g('empresa')) return errorForm(f, 'Escribe el nombre de tu empresa.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g('correo'))) return errorForm(f, 'Escribe un correo válido.');
    if (String(fd.get('clave') || '').length < 8) return errorForm(f, 'La contraseña necesita al menos 8 caracteres.');
    if (!fd.get('acepto')) return errorForm(f, 'Para crear tu cuenta acepta los términos de uso y la política de privacidad.');
    ses = { rol: 'manager', vista: 'panel' }; guardarSes(); S = cargar();
    S.usuario = { nombre: g('nombre'), correo: g('correo').toLowerCase(), desde: Date.now() }; S.empresa = g('empresa'); S.creada = Date.now(); // la contraseña no se guarda en el demo
    { const P = g('pais') || 'HN', zs = (PAISES[P] || {}).z || []; S.legal.pais = P; S.legal.zona = (zs.find(z => z[0] === ZLOCAL) || zs[0] || [ZLOCAL])[0]; S.legal.terminos = { t: Date.now(), v: '2026-12' }; ZACT = S.legal.zona; }
    guardar(); cerrar(); render(); aviso(`Cuenta creada. Tienes ${DIAS_PRUEBA} días gratis con todo, ${g('nombre').split(' ')[0]}`);
  },
  login: f => {
    const fd = new FormData(f), c = cargarCuenta(), correo = String(fd.get('correo') || '').trim().toLowerCase();
    if (!c.usuario || correo !== c.usuario.correo) return errorForm(f, 'Ese correo no tiene cuenta en este navegador.');
    if (!String(fd.get('clave') || '')) return errorForm(f, 'Escribe tu contraseña.');
    ses = { rol: 'manager', vista: 'panel' }; guardarSes(); S = cargar(); cerrar(); render();
  },
  recuperar: f => {
    const correo = String(new FormData(f).get('correo') || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return errorForm(f, 'Escribe un correo válido.');
    $('#capa .modal').innerHTML = `${cabModal('Revisa tu correo', 'Tu cuenta')}<p>Si <b>${esc(correo)}</b> tiene una cuenta, te llegará un enlace para crear una contraseña nueva.</p><p class="nota">En el demo no se envía ningún correo.</p><div class="m-pie"><button type="button" class="btn" data-a="entrarM">Volver a entrar</button></div>`;
  },
  pagar: f => {
    const fd = new FormData(f), g = k => String(fd.get(k) || '').trim(), p = PLANES.find(x => x.id === f.dataset.id);
    if (!g('empresa')) return errorForm(f, 'Escribe el nombre de tu empresa.');
    if (!g('rubro')) return errorForm(f, 'Cuéntanos a qué se dedica tu negocio.');
    if (!g('clientes')) return errorForm(f, 'Describe qué tipo de clientes necesitas.');
    const eq = Math.max(1, parseInt(g('equipo'), 10) || 1), cod = g('codigo').toUpperCase();
    if (cod && cod !== FUNDADOR.codigo) return errorForm(f, 'Ese código de descuento no existe.');
    const sigue = !cod && descAct() ? { desc: S.plan.desc, hasta: S.plan.descHasta } : null; /* al cambiar de plan se conserva el precio de fundador */
    const desc = cod === FUNDADOR.codigo ? FUNDADOR.desc : sigue ? sigue.desc : 0, ciclo = f.dataset.ciclo === 'anual' ? 'anual' : 'mensual';
    const b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Procesando pago simulado…';
    setTimeout(() => {
      if (ses.demo) { ses.demo = false; S = cargar(); }
      const hasta = new Date(); hasta.setMonth(hasta.getMonth() + FUNDADOR.meses);
      S.plan = { id: p.id, agentes: Math.max(MIN_AG, eq), desde: Date.now(), ciclo, desc, descHasta: sigue ? sigue.hasta : desc ? hasta.getTime() : 0 }; S.empresa = g('empresa');
      facturar(`Plan ${p.nombre} · ${ciclo} · ${Math.max(MIN_AG, eq)} agentes${desc ? ' · fundador −30%' : ''}`, monto(p, ciclo, eq, desc));
      S.negocio = { rubro: g('rubro'), clientes: g('clientes'), pais: g('pais'), canal: g('canal'), equipo: eq, meta: g('meta') };
      ses.iaPerfil = null; ses.iaRes = null; guardar(); guardarSes();
      cerrar(); fiesta(p);
    }, 1100);
  },
  ia: async f => {
    if (!conPro()) return abrirPlanes('Buscar clientes con IA es parte del plan Pro.');
    const p = perfilDe(f);
    if (!p.texto && !(p.modo === 'negocio' ? p.rubros.length || p.rubroOtro : p.personas.length || p.personaOtro)) return aviso(p.modo === 'negocio' ? 'Describe a tu cliente o elige un tipo de negocio' : 'Describe a quién buscas o elige un tipo de persona');
    const pedido = parseInt(f.elements.cantidad.value, 10);
    if (pedido > VMIA.cfg.max) { f.elements.cantidad.value = VMIA.cfg.max; aviso(`La IA trae hasta ${fmt(VMIA.cfg.max)} por búsqueda: se buscarán ${fmt(VMIA.cfg.max)}.`); }
    if (p.cantidad > iaQuedan()) {
      const q = iaQuedan();
      return modal(`${cabModal('Se acabaron tus prospectos del mes', 'IA')}<p>Te ${q === 1 ? 'queda' : 'quedan'} <b>${fmt(q)}</b> de ${fmt(iaLimite())} este mes y pediste ${fmt(p.cantidad)}. Compra más o busca menos.</p>
        <div class="m-pie">${q > 0 ? `<button type="button" class="btn sec" data-a="buscarQuedan" data-v="${q}">Buscar solo ${fmt(q)}</button>` : ''}<button type="button" class="btn" data-a="comprarIA">Comprar ${fmt(EXTRA_IA.cant)} más · $${EXTRA_IA.precio}</button></div>`);
    }
    ses.iaPerfil = p; guardarSes();
    const box = $('#resIA'), b = $('button[type=submit]', f); b.disabled = true;
    box.innerHTML = '<ol class="pasos" id="pasos"></ol>';
    try {
      const res = await VMIA.buscar(p, (i, pasos) => { const ol = $('#pasos'); if (!ol) return; ol.innerHTML = pasos.map((t, k) => `<li class="${k < i ? 'hecho' : k === i ? 'activo' : ''}"><i></i>${esc(t)}</li>`).join(''); });
      ses.iaRes = res; ses.iaVer = 100; guardarSes();
      if (conPro()) { iaUso().n += res.prospectos.length; guardar(); const u = $('#usoIA'); if (u) u.outerHTML = usoIA(); }
      if ($('#resIA')) $('#resIA').innerHTML = resultadosIA(res);
    } catch (e) {
      if ($('#resIA')) $('#resIA').innerHTML = `<div class="vacio"><h2>No se pudo buscar</h2><p>${esc(e.message)}</p></div>`;
    } finally { b.disabled = false; }
  },
  persRes: f => libre(() => {
    const filas = leerFilas('res').filter(d => d.nombre);
    if (filas.length < 2) return aviso('Deja al menos dos botones con nombre');
    S.disposiciones = filas; guardar(); pintarVista(false); aviso('Botones guardados. Tus agentes ya los ven.');
  }),
  persEst: f => libre(() => {
    const filas = leerFilas('est').filter(d => d.nombre);
    if (filas.length < 2) return aviso('Deja al menos dos estados con nombre');
    S.estados = filas; S.agentes.forEach(a => { if (!filas.find(e => e.id === a.estado)) ponerEstado(a, filas[0].id); });
    guardar(); pintarVista(false); aviso('Estados guardados');
  }),
  persCampos: f => libre(() => { S.campos = leerFilas('campos').filter(d => d.nombre); guardar(); pintarVista(false); aviso('Campos guardados'); }),
  persVista: f => libre(() => {
    const fd = new FormData(f);
    ['telefono', 'correo', 'ciudad', 'rubro', 'notas', 'campos'].forEach(k => { S.vista[k] = fd.get(k) === 'on'; });
    S.vista.meta = Math.max(1, Math.min(500, parseInt(fd.get('meta'), 10) || 80));
    S.vista.grabar = fd.get('grabar') === 'on'; S.vista.buzon = String(fd.get('buzon') || '').trim() || BUZON_BASE;
    guardar(); aviso('Vista del agente guardada');
  }),
  persAuto: f => libre(() => {
    S.reglas = $$('.fila-regla', f).map(r => ({ id: uid(), disp: $('[name=disp]', r).value, acc: $('[name=acc]', r).value, dias: Math.max(1, Math.min(365, parseInt($('[name=dias]', r).value, 10) || 30)) }));
    guardar(); pintarVista(false); aviso(S.reglas.length ? `${S.reglas.length} ${S.reglas.length === 1 ? 'regla guardada' : 'reglas guardadas'}` : 'Sin reglas automáticas');
  }),
  persReporte: f => { const fd = new FormData(f), correo = String(fd.get('correo') || '').trim(), on = fd.get('on') === 'on';
    if (on && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return aviso('Escribe un correo válido para el reporte');
    S.reporte = { on, correo, hora: fd.get('hora') || '17:00' }; guardar(); aviso(on ? `Reporte diario a ${correo} a las ${S.reporte.hora} (simulado)` : 'Reporte diario apagado'); },
  noLlamar: f => { const tel = String(new FormData(f).get('tel') || ''), n = telNorm(tel);
    if (n.length < 7) return errorForm(f, 'Escribe un teléfono válido.'); if (S.noLlamar.includes(n)) return errorForm(f, 'Ese número ya está en la lista.');
    S.noLlamar.push(n); S.clientes.forEach(c => { if (telNorm(c.tel) === n) { c.bloqueado = true; c.volver = null; } }); guardar(); pintarVista(false); aviso('Número bloqueado: nadie lo podrá llamar'); },
  webhook: f => { const fd = new FormData(f), url = String(fd.get('url') || '').trim();
    if (!/^https:\/\/[^\s/]+\.[^\s]{2,}$/i.test(url)) return errorForm(f, 'Escribe una dirección que empiece con https://');
    S.integ.hook = { url, cita: fd.get('cita') === 'on', res: fd.get('res') === 'on', fecha: Date.now() }; guardar(); pintarVista(false); aviso('Webhook guardado (en el demo no se envía nada)'); },
  dialer: f => {
    const prov = ses.dprov || (S.dialer && S.dialer.prov) || 'twilio', P = DIALERS[prov], fd = new FormData(f), v = {};
    for (const [k, x] of fd.entries()) v[k] = String(x).trim();
    const err = P.valida(v) || (/^\+\d{8,15}$/.test(v.numero.replace(/[\s()-]/g, '')) ? '' : 'Escribe el número con + y el código del país, por ejemplo +1 713 555 0100.');
    let e = $('.error', f); if (!e) { e = document.createElement('p'); e.className = 'error'; $('.m-pie', f).before(e); }
    if (err) { e.textContent = err; return; }
    e.remove();
    const id = prov === 'sip' ? v.usuario + '@' + v.servidor : v.cuenta;
    S.dialer = { prov, numero: v.numero, mask: '••••' + id.slice(-4), fecha: Date.now() }; // nunca se guardan claves
    f.reset(); guardar(); pintarVista(false); aviso(`Conectado a ${P.nombre}. Tus agentes ya llaman por tu línea.`);
  },
  chats: f => {
    const can = ses.ccanal || 'whatsapp', P = CANALES[can], fd = new FormData(f), v = {};
    for (const [k, x] of fd.entries()) v[k] = String(x).trim();
    const err = P.valida(v);
    let e = $('.error', f); if (!e) { e = document.createElement('p'); e.className = 'error'; $('.m-pie', f).before(e); }
    if (err) { e.textContent = err; return; }
    e.remove();
    if (!S.canales) S.canales = {};
    S.canales[can] = { ver: P.ver(v), mask: v.cuenta ? '••••' + v.cuenta.slice(-4) : '', fecha: Date.now() }; // nunca se guardan tokens
    f.reset(); guardar(); pintarVista(false); aviso(`${P.nombre} conectado. Tus agentes ya contestan por ahí.`);
  },
  persCuenta: f => libre(() => { const e = new FormData(f).get('empresa').trim(); if (e) { S.empresa = e; guardar(); aviso('Nombre guardado'); } }),
  repartir: f => {
    const ps = ses.iaRes.prospectos, cupo = {};
    $$('input[name=ag]', f).forEach(c => { if (c.checked) cupo[c.value] = Math.max(0, parseInt($(`input[name="n_${c.value}"]`, f).value, 10) || 0); });
    const ids = Object.keys(cupo).filter(k => cupo[k] > 0);
    if (!ids.length) return errorForm(f, 'Elige al menos un agente y una cantidad.');
    const cuenta = {}; let k = 0;
    ps.filter(p => !p.asignado).forEach(p => {
      for (let t = 0; t < ids.length; t++) { const id = ids[(k + t) % ids.length]; if (cupo[id] > 0) { asignarProspecto(p, id); cupo[id]--; cuenta[id] = (cuenta[id] || 0) + 1; k = (k + t + 1) % ids.length; return; } }
    });
    guardar(); guardarSes(); cerrar();
    if ($('#resIA')) $('#resIA').innerHTML = resultadosIA(ses.iaRes);
    aviso('Repartidos: ' + Object.entries(cuenta).map(([id, n]) => `${primer(agente(id).nombre)} ${n}`).join(', '));
  },
  cita: f => { const fd = new FormData(f); const cb = modal.cb; modal.cb = null; cerrar(); cb && cb({ fecha: fd.get('fecha'), hora: fd.get('hora'), modo: fd.get('modo'), detalle: fd.get('detalle'), recordar: fd.get('recordar') === 'on' }); },
  volver: f => { const fd = new FormData(f), t = deClave(fd.get('fecha'), fd.get('hora') || '09:00'); if (!t) return; const cb = modal.cb; modal.cb = null; cerrar(); cb && cb({ t }); },
  msg: f => {
    const i = $('input', f), txt = i.value.trim(); if (!txt) return;
    const ch = S.chats.find(c => c.id === ses.chatSel); if (!ch) return;
    ch.msgs.push({ de: 'a', txt, t: Date.now() }); i.value = ''; guardar();
    const m = $('#msgs'); m.innerHTML = burbujas(ch); m.scrollTop = m.scrollHeight;
    clearTimeout(F.msgT);
    F.msgT = setTimeout(() => {
      const mm = $('#msgs'); if (!mm || ses.chatSel !== ch.id) return;
      mm.insertAdjacentHTML('beforeend', '<div class="escribiendo" id="esc"><i></i><i></i><i></i></div>'); mm.scrollTop = mm.scrollHeight;
      setTimeout(() => {
        ch.msgs.push({ de: 'c', txt: RESP[Math.floor(Math.random() * RESP.length)], t: Date.now() }); guardar();
        const m2 = $('#msgs'); if (m2 && ses.chatSel === ch.id) { m2.innerHTML = burbujas(ch); m2.scrollTop = m2.scrollHeight; }
      }, 1400);
    }, 700);
  },
  calif: f => { const l = S.llamadas.find(x => x.id === f.dataset.id), n = +f.elements.n.value; if (!l) return; if (!n) return aviso('Elige de 1 a 5 estrellas');
    l.cal = { n, txt: f.elements.txt.value.trim(), t: Date.now() }; guardar(); aviso(`Calificación guardada: ${n} de 5. ${primer(agente(l.ag).nombre)} la ve en sus grabaciones.`); if (ses.vista === 'conversaciones') pintarVista(false); },
  turno: f => { const fd = new FormData(f), nombre = String(fd.get('nombre') || '').trim(), id0 = f.dataset.id;
    if (nombre.length < 2) return errorForm(f, 'Ponle un nombre al turno.');
    if (S.turnos.some(t => t.id !== id0 && t.nombre.toLowerCase() === nombre.toLowerCase())) return errorForm(f, 'Ya hay un turno con ese nombre.');
    const r = leerEditor(fd); if (r.error) return errorForm(f, r.error);
    let t = S.turnos.find(x => x.id === id0); if (!t) { t = { id: slug(nombre) + uid().slice(0, 3) }; S.turnos.push(t); }
    t.nombre = nombre; t.dias = r.dias;
    if (fd.get('defecto') === 'on') { const viejo = S.turnos[0]; S.turnos = [t, ...S.turnos.filter(x => x !== t)]; S.agentes.forEach(a => { if (!a.turnoId) a.turnoId = viejo.id; }); }
    const marcados = fd.getAll('ag'); S.agentes.filter(a => !a.turnoPropio).forEach(a => { if (marcados.includes(a.id)) a.turnoId = t.id; else if ((a.turnoId || S.turnos[0].id) === t.id && t !== S.turnos[0]) a.turnoId = S.turnos[0].id; });
    ajuste('', `${id0 ? 'Cambió' : 'Creó'} el turno ${nombre}: ${resumenTurno(t.dias)}`); guardar(); modalTurnos(); if (['horas', 'agentes', 'panel'].includes(ses.vista)) pintarVista(false); aviso(`Turno ${nombre} guardado`); },
  legal: f => { const fd = new FormData(f), L = lg(), pais = String(fd.get('pais')), zona = String(fd.get('zona'));
    if ((PAISES[pais] || {}).sinPago) return errorForm(f, 'Todavía no podemos cobrar en ese país.');
    if (!zonaOk(zona)) return errorForm(f, 'Elige una zona horaria.');
    const fer = String(fd.get('feriados') || '').split(/[\s,;]+/).filter(Boolean); if (fer.some(x => !/^\d{4}-\d{2}-\d{2}$/.test(x))) return errorForm(f, 'Escribe los feriados así: 2026-12-25, separados por coma.');
    const aviso0 = String(fd.get('avisoGrab') || '').trim(); if (S.vista.grabar && aviso0.length < 15) return errorForm(f, 'Escribe el aviso de grabación: es obligatorio mientras grabes las llamadas.');
    const horario = {}; for (const k of ['lv', 's', 'd']) { if (fd.get('hOn_' + k) !== 'on') { horario[k] = null; continue; } const a = String(fd.get('hI_' + k)), b = String(fd.get('hF_' + k)); if (!(a && b && aMin(b) > aMin(a))) return errorForm(f, 'En el horario para llamar, la hora final tiene que ser después de la inicial.'); horario[k] = [a, b]; }
    L.horario = horario;
    const cambioZ = zona !== L.zona;
    Object.assign(L, { pais, zona, tipo: String(fd.get('tipo')), feriados: fer, avisoGrab: aviso0, retGrab: Math.max(7, Math.min(1095, +fd.get('retGrab') || 90)), fuera: fd.get('fuera') === 'aprobar' ? 'aprobar' : 'pagar', recargo: Math.max(0, Math.min(200, +fd.get('recargo') || 0)) });
    ZACT = L.zona; const n = limpiarViejos(S); ajuste('', `Cambió los datos legales de la empresa${cambioZ ? ' y la zona horaria' : ''}`); guardar(); pintarVista(false); aviso(`Guardado${n ? ` · se borraron ${n} grabaciones viejas` : ''}`); },
  reclamo: f => { const a = yo(), x = a && (S.registro[a.id] || [])[+f.dataset.v], nota = String(new FormData(f).get('nota') || '').trim(); if (!x) return cerrar();
    if (nota.length < 3) return errorForm(f, 'Escribe qué estabas haciendo.');
    x.reclamo = { t: Date.now(), nota }; S.avisos.unshift({ id: uid(), t: Date.now(), txt: `${primer(a.nombre)} reclama el tiempo desde las ${hora(x.t)}: “${nota}”`, leido: false }); guardar(); cerrar(); pintarVista(false); aviso('Reclamo enviado a tu manager'); },
  reglasPago: f => { const fd = new FormData(f), n = (k, min, max, def) => Math.max(min, Math.min(max, parseInt(fd.get(k), 10) || (parseInt(fd.get(k), 10) === 0 ? 0 : def)));
    S.reglasPago = { turnoOn: fd.get('turnoOn') === 'on', tol: n('tol', 0, 120, 15), cierre: fd.get('cierre') === 'on', inact: n('inact', 0, 240, 20), aviso: n('aviso', 1, 30, 2), conex: n('conex', 0, 120, 5), breakMax: n('breakMax', 1, 120, 15), lunchMax: n('lunchMax', 1, 240, 60) };
    ajuste('', 'Cambió las reglas de pago'); guardar(); cerrar(); setTimeout(() => pintarVista(false), 200); aviso('Reglas de pago guardadas'); },
  cortar: f => { const [ag, i] = f.dataset.v.split('|'), a = agente(ag), r = S.registro[ag], x = r && r[+i]; if (!x) return;
    const fd = new FormData(f), motivo = String(fd.get('motivo') || '').trim(), [h, m] = String(fd.get('hora') || '').split(':').map(Number);
    const fin = +i + 1 < r.length ? r[+i + 1].t : Date.now(), pd = zp(x.t); let t = zt(pd.y, pd.m, pd.d, h, m); if (t <= x.t) t = zt(pd.y, pd.m, pd.d + 1, h, m);
    if (!motivo) return errorForm(f, 'Escribe el motivo: queda en el historial.');
    if (!(t > x.t && t < fin)) return errorForm(f, `La hora tiene que estar entre ${hora(x.t)} y ${+i + 1 < r.length ? hora(fin) : 'ahora'}.`);
    r.splice(+i + 1, 0, { e: idOff(), t, motivo: 'ajuste', nota: motivo });
    if (+i + 1 === r.length - 1) { a.estado = idOff(); a.desde = t; }
    ajuste(ag, `Corrigió la salida: desconectado desde las ${hora(t)}`, motivo); guardar(); modalHoras(a); setTimeout(() => ses.vista === 'horas' && actualizarHoras(), 50); aviso('Salida corregida'); },
  susurro: f => { const i = $('input', f), txt = i.value.trim(); if (!txt) return; const a = agente(f.dataset.id);
    S.susurros.push({ id: uid(), ag: a.id, txt, t: Date.now() }); if (S.susurros.length > 100) S.susurros.splice(0, 20); i.value = ''; guardar();
    const ol = $('#vivoT'); if (ol) { ol.insertAdjacentHTML('beforeend', `<li class="sus"><b>Tú a ${esc(primer(a.nombre))} (susurro)</b><span>${esc(txt)}</span></li>`); ol.scrollTop = ol.scrollHeight; }
    aviso(`Susurro enviado a ${primer(a.nombre)}. Lo ve en su pantalla.`); },
  msgM: f => { const i = $('input', f), txt = i.value.trim(); if (!txt) return; const ch = S.chats.find(c => c.id === f.dataset.id); ch.msgs.push({ de: 'm', txt, t: Date.now() }); i.value = ''; guardar(); $('#burM').innerHTML = burbujas(ch); }
};
A.finFiesta = () => { const d = $('.fiesta'); if (!d) return; d.classList.add('sale'); render(); setTimeout(() => d.parentNode && d.parentNode.removeChild(d), 460); };

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const f = A[el.dataset.a]; if (!f) return;
  if (el.tagName !== 'INPUT' && !e.target.closest('input,select')) e.preventDefault();
  f(el, e);
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-f]'); if (!f) return;
  e.preventDefault(); F[f.dataset.f] && F[f.dataset.f](f, e);
});
const C = {
  legalCli: el => { const c = cliente(ses.sel) || cliente(el.closest('[data-cid]') && el.closest('[data-cid]').dataset.cid); if (!c) return; const k = el.dataset.k, v = el.value;
    c[k] = v || undefined; if (k === 'pais') { delete c.region; delete c.zona; }
    if (k === 'base') { if (['permiso', 'pidio'].includes(v)) c.consent = { t: Date.now(), ag: ses.yo || 'm', nota: v === 'pidio' ? 'Pidió que lo llamaran' : 'Dio permiso en la llamada' }; else delete c.consent; }
    guardar(); const fi = $('#ficha'); if (fi && ses.sel === c.id) { fi.innerHTML = ficha(c); } aviso('Guardado'); },
  paisEmp: el => { const z = $('#zonaEmp'); if (z) z.innerHTML = ((PAISES[el.value] || {}).z || []).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join(''); },
  regArchivo: el => { const fl = el.files && el.files[0], P = el.dataset.p; if (!fl) return; const rd = new FileReader();
    rd.onload = () => { const nums = [...new Set(String(rd.result).split(/[\r\n,;]+/).map(telNorm).filter(n => n.length >= 7))]; if (!nums.length) return aviso('No encontramos teléfonos en el archivo');
      lg().registros[P] = { nums, t: Date.now() }; guardar(); pintarVista(false); aviso(`${fmt(nums.length)} números de ${RG[P].reg} cargados`); }; rd.readAsText(fl); },
  iaModo: el => { const f = el.closest('form'); if (f) f.dataset.modo = el.value; },
  asignarA: el => { if (!el.value) return; const p = ses.iaRes.prospectos[+el.dataset.i], a = asignarProspecto(p, el.value); guardar(); guardarSes(); $('#resIA').innerHTML = resultadosIA(ses.iaRes); aviso(`${p.nombre} asignado a ${a.nombre}`); },
  verComo: el => { const dm = ses.demo; if (el.value === 'm') ses = { rol: 'manager', vista: 'panel' }; else ses = { rol: 'agente', yo: el.value, vista: 'midia' }; if (dm) ses.demo = true; guardarSes(); render(); },
  tarifa: el => { const v = Math.max(0, Math.min(500, +el.value || 0)); S.pago.tarifa = v; S.agentes.forEach(a => { delete a.tarifa; }); guardar(); el.blur(); actualizarHoras(); aviso(`Pago por hora: ${dinero(v)} para todo el equipo`); },
  tarifaAg: el => { const a = agente(el.dataset.id); a.tarifa = Math.max(0, Math.min(500, +el.value || 0)); guardar(); el.blur(); actualizarHoras(); aviso(`${primer(a.nombre)}: ${dinero(a.tarifa)} la hora`); },
  estadoAg: el => { const a = agente(el.dataset.id); ponerEstado(a, el.value); guardar(); aviso(`${primer(a.nombre)}: ${estado(a.estado).nombre}`); if (!$('#capa').classList.contains('abierta')) pintarVista(false); else if (ses.vista === 'panel') actualizarPanel(); },
  activoAg: el => { const a = agente(el.dataset.id); a.activo = el.checked; if (!a.activo) ponerEstado(a, S.estados.find(s => s.tipo === 'off')?.id || a.estado); guardar(); aviso(`${primer(a.nombre)}: acceso ${a.activo ? 'activado' : 'suspendido'}`); render(); },
  fcag: el => { ses.fc = { ...(ses.fc || {}), ag: el.value }; ses.fcLim = 60; guardarSes(); refrescarClientes(); },
  fcres: el => { ses.fc = { ...(ses.fc || {}), res: el.value }; ses.fcLim = 60; guardarSes(); refrescarClientes(); },
  reasignar: el => { const c = cliente(el.dataset.id); c.agente = el.value; guardar(); aviso(el.value ? `${c.negocio} ahora es de ${primer(agente(el.value).nombre)}` : `${c.negocio} quedó sin asignar`); },
  convAg: el => { ses.convAg = el.value; guardarSes(); pintarVista(false); },
  verTodos: el => { ses.verTodos = el.checked; guardarSes(); pintarVista(false); },
  turnoSel: el => { const box = el.closest('form').querySelector('.propio-t'); if (box) box.hidden = el.value !== 'propio'; },
  diaOn: el => { const row = el.closest('.dia-t'); row.classList.toggle('libre', !el.checked); $$('input[type=time]', row).forEach(i => { i.disabled = !el.checked; }); },
  reglaAcc: el => el.closest('.fila-regla').classList.toggle('con-dias', el.value === 'recordar'),
  autoDial: el => { if (el.checked && !ses.demo && !conPro()) { el.checked = false; return aviso('El marcador automático viene en el plan Pro. Pídeselo a tu manager.'); } ses.auto = el.checked; ses.autoCuenta = null; guardarSes(); if (ses.auto && !ses.llamada) { aviso('Marcador automático activado: al marcar un resultado se llama al siguiente'); siguienteAuto(); } else pintarVista(false); },
  etapaCli: el => { const c = cliente(el.dataset.id); if (!c) return; c.etapa = el.value; guardar(); pintarVista(false); aviso(`${c.negocio}: ${ETAPAS.find(x => x[0] === el.value)[1]}`); },
  notaCli: el => { const c = cliente(ses.sel); if (c) { c.nota = el.value; guardar(); } },
  campoCli: el => { const c = cliente(ses.sel); if (c) { c.extra = c.extra || {}; c.extra[el.dataset.k] = el.value; guardar(); } },
  resChat: el => { if (!el.value) return; const ch = S.chats.find(c => c.id === ses.chatSel); ses.sel = ch.cli; marcarResultado(el.value, 'chat'); }
};
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && C[el.dataset.c]) C[el.dataset.c](el); });
let busT = 0;
document.addEventListener('input', e => {
  const el = e.target.closest('[data-i]'); if (!el) return;
  clearTimeout(busT);
  busT = setTimeout(() => {
    if (el.dataset.i === 'fcq') { ses.fc = { ...(ses.fc || {}), q: el.value }; ses.fcLim = 60; guardarSes(); refrescarClientes(); }
    if (el.dataset.i === 'senalOtra') { const t = VMIA.interpretar(el.value); $('#interp').innerHTML = t ? 'La IA entiende: <b>' + esc(t) + '</b>' : ''; }
    if (el.dataset.i === 'lq') { ses.lq = el.value; guardarSes(); $('#listaC').innerHTML = itemsLista(listaFiltrada(listaAgente(), ses.lf || 'pend', el.value), cliente(ses.sel)); }
  }, 160);
});
document.addEventListener('keydown', e => {
  const abierta = $('#capa').classList.contains('abierta');
  if (e.key === 'Escape' && abierta) return cerrar();
  if (abierta && e.key === 'Tab') { const fs = $$('#capa .modal button:not([disabled]),#capa .modal input,#capa .modal select,#capa .modal textarea').filter(x => x.offsetParent); if (fs.length) { const p = fs[0], u = fs[fs.length - 1]; if (e.shiftKey && document.activeElement === p) { e.preventDefault(); u.focus(); } else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p.focus(); } } }
  if (abierta || ses.vista !== 'milista' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9 && S.disposiciones[n - 1]) { e.preventDefault(); marcarResultado(S.disposiciones[n - 1].id); }
});
/* otra pestaña (por ejemplo, el agente) cambió algo: refrescar */
window.addEventListener('storage', e => {
  if (e.key !== claveAct() || !e.newValue) return;
  try { S = JSON.parse(e.newValue); } catch (x) { return; }
  if (!ses.rol || $('#capa').classList.contains('abierta')) return;
  if (ses.vista === 'panel') actualizarPanel();
  else if (ses.vista === 'horas') actualizarHoras();
  else if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) pintarVista(false);
});

/* ---------- relojes y simulación en vivo ---------- */
function tictac() {
  const now = Date.now(); $$('[data-desde]').forEach(t => { t.textContent = mmss((now - +t.dataset.desde) / 1000); });
  $$('[data-hasta]').forEach(t => { t.textContent = Math.max(0, Math.ceil((+t.dataset.hasta - now) / 1000)); });
  /* marcador automático: se acabó la cuenta regresiva, llama */
  const ac = ses.autoCuenta;
  if (ac && now >= ac.fin && ses.rol === 'agente' && ses.vista === 'milista' && !$('#capa').classList.contains('abierta')) { ses.autoCuenta = null; if (ses.sel === ac.cli) A.llamar(); else guardarSes(); }
  /* susurros del supervisor: solo los ve el agente al que van */
  if (ses.rol === 'agente' && ses.yo) {
    if (ses.susVisto == null) { ses.susVisto = now; guardarSes(); }
    const nuevos = S.susurros.filter(x => x.ag === ses.yo && x.t > ses.susVisto);
    if (nuevos.length) { ses.susVisto = Math.max(...nuevos.map(x => x.t)); guardarSes(); nuevos.forEach(x => susurroVisto(x.txt)); }
  }
}
function susurroVisto(txt) {
  const t = document.createElement('div'); t.className = 'toast susurro'; t.setAttribute('role', 'status');
  t.innerHTML = `${ic('headset')}<span><b>Tu supervisor:</b> ${esc(txt)}</span>`;
  $('#toasts').append(t); setTimeout(() => t.classList.add('sale'), 7000); setTimeout(() => t.remove(), 7300);
}
setInterval(() => { if (!document.hidden) tictac(); }, 1000);
/* ---------- vigilante de horas: que nadie cobre tiempo que no trabajó ---------- */
const VIG = { tipo: null, hasta: 0, ultGuardado: 0, avisoPausa: '' };
/* cualquier clic o tecla del agente cuenta como actividad */
let actT = 0;
['click', 'keydown', 'pointermove', 'touchstart'].forEach(ev => document.addEventListener(ev, () => {
  if (ses.rol !== 'agente' || !S) return; const a = yo(), now = Date.now(); if (!a || now - actT < 10e3) return;
  actT = now; a.act = now; if (VIG.tipo === 'inact' && !$('#capa').classList.contains('abierta')) VIG.tipo = null; guardarLuego();
}, { passive: true }));
function vigilar() {
  const now = Date.now(), R = rp();
  /* pantalla del agente: avisos de inactividad, fin de turno y pausas largas */
  if (ses.rol === 'agente' && yo()) {
    const a = yo(), e = estado(a.estado);
    if (VIG.yo !== a.id) { VIG.yo = a.id; VIG.tipo = null; a.act = now; a.visto = now; guardarLuego(); } /* acaba de entrar: empieza a contar desde ahora */
    if (now - (a.visto || 0) > 30e3) { a.visto = now; guardarLuego(); }
    if (!a.avisoMon) { if (!$('#capa').classList.contains('abierta')) modalMonitoreo(a); return; }
    if (e.tipo === 'off') { if (VIG.tipo) { VIG.tipo = null; if ($('#capa .vig-m')) cerrar(); } return; }
    const t = turnoDe(a, now, R), ext = extraDe(a, now), limiteTurno = t ? t.fin + R.tol * 60e3 : now;
    if (VIG.tipo && now >= VIG.hasta) {
      const tipo = VIG.tipo; VIG.tipo = null; if ($('#capa .vig-m')) cerrar();
      if (tipo === 'inact') cortar(a, a.act || a.desde, 'inactivo');
      if (tipo === 'turno') cortar(a, t ? Math.min(Math.max(a.act || a.desde, t.fin), limiteTurno) : (a.act || a.desde), 'turno');
      pintarVista(false); aviso('Te desconectamos para que no se cuente tiempo que no trabajaste'); return;
    }
    if (VIG.tipo || $('#capa').classList.contains('abierta')) return;
    /* terminó su turno, o hoy es su día libre: se le pregunta si sigue (horas extra) */
    if (R.turnoOn && R.cierre && !ext && (!t || (now >= t.fin + 0 && now - t.fin < 12 * 3600e3))) { VIG.tipo = 'turno'; VIG.hasta = t ? Math.max(limiteTurno, now + 60e3) : now + Math.max(R.tol, 2) * 60e3; modalVig('turno', t); return; }
    if (R.inact > 0 && e.tipo === 'trabajo' && now - (a.act || a.desde) > R.inact * 60e3) { VIG.tipo = 'inact'; VIG.hasta = now + R.aviso * 60e3; modalVig('inact'); return; }
    const max = a.estado === 'break' ? R.breakMax : a.estado === 'lunch' ? R.lunchMax : 0, clave = a.estado + a.desde;
    if (max && now - a.desde > max * 60e3 && VIG.avisoPausa !== clave) { VIG.avisoPausa = clave; aviso(`Llevas ${hm(now - a.desde)} en ${estado(a.estado).nombre} (máximo ${max} min). Tu manager lo ve.`); }
    return;
  }
  /* pantalla del manager: si un agente cerró el navegador o se quedó sin internet, se desconecta desde la última señal */
  if (ses.rol === 'manager' && R.conex > 0) {
    let cambio = false;
    S.agentes.forEach(a => { if (a.visto && estado(a.estado).tipo !== 'off' && now - a.visto > R.conex * 60e3) { cortar(a, a.visto, 'conexion'); cambio = true; } });
    if (cambio) { if (ses.vista === 'panel') actualizarPanel(); else if (ses.vista === 'horas') actualizarHoras(); const b = $('.campana'); if (b && !$('.campana .cnt')) render(); }
  }
}
function modalVig(tipo, t) {
  const a = yo();
  if (tipo === 'inact') modal(`<div class="vig-m">${cabModal('¿Sigues ahí?', 'Sin actividad', `<p class="sub">No hemos visto actividad desde las <b>${hora(a.act || a.desde)}</b>. Si no respondes, te desconectamos y ese tiempo no se paga.</p>`)}
    <p class="vig-c">Te desconectamos en <time data-hasta="${VIG.hasta}">${Math.ceil((VIG.hasta - Date.now()) / 1000)}</time> s</p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="vigNo">Ya terminé, desconectarme</button><button type="button" class="btn verde" data-a="vigSi" autofocus>Sí, sigo trabajando</button></div></div>`);
  else modal(`<div class="vig-m">${cabModal(t ? 'Tu turno terminó' : 'Hoy es tu día libre', t ? `Turno ${esc(t.nombre)} · ${hora(t.ini)} a ${hora(t.fin)}` : `Turno ${esc(turnoAg(a).nombre)}`, `<p class="sub">${t ? '¿Ya terminaste?' : 'Hoy no te toca trabajar.'} Si sigues trabajando, tu manager tiene que aprobar las horas extra para que se paguen.</p>`)}
    <p class="vig-c">Si no respondes, te desconectamos en <time data-hasta="${VIG.hasta}">${Math.ceil((VIG.hasta - Date.now()) / 1000)}</time> s</p>
    <div class="m-pie"><button type="button" class="btn sec" data-a="turnoExtra">Sigo trabajando (horas extra)</button><button type="button" class="btn" data-a="turnoFin" autofocus>Ya terminé, desconectarme</button></div></div>`);
}
setInterval(() => { if (S && ses.rol) vigilar(); }, 2000);
setInterval(() => {
  if (document.hidden || ses.rol !== 'manager' || !ses.demo || document.querySelector('.fiesta')) return;
  const R = Math.random;
  if (R() < 0.14) {
    const act = S.agentes.filter(a => a.activo); const a = act[Math.floor(R() * act.length)];
    if (a) { const t = estado(a.estado).tipo; const destino = t === 'trabajo' ? ['break', 'meeting', 'lunch', 'capacitacion'] : ['llamadas', 'chats']; const ok = destino.filter(id => S.estados.find(s => s.id === id)); if (ok.length && (t !== 'trabajo' || R() < 0.5)) ponerEstado(a, ok[Math.floor(R() * ok.length)]); }
  }
  const trab = S.agentes.filter(a => a.activo && estado(a.estado).tipo === 'trabajo');
  if (!trab.length) { guardarLuego(); if (ses.vista === 'horas') actualizarHoras(); return actualizarPanel(); }
  const a = trab[Math.floor(R() * trab.length)], ev = eventoAzar(R, a.id, Date.now());
  if (a.estado === 'chats') ev.canal = 'chat';
  S.actividad.push(ev); if (S.actividad.length > 4000) S.actividad.splice(0, 500);
  guardarLuego(); actualizarPanel(ev); if (ses.vista === 'horas') actualizarHoras();
}, 3200);

/* ---------- arranque ---------- */
/* enlaces directos: #manager abre el panel, #agente abre la lista de un agente */
const atajo = location.hash.slice(1);
/* #manager abre tu cuenta, #demo abre el demo del manager y #agente el demo de un agente */
if (atajo === 'manager' && (ses.rol !== 'manager' || ses.demo)) { ses = { rol: 'manager', vista: 'panel' }; guardarSes(); S = cargar(); }
if (atajo === 'demo' && !(ses.rol === 'manager' && ses.demo)) { ses = { rol: 'manager', vista: 'panel', demo: true }; guardarSes(); S = cargar(); }
if (atajo === 'agente' && !(ses.rol === 'agente' && ses.demo)) { ses = { rol: 'agente', vista: 'milista', demo: true }; S = cargar(); const a = S.agentes.find(x => x.activo); if (a) ses.yo = a.id; guardarSes(); }
render();
window.VMMODE = { estado: () => S, sesion: () => ses, guardar: () => guardar() };
})();
