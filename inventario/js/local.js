/* Modo demostración: guarda todo en este navegador y aplica las mismas reglas que la base de datos en línea.
   Usuarios de prueba: duena / demo1234 (dueña) y ana / ana12345 (empleada). */
(function () {
  "use strict";
  var G = window.LOG, KEY = "inventario.v2", SES = "inventario.v2.ses", DB;

  function vacio() {
    var c = JSON.parse(JSON.stringify(G.CONFIG));
    c.negocio = "Boutique Ejemplo";
    return {
      tienda: { id: "demo", nombre: c.negocio, config: c }, sig: { id: 1, venta: 1 },
      usuarios: [
        { id: "u-duena", nombre: "Dueña (demo)", usuario: "duena", rol: "duena", activo: true, clave: h("demo1234") },
        { id: "u-ana", nombre: "Ana", usuario: "ana", rol: "empleado", activo: true, clave: h("ana12345"), permisos: G.permisosBase() }
      ],
      productos: [], entradas: [], ventas: [], cambios: [], turnos: [], clientes: [], cierres: [], bitacora: []
    };
  }
  function h(s) { var x = 5381, t = "inv-demo|" + s; for (var i = 0; i < t.length; i++) x = ((x << 5) + x + t.charCodeAt(i)) >>> 0; return x.toString(36); }
  function leer() { try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; } if (!DB || !DB.usuarios) { DB = vacio(); escribir(); } }
  function escribir() { try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; } catch (e) { return false; } }
  function nid() { return DB.sig.id++; }
  function ahora() { return new Date().toISOString(); }
  function err(m) { throw new Error(m); }
  function yo() {
    var id = null; try { id = localStorage.getItem(SES); } catch (e) {}
    var u = DB.usuarios.find(function (x) { return x.id === id; });
    if (!u || !u.activo) err("Su sesión terminó. Vuelva a entrar.");
    return u;
  }
  function duena() { var u = yo(); if (u.rol !== "duena") err("Solo la dueña puede hacer esto."); return u; }
  var QUE = { vender: "vender", entradas: "registrar mercadería", cambios: "hacer cambios o devoluciones", corregir: "corregir el inventario", anular: "anular ventas", costos: "ver costos", descuentos: "dar descuentos", clientes: "editar clientes" };
  function exige(u, k) { if (!G.puede(u, k)) err("La dueña no le ha dado permiso para " + (QUE[k] || k) + "."); return u; }
  function exigeAlguno(u, ks) { if (!ks.some(function (k) { return G.puede(u, k); })) exige(u, ks[0]); return u; }
  function bit(u, accion, detalle) { DB.bitacora.push({ id: nid(), fecha: ahora(), usuario_id: u.id, usuario: u.nombre, accion: accion, detalle: detalle || "" }); }
  function prod(id) { return DB.productos.find(function (p) { return p.id === +id; }); }
  function op(fn) {
    return new Promise(function (ok, no) {
      try { leer(); var r = fn(); if (!escribir()) err("Este navegador no deja guardar datos. Use el enlace con http:// o descargue un respaldo."); ok(r); }
      catch (e) { leer(); no(e); }
    });
  }
  function cfg() { return DB.tienda.config; }
  function agrupar(lista) {
    var m = {};
    (lista || []).forEach(function (x) { var v = +x.vid, c = Math.floor(+x.cant); if (!v) return; m[v] = (m[v] || 0) + c; });
    return Object.keys(m).map(function (k) { return { vid: +k, cant: m[k] }; });
  }
  function turnoAbierto(u) { return DB.turnos.find(function (t) { return t.usuario_id === u.id && !t.cerrado; }); }
  function perfil(u) { return { id: u.id, nombre: u.nombre, usuario: u.usuario, rol: u.rol, activo: u.activo, permisos: u.rol === "duena" ? null : G.permisosDe(u) }; }

  var A = { modo: "demo" };

  A.iniciar = function () { return op(function () { try { return perfil(yo()); } catch (e) { return null; } }); };
  A.entrar = function (usuario, clave) {
    return op(function () {
      var u = DB.usuarios.find(function (x) { return x.usuario === String(usuario || "").trim().toLowerCase(); });
      if (!u || u.clave !== h(clave)) err("Usuario o contraseña incorrectos.");
      if (!u.activo) err("Este usuario fue dado de baja. Hable con la dueña.");
      localStorage.setItem(SES, u.id); bit(u, "Entró al sistema");
      return perfil(u);
    });
  };
  A.salir = function () { try { localStorage.removeItem(SES); } catch (e) {} return Promise.resolve(); };

  A.cargar = function () {
    return op(function () {
      var u = yo(), S = JSON.parse(JSON.stringify(DB)), esD = u.rol === "duena", todas = G.veTodasVentas(u);
      var ventas = todas ? S.ventas : S.ventas.filter(function (v) { return v.usuario_id === u.id; }), ids = {};
      ventas.forEach(function (v) { ids[v.id] = 1; });
      var out = {
        yo: perfil(u), tienda: S.tienda, productos: S.productos, entradas: S.entradas, ventas: ventas, cambios: S.cambios.filter(function (c) { return ids[c.venta_id]; }),
        clientes: G.puede(u, "clientes") ? S.clientes : [],
        turnos: G.puede(u, "finanzas") || G.puede(u, "cierre") ? S.turnos : S.turnos.filter(function (t) { return t.usuario_id === u.id; }),
        cierres: G.puede(u, "cierre") ? S.cierres : [], equipo: esD ? S.usuarios.map(perfil) : [], bitacora: esD ? S.bitacora.slice(-500) : []
      };
      if (!G.puede(u, "costos")) {
        out.productos.forEach(function (p) { delete p.costo; });
        out.entradas.forEach(function (e) { delete e.costo; });
        out.ventas.forEach(function (v) { v.items.forEach(function (i) { delete i.costo; }); });
        out.cambios.forEach(function (c) { delete c.costo_neto; });
      }
      return out;
    });
  };

  A.entrada = function (x) {
    return op(function () {
      var u = exige(yo(), "entradas"), codigo = String(x.codigo || "").trim(), nombre = String(x.nombre || "").trim(), cant = Math.floor(+x.cantidad),
        precio = G.r2(x.precio), costo = x.costo === "" || x.costo == null ? 0 : G.r2(x.costo), talla = String(x.talla || "").trim(), color = String(x.color || "").trim();
      if (!codigo || !nombre) err("Falta el código o el nombre.");
      if (!(cant > 0)) err("La cantidad debe ser mayor que cero.");
      if (!(precio > 0)) err("Ponga el precio de venta.");
      if (costo < 0) err("El costo no puede ser negativo.");
      var k = G.clave(codigo, talla, color), p = DB.productos.find(function (v) { return G.clave(v.codigo, v.talla, v.color) === k; });
      if (!p) { p = { id: nid(), codigo: codigo, nombre: nombre, talla: talla, color: color, precio: precio, costo: costo, stock: 0, foto: null, barras: "", creado: x.fecha || ahora() }; DB.productos.push(p); }
      p.nombre = nombre; p.precio = precio; if (costo) p.costo = costo; if (x.barras) p.barras = String(x.barras).trim(); p.stock += cant;
      var e = { id: nid(), fecha: x.fecha || ahora(), vid: p.id, codigo: p.codigo, nombre: nombre, talla: p.talla, color: p.color, cantidad: cant, costo: costo, nota: String(x.nota || "").trim(), tipo: "entrada", usuario_id: u.id, usuario: u.nombre };
      DB.entradas.push(e); bit(u, "Entrada de mercadería", "+" + cant + " " + nombre + " (" + G.etiquetaVar(p) + ")");
      return { vid: p.id, stock: p.stock };
    });
  };
  A.ponerFoto = function (vid, archivo) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { op(function () { exigeAlguno(yo(), ["entradas", "corregir"]); var p = prod(vid); if (!p) err("Producto no encontrado."); p.foto = r.result; return p.foto; }).then(ok, no); };
      r.onerror = function () { no(new Error("No se pudo leer la foto.")); };
      r.readAsDataURL(archivo);
    });
  };
  A.editarProducto = function (vid, x) {
    return op(function () {
      var u = exige(yo(), "corregir"), p = prod(vid); if (!p) err("Producto no encontrado.");
      if (x.nombre != null && String(x.nombre).trim()) p.nombre = String(x.nombre).trim();
      if (x.precio != null) { if (!(+x.precio > 0)) err("El precio debe ser mayor que cero."); p.precio = G.r2(x.precio); }
      if (x.costo != null && G.puede(u, "costos")) p.costo = Math.max(0, G.r2(x.costo));
      if (x.barras != null) p.barras = String(x.barras).trim();
      if (x.quitarFoto) p.foto = null;
      bit(u, "Editó producto", p.nombre + " (" + G.etiquetaVar(p) + ")");
    });
  };
  A.ajustarStock = function (vid, nuevo, motivo) {
    return op(function () {
      var u = exige(yo(), "corregir"), p = prod(vid); if (!p) err("Producto no encontrado.");
      nuevo = Math.floor(+nuevo); if (!(nuevo >= 0)) err("La existencia no puede ser negativa.");
      var d = nuevo - p.stock; if (!d) return;
      DB.entradas.push({ id: nid(), fecha: ahora(), vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, cantidad: d, costo: 0, nota: String(motivo || "Ajuste por conteo"), tipo: "ajuste", usuario_id: u.id, usuario: u.nombre });
      p.stock = nuevo; bit(u, "Corrigió existencia", p.nombre + " (" + G.etiquetaVar(p) + "): " + (d > 0 ? "+" : "") + d + " · " + (motivo || "conteo"));
    });
  };
  A.eliminarProducto = function (vid) {
    return op(function () {
      var u = exige(yo(), "corregir"), p = prod(vid); if (!p) err("Producto no encontrado."); if (p.stock !== 0) err("Solo se puede eliminar cuando la existencia es 0.");
      DB.productos = DB.productos.filter(function (x) { return x !== p; }); bit(u, "Eliminó variante", p.nombre + " (" + G.etiquetaVar(p) + ")");
    });
  };

  A.venta = function (x) {
    return op(function () {
      var u = exige(yo(), "vender"), t = turnoAbierto(u); if (!t) err("Abra la caja antes de vender.");
      var its = agrupar(x.items); if (!its.length) err("El carrito está vacío.");
      if (G.METODOS.indexOf(x.metodo) < 0) err("Elija la forma de pago.");
      var lineas = its.map(function (i) {
        var p = prod(i.vid); if (!p) err("Producto no encontrado."); if (!(i.cant > 0)) err("Cantidad no válida.");
        if (p.stock < i.cant) err("No hay suficiente " + p.nombre + " (" + G.etiquetaVar(p) + "). Quedan " + p.stock + ".");
        return { vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, precio: p.precio, costo: p.costo || 0, cant: i.cant };
      });
      var c = G.calcular(lineas, x.desc || {}, cfg()), rec = G.r2(x.recibido || 0);
      if (c.descuento > 0) { exige(u, "descuentos"); if (c.descuento / c.subtotal * 100 > G.descMax(u) + 0.0001) err("Su descuento máximo es " + G.descMax(u) + " %."); }
      if (x.metodo === "Efectivo" && rec > 0 && rec < c.total) err("El efectivo recibido no cubre el total.");
      var cli = x.cliente_id && G.puede(u, "clientes") ? DB.clientes.find(function (k) { return k.id === +x.cliente_id; }) : null;
      lineas.forEach(function (l) { prod(l.vid).stock -= l.cant; });
      var v = { id: nid(), num: DB.sig.venta++, fecha: x.fecha || ahora(), usuario_id: u.id, usuario: u.nombre, cliente_id: cli ? cli.id : null, cliente: cli ? cli.nombre : "", turno_id: t.id, items: lineas,
        subtotal: c.subtotal, descuento: c.descuento, isv: c.isv, isv_modo: c.modo, isv_pct: c.pct, total: c.total, metodo: x.metodo,
        recibido: x.metodo === "Efectivo" ? rec : 0, cambio: x.metodo === "Efectivo" && rec > 0 ? G.r2(rec - c.total) : 0, anulada: false };
      DB.ventas.push(v); bit(u, "Venta", "#" + v.num + " · " + G.L(v.total) + " · " + v.metodo);
      return { id: v.id, num: v.num };
    });
  };
  A.anular = function (id, motivo) {
    return op(function () {
      var u = exige(yo(), "anular"), v = DB.ventas.find(function (x) { return x.id === +id; }); if (!v) err("Venta no encontrada.");
      if (v.anulada) err("Esa venta ya está anulada.");
      if (DB.cierres.some(function (c) { return c.mes === G.mesDe(v.fecha); })) err("Ese mes ya tiene cierre. No se puede anular.");
      if (DB.cambios.some(function (c) { return c.venta_id === v.id; })) err("Esa venta tiene cambios o devoluciones. No se puede anular.");
      v.anulada = true; v.anulada_por = u.nombre; v.items.forEach(function (i) { var p = prod(i.vid); if (p) p.stock += i.cant; });
      bit(u, "Anuló venta", "#" + v.num + " · " + G.L(v.total) + (motivo ? " · " + motivo : ""));
    });
  };
  A.cambio = function (x) {
    return op(function () {
      var u = exige(yo(), "cambios"), t = turnoAbierto(u); if (!t) err("Abra la caja antes de hacer cambios.");
      var v = DB.ventas.find(function (k) { return k.id === +x.venta_id; }); if (!v) err("Venta no encontrada."); if (v.anulada) err("Esa venta está anulada.");
      var dev = agrupar(x.devuelve).filter(function (i) { return i.cant > 0; }), lle = agrupar(x.lleva).filter(function (i) { return i.cant > 0; });
      if (!dev.length && !lle.length) err("Elija qué devuelve o qué se lleva.");
      var costo = 0;
      var dl = dev.map(function (i) {
        var it = v.items.find(function (k) { return k.vid === i.vid; }); if (!it) err("Ese producto no está en la venta.");
        var q = G.devolvible(DB, v, i.vid); if (i.cant > q) err("Solo se pueden devolver " + q + " de " + it.nombre + " (" + G.etiquetaVar(it) + ").");
        costo -= (it.costo || 0) * i.cant;
        return { vid: it.vid, codigo: it.codigo, nombre: it.nombre, talla: it.talla, color: it.color, precio: it.precio, pagado: G.pagadoUnidad(v, it.precio), cant: i.cant };
      });
      var ll = lle.map(function (i) {
        var p = prod(i.vid); if (!p) err("Producto no encontrado.");
        if (p.stock < i.cant) err("No hay suficiente " + p.nombre + " (" + G.etiquetaVar(p) + "). Quedan " + p.stock + ".");
        costo += (p.costo || 0) * i.cant;
        return { vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, precio: p.precio, cant: i.cant };
      });
      var c = G.calcularCambio(v, dl, ll, cfg());
      if (c.monto !== 0 && G.METODOS.indexOf(x.metodo) < 0) err("Elija cómo se paga o devuelve la diferencia.");
      dl.forEach(function (i) { var p = prod(i.vid); if (p) p.stock += i.cant; });
      ll.forEach(function (i) { prod(i.vid).stock -= i.cant; });
      var r = { id: nid(), fecha: ahora(), venta_id: v.id, venta_num: v.num, usuario_id: u.id, usuario: u.nombre, turno_id: t.id, devuelve: dl, lleva: ll,
        devuelto: c.devuelto, llevado: c.llevado, monto: c.monto, isv: c.isv, metodo: c.monto !== 0 ? x.metodo : "", nota: String(x.nota || ""), costo_neto: G.r2(costo) };
      DB.cambios.push(r);
      bit(u, dl.length && ll.length ? "Cambio" : (dl.length ? "Devolución" : "Cambio"), "Venta #" + v.num + " · diferencia " + G.L(c.monto));
      return r;
    });
  };

  A.abrirCaja = function (fondo) {
    return op(function () {
      var u = exigeAlguno(yo(), ["vender", "cambios"]); if (turnoAbierto(u)) err("Ya tiene la caja abierta.");
      fondo = G.r2(fondo); if (fondo < 0) err("El fondo no puede ser negativo.");
      var t = { id: nid(), usuario_id: u.id, usuario: u.nombre, abierto: ahora(), cerrado: null, fondo: fondo, contado: null, esperado: null, diferencia: null, nota: "" };
      DB.turnos.push(t); bit(u, "Abrió caja", "Fondo " + G.L(fondo)); return t;
    });
  };
  A.cerrarCaja = function (contado, nota) {
    return op(function () {
      var u = yo(), t = turnoAbierto(u); if (!t) err("No tiene la caja abierta.");
      contado = G.r2(contado); if (!(contado >= 0)) err("Escriba cuánto efectivo contó.");
      var e = G.esperadoTurno(DB, t);
      t.cerrado = ahora(); t.contado = contado; t.esperado = e.esperado; t.diferencia = G.r2(contado - e.esperado); t.nota = String(nota || "");
      bit(u, "Cerró caja", "Esperado " + G.L(t.esperado) + " · contado " + G.L(contado) + " · diferencia " + G.L(t.diferencia));
      return t;
    });
  };

  A.guardarCliente = function (x) {
    return op(function () {
      var u = exige(yo(), "clientes"), nombre = String(x.nombre || "").trim(); if (!nombre) err("Escriba el nombre del cliente.");
      var tel = String(x.telefono || "").replace(/[^\d+]/g, "");
      if (x.id) { var c = DB.clientes.find(function (k) { return k.id === +x.id; }); if (!c) err("Cliente no encontrado."); c.nombre = nombre; c.telefono = tel; c.nota = String(x.nota || ""); return c.id; }
      var n = { id: nid(), nombre: nombre, telefono: tel, nota: String(x.nota || ""), creado: ahora() }; DB.clientes.push(n); bit(u, "Nuevo cliente", nombre); return n.id;
    });
  };
  A.guardarConfig = function (c) {
    return op(function () {
      var u = duena(), n = JSON.parse(JSON.stringify(G.CONFIG));
      Object.keys(n).forEach(function (k) { if (c[k] != null) n[k] = c[k]; });
      n.isvPct = Math.max(0, +n.isvPct || 0); n.stockMin = Math.max(0, Math.floor(+n.stockMin || 0)); if (["incluido", "agregar", "no"].indexOf(n.isvModo) < 0) n.isvModo = "incluido";
      n.negocio = String(n.negocio || "").trim() || "Mi Tienda";
      DB.tienda.config = n; DB.tienda.nombre = n.negocio; bit(u, "Cambió ajustes");
    });
  };
  A.hacerCierre = function (mes, resumen) {
    return op(function () {
      var u = duena(); DB.cierres = DB.cierres.filter(function (c) { return c.mes !== mes; });
      DB.cierres.push({ id: nid(), mes: mes, fecha: ahora(), usuario: u.nombre, resumen: resumen }); bit(u, "Cierre de mes", G.mesNombre(mes) + " · " + G.L(resumen.total));
    });
  };

  /* Equipo */
  A.crearEmpleado = function (x) {
    return op(function () {
      var u = duena(), us = String(x.usuario || "").trim().toLowerCase(), nombre = String(x.nombre || "").trim();
      if (!nombre) err("Escriba el nombre del empleado.");
      if (!/^[a-z0-9._-]{3,30}$/.test(us)) err("El usuario debe tener de 3 a 30 letras o números, sin espacios ni tildes.");
      if (String(x.clave || "").length < 8) err("La contraseña debe tener al menos 8 caracteres.");
      if (DB.usuarios.some(function (k) { return k.usuario === us; })) err("Ese usuario ya existe. Pruebe con otro.");
      DB.usuarios.push({ id: "u-" + nid(), nombre: nombre, usuario: us, rol: "empleado", activo: true, clave: h(x.clave), permisos: G.permisosBase() });
      bit(u, "Agregó empleado", nombre + " (" + us + ")");
    });
  };
  function empleado(id) { var e = DB.usuarios.find(function (k) { return k.id === id; }); if (!e || e.rol !== "empleado") err("Empleado no encontrado."); return e; }
  A.claveEmpleado = function (id, clave) {
    return op(function () { var u = duena(), e = empleado(id); if (String(clave || "").length < 8) err("La contraseña debe tener al menos 8 caracteres."); e.clave = h(clave); bit(u, "Cambió contraseña", e.nombre); });
  };
  A.activoEmpleado = function (id, activo) {
    return op(function () { var u = duena(), e = empleado(id); e.activo = !!activo; bit(u, activo ? "Reactivó empleado" : "Dio de baja empleado", e.nombre); });
  };
  A.guardarPermisos = function (id, p) {
    return op(function () {
      var u = duena(), e = empleado(id), n = G.permisosDe({ permisos: p || {} });
      e.permisos = n;
      var si = G.PERMISOS.filter(function (k) { return n[k[0]]; }).length;
      bit(u, "Cambió permisos", e.nombre + " · " + si + " de " + G.PERMISOS.length + " permisos" + (n.descuentos ? " · descuento máx. " + n.descMax + " %" : ""));
    });
  };
  A.miClave = function (actual, nueva) {
    return op(function () { var u = yo(); if (u.clave !== h(actual)) err("La contraseña actual no es correcta."); if (String(nueva || "").length < 8) err("La nueva contraseña debe tener al menos 8 caracteres."); u.clave = h(nueva); bit(u, "Cambió su contraseña"); });
  };

  /* Solo demostración */
  A.respaldo = function () { leer(); return JSON.parse(JSON.stringify(DB)); };
  A.restaurar = function (x) { return op(function () { duena(); if (!x || !x.usuarios || !x.productos) err("Ese archivo no es un respaldo válido."); DB = x; }); };
  A.borrarTodo = function () { return op(function () { duena(); DB = vacio(); localStorage.setItem(SES, "u-duena"); }); };
  A.cargarEjemplo = function () {
    return op(function () { duena(); }).then(function () {
      DB = vacio(); escribir(); localStorage.setItem(SES, "u-duena");
      var d = new Date(), Y = d.getFullYear(), M = d.getMonth();
      var f = function (mesDelta, dia, hora) { var x = new Date(Y, M + mesDelta, Math.min(dia, mesDelta === 0 ? d.getDate() : 28), hora); if (x > d) x = new Date(d.getTime() - 3600e3); return x.toISOString(); };
      var cat = [["BL-101", "Blusa de lino", 450, 220, [["S", "Blanco", 6], ["M", "Blanco", 9], ["L", "Blanco", 4], ["M", "Negro", 5]]],
        ["JN-205", "Jeans tiro alto", 890, 480, [["28", "Azul", 5], ["30", "Azul", 8], ["32", "Azul", 4], ["30", "Negro", 4]]],
        ["VS-310", "Vestido floral", 1150, 600, [["S", "Rosado", 3], ["M", "Rosado", 4], ["L", "Amarillo", 2]]],
        ["CM-020", "Camiseta básica", 250, 110, [["M", "Blanco", 14], ["L", "Negro", 12], ["XL", "Gris", 3]]],
        ["SD-540", "Sandalias de cuero", 780, 390, [["37", "Café", 4], ["38", "Café", 4], ["39", "Negro", 2]]]];
      var ids = {};
      cat.forEach(function (c) { c[4].forEach(function (v) {
        leer(); var e = { codigo: c[0], nombre: c[1], talla: v[0], color: v[1], cantidad: v[2], precio: c[2], costo: c[3], nota: "Inventario inicial", fecha: f(-5, 2, 9) };
        var k = G.clave(e.codigo, e.talla, e.color); A._sync(function () { return A._entrada(e); }); leer();
        ids[c[0] + v[0] + v[1]] = DB.productos.find(function (p) { return G.clave(p.codigo, p.talla, p.color) === k; }).id;
      }); });
      leer();
      // reposiciones y ventas de los últimos 6 meses
      var cli = ["María López", "Karla Mejía", "Sofía Reyes"].map(function (n, i) { var c = { id: nid(), nombre: n, telefono: "+50499" + (100000 + i * 1111), nota: "", creado: f(-5, 3, 10) }; DB.clientes.push(c); return c; });
      var ana = DB.usuarios[1], due = DB.usuarios[0], keys = Object.keys(ids), semilla = 7;
      function rnd(n) { semilla = (semilla * 9301 + 49297) % 233280; return Math.floor(semilla / 233280 * n); }
      for (var m = -5; m <= 0; m++) {
        keys.forEach(function (k) { var p = prod(ids[k]); var add = 3 + rnd(5); p.stock += add; DB.entradas.push({ id: nid(), fecha: f(m, 1, 9), vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, cantidad: add, costo: p.costo, nota: "Pedido mensual", tipo: "entrada", usuario_id: due.id, usuario: due.nombre }); });
        var ultimo = m === 0 ? d.getDate() : 28, nventas = (m === 0 ? Math.max(2, Math.round(d.getDate() * 0.8)) : 16 + rnd(8) + (m + 5) * 2);
        for (var n = 0; n < nventas; n++) {
          var dia = 1 + rnd(ultimo), quien = rnd(3) ? ana : due, fecha = f(m, dia, 9 + rnd(9));
          var t = { id: nid(), usuario_id: quien.id, usuario: quien.nombre, abierto: fecha, cerrado: fecha, fondo: 500, contado: null, esperado: null, diferencia: 0, nota: "" };
          var lineas = [], k1 = keys[rnd(keys.length)], k2 = keys[rnd(keys.length)];
          [k1, k2].slice(0, 1 + rnd(2)).forEach(function (k) { var p = prod(ids[k]); var q = 1 + rnd(2); if (p.stock >= q && !lineas.some(function (l) { return l.vid === p.id; })) lineas.push({ vid: p.id, codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, precio: p.precio, costo: p.costo, cant: q }); });
          if (!lineas.length) continue;
          var met = G.METODOS[rnd(3)], c = G.calcular(lineas, rnd(6) === 0 ? { tipo: "pct", valor: 10 } : {}, DB.tienda.config);
          lineas.forEach(function (l) { prod(l.vid).stock -= l.cant; });
          var cl = rnd(3) === 0 ? cli[rnd(3)] : null;
          DB.turnos.push(t);
          DB.ventas.push({ id: nid(), num: DB.sig.venta++, fecha: fecha, usuario_id: quien.id, usuario: quien.nombre, cliente_id: cl ? cl.id : null, cliente: cl ? cl.nombre : "", turno_id: t.id, items: lineas,
            subtotal: c.subtotal, descuento: c.descuento, isv: c.isv, isv_modo: c.modo, isv_pct: c.pct, total: c.total, metodo: met, recibido: 0, cambio: 0, anulada: false });
          t.esperado = G.esperadoTurno(DB, t).esperado; t.contado = t.esperado - (rnd(12) === 0 ? 50 : 0); t.diferencia = G.r2(t.contado - t.esperado);
        }
      }
      DB.ventas.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }); DB.ventas.forEach(function (v, i) { v.num = i + 1; }); DB.sig.venta = DB.ventas.length + 1;
      DB.entradas.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
      bit(due, "Cargó datos de ejemplo");
      escribir();
      leer();
      for (var mm = -5; mm < 0; mm++) { var mes = G.mesDe(f(mm, 15, 12)); DB.cierres.push({ id: nid(), mes: mes, fecha: f(mm + 1, 1, 8), usuario: due.nombre, resumen: G.resumenMes(DB, mes) }); }
      escribir();
    });
  };
  /* auxiliares internos para el ejemplo */
  A._entrada = function (e) {
    var codigo = e.codigo, talla = e.talla, color = e.color, k = G.clave(codigo, talla, color), p = DB.productos.find(function (v) { return G.clave(v.codigo, v.talla, v.color) === k; });
    if (!p) { p = { id: nid(), codigo: codigo, nombre: e.nombre, talla: talla, color: color, precio: e.precio, costo: e.costo, stock: 0, foto: null, barras: "", creado: e.fecha }; DB.productos.push(p); }
    p.stock += e.cantidad; var u = DB.usuarios[0];
    DB.entradas.push({ id: nid(), fecha: e.fecha, vid: p.id, codigo: codigo, nombre: e.nombre, talla: talla, color: color, cantidad: e.cantidad, costo: e.costo, nota: e.nota, tipo: "entrada", usuario_id: u.id, usuario: u.nombre });
  };
  A._sync = function (fn) { leer(); fn(); escribir(); };

  window.API_LOCAL = A;
})();
