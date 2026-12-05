/* Pantallas del sistema de inventario y ventas. Usa API (demo o en línea) y LOG (cálculos). */
(function () {
  "use strict";
  const G = window.LOG;
  const enLinea = !!(window.CONFIG && window.CONFIG.supabaseUrl) && !/[?&]demo=1/.test(location.search);
  const API = enLinea ? window.API_NUBE : window.API_LOCAL;
  const { L, esc, r2, norm, etiquetaVar, fecha } = G;

  let S = null, vista = "vender", carrito = [], desc = { tipo: "pct", valor: 0 }, pago = { metodo: "Efectivo", recibido: "" }, clienteSel = "";
  let filtroInv = { q: "", modo: "todo" }, filtroVen = { rango: "hoy", q: "" }, mesFin = null, mesCierre = null, cierreGuardado = null, filtroBit = "";

  /* ---------- íconos ---------- */
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    vender: I('<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.5 11h11L21 7H6.2"/>'),
    entradas: I('<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v3h16v-3"/>'),
    inventario: I('<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/>'),
    ventas: I('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
    caja: I('<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 10v5M18 10v5"/>'),
    clientes: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
    finanzas: I('<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>'),
    cierre: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>'),
    equipo: I('<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/><path d="M19 8h3M20.5 6.5v3"/>'),
    ajustes: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
    mas: I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
    cam: I('<path d="M3 8h3l2-3h8l2 3h3v12H3z"/><circle cx="12" cy="13" r="4"/>'),
    ojo: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    wa: I('<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>'),
    salir: I('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>')
  };
  const TABS = [
    ["vender", "Vender", "vender", 1], ["inventario", "Inventario", "inventario", 1], ["ventas", "Ventas", "ventas", 1], ["caja", "Caja", "caja", 1],
    ["entradas", "Entradas", "entradas", 0], ["clientes", "Clientes", "clientes", 0], ["finanzas", "Finanzas", "finanzas", 0],
    ["cierre", "Cierre de mes", "cierre", 0], ["equipo", "Equipo", "duena", 0], ["ajustes", "Ajustes", "duena", 0]
  ];

  /* ---------- utilidades ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esD = () => S && S.yo.rol === "duena";
  const puede = (k) => !!S && G.puede(S.yo, k);
  const tabOk = (t) => (t[2] === "duena" ? esD() : t[2] === "caja" ? G.puedeCaja(S.yo) : puede(t[2]));
  const tabsOk = () => TABS.filter(tabOk);
  const cfg = () => S.tienda.config;
  const prod = (vid) => S.productos.find((p) => p.id === +vid);
  const estadoStock = (p) => (p.stock <= 0 ? "out" : p.stock <= cfg().stockMin ? "low" : "ok");
  const miTurno = () => S.turnos.find((t) => t.usuario_id === S.yo.id && !t.cerrado);
  const foto = (p, cls) => (p.foto ? `<img class="thumb ${cls || ""}" src="${esc(p.foto)}" alt="" loading="lazy">` : `<span class="thumb ${cls || ""}">sin foto</span>`);
  function toast(t, err) { const e = $("#toast"); e.textContent = t; e.className = "toast on" + (err ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => (e.className = "toast"), err ? 4200 : 2600); }
  function abrirModal(h, ancho) { $("#modalBox").className = "box" + (ancho ? " ancho" : ""); $("#modalBox").innerHTML = h; $("#modal").classList.add("on"); const f = $("#modalBox input:not([type=hidden]),#modalBox select"); if (f && innerWidth > 900) f.focus(); }
  function cerrarModal() { $("#modal").classList.remove("on"); }
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal" || e.target.closest("[data-cerrar]")) cerrarModal(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#modal").classList.contains("on")) cerrarModal(); });
  function ojo(name, ph, extra) { return `<div class="ojo"><input name="${name}" type="password" ${ph ? `placeholder="${ph}"` : ""} ${extra || ""}><button type="button" data-ojo aria-label="Mostrar u ocultar contraseña">${ICON.ojo}</button></div>`; }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-ojo]"); if (b) { const i = b.previousElementSibling; i.type = i.type === "password" ? "text" : "password"; } });
  function imprimir(html) { $("#imprimir").innerHTML = html; document.body.classList.add("imprimiendo"); setTimeout(() => window.print(), 60); }
  addEventListener("afterprint", () => document.body.classList.remove("imprimiendo"));
  function descargar(nombre, contenido, tipo) { const b = new Blob([contenido], { type: tipo }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); }
  function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 8) d = "504" + d; return d; }
  function waLink(tel, texto) { return "https://wa.me/" + telWa(tel) + "?text=" + encodeURIComponent(texto); }
  function cargarScript(src) { return new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Sin internet para cargar " + src)); document.head.appendChild(s); }); }

  async function recargar() { S = await API.cargar(); if (!S.yo || S.yo.activo === false) throw new Error("Usuario dado de baja."); }
  /* Ejecuta una acción, recarga datos y vuelve a dibujar */
  async function hacer(fn, msg, despues) {
    try { const r = await fn(); await recargar(); if (despues !== false) render(); if (msg) toast(typeof msg === "function" ? msg(r) : msg); return r; }
    catch (e) { toast(e.message || String(e), true); if (/sesi[oó]n|baja/i.test(e.message || "")) { await API.salir(); arrancar(); } throw e; }
  }
  const silencio = (p) => p.catch(() => {});

  /* ---------- arranque e inicio de sesión ---------- */
  async function arrancar() {
    let yo = null;
    try { yo = await API.iniciar(); } catch (e) { yo = null; }
    if (!yo) return pantallaLogin();
    try { await recargar(); } catch (e) { toast(e.message, true); await API.salir(); return pantallaLogin(); }
    $("#login").hidden = true; ["#side", "#mtop", "#app", "#bottom"].forEach((s) => ($(s).hidden = false));
    pintarMenu(); render();
  }
  function pantallaLogin(registro) {
    ["#side", "#mtop", "#app", "#bottom"].forEach((s) => ($(s).hidden = true));
    const L0 = $("#login"); L0.hidden = false;
    L0.innerHTML = `<div class="card"><div class="logo">${ICON.inventario}</div><h1 style="margin:0 0 4px">Inventario y Ventas</h1>
      <p class="muted" style="margin:0 0 18px">${registro ? "Registre el negocio. Usted quedará como dueña." : "Entre con su usuario y contraseña."}</p>
      ${registro ? `<form id="freg" autocomplete="on"><label>Nombre del negocio</label><input name="negocio" required><div class="sep"></div>
        <label>Su nombre</label><input name="nombre" required><div class="sep"></div><label>Correo</label><input name="correo" type="email" required autocomplete="email"><div class="sep"></div>
        <label>Contraseña (mínimo 8)</label>${ojo("clave", "", 'required minlength="8" autocomplete="new-password"')}<div class="sep"></div>
        <button class="btn p big" type="submit">Crear negocio</button></form><p class="small" style="text-align:center"><a href="#" id="alogin">Ya tengo cuenta</a></p>`
      : `<form id="flog" autocomplete="on"><label for="lu">Usuario o correo</label><input id="lu" name="usuario" required autocomplete="username" autocapitalize="none">
        <div class="sep"></div><label>Contraseña</label>${ojo("clave", "", 'required autocomplete="current-password"')}<div class="sep"></div>
        <button class="btn p big" type="submit">Entrar</button></form>
        ${API.modo === "demo" ? `<div class="info small" style="margin:16px 0 0"><b>Modo demostración</b> (los datos quedan en este navegador).<br>Dueña: <b>duena</b> / <b>demo1234</b> · Empleada: <b>ana</b> / <b>ana12345</b></div>`
          : `<p class="small muted" style="text-align:center;margin-top:16px">¿Negocio nuevo? <a href="#" id="areg">Registrarlo</a></p>`}`}</div>`;
    if (registro) {
      $("#alogin").onclick = (e) => { e.preventDefault(); pantallaLogin(); };
      $("#freg").onsubmit = async (e) => { e.preventDefault(); const f = e.target, b = $("button[type=submit]", f); b.disabled = true;
        try { await API.registrar({ negocio: f.negocio.value, nombre: f.nombre.value, correo: f.correo.value, clave: f.clave.value }); toast("Negocio creado."); arrancar(); }
        catch (x) { toast(x.message, true); b.disabled = false; } };
      return;
    }
    if ($("#areg")) $("#areg").onclick = (e) => { e.preventDefault(); pantallaLogin(true); };
    $("#flog").onsubmit = async (e) => { e.preventDefault(); const f = e.target, b = $("button[type=submit]", f); b.disabled = true; b.textContent = "Entrando…";
      try { await API.entrar(f.usuario.value, f.clave.value); vista = "vender"; carrito = []; arrancar(); }
      catch (x) { toast(x.message, true); b.disabled = false; b.textContent = "Entrar"; } };
  }
  async function salir() { await API.salir(); S = null; carrito = []; pantallaLogin(); }

  /* ---------- menú ---------- */
  function pintarMenu() {
    const tabs = tabsOk(), rol = esD() ? "Dueña" : "Empleado";
    $("#side").innerHTML = `<div class="marca">${esc(cfg().negocio)}<small>Inventario y ventas${API.modo === "demo" ? " · demo" : ""}</small></div><nav>` +
      tabs.map((t) => `<button class="nb ${vista === t[0] ? "on" : ""}" data-tab="${t[0]}">${ICON[t[0]]}<span>${t[1]}</span></button>`).join("") +
      `</nav><div class="quien"><b>${esc(S.yo.nombre)}</b>${rol}<br><button class="btn dk sm" data-salir>${ICON.salir} Salir</button></div>`;
    $("#mtop").innerHTML = `<div class="marca">${esc(cfg().negocio)}<small>${esc(S.yo.nombre)} · ${rol}</small></div><button class="btn dk sm" data-salir>Salir</button>`;
    const principales = tabs.filter((t) => t[3]), otras = tabs.filter((t) => !t[3]), enOtras = otras.some((t) => t[0] === vista);
    $("#bottom").innerHTML = principales.map((t) => `<button class="nb ${vista === t[0] ? "on" : ""}" data-tab="${t[0]}">${ICON[t[0]]}<span>${t[1]}</span></button>`).join("") +
      (otras.length ? `<button class="nb ${enOtras ? "on" : ""}" data-mas>${ICON.mas}<span>${enOtras ? otras.find((t) => t[0] === vista)[1].split(" ")[0] : "Más"}</span></button>` : "");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]"); if (b) { e.preventDefault(); cerrarModal(); ir(b.dataset.tab); return; }
    if (e.target.closest("[data-salir]")) { salir(); return; }
    if (e.target.closest("[data-mas]")) {
      const otras = tabsOk().filter((t) => !t[3]);
      abrirModal(`<h2>Más opciones</h2><div style="display:grid;gap:6px">` + otras.map((t) => `<button class="btn g w" style="justify-content:flex-start" data-tab="${t[0]}">${ICON[t[0]]} ${t[1]}</button>`).join("") + `</div><div class="sep"></div><button class="btn w" data-cerrar>Cerrar</button>`);
    }
  });
  function ir(v) { vista = v; pintarMenu(); render(); scrollTo(0, 0); }
  function render() {
    if (!S) return;
    const ok = tabsOk();
    if (!ok.some((t) => t[0] === vista)) vista = ok.length ? ok[0][0] : "";
    pintarMenu();
    if (!vista) { $("#app").innerHTML = '<div class="card vacio" style="max-width:520px">La dueña todavía no le ha dado acceso a ninguna pantalla. Hable con ella.</div>'; return; }
    ({ vender: vVender, entradas: vEntradas, inventario: vInventario, ventas: vVentas, caja: vCaja, clientes: vClientes, finanzas: vFinanzas, cierre: vCierre, equipo: vEquipo, ajustes: vAjustes })[vista]();
  }

  /* ---------- buscar productos ---------- */
  function buscar(q) {
    q = norm(q); if (!q) return [];
    return S.productos.filter((p) => [G.sku(p.id), p.barras, p.codigo, p.nombre, p.color, p.talla].some((s) => norm(s).includes(q)))
      .sort((a, b) => (norm(b.codigo) === q) - (norm(a.codigo) === q) || a.nombre.localeCompare(b.nombre)).slice(0, 40);
  }
  function exactos(q) { q = norm(q); if (!q) return []; return S.productos.filter((p) => norm(G.sku(p.id)) === q || (p.barras && norm(p.barras) === q) || norm(p.codigo) === q); }
  function listaResultados(lista, usado, attr) {
    if (!lista.length) return '<div class="vacio">No se encontró ese producto.</div>';
    return '<div class="res">' + lista.map((p) => {
      const disp = p.stock - usado(p.id), e = estadoStock(p);
      return `<div class="it${disp <= 0 ? " dis" : ""}" ${attr}="${p.id}">${foto(p)}<div style="flex:1;min-width:0"><b>${esc(p.nombre)}</b> <span class="muted small">${esc(p.codigo)}</span><br><span class="small">${esc(etiquetaVar(p))}</span></div>
        <div class="right"><b>${L(p.precio)}</b><br><span class="tag ${e === "ok" ? "okk" : e}">${disp <= 0 ? "Agotado" : disp + " disp."}</span></div></div>`;
    }).join("") + "</div>";
  }

  /* ---------- cámara / código de barras ---------- */
  let camara = null;
  function pararCamara() { if (camara) { try { camara.stop(); } catch (e) {} camara = null; } }
  async function escanear(alLeer) {
    let ov = $("#camOv");
    if (!ov) { ov = document.createElement("div"); ov.id = "camOv"; ov.className = "modal"; ov.style.zIndex = 60; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="box"><h2>Escanear código</h2><div class="cam"><video id="vid" playsinline muted></video><div class="linea"></div></div><p class="small muted" id="camMsg">Apunte la cámara al código de barras.</p>
      <form id="fman" class="row"><div><input name="c" placeholder="O escriba el código" aria-label="Código"></div><button class="btn p auto">Usar</button></form><div class="sep"></div><button class="btn w" id="camNo">Cancelar</button></div>`;
    ov.classList.add("on");
    let listo = false;
    const cerrar = () => { pararCamara(); ov.classList.remove("on"); ov.innerHTML = ""; };
    const fin = (c) => { if (listo || !c) return; listo = true; cerrar(); alLeer(String(c).trim()); };
    $("#camNo").onclick = cerrar;
    $("#fman").onsubmit = (e) => { e.preventDefault(); fin(e.target.c.value); };
    const video = $("#vid"), msg = $("#camMsg");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("este navegador no da acceso a la cámara");
      if ("BarcodeDetector" in window) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (listo || !ov.classList.contains("on")) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream; await video.play();
        const det = new window.BarcodeDetector();
        let vivo = true; camara = { stop: () => { vivo = false; stream.getTracks().forEach((t) => t.stop()); } };
        const ciclo = async () => { if (!vivo) return; try { const r = await det.detect(video); if (r.length) return fin(r[0].rawValue); } catch (e) {} setTimeout(ciclo, 180); };
        ciclo();
      } else {
        msg.textContent = "Preparando el lector…";
        await cargarScript("https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js");
        if (listo || !ov.classList.contains("on")) return;
        const lector = new window.ZXing.BrowserMultiFormatReader();
        camara = { stop: () => lector.reset() };
        msg.textContent = "Apunte la cámara al código de barras.";
        await lector.decodeFromVideoDevice(undefined, video, (res) => { if (res) fin(res.getText()); });
      }
    } catch (e) { if (msg.isConnected) msg.innerHTML = "No se pudo usar la cámara (" + esc(e.message || e.name) + "). Escriba el código abajo."; }
  }

  /* =================== VENDER =================== */
  function enCarrito(vid) { const c = carrito.find((i) => i.vid === vid); return c ? c.cant : 0; }
  function agregar(vid) {
    const p = prod(vid); if (!p) return;
    if (enCarrito(p.id) + 1 > p.stock) return toast(`No hay más ${p.nombre} (${etiquetaVar(p)}). Quedan ${p.stock}.`, true);
    const c = carrito.find((i) => i.vid === p.id); if (c) c.cant++; else carrito.push({ vid: p.id, cant: 1 });
    toast("Agregado: " + p.nombre + " · " + etiquetaVar(p)); pintarCarrito(); pintarResultados();
  }
  function porCodigo(q) {
    const ex = exactos(q);
    if (ex.length === 1) { agregar(ex[0].id); $("#q").value = ""; pintarResultados(); return; }
    if (ex.length > 1) { $("#q").value = q; pintarResultados(); return toast("Ese código tiene varias tallas o colores: elija uno."); }
    const r = buscar(q).filter((p) => p.stock - enCarrito(p.id) > 0);
    if (r.length === 1) { agregar(r[0].id); $("#q").value = ""; pintarResultados(); } else { $("#q").value = q; pintarResultados(); }
  }
  function vVender() {
    const t = miTurno();
    if (!t) {
      $("#app").innerHTML = `<h1>Vender</h1><div class="card" style="max-width:520px"><h2>Abra la caja para empezar</h2>
        <p class="muted">Cuente el efectivo con el que empieza el día (el fondo para dar cambio). Al final del día cierra la caja y el sistema le dice si falta o sobra.</p>
        <form id="fab" class="row"><div><label for="fondo">Efectivo inicial (L)</label><input id="fondo" name="fondo" type="number" min="0" step="0.01" inputmode="decimal" value="0" required></div>
        <button class="btn p auto" type="submit">Abrir caja</button></form></div>`;
      $("#fab").onsubmit = (e) => { e.preventDefault(); silencio(hacer(() => API.abrirCaja(e.target.fondo.value), "Caja abierta. Ya puede vender.")); };
      return;
    }
    const bajos = S.productos.filter((p) => estadoStock(p) !== "ok").length;
    $("#app").innerHTML = (S.productos.length ? "" : `<div class="alerta">Todavía no hay productos. Regístrelos en <a href="#" data-tab="entradas">Entradas</a>.</div>`) +
      `<div class="grid2"><section class="card"><h2>Buscar producto</h2><div class="row" style="flex-wrap:nowrap"><div><input id="q" placeholder="Código, nombre o color" autocomplete="off" enterkeyhint="search"></div>
      <button class="btn g auto" id="scan" title="Escanear con la cámara" aria-label="Escanear con la cámara">${ICON.cam}<span class="hide-m">Escanear</span></button></div>
      <div class="hint">Con el código exacto (o la pistola lectora) y Enter se agrega directo.</div><div id="resultados"></div>
      ${bajos ? `<p class="small muted" style="margin:12px 0 0">⚠ ${bajos} talla(s)/color(es) con poco o ningún stock. <a href="#" data-tab="inventario">Ver inventario</a></p>` : ""}
      </section><section class="card cart"><h2>Venta actual</h2><div id="carrito"></div></section></div>`;
    const q = $("#q");
    q.addEventListener("input", pintarResultados);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); porCodigo(q.value); } });
    $("#scan").onclick = () => escanear(porCodigo);
    if (innerWidth > 900) q.focus();
    pintarResultados(); pintarCarrito();
  }
  function pintarResultados() {
    const q = $("#q"); if (!q) return; const box = $("#resultados");
    if (!q.value.trim()) { box.innerHTML = ""; return; }
    box.innerHTML = listaResultados(buscar(q.value), enCarrito, "data-add");
    $$("[data-add]", box).forEach((el) => (el.onclick = () => { const p = prod(el.dataset.add); if (p.stock - enCarrito(p.id) <= 0) return toast("Sin existencias de esa talla/color.", true); agregar(p.id); }));
  }
  function itemsCarrito() { return carrito.map((c) => { const p = prod(c.vid); return p ? { vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, precio: p.precio, cant: c.cant } : null; }).filter(Boolean); }
  function pintarCarrito() {
    const box = $("#carrito"); if (!box) return;
    carrito = carrito.filter((c) => prod(c.vid));
    if (!carrito.length) { box.innerHTML = '<div class="vacio">El carrito está vacío.<br><span class="small">Busque o escanee un producto.</span></div>'; return; }
    if (!puede("descuentos")) desc = { tipo: "pct", valor: 0 };
    const it = itemsCarrito(), t = G.calcular(it, desc, cfg());
    const cambio = pago.metodo === "Efectivo" && +pago.recibido > 0 ? r2(+pago.recibido - t.total) : null;
    const clis = S.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
    box.innerHTML = it.map((i) => `<div class="li"><div><b>${esc(i.nombre)}</b><br><span class="small muted">${esc(i.codigo)} · ${esc(etiquetaVar(i))} · ${L(i.precio)} c/u</span></div>
      <div class="qty"><button data-m="${i.vid}" aria-label="Quitar uno">−</button><input data-q="${i.vid}" type="number" min="1" value="${i.cant}" inputmode="numeric" aria-label="Cantidad"><button data-p="${i.vid}" aria-label="Agregar uno">+</button></div>
      <div class="right"><b>${L(i.precio * i.cant)}</b><br><button class="btn sm g" data-x="${i.vid}">Quitar</button></div></div>`).join("") +
      (puede("clientes") ? `<div class="sep"></div><div class="row"><div style="flex:2 1 200px"><label for="cli">Cliente <span class="muted">(opcional)</span></label><select id="cli"><option value="">Sin cliente</option>${clis.map((c) => `<option value="${c.id}" ${String(c.id) === String(clienteSel) ? "selected" : ""}>${esc(c.nombre)}${c.telefono ? " · " + esc(c.telefono) : ""}</option>`).join("")}<option value="nuevo">+ Nuevo cliente…</option></select></div></div>` : "") + `
      ${puede("descuentos") ? `<div class="sep"></div><div class="row"><div><label>Descuento${G.descMax(S.yo) < 100 ? ` <span class="muted">(máx. ${G.descMax(S.yo)} %)</span>` : ""}</label><div class="seg"><button data-dt="pct" class="${desc.tipo === "pct" ? "on" : ""}">%</button><button data-dt="monto" class="${desc.tipo === "monto" ? "on" : ""}">L</button></div></div>
      <div><label for="dv">${desc.tipo === "pct" ? "Porcentaje" : "Monto en lempiras"}</label><input id="dv" type="number" min="0" step="0.01" value="${desc.valor || ""}" placeholder="0" inputmode="decimal"></div></div>` : ""}
      <div class="sep"></div><div class="row"><div><label for="mp">Forma de pago</label><select id="mp">${G.METODOS.map((m) => `<option ${pago.metodo === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
      ${pago.metodo === "Efectivo" ? `<div><label for="rec">Efectivo recibido</label><input id="rec" type="number" min="0" step="0.01" value="${pago.recibido || ""}" placeholder="Opcional" inputmode="decimal"></div>` : ""}</div>
      <div class="sep"></div><div class="tot"><span>Subtotal</span><span>${L(t.subtotal)}</span></div>
      ${t.descuento ? `<div class="tot"><span>Descuento</span><span>− ${L(t.descuento)}</span></div>` : ""}
      ${t.modo !== "no" ? `<div class="tot"><span>ISV ${t.pct}%${t.modo === "incluido" ? " (incluido)" : ""}</span><span>${L(t.isv)}</span></div>` : ""}
      <div class="tot big"><span>TOTAL</span><span id="total">${L(t.total)}</span></div>
      ${cambio !== null ? `<div class="tot"><span>Cambio</span><b style="color:${cambio < 0 ? "var(--bad)" : "var(--ok)"}">${cambio < 0 ? "Falta " + L(-cambio) : L(cambio)}</b></div>` : ""}
      <div class="sep"></div><button class="btn ok big" id="cobrar">Cobrar ${L(t.total)}</button><div class="sep"></div><button class="btn g w" id="vaciar">Cancelar venta</button>`;
    $$("[data-p]", box).forEach((b) => (b.onclick = () => agregar(+b.dataset.p)));
    $$("[data-m]", box).forEach((b) => (b.onclick = () => { const c = carrito.find((i) => i.vid === +b.dataset.m); c.cant--; if (c.cant < 1) carrito = carrito.filter((i) => i !== c); pintarCarrito(); pintarResultados(); }));
    $$("[data-x]", box).forEach((b) => (b.onclick = () => { carrito = carrito.filter((i) => i.vid !== +b.dataset.x); pintarCarrito(); pintarResultados(); }));
    $$("[data-q]", box).forEach((inp) => (inp.onchange = () => { const p = prod(inp.dataset.q); let n = Math.floor(+inp.value) || 1; if (n > p.stock) { n = p.stock; toast(`Solo hay ${p.stock} de esa talla/color.`, true); } carrito.find((i) => i.vid === p.id).cant = Math.max(1, n); pintarCarrito(); pintarResultados(); }));
    $$("[data-dt]", box).forEach((b) => (b.onclick = () => { desc = { tipo: b.dataset.dt, valor: 0 }; pintarCarrito(); }));
    if ($("#dv")) $("#dv").onchange = function () { desc.valor = Math.max(0, +this.value || 0); if (desc.tipo === "pct" && desc.valor > 100) desc.valor = 100; pintarCarrito(); };
    $("#mp").onchange = function () { pago.metodo = this.value; pintarCarrito(); };
    if ($("#cli")) $("#cli").onchange = function () { if (this.value === "nuevo") { this.value = clienteSel; editarCliente(null, (id) => { clienteSel = String(id); pintarCarrito(); }); } else clienteSel = this.value; };
    if ($("#rec")) $("#rec").onchange = function () { pago.recibido = this.value; pintarCarrito(); };
    $("#vaciar").onclick = () => { if (confirm("¿Cancelar esta venta? Se vacía el carrito.")) { carrito = []; desc = { tipo: "pct", valor: 0 }; pago = { metodo: "Efectivo", recibido: "" }; clienteSel = ""; pintarCarrito(); pintarResultados(); } };
    $("#cobrar").onclick = cobrar;
  }
  async function cobrar() {
    const b = $("#cobrar"); if (!carrito.length || b.disabled) return; b.disabled = true;
    try {
      const r = await hacer(() => API.venta({ items: carrito.map((c) => ({ vid: c.vid, cant: c.cant })), desc, metodo: pago.metodo, recibido: +pago.recibido || 0, cliente_id: clienteSel && clienteSel !== "nuevo" ? +clienteSel : null }), (r) => `Venta #${r.num} registrada. Inventario actualizado.`, false);
      carrito = []; desc = { tipo: "pct", valor: 0 }; pago = { metodo: "Efectivo", recibido: "" }; clienteSel = "";
      render(); verRecibo(r.id);
    } catch (e) { if ($("#cobrar")) $("#cobrar").disabled = false; }
  }

  /* ---------- recibo ---------- */
  function reciboHTML(v) {
    const c = cfg(), cs = S.cambios.filter((x) => x.venta_id === v.id);
    return `<div class="recibo" id="recibo"><div class="c"><b style="font-size:15px">${esc(c.negocio)}</b>${c.rtn ? "<br>RTN: " + esc(c.rtn) : ""}${c.direccion ? "<br>" + esc(c.direccion) : ""}${c.telefono ? "<br>Tel: " + esc(c.telefono) : ""}</div><hr>
      Recibo #${String(v.num).padStart(5, "0")}<br>${fecha(v.fecha)}<br>Atendió: ${esc(v.usuario)}${v.cliente ? "<br>Cliente: " + esc(v.cliente) : ""}${v.anulada ? "<br><b>*** ANULADA ***</b>" : ""}<hr><table>` +
      v.items.map((i) => `<tr><td colspan="2">${esc(i.nombre)} (${esc(etiquetaVar(i))})</td></tr><tr><td>${i.cant} x ${L(i.precio)}</td><td class="n">${L(i.cant * i.precio)}</td></tr>`).join("") +
      `</table><hr><table><tr><td>Subtotal</td><td class="n">${L(v.subtotal)}</td></tr>${v.descuento ? `<tr><td>Descuento</td><td class="n">-${L(v.descuento)}</td></tr>` : ""}
      ${v.isv_modo !== "no" ? `<tr><td>ISV ${v.isv_pct}%${v.isv_modo === "incluido" ? " incl." : ""}</td><td class="n">${L(v.isv)}</td></tr>` : ""}
      <tr><td><b>TOTAL</b></td><td class="n"><b>${L(v.total)}</b></td></tr><tr><td>Pago</td><td class="n">${esc(v.metodo)}</td></tr>
      ${v.recibido ? `<tr><td>Recibido</td><td class="n">${L(v.recibido)}</td></tr><tr><td>Cambio</td><td class="n">${L(v.cambio)}</td></tr>` : ""}</table>
      ${cs.map((x) => `<hr>Cambio ${fecha(x.fecha)}: ${x.devuelve.map((d) => "−" + d.cant + " " + esc(d.nombre)).concat(x.lleva.map((d) => "+" + d.cant + " " + esc(d.nombre))).join(", ")} · ${x.monto >= 0 ? "pagó" : "se devolvió"} ${L(Math.abs(x.monto))}`).join("")}
      <hr><div class="c">${esc(c.pie)}</div></div>`;
  }
  function reciboTexto(v) {
    const c = cfg();
    return `*${c.negocio}*\nRecibo #${String(v.num).padStart(5, "0")} · ${fecha(v.fecha)}\n` + v.items.map((i) => `${i.cant} x ${i.nombre} (${etiquetaVar(i)}) ${L(i.precio * i.cant)}`).join("\n") +
      (v.descuento ? `\nDescuento: -${L(v.descuento)}` : "") + `\n*TOTAL: ${L(v.total)}* (${v.metodo})\n${c.pie}`;
  }
  function verRecibo(id) {
    const v = S.ventas.find((x) => x.id === id); if (!v) return;
    const cli = v.cliente_id ? S.clientes.find((c) => c.id === v.cliente_id) : null;
    abrirModal(reciboHTML(v) + `<div class="sep"></div><div class="row"><button class="btn p" id="imp">Imprimir</button><button class="btn wa" id="wa">${ICON.wa} WhatsApp</button><button class="btn g" data-cerrar>Cerrar</button></div>`);
    $("#imp").onclick = () => imprimir(reciboHTML(v));
    $("#wa").onclick = () => {
      let tel = cli && cli.telefono; if (!tel) tel = prompt("Número de WhatsApp del cliente (8 dígitos):", ""); if (!tel) return;
      window.open(waLink(tel, reciboTexto(v)), "_blank", "noopener");
    };
  }

  /* =================== ENTRADAS =================== */
  async function reducirFoto(file) {
    if (!file) return null;
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Esa imagen no se pudo abrir.")); i.src = URL.createObjectURL(file); });
    const max = 600, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.82)) || await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    return new File([blob], "foto." + (blob.type === "image/webp" ? "webp" : "jpg"), { type: blob.type });
  }
  function vEntradas() {
    const cods = {}; S.productos.forEach((p) => (cods[p.codigo] = p));
    const recientes = S.entradas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 60);
    $("#app").innerHTML = `<h1>Entrada de mercadería</h1><div class="grid2"><section class="card"><h2>Registrar lo que llegó</h2><form id="fe" autocomplete="off">
      <datalist id="dlcod">${Object.keys(cods).map((c) => `<option value="${esc(c)}">${esc(cods[c].nombre)}</option>`).join("")}</datalist>
      <div class="row"><div><label for="e_cod">Código *</label><input id="e_cod" name="codigo" list="dlcod" required placeholder="Ej. BL-101"></div><div style="flex:2 1 200px"><label for="e_nom">Nombre del producto *</label><input id="e_nom" name="nombre" required placeholder="Ej. Blusa de lino"></div></div><div class="sep"></div>
      <div class="row"><div><label for="e_tal">Talla</label><input id="e_tal" name="talla" placeholder="S, M, L, 32…"></div><div><label for="e_col">Color</label><input id="e_col" name="color" placeholder="Negro, azul…"></div><div><label for="e_can">Cantidad que llegó *</label><input id="e_can" name="cantidad" type="number" min="1" step="1" required inputmode="numeric"></div></div><div class="sep"></div>
      <div class="row"><div><label for="e_pre">Precio de venta (L) *</label><input id="e_pre" name="precio" type="number" min="0.01" step="0.01" required inputmode="decimal"></div>${puede("costos") ? '<div><label for="e_cos">Costo (L) <span class="muted">opcional</span></label><input id="e_cos" name="costo" type="number" min="0" step="0.01" inputmode="decimal"></div>' : '<input type="hidden" name="costo" value="">'}</div><div class="sep"></div>
      <div class="row"><div><label for="e_bar">Código de barras del proveedor <span class="muted">opcional</span></label><input id="e_bar" name="barras" placeholder="Escanee o escriba"></div><button type="button" class="btn g auto" id="e_scan" aria-label="Escanear">${ICON.cam}</button></div><div class="sep"></div>
      <div class="row"><div><label for="e_foto">Foto <span class="muted">opcional</span></label><input id="e_foto" name="foto" type="file" accept="image/*"></div><div><label for="e_not">Proveedor o nota <span class="muted">opcional</span></label><input id="e_not" name="nota" placeholder="Ej. Distribuidora X"></div></div>
      <div class="hint" id="e_info">El mismo código con otra talla o color se guarda como otra variante.</div><div class="sep"></div>
      <button class="btn p big" type="submit">Guardar entrada</button></form></section>
      <section class="card"><h2>Historial de entradas</h2>${recientes.length ? `<div class="tbl"><table><thead><tr><th>Fecha</th><th>Producto</th><th class="n">Cant.</th>${puede("costos") ? '<th class="n hide-m">Costo</th>' : ""}</tr></thead><tbody>` +
      recientes.map((e) => `<tr><td class="small">${fecha(e.fecha)}<br><span class="muted">${esc(e.usuario || "")}</span></td><td><b>${esc(e.nombre)}</b> ${e.tipo === "ajuste" ? '<span class="tag low">ajuste</span>' : ""}<br><span class="small muted">${esc(e.codigo)} · ${esc(etiquetaVar(e))}${e.nota ? " · " + esc(e.nota) : ""}</span></td><td class="n">${e.cantidad > 0 ? "+" : ""}${e.cantidad}</td>${puede("costos") ? `<td class="n hide-m">${e.costo ? L(e.costo) : "—"}</td>` : ""}</tr>`).join("") + "</tbody></table></div>" : '<div class="vacio">Aún no hay entradas.</div>'}</section></div>`;
    let f = $("#fe");
    const info = () => {
      const p = cods[f.codigo.value.trim()];
      if (p) { if (!f.nombre.value) f.nombre.value = p.nombre; if (!f.precio.value) f.precio.value = p.precio; if (!f.costo.value && p.costo) f.costo.value = p.costo; }
      const ex = S.productos.find((x) => G.clave(x.codigo, x.talla, x.color) === G.clave(f.codigo.value, f.talla.value, f.color.value));
      $("#e_info").innerHTML = ex ? `Ya existe esta variante (hay <b>${ex.stock}</b>). Se sumará la cantidad.` : p ? "Código conocido: se creará una <b>variante nueva</b> (otra talla/color)." : "El mismo código con otra talla o color se guarda como otra variante.";
    };
    f.codigo.addEventListener("change", info); f.talla.addEventListener("input", info); f.color.addEventListener("input", info);
    $("#e_scan").onclick = () => escanear((c) => { $("#e_bar").value = c; });
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = $("button[type=submit]", f); b.disabled = true;
      const x = { codigo: f.codigo.value, nombre: f.nombre.value, talla: f.talla.value, color: f.color.value, cantidad: f.cantidad.value, precio: f.precio.value, costo: f.costo.value, nota: f.nota.value, barras: f.barras.value };
      const archivo = f.foto.files[0];
      try {
        const r = await API.entrada(x);
        if (archivo) { try { await API.ponerFoto(r.vid, await reducirFoto(archivo)); } catch (er) { toast("La entrada se guardó, pero la foto no: " + er.message, true); } }
        await recargar(); const p = prod(r.vid);
        toast(`Entrada guardada: +${Math.floor(+x.cantidad)} ${p.nombre} (${etiquetaVar(p)}). Existencia: ${p.stock}`);
        const keep = { codigo: x.codigo, nombre: x.nombre, precio: x.precio, costo: x.costo, nota: x.nota };
        vEntradas(); f = $("#fe"); Object.keys(keep).forEach((k) => (f[k].value = keep[k])); f.talla.focus();
      } catch (er) { toast(er.message, true); b.disabled = false; }
    };
  }

  /* =================== INVENTARIO =================== */
  function grupos(lista) {
    const g = {};
    lista.forEach((p) => { const k = p.codigo + "\u0000" + p.nombre; (g[k] = g[k] || { codigo: p.codigo, nombre: p.nombre, vars: [] }).vars.push(p); });
    return Object.values(g).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
  function vInventario() {
    const P = S.productos, tot = P.reduce((a, p) => a + p.stock, 0), valor = P.reduce((a, p) => a + p.stock * p.precio, 0), costo = P.reduce((a, p) => a + p.stock * (p.costo || 0), 0);
    const bajos = P.filter((p) => estadoStock(p) === "low"), agot = P.filter((p) => p.stock <= 0);
    $("#app").innerHTML = `<h1>Inventario</h1><div class="kpis"><div class="kpi"><span>Unidades en tienda</span><b>${tot}</b></div><div class="kpi"><span>Valor a precio de venta</span><b>${L(valor)}</b></div>
      ${puede("costos") ? `<div class="kpi"><span>Valor al costo</span><b>${costo ? L(costo) : "—"}</b></div>` : ""}<div class="kpi"><span>Poco stock / agotados</span><b><span style="color:var(--warn)">${bajos.length}</span> / <span style="color:var(--bad)">${agot.length}</span></b></div></div>
      ${bajos.length || agot.length ? `<div class="alerta">⚠ <b>Alerta de stock:</b> ${bajos.concat(agot).slice(0, 6).map((p) => esc(p.nombre) + " (" + esc(etiquetaVar(p)) + "): " + p.stock).join(" · ")}${bajos.length + agot.length > 6 ? " …" : ""}</div>` : ""}
      <div class="card"><div class="row"><div style="flex:3 1 220px"><label for="iq">Buscar</label><input id="iq" placeholder="Código, nombre, talla o color" value="${esc(filtroInv.q)}"></div>
      <div style="flex:2 1 260px"><label>Mostrar</label><div class="seg" id="imodo"><button data-im="todo">Todo</button><button data-im="bajo">Poco stock</button><button data-im="pedir">Qué pedir</button></div></div></div>
      <p class="small muted">Alerta cuando quedan ${cfg().stockMin} o menos${esD() ? " (cámbielo en Ajustes)" : ""}. Toque una talla/color para ver detalles${puede("corregir") ? " o editarla" : ""}.</p><div id="lista"></div></div>`;
    $$("#imodo button").forEach((b) => { b.classList.toggle("on", b.dataset.im === filtroInv.modo); b.onclick = () => { filtroInv.modo = b.dataset.im; vInventario(); }; });
    $("#iq").oninput = function () { filtroInv.q = this.value; lista(); };
    lista();
  }
  function lista() {
    if (filtroInv.modo === "pedir") return listaPedir();
    const q = norm(filtroInv.q);
    const l = S.productos.filter((p) => (!q || [p.codigo, p.nombre, p.talla, p.color, G.sku(p.id), p.barras].some((s) => norm(s).includes(q))) && (filtroInv.modo !== "bajo" || estadoStock(p) !== "ok"));
    const g = grupos(l);
    $("#lista").innerHTML = g.length ? g.map((gr, gi) => {
      const t = gr.vars.reduce((a, v) => a + v.stock, 0), conFoto = gr.vars.find((v) => v.foto) || gr.vars[0];
      return `<div class="prod">${foto(conFoto)}<div class="cuerpo"><div class="hd"><div><b>${esc(gr.nombre)}</b> <span class="muted small">${esc(gr.codigo)}</span></div><div><span class="tag">${t} en total</span>${puede("etiquetas") ? ` <button class="btn sm g" data-etg="${gi}">Etiquetas</button>` : ""}</div></div><div class="chips">` +
        gr.vars.sort((a, b) => (a.talla + a.color).localeCompare(b.talla + b.color, undefined, { numeric: true })).map((v) => { const e = estadoStock(v); return `<button class="chip ${e === "ok" ? "" : e}" data-ed="${v.id}">${esc(etiquetaVar(v))}: <b>${v.stock}</b> · ${L(v.precio)}</button>`; }).join("") + "</div></div></div>";
    }).join("") : '<div class="vacio">No hay productos que coincidan.</div>';
    $$("[data-ed]").forEach((b) => (b.onclick = () => detalleProducto(+b.dataset.ed)));
    $$("[data-etg]").forEach((b) => (b.onclick = () => etiquetas(g[+b.dataset.etg].vars.filter((v) => v.stock > 0).map((v) => ({ p: v, n: v.stock })))));
  }
  function listaPedir() {
    const l = G.quePedir(S, cfg());
    const texto = `Pedido para ${cfg().negocio}:\n` + l.map((x) => `- ${x.p.codigo} ${x.p.nombre} (${etiquetaVar(x.p)}): ${x.sugerido}`).join("\n");
    $("#lista").innerHTML = l.length ? `<p class="small">Lo que tiene ${cfg().stockMin} o menos. La cantidad sugerida toma en cuenta lo vendido en los últimos 30 días.</p>
      <div class="tbl"><table><thead><tr><th>Producto</th><th class="n">Hay</th><th class="n">Vendidos 30 días</th><th class="n">Pedir</th></tr></thead><tbody>` +
      l.map((x) => `<tr><td><b>${esc(x.p.nombre)}</b><br><span class="small muted">${esc(x.p.codigo)} · ${esc(etiquetaVar(x.p))}</span></td><td class="n">${x.p.stock}</td><td class="n">${x.vendidos30}</td><td class="n"><b>${x.sugerido}</b></td></tr>`).join("") +
      `</tbody></table></div><div class="sep"></div><div class="row"><button class="btn wa auto" id="pwa">${ICON.wa} Enviar por WhatsApp</button><button class="btn g auto" id="pcop">Copiar lista</button><button class="btn g auto" id="pimp">Imprimir</button></div>`
      : '<div class="vacio">Nada por pedir: todo tiene suficiente existencia.</div>';
    if (!l.length) return;
    $("#pwa").onclick = () => { const tel = prompt("WhatsApp del proveedor (8 dígitos):", ""); if (tel) window.open(waLink(tel, texto), "_blank", "noopener"); };
    $("#pcop").onclick = () => { navigator.clipboard.writeText(texto).then(() => toast("Lista copiada."), () => toast("No se pudo copiar.", true)); };
    $("#pimp").onclick = () => imprimir(`<h2>${esc(cfg().negocio)} — Qué pedir (${new Date().toLocaleDateString("es-HN")})</h2><table><tr><th>Código</th><th>Producto</th><th>Talla/Color</th><th>Hay</th><th>Pedir</th></tr>` +
      l.map((x) => `<tr><td>${esc(x.p.codigo)}</td><td>${esc(x.p.nombre)}</td><td>${esc(etiquetaVar(x.p))}</td><td>${x.p.stock}</td><td><b>${x.sugerido}</b></td></tr>`).join("") + "</table>");
  }
  function detalleProducto(vid) {
    const p = prod(vid); if (!p) return;
    const vendidos = S.ventas.filter((v) => !v.anulada).reduce((a, v) => a + v.items.filter((i) => i.vid === p.id).reduce((b, i) => b + i.cant, 0), 0);
    abrirModal(`<div style="display:flex;gap:14px;align-items:flex-start">${p.foto ? `<img src="${esc(p.foto)}" alt="" style="width:110px;height:110px;object-fit:cover;border-radius:12px">` : ""}<div>
      <h2 style="margin-bottom:4px">${esc(p.nombre)}</h2><div>${esc(etiquetaVar(p))}</div><div class="small muted">Código ${esc(p.codigo)} · Etiqueta ${G.sku(p.id)}${p.barras ? " · Barras " + esc(p.barras) : ""}</div>
      <div style="margin-top:6px"><span class="tag ${estadoStock(p) === "ok" ? "okk" : estadoStock(p)}">${p.stock} en tienda</span> <span class="tag">${vendidos} vendidos</span> <b>${L(p.precio)}</b></div></div></div>
      ${puede("etiquetas") ? `<div class="sep"></div><div class="row"><div><label for="netq">Etiquetas a imprimir</label><input id="netq" type="number" min="1" value="${Math.max(1, p.stock)}"></div><button class="btn g auto" id="betq">Imprimir etiquetas</button></div>` : ""}
      ${puede("corregir") ? `<div class="sep"></div><hr style="border:0;border-top:1px solid var(--line)"><h3>Editar</h3><form id="fed">
      <div class="row"><div><label>Nombre</label><input name="nombre" value="${esc(p.nombre)}"></div></div><div class="sep"></div>
      <div class="row"><div><label>Precio de venta (L)</label><input name="precio" type="number" step="0.01" min="0.01" value="${p.precio}"></div>${puede("costos") ? `<div><label>Costo (L)</label><input name="costo" type="number" step="0.01" min="0" value="${p.costo || ""}"></div>` : ""}</div><div class="sep"></div>
      <div class="row"><div><label>Código de barras del proveedor</label><input name="barras" value="${esc(p.barras || "")}"></div><div><label>Cambiar foto</label><input name="foto" type="file" accept="image/*"></div></div><div class="sep"></div>
      <div class="row"><div><label>Corregir existencia (conteo físico)</label><input name="stock" type="number" step="1" min="0" value="${p.stock}"></div><div><label>Motivo</label><input name="motivo" placeholder="Ej. prenda dañada, conteo"></div></div>
      <div class="hint">Para sumar mercadería nueva use Entradas, así queda en el historial.</div><div class="sep"></div>
      <div class="row"><button class="btn p auto" type="submit">Guardar cambios</button>${p.stock === 0 ? '<button class="btn bad auto" type="button" id="del">Eliminar variante</button>' : ""}<button class="btn g auto" type="button" data-cerrar>Cerrar</button></div></form>`
      : '<div class="sep"></div><button class="btn g w" data-cerrar>Cerrar</button>'}`);
    if ($("#betq")) $("#betq").onclick = () => etiquetas([{ p, n: Math.max(1, Math.floor(+$("#netq").value) || 1) }]);
    if (!puede("corregir")) return;
    if ($("#del")) $("#del").onclick = () => { if (confirm("¿Eliminar esta talla/color? El historial de ventas no se borra.")) { cerrarModal(); silencio(hacer(() => API.eliminarProducto(vid), "Variante eliminada.")); } };
    $("#fed").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target, nuevo = Math.floor(+f.stock.value), archivo = f.foto.files[0];
      try {
        const cambios = { nombre: f.nombre.value, precio: f.precio.value, barras: f.barras.value }; if (f.costo) cambios.costo = f.costo.value || 0;
        await API.editarProducto(vid, cambios);
        if (nuevo !== p.stock) await API.ajustarStock(vid, nuevo, f.motivo.value || "Ajuste por conteo");
        if (archivo) await API.ponerFoto(vid, await reducirFoto(archivo));
        cerrarModal(); await recargar(); render(); toast("Cambios guardados.");
      } catch (er) { toast(er.message, true); }
    };
  }
  async function etiquetas(lista) {
    lista = lista.filter((x) => x.n > 0); if (!lista.length) return toast("No hay existencias para imprimir etiquetas.", true);
    const total = lista.reduce((a, x) => a + x.n, 0); if (total > 400) return toast("Son demasiadas etiquetas (" + total + "). Imprima por partes.", true);
    let html = '<div class="etiquetas">';
    lista.forEach((x) => { for (let i = 0; i < x.n; i++) html += `<div class="etq"><b>${esc(x.p.nombre)}</b><span>${esc(etiquetaVar(x.p))}</span><svg class="bc" data-v="${G.sku(x.p.id)}"></svg><span class="pr">${L(x.p.precio)}</span></div>`; });
    html += "</div>";
    $("#imprimir").innerHTML = html;
    try { await cargarScript("https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"); $$("#imprimir svg.bc").forEach((s) => window.JsBarcode(s, s.dataset.v, { format: "CODE128", height: 40, width: 1.6, fontSize: 12, margin: 0, displayValue: true })); }
    catch (e) { $$("#imprimir svg.bc").forEach((s) => s.outerHTML = `<span style="font:bold 11pt monospace">${s.dataset.v}</span>`); toast("Sin internet: la etiqueta sale sin código de barras.", true); }
    document.body.classList.add("imprimiendo"); setTimeout(() => window.print(), 80);
  }

  /* =================== VENTAS (historial, cambios, anular) =================== */
  function vVentas() {
    const hoy = new Date().toDateString(), mesAct = G.mesDe(new Date().toISOString()), q = norm(filtroVen.q);
    let vs = S.ventas.slice().sort((a, b) => b.num - a.num);
    if (filtroVen.rango === "hoy") vs = vs.filter((v) => new Date(v.fecha).toDateString() === hoy);
    if (filtroVen.rango === "mes") vs = vs.filter((v) => G.mesDe(v.fecha) === mesAct);
    if (q) vs = vs.filter((v) => String(v.num) === q.replace("#", "") || norm(v.cliente).includes(q) || norm(v.usuario).includes(q) || v.items.some((i) => norm(i.nombre).includes(q) || norm(i.codigo) === q));
    const deHoy = S.ventas.filter((v) => !v.anulada && new Date(v.fecha).toDateString() === hoy);
    const csHoy = S.cambios.filter((c) => new Date(c.fecha).toDateString() === hoy);
    $("#app").innerHTML = `<h1>Ventas</h1>${G.veTodasVentas(S.yo) ? "" : '<p class="muted" style="margin-top:-6px">Aquí aparecen solo sus ventas.</p>'}<div class="kpis"><div class="kpi"><span>Ventas de hoy</span><b>${deHoy.length}</b></div><div class="kpi"><span>Cobrado hoy</span><b>${L(deHoy.reduce((a, v) => a + v.total, 0) + csHoy.reduce((a, c) => a + c.monto, 0))}</b></div><div class="kpi"><span>Cambios hoy</span><b>${csHoy.length}</b></div></div>
      <div class="card"><div class="row"><div style="flex:2 1 240px"><label>Mostrar</label><div class="seg" id="vr"><button data-r="hoy">Hoy</button><button data-r="mes">Este mes</button><button data-r="todas">Todas</button></div></div>
      <div style="flex:3 1 240px"><label for="vq">Buscar</label><input id="vq" placeholder="# de recibo, cliente, vendedor o producto" value="${esc(filtroVen.q)}"></div></div><div class="sep"></div>
      ${vs.length ? `<div class="tbl"><table><thead><tr><th>#</th><th>Fecha</th><th class="hide-m">Productos</th><th class="n">Total</th><th></th></tr></thead><tbody>` +
      vs.slice(0, 300).map((v) => { const nc = S.cambios.filter((c) => c.venta_id === v.id).length; return `<tr style="${v.anulada ? "opacity:.55" : ""}"><td><b>${v.num}</b></td><td class="small">${fecha(v.fecha)}<br>${esc(v.metodo)} · ${esc(v.usuario)}${v.cliente ? "<br>👤 " + esc(v.cliente) : ""}</td>
        <td class="small hide-m">${v.items.map((i) => i.cant + "× " + esc(i.nombre) + " (" + esc(etiquetaVar(i)) + ")").join("<br>")}${nc ? `<br><span class="tag blue">${nc} cambio(s)</span>` : ""}</td>
        <td class="n"><b style="${v.anulada ? "text-decoration:line-through" : ""}">${L(v.total)}</b>${v.anulada ? '<br><span class="tag bad">Anulada</span>' : ""}</td>
        <td class="n"><button class="btn sm g" data-rec="${v.id}">Recibo</button>${v.anulada || !puede("cambios") ? "" : ` <button class="btn sm g" data-cam="${v.id}">Cambio</button>`}${puede("anular") && !v.anulada ? ` <button class="btn sm bad" data-anu="${v.id}">Anular</button>` : ""}</td></tr>`; }).join("") +
      "</tbody></table></div>" : '<div class="vacio">No hay ventas para mostrar.</div>'}</div>`;
    $$("#vr button").forEach((b) => { b.classList.toggle("on", b.dataset.r === filtroVen.rango); b.onclick = () => { filtroVen.rango = b.dataset.r; vVentas(); }; });
    $("#vq").onchange = function () { filtroVen.q = this.value; vVentas(); };
    $$("[data-rec]").forEach((b) => (b.onclick = () => verRecibo(+b.dataset.rec)));
    $$("[data-cam]").forEach((b) => (b.onclick = () => modalCambio(+b.dataset.cam)));
    $$("[data-anu]").forEach((b) => (b.onclick = () => {
      const v = S.ventas.find((x) => x.id === +b.dataset.anu); const m = prompt(`¿Anular la venta #${v.num} por ${L(v.total)}? Los productos regresan al inventario.\nEscriba el motivo:`, "");
      if (m === null) return; silencio(hacer(() => API.anular(v.id, m), "Venta anulada. Productos devueltos al inventario."));
    }));
  }
  function modalCambio(id) {
    const v = S.ventas.find((x) => x.id === id); if (!v) return;
    if (!miTurno()) return toast("Abra la caja (en Vender o Caja) antes de hacer cambios.", true);
    const vids = [...new Set(v.items.map((i) => i.vid))], lleva = [];
    abrirModal(`<h2>Cambio o devolución · Venta #${v.num}</h2><p class="small muted">${fecha(v.fecha)} · ${L(v.total)} · ${esc(v.metodo)}${v.cliente ? " · " + esc(v.cliente) : ""}</p>
      <h3>1. ¿Qué devuelve el cliente?</h3><div class="tbl"><table><tbody>` +
      vids.map((vid) => { const i = v.items.find((x) => x.vid === vid), q = G.devolvible(S, v, vid); return `<tr><td><b>${esc(i.nombre)}</b><br><span class="small muted">${esc(etiquetaVar(i))} · pagó ${L(G.pagadoUnidad(v, i.precio))} c/u · puede devolver ${q}</span></td>
        <td class="n" style="width:110px"><input type="number" min="0" max="${q}" value="0" data-dev="${vid}" ${q ? "" : "disabled"} aria-label="Cantidad a devolver"></td></tr>`; }).join("") +
      `</tbody></table></div><div class="sep"></div><h3>2. ¿Qué se lleva a cambio? <span class="muted small">(opcional)</span></h3>
      <div class="row" style="flex-wrap:nowrap"><div><input id="cq" placeholder="Buscar otra talla, color o producto" autocomplete="off"></div><button class="btn g auto" id="cscan" aria-label="Escanear">${ICON.cam}</button></div><div id="cres"></div><div id="clleva"></div>
      <div class="sep"></div><div class="card" style="background:#fafaf9" id="cdif"></div><div class="sep"></div>
      <div class="row"><div id="cmet"><label for="cm">Forma de pago o devolución</label><select id="cm">${G.METODOS.map((m) => `<option>${m}</option>`).join("")}</select></div><div><label for="cn">Nota</label><input id="cn" placeholder="Ej. le quedó pequeña"></div></div>
      <div class="sep"></div><div class="row"><button class="btn ok auto" id="cok">Confirmar</button><button class="btn g auto" data-cerrar>Cancelar</button></div>`, true);
    const usado = (vid) => (lleva.find((x) => x.vid === vid) || { cant: 0 }).cant;
    const devs = () => $$("[data-dev]").map((i) => ({ vid: +i.dataset.dev, cant: Math.max(0, Math.min(+i.max, Math.floor(+i.value) || 0)) })).filter((x) => x.cant > 0);
    const calc = () => {
      const d = devs().map((x) => ({ precio: v.items.find((i) => i.vid === x.vid).precio, cant: x.cant })), l = lleva.map((x) => ({ precio: prod(x.vid).precio, cant: x.cant }));
      const c = G.calcularCambio(v, d, l, cfg());
      $("#cdif").innerHTML = `<div class="tot"><span>Devuelve</span><span>${L(c.devuelto)}</span></div><div class="tot"><span>Se lleva</span><span>${L(c.llevado)}</span></div>
        <div class="tot big" id="cmonto"><span>${c.monto > 0 ? "El cliente paga" : c.monto < 0 ? "Se le devuelve" : "Sin diferencia"}</span><span>${L(Math.abs(c.monto))}</span></div>`;
      $("#cmet").style.visibility = c.monto ? "visible" : "hidden";
    };
    const pintarLleva = () => {
      $("#clleva").innerHTML = lleva.length ? '<div class="sep"></div>' + lleva.map((x) => { const p = prod(x.vid); return `<div class="tot"><span>${esc(p.nombre)} · ${esc(etiquetaVar(p))} · ${L(p.precio)}</span><span class="qty"><button data-lm="${p.id}">−</button><b style="min-width:26px;text-align:center">${x.cant}</b><button data-lp="${p.id}">+</button></span></div>`; }).join("") : "";
      $$("[data-lp]").forEach((b) => (b.onclick = () => addLleva(+b.dataset.lp)));
      $$("[data-lm]").forEach((b) => (b.onclick = () => { const x = lleva.find((k) => k.vid === +b.dataset.lm); x.cant--; if (!x.cant) lleva.splice(lleva.indexOf(x), 1); pintarLleva(); }));
      calc();
    };
    const addLleva = (vid) => { const p = prod(vid); if (!p) return; if (usado(p.id) + 1 > p.stock) return toast("No hay más de esa talla/color.", true); const x = lleva.find((k) => k.vid === p.id); if (x) x.cant++; else lleva.push({ vid: p.id, cant: 1 }); $("#cq").value = ""; $("#cres").innerHTML = ""; pintarLleva(); };
    $("#cq").oninput = function () { $("#cres").innerHTML = this.value.trim() ? listaResultados(buscar(this.value), usado, "data-ll") : ""; $$("[data-ll]").forEach((el) => (el.onclick = () => addLleva(+el.dataset.ll))); };
    $("#cq").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); const ex = exactos(this.value); if (ex.length === 1) addLleva(ex[0].id); } };
    $("#cscan").onclick = () => escanear((c) => { const ex = exactos(c); if (ex.length === 1) addLleva(ex[0].id); else { $("#cq").value = c; $("#cq").oninput.call($("#cq")); toast(ex.length ? "Ese código tiene varias tallas: elija una." : "No se encontró ese código.", !ex.length); } });
    $$("[data-dev]").forEach((i) => (i.oninput = calc));
    $("#cok").onclick = async () => {
      const b = $("#cok"); b.disabled = true;
      try {
        const r = await API.cambio({ venta_id: v.id, devuelve: devs(), lleva: lleva.map((x) => ({ vid: x.vid, cant: x.cant })), metodo: $("#cm").value, nota: $("#cn").value });
        cerrarModal(); await recargar(); render();
        toast(r.monto > 0 ? `Cambio listo. Cobre ${L(r.monto)}.` : r.monto < 0 ? `Listo. Devuelva ${L(-r.monto)} al cliente.` : "Cambio listo, sin diferencia.");
      } catch (e) { toast(e.message, true); b.disabled = false; }
    };
    calc();
  }

  /* =================== CAJA =================== */
  function vCaja() {
    const t = miTurno(), hist = S.turnos.filter((x) => x.cerrado).sort((a, b) => (a.cerrado < b.cerrado ? 1 : -1)).slice(0, 60);
    let arriba;
    if (t) {
      const e = G.esperadoTurno(S, t), otras = S.ventas.filter((x) => x.turno_id === t.id && !x.anulada && x.metodo !== "Efectivo").reduce((a, x) => a + x.total, 0);
      arriba = `<div class="card" style="max-width:640px"><h2>Caja abierta</h2><p class="muted small">Desde ${fecha(t.abierto)} · ${esc(t.usuario)}</p>
        <div class="tot"><span>Efectivo inicial</span><span>${L(t.fondo)}</span></div><div class="tot"><span>Ventas en efectivo</span><span>${L(e.ventas)}</span></div>
        ${e.cambios ? `<div class="tot"><span>Cambios en efectivo</span><span>${L(e.cambios)}</span></div>` : ""}<div class="tot big"><span>Debe haber</span><span id="esperado">${L(e.esperado)}</span></div>
        <p class="small muted">Tarjeta y transferencia de este turno: ${L(otras)} (no entran en el efectivo).</p>
        <form id="fce" class="row"><div><label for="cont">Efectivo contado (L)</label><input id="cont" name="contado" type="number" min="0" step="0.01" required inputmode="decimal"></div><div><label for="cnota">Nota</label><input id="cnota" name="nota" placeholder="Opcional"></div><button class="btn p auto" type="submit">Cerrar caja</button></form></div>`;
    } else {
      arriba = `<div class="card" style="max-width:520px"><h2>Caja cerrada</h2><form id="fab" class="row"><div><label for="fondo">Efectivo inicial (L)</label><input id="fondo" name="fondo" type="number" min="0" step="0.01" value="0" required inputmode="decimal"></div><button class="btn p auto" type="submit">Abrir caja</button></form></div>`;
    }
    $("#app").innerHTML = `<h1>Caja</h1>${arriba}<div class="sep"></div><div class="card"><h2>${puede("finanzas") || puede("cierre") ? "Cierres de caja del equipo" : "Mis cierres de caja"}</h2>${hist.length ? `<div class="tbl"><table><thead><tr><th>Cerró</th><th>Quién</th><th class="n">Debía haber</th><th class="n">Contó</th><th class="n">Diferencia</th></tr></thead><tbody>` +
      hist.map((x) => `<tr><td class="small">${fecha(x.cerrado)}</td><td>${esc(x.usuario)}${x.nota ? `<br><span class="small muted">${esc(x.nota)}</span>` : ""}</td><td class="n">${L(x.esperado)}</td><td class="n">${L(x.contado)}</td><td class="n">${difTag(x.diferencia)}</td></tr>`).join("") + "</tbody></table></div>" : '<div class="vacio">Todavía no hay cierres de caja.</div>'}</div>`;
    if ($("#fab")) $("#fab").onsubmit = (e) => { e.preventDefault(); silencio(hacer(() => API.abrirCaja(e.target.fondo.value), "Caja abierta.")); };
    if ($("#fce")) $("#fce").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      if (!confirm("¿Cerrar la caja con " + L(f.contado.value) + " contados?")) return;
      try {
        const r = await hacer(() => API.cerrarCaja(f.contado.value, f.nota.value), null);
        abrirModal(`<h2>Caja cerrada</h2><div class="tot"><span>Debía haber</span><span>${L(r.esperado)}</span></div><div class="tot"><span>Contó</span><span>${L(r.contado)}</span></div><div class="tot big"><span>${r.diferencia < 0 ? "Faltan" : r.diferencia > 0 ? "Sobran" : "Cuadra"}</span><span>${difTag(r.diferencia)}</span></div><div class="sep"></div><button class="btn p w" data-cerrar>Listo</button>`);
      } catch (x) {}
    };
  }
  const difTag = (d) => (Math.abs(d) < 0.005 ? '<span class="tag okk">Cuadra</span>' : d < 0 ? `<span class="tag bad">Falta ${L(-d)}</span>` : `<span class="tag low">Sobra ${L(d)}</span>`);

  /* =================== CLIENTES =================== */
  let filtroCli = "";
  function vClientes() {
    const q = norm(filtroCli), datos = S.clientes.map((c) => { const vs = S.ventas.filter((v) => v.cliente_id === c.id && !v.anulada); return { c, n: vs.length, total: vs.reduce((a, v) => a + v.total, 0), ultima: vs.reduce((a, v) => (v.fecha > a ? v.fecha : a), "") }; })
      .filter((x) => !q || norm(x.c.nombre).includes(q) || String(x.c.telefono).includes(q)).sort((a, b) => b.total - a.total);
    $("#app").innerHTML = `<h1>Clientes</h1><div class="card"><div class="row"><div style="flex:3 1 220px"><label for="clq">Buscar</label><input id="clq" placeholder="Nombre o teléfono" value="${esc(filtroCli)}"></div><button class="btn p auto" id="clnuevo">+ Nuevo cliente</button></div><div class="sep"></div>
      ${datos.length ? `<div class="tbl"><table><thead><tr><th>Cliente</th><th class="n">Compras</th><th class="n">Total</th><th class="n hide-m">Última</th><th></th></tr></thead><tbody>` +
      datos.map((x) => `<tr><td><b>${esc(x.c.nombre)}</b><br><span class="small muted">${esc(x.c.telefono || "sin teléfono")}</span></td><td class="n">${x.n}</td><td class="n">${L(x.total)}</td><td class="n small hide-m">${x.ultima ? fecha(x.ultima).split(" ")[0] : "—"}</td>
        <td class="n"><button class="btn sm g" data-cl="${x.c.id}">Ver</button>${x.c.telefono ? ` <a class="btn sm wa" href="${waLink(x.c.telefono, "Hola " + x.c.nombre + ", le saludamos de " + cfg().negocio + ".")}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICON.wa}</a>` : ""}</td></tr>`).join("") +
      "</tbody></table></div>" : '<div class="vacio">Todavía no hay clientes. Se agregan aquí o al vender.</div>'}</div>`;
    $("#clq").oninput = function () { filtroCli = this.value; const pos = this.selectionStart; vClientes(); const i = $("#clq"); i.focus(); i.setSelectionRange(pos, pos); };
    $("#clnuevo").onclick = () => editarCliente(null);
    $$("[data-cl]").forEach((b) => (b.onclick = () => editarCliente(+b.dataset.cl)));
  }
  function editarCliente(id, alGuardar) {
    const c = id ? S.clientes.find((x) => x.id === id) : { nombre: "", telefono: "", nota: "" };
    const vs = id ? S.ventas.filter((v) => v.cliente_id === id).sort((a, b) => b.num - a.num) : [];
    abrirModal(`<h2>${id ? esc(c.nombre) : "Nuevo cliente"}</h2><form id="fcl"><div class="row"><div><label>Nombre *</label><input name="nombre" required value="${esc(c.nombre)}"></div><div><label>WhatsApp / teléfono</label><input name="telefono" inputmode="tel" value="${esc(c.telefono)}" placeholder="9999-9999"></div></div><div class="sep"></div>
      <label>Nota</label><input name="nota" value="${esc(c.nota || "")}" placeholder="Ej. talla M, le gusta el azul"><div class="sep"></div><div class="row"><button class="btn p auto" type="submit">Guardar</button><button class="btn g auto" type="button" data-cerrar>Cerrar</button></div></form>
      ${id ? `<div class="sep"></div><h3>Compras (${vs.filter((v) => !v.anulada).length})</h3>${vs.length ? '<div class="tbl"><table><tbody>' + vs.map((v) => `<tr style="${v.anulada ? "opacity:.5" : ""}"><td class="small">#${v.num} · ${fecha(v.fecha)}<br>${v.items.map((i) => i.cant + "× " + esc(i.nombre) + " (" + esc(etiquetaVar(i)) + ")").join(", ")}</td><td class="n">${L(v.total)}</td></tr>`).join("") + "</tbody></table></div>" : '<p class="muted">Sin compras todavía.</p>'}` : ""}`);
    $("#fcl").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      try { const nid = await API.guardarCliente({ id, nombre: f.nombre.value, telefono: f.telefono.value, nota: f.nota.value }); cerrarModal(); await recargar(); if (alGuardar) alGuardar(nid); else render(); toast("Cliente guardado."); }
      catch (er) { toast(er.message, true); }
    };
  }

  /* =================== GRÁFICOS (SVG propios) =================== */
  const fmtK = (n) => (Math.abs(n) >= 1000 ? "L " + r2(n / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 }) + "k" : "L " + Math.round(n));
  function escala(max) { if (max <= 0) return [0, 1]; const p = Math.pow(10, Math.floor(Math.log10(max))), m = [1, 2, 2.5, 5, 10].find((k) => k * p * 4 >= max) * p; return [m, Math.ceil(max / m)]; }
  function tablaDatos(cols, filas) { return `<details class="tabla"><summary>Ver como tabla</summary><table><thead><tr>${cols.map((c, i) => `<th class="${i ? "n" : ""}">${c}</th>`).join("")}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((x, i) => `<td class="${i ? "n" : ""}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`; }
  function barraPath(x, y, w, h) { const r = Math.min(4, w / 2, h); if (h <= 0) return ""; return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; }
  /* columnas: series = [{nombre,color,valores[]}], etiquetas[] */
  function columnas(etiquetas, series, opt) {
    opt = opt || {}; const chico = innerWidth < 600, W = chico ? 360 : 640, H = chico ? 200 : 230, ml = chico ? 44 : 52, mb = 26, mt = 10, n = etiquetas.length, k = series.length;
    const max = Math.max(1, ...series.flatMap((s) => s.valores)), [paso, nt] = escala(max), top = paso * nt, ph = H - mb - mt, pw = W - ml - 6;
    const gw = pw / n, bw = Math.max(2, Math.min(28, (gw - 4) / k - 2));
    let g = "";
    for (let i = 0; i <= nt; i++) { const y = mt + ph - (ph * i) / nt; g += `<line x1="${ml}" x2="${W - 6}" y1="${y}" y2="${y}" stroke="var(--grid)"/><text x="${ml - 6}" y="${y + 4}" text-anchor="end">${fmtK(paso * i)}</text>`; }
    const cada = Math.ceil(n / (chico ? 6 : opt.maxEtiquetas || 12));
    etiquetas.forEach((et, i) => {
      const cx = ml + gw * i + gw / 2;
      if (i % cada === 0 || i === n - 1) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(et)}</text>`;
      series.forEach((s, j) => { const v = s.valores[i], h = (ph * Math.max(0, v)) / top, x = cx - (k * (bw + 2)) / 2 + j * (bw + 2) + 1; g += `<path d="${barraPath(x, mt + ph - h, bw, h)}" fill="${s.color}"/>`; });
      const tip = series.map((s) => `${s.nombre}: ${L(s.valores[i])}`).join(" · ");
      g += `<rect x="${ml + gw * i}" y="${mt}" width="${gw}" height="${ph}" fill="transparent" data-tip="${esc((opt.prefijo || "") + et + " — " + tip)}"/>`;
    });
    g += `<line x1="${ml}" x2="${W - 6}" y1="${mt + ph}" y2="${mt + ph}" stroke="#cfcac1"/>`;
    const ley = k > 1 ? `<div class="leyenda">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join("")}</div>` : "";
    return `${ley}<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.titulo || "")}">${g}</svg><div class="tip"></div></div>` +
      tablaDatos([opt.col || ""].concat(series.map((s) => s.nombre)), etiquetas.map((e, i) => [esc(e)].concat(series.map((s) => L(s.valores[i])))));
  }
  /* barras horizontales: datos = [{nombre, valor, texto}] */
  function barrasH(datos, opt) {
    opt = opt || {}; if (!datos.length) return '<p class="muted">Sin datos este mes.</p>';
    const chico = innerWidth < 600, W = chico ? 360 : 640, fila = 30, ml = chico ? 118 : 170, mr = chico ? 78 : 96, H = datos.length * fila + 4, max = Math.max(1, ...datos.map((d) => d.valor)), pw = W - ml - mr;
    let g = "";
    datos.forEach((d, i) => {
      const y = i * fila + 4, w = (pw * Math.max(0, d.valor)) / max, lim = chico ? 16 : 24, nom = d.nombre.length > lim ? d.nombre.slice(0, lim - 1) + "…" : d.nombre;
      g += `<text x="${ml - 8}" y="${y + 17}" text-anchor="end" class="lbl">${esc(nom)}</text>`;
      if (w > 0) g += `<path d="M${ml},${y + 4}H${ml + w - Math.min(4, w)}Q${ml + w},${y + 4} ${ml + w},${y + 4 + Math.min(4, w)}V${y + 22 - Math.min(4, w)}Q${ml + w},${y + 22} ${ml + w - Math.min(4, w)},${y + 22}H${ml}Z" fill="var(--s1)"/>`;
      g += `<text x="${ml + w + 6}" y="${y + 17}">${esc(d.texto)}</text><rect x="0" y="${y}" width="${W}" height="${fila}" fill="transparent" data-tip="${esc(d.nombre + ": " + d.texto)}"/>`;
    });
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.titulo || "")}">${g}</svg><div class="tip"></div></div>`;
  }
  document.addEventListener("pointermove", (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]"), ch = e.target.closest && e.target.closest(".chart");
    $$(".chart .tip.on").forEach((x) => { if (!ch || x.parentNode !== ch || !t) x.classList.remove("on"); });
    if (!t || !ch) return; const tip = $(".tip", ch), r = ch.getBoundingClientRect();
    tip.textContent = t.dataset.tip; tip.style.left = Math.min(Math.max(e.clientX - r.left, 80), r.width - 80) + "px"; tip.style.top = e.clientY - r.top + "px"; tip.classList.add("on");
  });

  /* =================== FINANZAS =================== */
  function mesesConDatos() { const m = new Set([G.mesDe(new Date().toISOString())]); S.ventas.forEach((v) => m.add(G.mesDe(v.fecha))); S.entradas.forEach((e) => m.add(G.mesDe(e.fecha))); return [...m].sort().reverse(); }
  let txtDelta = "vs mes anterior";
  function delta(a, b) { if (!b) return ""; const p = Math.round(((a - b) / Math.abs(b)) * 100); return `<i class="${p >= 0 ? "up" : "down"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}% ${txtDelta}</i>`; }
  function vFinanzas() {
    const ms = mesesConDatos(); if (!mesFin || !ms.includes(mesFin)) mesFin = ms[0];
    const hoy = new Date(), enCurso = mesFin === G.mesDe(hoy.toISOString()), r = G.resumenMes(S, mesFin), ant = G.resumenMes(S, G.mesMas(mesFin, -1), enCurso ? hoy.getDate() : 0), dias = G.diasDelMes(mesFin);
    txtDelta = enCurso ? "vs mismos días del mes anterior" : "vs mes anterior";
    const ultimos = Array.from({ length: 6 }, (_, i) => G.mesMas(mesFin, i - 5)).map((m) => ({ m, r: G.resumenMes(S, m) }));
    const empl = Object.entries(r.empleados).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ nombre: n, valor: v, texto: L(v) }));
    const met = Object.entries(r.metodos).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ nombre: n, valor: v, texto: L(v) }));
    $("#app").innerHTML = `<h1>Finanzas</h1><div class="row" style="max-width:360px;margin-bottom:14px"><div><label for="fm">Mes</label><select id="fm">${ms.map((m) => `<option value="${m}" ${m === mesFin ? "selected" : ""}>${G.mesNombre(m)}</option>`).join("")}</select></div></div>
      <div class="kpis"><div class="kpi"><span>Total cobrado</span><b id="f_total">${L(r.total)}</b>${delta(r.total, ant.total)}</div>
      <div class="kpi"><span>Ganancia aprox.</span><b>${r.costoVendido ? L(r.ganancia) : "—"}</b>${r.costoVendido ? delta(r.ganancia, ant.ganancia) : `<i class="muted">${puede("costos") ? "ponga costos en Entradas" : "sin permiso para ver costos"}</i>`}</div>
      <div class="kpi"><span>Ventas</span><b>${r.ventas}</b>${delta(r.ventas, ant.ventas)}</div><div class="kpi"><span>Venta promedio</span><b>${L(r.ticket)}</b>${delta(r.ticket, ant.ticket)}</div>
      <div class="kpi"><span>Caja (faltante/sobrante)</span><b>${Math.abs(r.caja.diferencia) < 0.005 ? '<span class="up">Cuadra</span>' : `<span class="${r.caja.diferencia < 0 ? "down" : ""}">${L(r.caja.diferencia)}</span>`}</b><i class="muted">${r.caja.turnos} cierre(s)</i></div></div>
      <div class="grid2e"><section class="card"><h2>Ventas por día · ${G.mesNombre(mesFin)}</h2>${columnas(Array.from({ length: dias }, (_, i) => String(i + 1)), [{ nombre: "Cobrado", color: "var(--s1)", valores: Array.from({ length: dias }, (_, i) => r.dias[i + 1] || 0) }], { titulo: "Ventas por día", col: "Día", prefijo: "Día ", maxEtiquetas: 10 })}</section>
      <section class="card"><h2>Últimos 6 meses</h2>${columnas(ultimos.map((x) => G.mesCorto(x.m)), [{ nombre: "Cobrado", color: "var(--s1)", valores: ultimos.map((x) => x.r.total) }, { nombre: "Ganancia aprox.", color: "var(--s2)", valores: ultimos.map((x) => Math.max(0, x.r.costoVendido ? x.r.ganancia : 0)) }], { titulo: "Cobrado y ganancia por mes", col: "Mes" })}</section>
      <section class="card"><h2>Más vendidos (unidades)</h2>${barrasH(r.top.slice(0, 6).map((t) => ({ nombre: t.nombre + " " + t.variante.replace("Talla ", ""), valor: t.unidades, texto: t.unidades + " u · " + fmtK(t.monto) })), { titulo: "Más vendidos" })}</section>
      <section class="card"><h2>Por vendedor</h2>${barrasH(empl, { titulo: "Ventas por vendedor" })}<div class="sep"></div><h2>Por forma de pago</h2>${barrasH(met, { titulo: "Ventas por forma de pago" })}</section></div>`;
    $("#fm").onchange = function () { mesFin = this.value; vFinanzas(); };
  }

  /* =================== CIERRE DE MES =================== */
  function vCierre() {
    const ms = mesesConDatos(); if (!mesCierre || !ms.includes(mesCierre)) mesCierre = ms[0];
    const guardado = S.cierres.find((c) => c.mes === mesCierre), r = cierreGuardado || (guardado ? guardado.resumen : G.resumenMes(S, mesCierre));
    $("#app").innerHTML = `<h1>Cierre de mes</h1><div class="card"><div class="row"><div><label for="ms">Mes</label><select id="ms">${ms.map((m) => `<option value="${m}" ${m === mesCierre ? "selected" : ""}>${G.mesNombre(m)}${S.cierres.some((c) => c.mes === m) ? " ✓ cerrado" : ""}</option>`).join("")}</select></div>
      <div style="flex:3 1 320px"><div class="row" style="gap:8px">${!esD() ? "" : guardado ? '<button class="btn g" id="rehacer">Rehacer cierre</button>' : `<button class="btn p" id="hacer">Hacer cierre de ${G.mesNombre(mesCierre)}</button>`}<button class="btn g" id="csv">Descargar Excel (CSV)</button><button class="btn g" id="imp">Imprimir</button></div></div></div>
      ${guardado ? `<p class="small" style="margin:10px 0 0;color:var(--ok)">✓ Cierre guardado el ${fecha(guardado.fecha)} por ${esc(guardado.usuario)} — el inventario final es el de ese momento.</p>` : '<p class="small muted" style="margin:10px 0 0">Vista previa. Al hacer el cierre se guarda una copia fija de este resumen y del inventario de hoy.</p>'}</div>
      <div class="sep"></div><div class="card" id="hojaCierre">${hojaCierre(r)}</div>
      ${S.cierres.length ? `<div class="sep"></div><div class="card"><h2>Cierres anteriores</h2><table><tbody>${S.cierres.slice().sort((a, b) => b.mes.localeCompare(a.mes)).map((c) => `<tr><td><b>${G.mesNombre(c.mes)}</b><br><span class="small muted">cerrado ${fecha(c.fecha)}</span></td><td class="n">${c.resumen.ventas} ventas<br><b>${L(c.resumen.total)}</b></td><td class="n"><button class="btn sm g" data-vc="${c.mes}">Ver</button></td></tr>`).join("")}</tbody></table></div>` : ""}`;
    $("#ms").onchange = function () { mesCierre = this.value; vCierre(); };
    $$("[data-vc]").forEach((b) => (b.onclick = () => { mesCierre = b.dataset.vc; vCierre(); scrollTo(0, 0); }));
    const hacerlo = (txt) => { if (!confirm(txt)) return; silencio(hacer(() => API.hacerCierre(mesCierre, G.resumenMes(S, mesCierre)), "Cierre de " + G.mesNombre(mesCierre) + " guardado.")); };
    if ($("#hacer")) $("#hacer").onclick = () => hacerlo(`¿Hacer el cierre de ${G.mesNombre(mesCierre)}? Se guardará el resumen y el inventario de hoy.`);
    if ($("#rehacer")) $("#rehacer").onclick = () => hacerlo(`¿Rehacer el cierre de ${G.mesNombre(mesCierre)}? Se reemplaza el guardado con los datos de hoy.`);
    $("#csv").onclick = () => { descargar(`cierre-${r.mes}.csv`, "﻿" + G.csvCierre(r, cfg().negocio), "text/csv;charset=utf-8"); toast("Archivo descargado: cierre-" + r.mes + ".csv"); };
    $("#imp").onclick = () => imprimir(`<div style="font-family:system-ui,Arial;font-size:12px">${hojaCierre(r)}</div>`);
  }
  function hojaCierre(r) {
    return `<h2>${esc(cfg().negocio)} — Cierre de ${G.mesNombre(r.mes)}</h2>
      <div class="kpis"><div class="kpi"><span>Ventas</span><b id="k_ventas">${r.ventas}</b></div><div class="kpi"><span>Unidades vendidas</span><b id="k_unid">${r.unidades}</b></div><div class="kpi"><span>Total cobrado</span><b id="k_total">${L(r.total)}</b></div>
      <div class="kpi"><span>ISV del mes</span><b>${L(r.isv)}</b></div><div class="kpi"><span>Descuentos dados</span><b>${L(r.descuentos)}</b></div><div class="kpi"><span>Ganancia aprox.</span><b>${r.costoVendido ? L(r.ganancia) : "—"}</b>${r.costoVendido && !r.costoCompleto ? '<i class="muted">algunos sin costo</i>' : ""}</div>
      <div class="kpi"><span>Cambios / devoluciones</span><b>${r.cambios}</b><i class="muted">${L(r.cambiosMonto)}</i></div><div class="kpi"><span>Caja</span><b>${difTag(r.caja.diferencia)}</b><i class="muted">${r.caja.turnos} cierre(s)</i></div></div>
      <div class="grid2e"><div><h3>Más vendidos</h3>${r.top.length ? `<div class="tbl"><table><thead><tr><th>Producto</th><th class="n">Unid.</th><th class="n">Monto</th></tr></thead><tbody>${r.top.slice(0, 10).map((t) => `<tr><td><b>${esc(t.nombre)}</b><br><span class="small muted">${esc(t.codigo)} · ${esc(t.variante)}</span></td><td class="n">${t.unidades}</td><td class="n">${L(t.monto)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Sin ventas este mes.</p>'}
      <h3 style="margin-top:14px">Por forma de pago</h3>${Object.keys(r.metodos).length ? "<table>" + Object.entries(r.metodos).map(([m, v]) => `<tr><td>${esc(m)}</td><td class="n">${L(v)}</td></tr>`).join("") + "</table>" : '<p class="muted">—</p>'}
      <h3 style="margin-top:14px">Por vendedor</h3>${Object.keys(r.empleados).length ? "<table>" + Object.entries(r.empleados).map(([m, v]) => `<tr><td>${esc(m)}</td><td class="n">${L(v)}</td></tr>`).join("") + "</table>" : '<p class="muted">—</p>'}</div>
      <div><h3>Entradas del mes</h3><p><b>${r.entradasUnidades}</b> unidades${r.entradasCosto ? " · costo " + L(r.entradasCosto) : ""}${r.ajustes ? " · ajustes de conteo: " + r.ajustes : ""}</p>${r.entradas.length ? `<div class="tbl" style="max-height:300px;overflow:auto"><table><tbody>${r.entradas.map((e) => `<tr><td class="small">${fecha(e.fecha).split(" ")[0]}</td><td class="small">${esc(e.nombre)} (${esc(e.variante)})</td><td class="n">+${e.cantidad}</td></tr>`).join("")}</tbody></table></div>` : ""}</div></div>
      <h3 style="margin-top:14px">Inventario final</h3><p class="small muted">${r.inventario.reduce((a, p) => a + p.stock, 0)} unidades · valor a precio de venta ${L(r.inventario.reduce((a, p) => a + p.stock * p.precio, 0))}</p>
      <div class="tbl"><table><thead><tr><th>Código</th><th>Producto</th><th>Talla</th><th>Color</th><th class="n">Existencia</th><th class="n">Precio</th></tr></thead><tbody>${r.inventario.map((p) => `<tr><td>${esc(p.codigo)}</td><td>${esc(p.nombre)}</td><td>${esc(p.talla || "—")}</td><td>${esc(p.color || "—")}</td><td class="n">${p.stock}</td><td class="n">${L(p.precio)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  /* =================== EQUIPO =================== */
  function vEquipo() {
    const eq = S.equipo.slice().sort((a, b) => (a.rol === "duena" ? -1 : 1) - (b.rol === "duena" ? -1 : 1) || a.nombre.localeCompare(b.nombre));
    const bits = S.bitacora.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).filter((b) => !filtroBit || b.usuario === filtroBit).slice(0, 200);
    const nombres = [...new Set(S.bitacora.map((b) => b.usuario))].sort();
    $("#app").innerHTML = `<h1>Equipo</h1><div class="grid2"><section class="card"><h2>Personas con acceso</h2><div class="tbl"><table><tbody>` +
      eq.map((u) => `<tr style="${u.activo ? "" : "opacity:.55"}"><td><b>${esc(u.nombre)}</b><br><span class="small muted">Usuario: ${esc(u.usuario)}${u.rol === "duena" ? " · ve todo" : " · " + resumenPermisos(u)}</span></td><td>${u.rol === "duena" ? '<span class="tag blue">Dueña</span>' : u.activo ? '<span class="tag okk">Activo</span>' : '<span class="tag bad">De baja</span>'}</td>
        <td class="n acc">${u.rol === "duena" ? "" : `<button class="btn sm g" data-perm="${u.id}">Permisos</button> <button class="btn sm g" data-pw="${u.id}">Contraseña</button> ${u.activo ? `<button class="btn sm bad" data-baja="${u.id}">Quitar</button>` : `<button class="btn sm ok" data-alta="${u.id}">Reactivar</button>`}`}</td></tr>`).join("") +
      `</tbody></table></div><p class="small muted">Al quitar a alguien ya no puede entrar, pero sus ventas quedan en el historial.</p></section>
      <section class="card"><h2>Agregar empleado</h2><form id="femp" autocomplete="off"><label for="en">Nombre</label><input id="en" name="nombre" required placeholder="Ej. Ana Martínez"><div class="sep"></div>
      <label for="eu">Usuario para entrar</label><input id="eu" name="usuario" required placeholder="Ej. ana" autocapitalize="none" minlength="3" maxlength="30"><div class="hint">Sin espacios ni tildes.${API.modo === "demo" ? "" : " Debe ser único: si ya existe, agregue el nombre de la tienda (ej. ana.boutique)."}</div><div class="sep"></div>
      <label>Contraseña (mínimo 8)</label>${ojo("clave", "", 'required minlength="8" autocomplete="new-password"')}<div class="sep"></div>
      <button class="btn p w" type="submit">Agregar empleado</button></form><p class="small muted">Un empleado nuevo puede vender, registrar entradas, hacer cambios y cerrar su caja; no ve costos ni ganancias. Después usted elige qué ve cada uno con el botón <b>Permisos</b>. Equipo y Ajustes son solo suyos.</p></section></div>
      <div class="sep"></div><div class="card"><div class="row"><div><h2 style="margin:0">Registro de actividad</h2><p class="small muted" style="margin:4px 0 0">Quién hizo qué y cuándo.</p></div><div class="auto" style="min-width:200px"><select id="bf"><option value="">Todas las personas</option>${nombres.map((n) => `<option ${n === filtroBit ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div></div><div class="sep"></div>
      ${bits.length ? `<div class="tbl"><table><thead><tr><th>Fecha</th><th>Quién</th><th>Qué hizo</th></tr></thead><tbody>${bits.map((b) => `<tr><td class="small" style="white-space:nowrap">${fecha(b.fecha)}</td><td>${esc(b.usuario)}</td><td><b>${esc(b.accion)}</b>${b.detalle ? `<br><span class="small muted">${esc(b.detalle)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` : '<div class="vacio">Sin actividad.</div>'}</div>`;
    $("#bf").onchange = function () { filtroBit = this.value; vEquipo(); };
    $("#femp").onsubmit = (e) => { e.preventDefault(); const f = e.target; silencio(hacer(() => API.crearEmpleado({ nombre: f.nombre.value, usuario: f.usuario.value, clave: f.clave.value }), `Empleado agregado. Entra con el usuario "${f.usuario.value.trim().toLowerCase()}".`)); };
    $$("[data-pw]").forEach((b) => (b.onclick = () => {
      const u = S.equipo.find((x) => x.id === b.dataset.pw);
      abrirModal(`<h2>Nueva contraseña para ${esc(u.nombre)}</h2><form id="fpw"><label>Contraseña nueva (mínimo 8)</label>${ojo("clave", "", 'required minlength="8" autocomplete="new-password"')}<div class="sep"></div><div class="row"><button class="btn p auto" type="submit">Guardar</button><button class="btn g auto" type="button" data-cerrar>Cancelar</button></div></form>`);
      $("#fpw").onsubmit = (e) => { e.preventDefault(); const c = e.target.clave.value; cerrarModal(); silencio(hacer(() => API.claveEmpleado(u.id, c), "Contraseña cambiada. Désela a " + u.nombre + ".")); };
    }));
    $$("[data-perm]").forEach((b) => (b.onclick = () => modalPermisos(S.equipo.find((x) => x.id === b.dataset.perm))));
    $$("[data-baja]").forEach((b) => (b.onclick = () => { const u = S.equipo.find((x) => x.id === b.dataset.baja); if (confirm(`¿Quitar a ${u.nombre}? Ya no podrá entrar al sistema.`)) silencio(hacer(() => API.activoEmpleado(u.id, false), u.nombre + " ya no tiene acceso.")); }));
    $$("[data-alta]").forEach((b) => (b.onclick = () => { const u = S.equipo.find((x) => x.id === b.dataset.alta); silencio(hacer(() => API.activoEmpleado(u.id, true), u.nombre + " puede entrar de nuevo.")); }));
  }

  function resumenPermisos(u) {
    const p = G.permisosDe(u), ve = G.PERMISOS.filter((k) => k[2] === "Pantallas que ve" && p[k[0]]).map((k) => TABS.find((t) => t[2] === k[0])[1]);
    return ve.length ? "ve " + ve.join(", ") : "sin acceso";
  }
  const PRESETS = {
    "Solo vender": { vender: true, inventario: true, clientes: true, descuentos: false, etiquetas: false, entradas: false, ventas: false, todasVentas: false, cambios: false },
    "Vendedora": G.permisosBase(),
    "Encargada": Object.assign(G.permisosBase(), { finanzas: true, cierre: true, corregir: true, anular: true, costos: true })
  };
  function modalPermisos(u) {
    let p = G.permisosDe(u);
    const grupos = [...new Set(G.PERMISOS.map((k) => k[2]))];
    const pintar = () => {
      $("#permLista").innerHTML = grupos.map((g) => `<h3 style="margin:12px 0 4px">${g}</h3>` + G.PERMISOS.filter((k) => k[2] === g).map((k) =>
        `<label class="chk"><input type="checkbox" data-pk="${k[0]}" ${p[k[0]] ? "checked" : ""}><span>${k[1]}</span></label>` +
        (k[0] === "descuentos" ? `<div class="row" id="dmx" style="margin:2px 0 6px 30px;${p.descuentos ? "" : "display:none"}"><div style="max-width:220px"><label for="pdm">Descuento máximo (%)</label><input id="pdm" type="number" min="0" max="100" step="1" value="${p.descMax}"></div></div>` : "")).join("")).join("");
      $$("[data-pk]").forEach((c) => (c.onchange = () => { p[c.dataset.pk] = c.checked; if (c.dataset.pk === "descuentos") $("#dmx").style.display = c.checked ? "" : "none"; }));
      $("#pdm").onchange = function () { p.descMax = Math.max(0, Math.min(100, +this.value || 0)); };
    };
    abrirModal(`<h2>Qué puede ver y hacer ${esc(u.nombre)}</h2><p class="small muted" style="margin-top:-4px">Los cambios se aplican la próxima vez que ${esc(u.nombre)} abra o actualice el sistema. Equipo y Ajustes siempre son solo de la dueña.</p>
      <div class="row" style="gap:6px">${Object.keys(PRESETS).map((n) => `<button type="button" class="btn sm g auto" data-pre="${n}">${n}</button>`).join("")}</div>
      <div id="permLista"></div><div class="sep"></div><div class="row"><button class="btn p auto" id="permOk">Guardar permisos</button><button class="btn g auto" data-cerrar>Cancelar</button></div>`, true);
    $$("[data-pre]").forEach((b) => (b.onclick = () => { p = G.permisosDe({ permisos: Object.assign(G.permisosBase(), PRESETS[b.dataset.pre]) }); pintar(); }));
    pintar();
    $("#permOk").onclick = () => { const x = Object.assign({}, p); cerrarModal(); silencio(hacer(() => API.guardarPermisos(u.id, x), "Permisos de " + u.nombre + " guardados.")); };
  }

  /* =================== AJUSTES =================== */
  function vAjustes() {
    const c = cfg();
    $("#app").innerHTML = `<h1>Ajustes</h1><div class="grid2"><section class="card"><h2>Datos del negocio (salen en el recibo)</h2><form id="fa">
      <label>Nombre del negocio</label><input name="negocio" value="${esc(c.negocio)}"><div class="sep"></div><div class="row"><div><label>RTN</label><input name="rtn" value="${esc(c.rtn)}" placeholder="Opcional"></div><div><label>Teléfono</label><input name="telefono" value="${esc(c.telefono)}"></div></div><div class="sep"></div>
      <label>Dirección</label><input name="direccion" value="${esc(c.direccion)}"><div class="sep"></div><label>Mensaje al pie del recibo</label><input name="pie" value="${esc(c.pie)}"><div class="sep"></div>
      <h2>Impuesto (ISV)</h2><label for="isvm">¿Cómo se cobra el ISV?</label><select id="isvm" name="isvModo"><option value="incluido" ${c.isvModo === "incluido" ? "selected" : ""}>Los precios ya incluyen el ISV (se muestra desglosado)</option><option value="agregar" ${c.isvModo === "agregar" ? "selected" : ""}>Sumar el ISV al total</option><option value="no" ${c.isvModo === "no" ? "selected" : ""}>No cobrar ISV</option></select><div class="sep"></div>
      <div class="row"><div><label>Porcentaje ISV</label><input name="isvPct" type="number" min="0" max="100" step="0.5" value="${c.isvPct}"></div><div><label>Alerta de poco stock (unidades)</label><input name="stockMin" type="number" min="0" step="1" value="${c.stockMin}"></div></div><div class="sep"></div>
      <button class="btn p" type="submit">Guardar ajustes</button></form></section>
      <section class="card"><h2>Mi contraseña</h2><form id="fmc"><label>Contraseña actual</label>${ojo("actual", "", 'required autocomplete="current-password"')}<div class="sep"></div><label>Contraseña nueva (mínimo 8)</label>${ojo("nueva", "", 'required minlength="8" autocomplete="new-password"')}<div class="sep"></div><button class="btn g" type="submit">Cambiar contraseña</button></form>
      <div class="sep"></div><h2>Respaldo</h2><p class="small muted">${API.modo === "demo" ? "En modo demostración los datos están solo en este navegador. Descargue un respaldo seguido." : "Los datos están guardados en línea. Puede descargar una copia cuando quiera."}</p>
      <div class="row"><button class="btn g auto" id="resp">Descargar respaldo</button>${API.modo === "demo" ? '<label class="btn g auto" style="margin:0">Cargar respaldo<input type="file" id="carg" accept=".json" hidden></label>' : ""}</div>
      ${API.modo === "demo" ? '<div class="sep"></div><h2>Demostración</h2><p class="small muted">Carga 6 meses de productos, ventas, cambios de caja y clientes de ejemplo.</p><div class="row"><button class="btn g auto" id="demo">Cargar datos de ejemplo</button><button class="btn bad auto" id="borrar">Borrar todo</button></div>' : ""}</section></div>`;
    $("#fa").onsubmit = (e) => { e.preventDefault(); const f = e.target, n = {}; ["negocio", "rtn", "telefono", "direccion", "pie", "isvModo", "isvPct", "stockMin"].forEach((k) => (n[k] = f[k].value.trim())); n.whatsapp = c.whatsapp || ""; silencio(hacer(() => API.guardarConfig(n), "Ajustes guardados.")); };
    $("#fmc").onsubmit = (e) => { e.preventDefault(); const f = e.target; silencio(hacer(() => API.miClave(f.actual.value, f.nueva.value), "Contraseña cambiada.")); };
    $("#resp").onclick = () => { const datos = API.modo === "demo" ? API.respaldo() : S; descargar("respaldo-inventario-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(datos, null, 1), "application/json"); toast("Respaldo descargado."); };
    if ($("#carg")) $("#carg").onchange = function () { const fl = this.files[0]; if (!fl) return; const rd = new FileReader(); rd.onload = () => { let x; try { x = JSON.parse(rd.result); } catch (er) { return toast("Ese archivo no es un respaldo válido.", true); } if (confirm("¿Reemplazar los datos actuales con este respaldo?")) silencio(hacer(() => API.restaurar(x), "Respaldo cargado.")); }; rd.readAsText(fl); };
    if ($("#demo")) $("#demo").onclick = () => { if (!confirm("Esto reemplaza los datos actuales por datos de ejemplo. ¿Seguir?")) return; silencio(hacer(() => API.cargarEjemplo(), "Datos de ejemplo cargados.").then(() => ir("finanzas"))); };
    if ($("#borrar")) $("#borrar").onclick = () => { if (confirm("¿Borrar TODOS los productos, ventas y cierres? No se puede deshacer.") && confirm("Confirme otra vez: se borra todo.")) silencio(hacer(() => API.borrarTodo(), "Todo borrado.")); };
  }

  /* refrescar al volver a la pestaña (en línea, para ver lo que hicieron otros) */
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || !S || API.modo === "demo" || $("#modal").classList.contains("on")) return;
    const a = document.activeElement; if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
    try { await recargar(); render(); } catch (e) {}
  });

  window.APP = { estado: () => S, api: API, recargar };
  arrancar();
})();
