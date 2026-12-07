/* V&M Mode · módulo de IA y scripts.
   Hoy funciona en modo simulado (datos de ejemplo). Para conectar una IA real o un script de Python,
   basta con poner la dirección en VMIA.cfg.endpoint: se le envía el perfil (POST JSON) y debe responder
   { fuente, prospectos:[{nombre, rubro, ciudad, pais, tel, detalle, puntuacion, razones:[...]}] }.
   Ejemplo listo en conectores/buscar_prospectos.py
   En la versión real solo se usan fuentes legales (registros públicos, directorios, bases con permiso)
   y se respetan las listas de "No llamar" de cada país. */
'use strict';
window.VMIA = (() => {
  const cfg = { endpoint: '', max: 1000 }; // max: tope de prospectos por búsqueda. endpoint p. ej. 'http://localhost:8765/prospectos'

  const L = {
    NOM: ['Ana', 'José', 'María', 'Carlos', 'Lucía', 'Jorge', 'Karla', 'Mario', 'Gabriela', 'Óscar', 'Rosa', 'Fernando', 'Paola', 'Héctor', 'Valeria', 'Ricardo', 'Diana', 'Javier', 'Claudia', 'Manuel', 'Elena', 'Raúl', 'Iris', 'Kevin'],
    APE: ['López', 'Hernández', 'Martínez', 'Rodríguez', 'Flores', 'Reyes', 'Mejía', 'Castillo', 'Zelaya', 'Ramos', 'Banegas', 'Ordóñez', 'Sierra', 'Aguilar', 'Pineda', 'Fúnez', 'Cruz', 'Murillo'],
    NOM_EN: ['James', 'Mary', 'Robert', 'Linda', 'Michael', 'Jennifer', 'David', 'Patricia', 'John', 'Susan', 'Chris', 'Karen', 'Brian', 'Nancy'],
    APE_EN: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Clark', 'Lewis'],
    RUBROS: ['Restaurante', 'Barbería', 'Clínica dental', 'Taller mecánico', 'Ferretería', 'Salón de belleza', 'Gimnasio', 'Panadería', 'Farmacia', 'Hotel', 'Agencia de viajes', 'Tienda de ropa', 'Veterinaria', 'Academia de inglés', 'Inmobiliaria', 'Cafetería'],
    NNEG: ['El Buen Sabor', 'Don Chema', 'La Esquina', 'San Rafael', 'Los Pinos', 'Central', 'Del Valle', 'Sol y Mar', 'Bella Vista', 'El Roble', 'Santa Fe', 'Las Palmas', 'Mi Pueblo', 'Victoria', 'Los Ángeles', 'El Progreso', 'Primavera', 'La Colonia', 'Express', 'Monte Verde'],
    CIUD: ['Tegucigalpa', 'San Pedro Sula', 'La Ceiba', 'Choluteca', 'Comayagua', 'Puerto Cortés', 'Danlí', 'Siguatepeque', 'Roatán', 'Santa Rosa de Copán'],
    PAISES: [
      ['Honduras', '+504', ['Tegucigalpa', 'San Pedro Sula', 'La Ceiba', 'Choluteca', 'Comayagua', 'Roatán']],
      ['Estados Unidos', '+1', ['Houston', 'Miami', 'Los Ángeles', 'Nueva York', 'Dallas', 'Chicago', 'Phoenix', 'Atlanta', 'Orlando']],
      ['México', '+52', ['Ciudad de México', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'Cancún']],
      ['Guatemala', '+502', ['Ciudad de Guatemala', 'Quetzaltenango', 'Antigua Guatemala']],
      ['El Salvador', '+503', ['San Salvador', 'Santa Ana', 'San Miguel']],
      ['Nicaragua', '+505', ['Managua', 'León', 'Granada']],
      ['Costa Rica', '+506', ['San José', 'Alajuela', 'Heredia']],
      ['Panamá', '+507', ['Ciudad de Panamá', 'Colón', 'David']],
      ['Belice', '+501', ['Ciudad de Belice', 'Belmopán']],
      ['Canadá', '+1', ['Toronto', 'Montreal', 'Vancouver', 'Calgary']],
      ['Colombia', '+57', ['Bogotá', 'Medellín', 'Cali', 'Barranquilla']],
      ['Venezuela', '+58', ['Caracas', 'Maracaibo', 'Valencia']],
      ['Ecuador', '+593', ['Quito', 'Guayaquil', 'Cuenca']],
      ['Perú', '+51', ['Lima', 'Arequipa', 'Trujillo']],
      ['Bolivia', '+591', ['La Paz', 'Santa Cruz', 'Cochabamba']],
      ['Chile', '+56', ['Santiago', 'Valparaíso', 'Concepción']],
      ['Argentina', '+54', ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza']],
      ['Uruguay', '+598', ['Montevideo', 'Punta del Este']],
      ['Paraguay', '+595', ['Asunción', 'Ciudad del Este']],
      ['Brasil', '+55', ['São Paulo', 'Río de Janeiro', 'Brasilia']],
      ['República Dominicana', '+1', ['Santo Domingo', 'Santiago de los Caballeros', 'Punta Cana']],
      ['Puerto Rico', '+1', ['San Juan', 'Ponce', 'Bayamón']],
      ['Cuba', '+53', ['La Habana', 'Santiago de Cuba']],
      ['Haití', '+509', ['Puerto Príncipe']],
      ['Jamaica', '+1', ['Kingston', 'Montego Bay']],
      ['Trinidad y Tobago', '+1', ['Puerto España']],
      ['Bahamas', '+1', ['Nasáu']],
      ['Barbados', '+1', ['Bridgetown']],
      ['Guyana', '+592', ['Georgetown']],
      ['Surinam', '+597', ['Paramaribo']],
      ['España', '+34', ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao']]
    ],
    PERSONAS: [['duenoscasa', 'Dueños de casa (registros públicos)'], ['compradores', 'Compraron casa hace poco'], ['inquilinos', 'Inquilinos'], ['duenosnegocio', 'Dueños de negocio'], ['autos', 'Dueños de auto'], ['padres', 'Padres de familia'], ['jubilados', 'Jubilados']],
    SENALES: [['sinweb', 'No tiene sitio web'], ['resenas', 'Buenas reseñas en Google'], ['redes', 'Activo en redes sociales'], ['nuevo', 'Abrió hace poco'], ['anuncios', 'Ya paga anuncios']],
    SENALES_P: [['casavieja', 'Casa con más de 15 años'], ['ingresos', 'Ingresos medios o altos'], ['mudanza', 'Se mudó hace poco'], ['hijos', 'Tiene hijos'], ['credito', 'Buen historial de crédito']],
    TAM: ['Pequeño (1 a 10 empleados)', 'Mediano (11 a 50)', 'Grande (más de 50)'],
    CANT: [15, 30, 50, 100]
  };

  function rng(seed) {
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const sinTildes = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const mayus = s => { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : s; };

  const CLAVES = [[/restaurant|comida|almuerzo/, 'Restaurante'], [/barber/, 'Barbería'], [/dental|dentist|clinica|doctor|medic/, 'Clínica dental'],
    [/taller|mecanic|carro/, 'Taller mecánico'], [/ferreter/, 'Ferretería'], [/belleza|salon|unas|estetica/, 'Salón de belleza'], [/gimnasio|gym|fitness/, 'Gimnasio'],
    [/panader|reposter/, 'Panadería'], [/farmac/, 'Farmacia'], [/hotel|hostal/, 'Hotel'], [/viaje|turism/, 'Agencia de viajes'], [/ropa|boutique/, 'Tienda de ropa'],
    [/veterinar|mascota/, 'Veterinaria'], [/ingles|academia|escuela|colegio/, 'Academia de inglés'], [/inmobiliari|bienes raices/, 'Inmobiliaria'], [/cafe/, 'Cafetería']];
  const CLAVES_P = [[/homeowner|duen\w* de casa|propietari|casa propia/, 'duenoscasa'], [/compr\w* casa|recien/, 'compradores'], [/inquilin|renta|alquil/, 'inquilinos'],
    [/duen\w* de negocio|empresari|emprendedor/, 'duenosnegocio'], [/auto|carro|vehicul/, 'autos'], [/padre|madre|familia|hijos/, 'padres'], [/jubilad|retirad|pension/, 'jubilados']];
  /* la "IA" interpreta la señal escrita y la convierte en algo que se puede buscar */
  const SENAL_IA = [[/piscina|pool/, 'Tiene piscina'], [/techo|roof/, 'Techo con más de 15 años'], [/solar|panel/, 'Todavía sin paneles solares'], [/credito|financ/, 'Buen historial de crédito'],
    [/vend|sell/, 'Podría vender pronto'], [/redes|instagram|facebook|tiktok/, 'Activo en redes sociales'], [/web|pagina|sitio/, 'Sin sitio web'], [/nuev|abri/, 'Abrió o se mudó hace poco'],
    [/grande|empleados/, 'Equipo de más de 10 personas'], [/anunci|publicidad/, 'Ya paga publicidad'], [/hijo|familia/, 'Tiene hijos'], [/mascota|perro|gato/, 'Tiene mascotas'],
    [/seguro/, 'Seguro por vencer'], [/ingles|bilingue/, 'Habla inglés'], [/llam|contest/, 'Contesta llamadas']];
  function interpretar(texto) {
    const t = sinTildes(texto); if (!t.trim()) return '';
    for (const [re, r] of SENAL_IA) if (re.test(t)) return r;
    return 'Coincide con: ' + mayus(texto).slice(0, 42);
  }

  function pais(nombre) { return L.PAISES.find(p => p[0] === nombre) || null; }
  function telefono(R, code) {
    const d = n => Array.from({ length: n }, () => Math.floor(R() * 10)).join('');
    const z = () => 2 + Math.floor(R() * 8);
    if (code === '+1') return `+1 (${z()}${d(2)}) ${z()}${d(2)}-${d(4)}`;
    if (code === '+504') return `+504 ${R() < 0.5 ? '9' : '3'}${d(3)}-${d(4)}`;
    if (code === '+34') return `+34 6${d(2)} ${d(3)} ${d(3)}`;
    if (code === '+52') return `+52 ${d(2)} ${d(4)} ${d(4)}`;
    return `${code} ${d(4)}-${d(4)}`;
  }

  function leer(perfil) {
    perfil = perfil || {};
    const t = sinTildes(perfil.texto);
    const modo = perfil.modo === 'persona' ? 'persona' : 'negocio';
    const rubros = new Set(perfil.rubros || []);
    const personas = new Set(perfil.personas || []);
    if (modo === 'negocio') CLAVES.forEach(([re, r]) => { if (re.test(t)) rubros.add(r); });
    else CLAVES_P.forEach(([re, k]) => { if (re.test(t)) personas.add(k); });
    const otroR = mayus(perfil.rubroOtro), otroP = mayus(perfil.personaOtro);
    if (modo === 'negocio' && otroR) rubros.add(otroR);
    let pa = pais(perfil.pais);
    if (!pa) for (const p of L.PAISES) if (t.includes(sinTildes(p[0]))) { pa = p; break; }
    let ciudad = (perfil.ciudad || '').trim();
    if (!ciudad) for (const p of (pa ? [pa] : L.PAISES)) { const c = p[2].find(c => t.includes(sinTildes(c))); if (c) { ciudad = c; pa = pa || p; break; } }
    const nomP = Object.fromEntries(L.PERSONAS);
    const senales = new Set(perfil.senales || []);
    if (modo === 'negocio') {
      if (/sin (pagina|sitio|web)|no tiene(n)? (pagina|web)/.test(t)) senales.add('sinweb');
      if (/resena|estrellas/.test(t)) senales.add('resenas');
      if (/redes|facebook|instagram|tiktok/.test(t)) senales.add('redes');
    }
    return {
      modo, rubros: [...rubros], personas: [...personas].map(k => nomP[k] || k), personaIds: [...personas], personaOtro: otroP,
      pais: pa ? pa[0] : '', ciudad, zona: ciudad ? ciudad + (pa ? ', ' + pa[0] : '') : (pa ? pa[0] : 'América y España'),
      senales: [...senales], senalOtra: (perfil.senalOtra || '').trim(), interpretacion: interpretar(perfil.senalOtra), tam: perfil.tam || L.TAM[0]
    };
  }

  function detallePersona(R, tipo, rubro) {
    const y = a => a + Math.floor(R() * (2025 - a));
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre'];
    switch (tipo) {
      case 'duenoscasa': return `Dueño desde ${y(2003)} · valor aprox. $${(120 + Math.floor(R() * 380))}k`;
      case 'compradores': return `Compró casa en ${meses[Math.floor(R() * 10)]} de 2026`;
      case 'inquilinos': return `Renta desde ${y(2015)}`;
      case 'duenosnegocio': return `Negocio registrado: ${rubro.toLowerCase()}`;
      case 'autos': return `Auto modelo ${y(2012)}`;
      case 'padres': return `${1 + Math.floor(R() * 3)} hijos en edad escolar`;
      case 'jubilados': return `Jubilado desde ${y(2010)}`;
      default: return '';
    }
  }

  function simular(perfil) {
    const p = leer(perfil);
    const R = rng(hash(JSON.stringify(perfil)));
    const pick = a => a[Math.floor(R() * a.length)];
    const n = Math.max(1, Math.min(cfg.max, parseInt(perfil.cantidad, 10) || 15));
    const nomS = Object.fromEntries([...L.SENALES, ...L.SENALES_P]);
    const sens = p.modo === 'negocio' ? L.SENALES : L.SENALES_P;
    const tiposP = p.personaIds.length || p.personaOtro ? [...p.personaIds, ...(p.personaOtro ? ['otro'] : [])] : ['duenoscasa'];
    const nomP = Object.fromEntries(L.PERSONAS);
    const usados = new Set(), out = [];
    let intentos = 0;
    while (out.length < n && intentos++ < n * 30) {
      const pa = p.pais ? pais(p.pais) : pick(L.PAISES);
      const ciudad = p.ciudad && R() < 0.9 ? p.ciudad : pick(pa[2]);
      const ingles = ['Estados Unidos', 'Canadá', 'Jamaica', 'Bahamas', 'Barbados', 'Trinidad y Tobago', 'Guyana'].includes(pa[0]) && R() < 0.5;
      const persona = (ingles ? pick(L.NOM_EN) + ' ' + pick(L.APE_EN) : pick(L.NOM) + ' ' + pick(L.APE));
      let nombre, rubro, detalle = '', tipo = 'negocio';
      const razones = [];
      let score = 38 + Math.floor(R() * 16);
      if (p.modo === 'negocio') {
        rubro = p.rubros.length && R() < 0.85 ? pick(p.rubros) : pick(L.RUBROS);
        nombre = rubro + ' ' + pick(L.NNEG);
        if (p.rubros.includes(rubro)) { score += 16; razones.push('Es ' + rubro.toLowerCase()); }
      } else {
        const k = pick(tiposP); tipo = 'persona';
        rubro = k === 'otro' ? p.personaOtro : nomP[k].replace(' (registros públicos)', '');
        nombre = persona;
        detalle = k === 'otro' ? 'Coincide con: ' + p.personaOtro.toLowerCase() : detallePersona(R, k, pick(L.RUBROS));
        score += 16; razones.push(k === 'duenoscasa' ? 'Registro público de propiedad' : rubro);
      }
      const clave = nombre + ciudad;
      if (usados.has(clave)) continue;
      usados.add(clave);
      if (p.ciudad && ciudad === p.ciudad) { score += 8; razones.push('Está en ' + ciudad); } else if (p.pais) { score += 4; }
      sens.forEach(([k]) => { if (p.senales.includes(k) && R() < 0.6) { score += 9; razones.push(nomS[k]); } });
      if (p.interpretacion && R() < 0.6) { score += 8; razones.push(p.interpretacion); }
      if (R() < 0.35) { score += 4; razones.push('Número verificado'); }
      if (!razones.length) razones.push('Coincidencia general con tu perfil');
      out.push({ tipo, nombre, rubro, ciudad, pais: pa[0], contacto: p.modo === 'negocio' ? persona : nombre, tel: telefono(R, pa[1]), detalle, puntuacion: Math.min(98, score), razones: razones.slice(0, 3) });
    }
    out.sort((a, b) => b.puntuacion - a.puntuacion);
    const fuente = p.modo === 'persona' ? 'registros públicos y directorios (ejemplo)' : 'directorios de negocios (ejemplo)';
    return { fuente, simulado: true, generado: Date.now(), perfil: p, prospectos: out };
  }

  async function buscar(perfil, alPaso) {
    const p = leer(perfil);
    const pasos = p.modo === 'persona'
      ? ['Leyendo lo que buscas', 'Revisando registros públicos en ' + p.zona, 'Cruzando con directorios de teléfonos', p.interpretacion ? 'Interpretando tu señal: ' + p.interpretacion.toLowerCase() : 'Quitando números en listas de "No llamar"', 'Puntuando y ordenando']
      : ['Leyendo tu descripción', 'Buscando negocios en ' + p.zona, 'Revisando señales: sitio web, reseñas y redes', p.interpretacion ? 'Interpretando tu señal: ' + p.interpretacion.toLowerCase() : 'Verificando teléfonos', 'Puntuando y ordenando por probabilidad'];
    if (cfg.endpoint) {
      alPaso && alPaso(0, pasos);
      const r = await fetch(cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(perfil) });
      if (!r.ok) throw new Error('La conexión respondió con error ' + r.status);
      alPaso && alPaso(pasos.length, pasos);
      return r.json();
    }
    for (let i = 0; i < pasos.length; i++) { alPaso && alPaso(i, pasos); await espera(450 + Math.random() * 350); }
    alPaso && alPaso(pasos.length, pasos);
    return simular(perfil);
  }

  function guion(perfil, empresa) {
    const p = leer(perfil || {});
    const donde = p.ciudad ? ' en ' + p.ciudad : p.pais ? ' en ' + p.pais : '';
    if (p.modo === 'persona') {
      const casa = p.personaIds.includes('duenoscasa') || p.personaIds.includes('compradores');
      return {
        llamada: [
          ['Saludo', `Buenas, ¿hablo con el señor o la señora de la casa? Le saluda [tu nombre], de ${empresa}.`],
          ['Motivo', casa ? `Le llamo porque estamos ayudando a dueños de casa${donde} y vimos que usted es propietario en la zona.` : `Le llamo porque estamos ayudando a personas${donde} como usted.`],
          ['Pregunta', p.interpretacion && !p.interpretacion.startsWith('Coincide') ? `Una pregunta rápida: ¿${p.interpretacion.toLowerCase()} es algo que le interesa revisar este año?` : '¿Le puedo hacer una pregunta rápida de un minuto?'],
          ['Propuesta', 'Le podemos dar una evaluación sin costo. ¿Le queda mejor el martes o el jueves?'],
          ['Si dice que no', 'Entiendo. ¿Le puedo enviar la información por mensaje para que la vea con calma?'],
          ['Cierre', 'Listo, queda agendado. Le mando la confirmación por mensaje. ¡Gracias!']
        ],
        chat: `¡Hola! Soy [tu nombre], de ${empresa}. Ayudamos a personas${donde} como usted. ¿Le puedo enviar una evaluación sin costo esta semana?`
      };
    }
    const quien = p.rubros.length ? p.rubros.slice(0, 2).join(' y ').toLowerCase() : 'negocios';
    const gancho = p.senales.includes('sinweb') ? 'vimos que todavía no tienen página web' : p.senales.includes('resenas') ? 'vimos que sus clientes los recomiendan mucho en Google' : 'estamos ayudando a negocios de su zona';
    return {
      llamada: [
        ['Saludo', `Buenas, ¿hablo con el encargado? Le saluda [tu nombre], de ${empresa}.`],
        ['Motivo', `Le llamo porque trabajamos con negocios como ${quien}${donde} y ${gancho}.`],
        ['Pregunta', '¿Hoy sus clientes nuevos llegan por internet o más que todo por recomendación?'],
        ['Propuesta', 'Le puedo mostrar en 15 minutos cómo conseguir más clientes desde internet. ¿Le queda mejor el martes o el jueves?'],
        ['Si dice que no', 'Entiendo. ¿Le puedo enviar un ejemplo por WhatsApp para que lo vea cuando tenga tiempo?'],
        ['Cierre', 'Listo, queda agendado. Le mando la confirmación por WhatsApp. ¡Gracias!']
      ],
      chat: `¡Hola! Soy [tu nombre], de ${empresa}. Ayudamos a negocios como ${quien}${donde} a conseguir más clientes desde internet. ¿Le puedo mostrar un ejemplo en 15 minutos esta semana?`
    };
  }

  const muestra = () => simular({ modo: 'negocio', rubros: ['Restaurante', 'Cafetería'], pais: 'Honduras', cantidad: 6, senales: ['sinweb'] });
  return { cfg, L, rng, hash, buscar, guion, leer, interpretar, telefono, muestra };
})();
