/* Conexión en línea (Supabase). Mismas funciones que js/local.js.
   Las reglas (stock, permisos, totales) se cumplen en la base de datos: ver supabase/instalar.sql. */
(function () {
  "use strict";
  var C = window.CONFIG || {}, sb = null, G = window.LOG, perfilCache = null;
  if (!C.supabaseUrl) { window.API_NUBE = null; return; }

  function cliente() {
    if (sb) return Promise.resolve(sb);
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js";
      s.onload = function () { sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } }); ok(sb); };
      s.onerror = function () { no(new Error("No hay internet. Revise la conexión.")); };
      document.head.appendChild(s);
    });
  }
  function msg(e) {
    var m = (e && (e.message || e.error_description || e.msg)) || String(e);
    if (/Invalid login credentials/i.test(m)) return "Usuario o contraseña incorrectos.";
    if (/Failed to fetch|NetworkError|network/i.test(m)) return "No hay internet. Revise la conexión.";
    if (/JWT|session/i.test(m) && !/[áéíóú]/.test(m)) return "Su sesión terminó. Vuelva a entrar.";
    if (/already registered/i.test(m)) return "Ese correo ya tiene cuenta.";
    if (/Password should be/i.test(m)) return "La contraseña debe tener al menos 8 caracteres.";
    return m;
  }
  function chk(r) { if (r.error) throw new Error(msg(r.error)); return r.data; }
  function rpc(nombre, args) { return cliente().then(function (c) { return c.rpc(nombre, args || {}); }).then(chk); }
  function correo(u) { u = String(u || "").trim().toLowerCase(); return u.indexOf("@") > 0 ? u : u + "@" + C.dominioEmpleados; }
  /* PostgREST devuelve máximo 1000 filas: se pide por páginas */
  async function todo(fn) {
    var out = [], desde = 0, paso = 1000;
    for (;;) { var r = chk(await fn().range(desde, desde + paso - 1)); out = out.concat(r); if (r.length < paso) return out; desde += paso; }
  }
  var num = function (x) { return x == null ? x : Number(x); };

  var A = { modo: "nube" };
  A.iniciar = async function () {
    var c = await cliente(), s = (await c.auth.getSession()).data.session;
    if (!s) return null;
    try { perfilCache = await rpc("mi_perfil"); } catch (e) { return null; }
    if (!perfilCache || !perfilCache.activo) { await c.auth.signOut(); return null; }
    return perfilCache;
  };
  A.entrar = async function (usuario, clave) {
    var c = await cliente(), r = await c.auth.signInWithPassword({ email: correo(usuario), password: clave });
    if (r.error) throw new Error(msg(r.error));
    var p = await rpc("mi_perfil");
    if (!p) { await c.auth.signOut(); throw new Error("Este usuario no pertenece a ningún negocio."); }
    if (!p.activo) { await c.auth.signOut(); throw new Error("Este usuario fue dado de baja. Hable con la dueña."); }
    perfilCache = p; return p;
  };
  A.salir = async function () { var c = await cliente(); await c.auth.signOut(); perfilCache = null; };
  A.registrar = async function (x) {
    var c = await cliente();
    if (String(x.clave || "").length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
    var r = await c.auth.signUp({ email: String(x.correo).trim(), password: x.clave });
    if (r.error) throw new Error(msg(r.error));
    if (!r.data.session) throw new Error("Revise su correo para confirmar la cuenta y luego entre.");
    await rpc("crear_tienda", { p_negocio: x.negocio, p_nombre: x.nombre });
  };

  A.cargar = async function () {
    var c = await cliente(), yo = await rpc("mi_perfil");
    if (!yo || !yo.activo) throw new Error("Su sesión terminó. Vuelva a entrar.");
    perfilCache = yo; var esD = yo.rol === "duena", verCostos = G.puede(yo, "costos"), verCierre = G.puede(yo, "cierre"), desde = new Date(Date.now() - 400 * 864e5).toISOString();
    var q = await Promise.all([
      todo(function () { return c.from("productos").select("id,codigo,nombre,talla,color,precio,stock,foto,barras,creado").order("id"); }),
      todo(function () { return c.from("entradas").select("id,fecha,producto_id,codigo,nombre,talla,color,cantidad,nota,tipo,usuario_id,usuario").gte("fecha", desde).order("id"); }),
      todo(function () { return c.from("ventas").select("id,num,fecha,usuario_id,usuario,cliente_id,cliente,turno_id,subtotal,descuento,isv,isv_modo,isv_pct,total,metodo,recibido,cambio,anulada,venta_items(id,producto_id,codigo,nombre,talla,color,precio,cant)").gte("fecha", desde).order("id"); }),
      todo(function () { return c.from("cambios").select("id,fecha,venta_id,venta_num,usuario_id,usuario,turno_id,devuelve,lleva,devuelto,llevado,monto,isv,metodo,nota").gte("fecha", desde).order("id"); }),
      todo(function () { return c.from("turnos").select("*").gte("abierto", desde).order("id"); }),
      todo(function () { return c.from("clientes").select("*").order("id"); }),
      verCierre ? todo(function () { return c.from("cierres").select("*").order("mes"); }) : [],
      esD ? todo(function () { return c.from("perfiles").select("id,nombre,usuario,rol,activo,permisos").order("creado"); }) : [],
      esD ? chk(await c.from("bitacora").select("*").order("id", { ascending: false }).limit(500)) : [],
      verCostos ? rpc("costos", { p_desde: desde }) : null
    ]);
    var k = q[9] || {}, kp = k.productos || {}, ki = k.items || {}, kc = k.cambios || {}, ke = k.entradas || {};
    var productos = q[0].map(function (p) { var o = { id: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, precio: num(p.precio), stock: p.stock, foto: p.foto, barras: p.barras || "", creado: p.creado }; if (verCostos) o.costo = num(kp[p.id] || 0); return o; });
    var entradas = q[1].map(function (e) { var o = { id: e.id, fecha: e.fecha, vid: e.producto_id, codigo: e.codigo, nombre: e.nombre, talla: e.talla, color: e.color, cantidad: e.cantidad, nota: e.nota, tipo: e.tipo, usuario_id: e.usuario_id, usuario: e.usuario }; if (verCostos) o.costo = num(ke[e.id] || 0); return o; });
    var ventas = q[2].map(function (v) {
      return { id: v.id, num: v.num, fecha: v.fecha, usuario_id: v.usuario_id, usuario: v.usuario, cliente_id: v.cliente_id, cliente: v.cliente || "", turno_id: v.turno_id,
        subtotal: num(v.subtotal), descuento: num(v.descuento), isv: num(v.isv), isv_modo: v.isv_modo, isv_pct: num(v.isv_pct), total: num(v.total), metodo: v.metodo, recibido: num(v.recibido), cambio: num(v.cambio), anulada: v.anulada,
        items: (v.venta_items || []).sort(function (a, b) { return a.id - b.id; }).map(function (i) { var o = { vid: i.producto_id, codigo: i.codigo, nombre: i.nombre, talla: i.talla, color: i.color, precio: num(i.precio), cant: i.cant }; if (verCostos) o.costo = num(ki[i.id] || 0); return o; }) };
    });
    var cambios = q[3].map(function (x) { var o = Object.assign({}, x, { devuelto: num(x.devuelto), llevado: num(x.llevado), monto: num(x.monto), isv: num(x.isv) }); if (verCostos) o.costo_neto = num(kc[x.id] || 0); return o; });
    var turnos = q[4].map(function (t) { return Object.assign({}, t, { fondo: num(t.fondo), contado: num(t.contado), esperado: num(t.esperado), diferencia: num(t.diferencia) }); });
    var cfg = Object.assign({}, G.CONFIG, yo.config || {});
    return { yo: { id: yo.id, nombre: yo.nombre, usuario: yo.usuario, rol: yo.rol, activo: yo.activo, permisos: yo.rol === "duena" ? null : G.permisosDe(yo) }, tienda: { id: yo.tienda_id, nombre: yo.tienda_nombre, config: cfg },
      productos: productos, entradas: entradas, ventas: ventas, cambios: cambios, turnos: turnos, clientes: q[5], cierres: q[6], equipo: q[7], bitacora: q[8] };
  };

  A.entrada = function (x) { return rpc("registrar_entrada", { p: x }); };
  A.ponerFoto = async function (vid, archivo) {
    var c = await cliente(), ruta = perfilCache.tienda_id + "/" + vid + "-" + Date.now() + "." + (archivo.type === "image/webp" ? "webp" : "jpg");
    chk(await c.storage.from("fotos").upload(ruta, archivo, { contentType: archivo.type, upsert: false }));
    var url = c.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
    await rpc("poner_foto", { p_id: vid, p_url: url }); return url;
  };
  A.editarProducto = function (vid, x) { return rpc("editar_producto", { p_id: vid, p: x }); };
  A.ajustarStock = function (vid, nuevo, motivo) { return rpc("ajustar_stock", { p_id: vid, p_nuevo: Math.floor(+nuevo), p_motivo: motivo || "" }); };
  A.eliminarProducto = function (vid) { return rpc("eliminar_producto", { p_id: vid }); };
  A.venta = function (x) { return rpc("registrar_venta", { p: x }); };
  A.anular = function (id, motivo) { return rpc("anular_venta", { p_id: id, p_motivo: motivo || "" }); };
  A.cambio = function (x) { return rpc("registrar_cambio", { p: x }).then(function (r) { r.monto = num(r.monto); return r; }); };
  A.abrirCaja = function (fondo) { return rpc("abrir_caja", { p_fondo: +fondo || 0 }); };
  A.cerrarCaja = function (contado, nota) { return rpc("cerrar_caja", { p_contado: +contado, p_nota: nota || "" }).then(function (t) { ["fondo", "contado", "esperado", "diferencia"].forEach(function (k) { t[k] = num(t[k]); }); return t; }); };
  A.guardarCliente = function (x) { return rpc("guardar_cliente", { p: x }); };
  A.guardarConfig = function (c) { return rpc("guardar_config", { p: c }); };
  A.hacerCierre = function (mes, resumen) { return rpc("guardar_cierre", { p_mes: mes, p_resumen: resumen }); };

  async function empleados(body) {
    var c = await cliente(), r = await c.functions.invoke("empleados", { body: body });
    if (r.error) {
      var m = r.error.message;
      try { var j = await r.error.context.json(); if (j && j.error) m = j.error; } catch (e) {}
      throw new Error(msg({ message: m }));
    }
    return r.data;
  }
  A.crearEmpleado = function (x) { return empleados({ accion: "crear", nombre: x.nombre, usuario: x.usuario, clave: x.clave, dominio: C.dominioEmpleados }); };
  A.claveEmpleado = function (id, clave) { return empleados({ accion: "clave", id: id, clave: clave }); };
  A.activoEmpleado = function (id, activo) { return empleados({ accion: "activo", id: id, activo: !!activo }); };
  A.guardarPermisos = function (id, p) { return rpc("guardar_permisos", { p_id: id, p: p }); };
  A.miClave = async function (actual, nueva) {
    var c = await cliente(), u = (await c.auth.getUser()).data.user;
    if (String(nueva || "").length < 8) throw new Error("La nueva contraseña debe tener al menos 8 caracteres.");
    var r = await c.auth.signInWithPassword({ email: u.email, password: actual });
    if (r.error) throw new Error("La contraseña actual no es correcta.");
    chk(await c.auth.updateUser({ password: nueva }));
  };

  window.API_NUBE = A;
})();
