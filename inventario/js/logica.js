/* Cálculos compartidos: los usan la pantalla, el modo demostración y las pruebas.
   La base de datos en línea (supabase/instalar.sql) repite estas mismas reglas. */
(function () {
  "use strict";
  var G = {};
  G.METODOS = ["Efectivo", "Tarjeta", "Transferencia"];
  G.CONFIG = { negocio: "Mi Tienda", rtn: "", telefono: "", whatsapp: "", direccion: "", pie: "¡Gracias por su compra!", isvModo: "incluido", isvPct: 15, stockMin: 3 };

  /* Permisos de empleados: [clave, texto, grupo, valor para un empleado nuevo]. La dueña siempre puede todo.
     La base de datos (supabase/instalar.sql) usa estas mismas claves. */
  G.PERMISOS = [
    ["vender", "Vender (y abrir y cerrar su caja)", "Pantallas que ve", true],
    ["entradas", "Registrar mercadería que llega", "Pantallas que ve", true],
    ["inventario", "Ver el inventario", "Pantallas que ve", true],
    ["ventas", "Ver el historial de ventas", "Pantallas que ve", true],
    ["clientes", "Ver y editar clientes", "Pantallas que ve", true],
    ["finanzas", "Ver finanzas y gráficos", "Pantallas que ve", false],
    ["cierre", "Ver los cierres de mes", "Pantallas que ve", false],
    ["todasVentas", "Ver las ventas de todo el equipo (si no, solo las suyas)", "Qué puede hacer", true],
    ["cambios", "Hacer cambios y devoluciones", "Qué puede hacer", true],
    ["descuentos", "Dar descuentos", "Qué puede hacer", true],
    ["etiquetas", "Imprimir etiquetas", "Qué puede hacer", true],
    ["corregir", "Corregir existencias, precios y fotos", "Qué puede hacer", false],
    ["anular", "Anular ventas", "Qué puede hacer", false],
    ["costos", "Ver costos y ganancias", "Qué puede hacer", false]
  ];
  G.permisosBase = function () { var o = { descMax: 100 }; G.PERMISOS.forEach(function (p) { o[p[0]] = p[3]; }); return o; };
  G.permisosDe = function (u) {
    var o = G.permisosBase(), x = (u && u.permisos) || {};
    G.PERMISOS.forEach(function (p) { if (typeof x[p[0]] === "boolean") o[p[0]] = x[p[0]]; });
    if (x.descMax != null && !isNaN(+x.descMax)) o.descMax = Math.max(0, Math.min(100, +x.descMax));
    return o;
  };
  G.puede = function (u, k) { if (!u) return false; if (u.rol === "duena") return true; return !!G.permisosDe(u)[k]; };
  G.descMax = function (u) { return u && u.rol === "duena" ? 100 : G.permisosDe(u).descMax; };
  G.puedeCaja = function (u) { return G.puede(u, "vender") || G.puede(u, "cambios"); };
  G.veTodasVentas = function (u) { return G.puede(u, "todasVentas") || G.puede(u, "finanzas") || G.puede(u, "cierre"); };

  G.r2 = function (n) {
    n = Number(n) || 0;
    var s = n < 0 ? -1 : 1;
    return s * Math.round(Number((Math.abs(n) * 100).toFixed(4))) / 100;
  };
  G.L = function (n) { return "L " + G.r2(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  G.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  G.norm = function (s) { return String(s || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  G.clave = function (codigo, talla, color) { return [codigo, talla, color].map(function (x) { return String(x || "").trim().toLowerCase(); }).join("|"); };
  G.sku = function (id) { return "P" + String(id).padStart(6, "0"); };
  G.mesDe = function (iso) { var d = new Date(iso); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  G.diaDe = function (iso) { return new Date(iso).getDate(); };
  G.mesNombre = function (m) {
    var p = m.split("-"), n = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][+p[1] - 1];
    return n.charAt(0).toUpperCase() + n.slice(1) + " " + p[0];
  };
  G.mesCorto = function (m) { var p = m.split("-"); return ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][+p[1] - 1]; };
  G.mesMas = function (m, k) { var p = m.split("-"), d = new Date(+p[0], +p[1] - 1 + k, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  G.diasDelMes = function (m) { var p = m.split("-"); return new Date(+p[0], +p[1], 0).getDate(); };
  G.fecha = function (iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("es-HN", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit" });
  };
  G.etiquetaVar = function (p) { return [p.talla && ("Talla " + p.talla), p.color].filter(Boolean).join(" · ") || "Única"; };

  /* Total de una venta. items: [{precio,cant}] desc: {tipo:'pct'|'monto', valor} */
  G.calcular = function (items, desc, cfg) {
    var sub = G.r2(items.reduce(function (a, i) { return a + i.precio * i.cant; }, 0));
    var v = Math.max(+(desc && desc.valor) || 0, 0);
    var des = desc && desc.tipo === "monto" ? G.r2(Math.min(v, sub)) : G.r2(sub * Math.min(v, 100) / 100);
    var base = G.r2(sub - des), p = (+cfg.isvPct || 0) / 100, isv = 0, total = base;
    if (cfg.isvModo === "agregar") { isv = G.r2(base * p); total = G.r2(base + isv); }
    else if (cfg.isvModo === "incluido") { isv = G.r2(base - base / (1 + p)); }
    return { subtotal: sub, descuento: des, isv: isv, total: total, modo: cfg.isvModo || "incluido", pct: +cfg.isvPct || 0 };
  };

  /* Cambio o devolución. devuelve: [{precio,cant}] (precio original de la venta). lleva: [{precio,cant}] */
  G.calcularCambio = function (venta, devuelve, lleva, cfg) {
    var factor = venta.subtotal > 0 ? venta.total / venta.subtotal : 0;
    var devuelto = G.r2(devuelve.reduce(function (a, i) { return a + G.r2(i.precio * i.cant * factor); }, 0));
    var base = lleva.reduce(function (a, i) { return a + i.precio * i.cant; }, 0), p = (+cfg.isvPct || 0) / 100;
    var llevado = cfg.isvModo === "agregar" ? G.r2(base * (1 + p)) : G.r2(base);
    var monto = G.r2(llevado - devuelto);
    var isv = cfg.isvModo === "no" ? 0 : G.r2(monto - monto / (1 + p));
    return { devuelto: devuelto, llevado: llevado, monto: monto, isv: isv, factor: factor };
  };
  G.pagadoUnidad = function (venta, precio) { var f = venta.subtotal > 0 ? venta.total / venta.subtotal : 0; return G.r2(precio * f); };

  /* Cuántas unidades de una variante se pueden devolver todavía de una venta */
  G.devolvible = function (S, venta, vid) {
    var vendido = venta.items.filter(function (i) { return i.vid === vid; }).reduce(function (a, i) { return a + i.cant; }, 0);
    var ya = 0;
    (S.cambios || []).forEach(function (c) { if (c.venta_id === venta.id) c.devuelve.forEach(function (d) { if (d.vid === vid) ya += d.cant; }); });
    return vendido - ya;
  };

  /* Resumen de un mes (para cierre y finanzas) */
  G.resumenMes = function (S, mes, hasta) {
    var enRango = function (f) { return G.mesDe(f) === mes && (!hasta || G.diaDe(f) <= hasta); };
    var vs = S.ventas.filter(function (v) { return !v.anulada && enRango(v.fecha); });
    var cs = (S.cambios || []).filter(function (c) { return enRango(c.fecha); });
    var es = S.entradas.filter(function (e) { return e.tipo !== "ajuste" && G.mesDe(e.fecha) === mes; });
    var aj = S.entradas.filter(function (e) { return e.tipo === "ajuste" && G.mesDe(e.fecha) === mes; });
    var top = {}, metodos = {}, emp = {}, unidades = 0, costo = 0, conCosto = true, hayCostos = false, dias = {};
    function t(i) {
      var k = i.codigo + "|" + i.nombre + "|" + G.etiquetaVar(i);
      return top[k] || (top[k] = { codigo: i.codigo, nombre: i.nombre, variante: G.etiquetaVar(i), unidades: 0, monto: 0 });
    }
    vs.forEach(function (v) {
      metodos[v.metodo] = G.r2((metodos[v.metodo] || 0) + v.total);
      emp[v.usuario || "—"] = G.r2((emp[v.usuario || "—"] || 0) + v.total);
      var d = G.diaDe(v.fecha); dias[d] = G.r2((dias[d] || 0) + v.total);
      var f = v.subtotal ? v.total / v.subtotal : 0;
      v.items.forEach(function (i) {
        unidades += i.cant;
        if (i.costo != null) { hayCostos = true; if (i.costo > 0) costo += i.costo * i.cant; else conCosto = false; }
        var x = t(i); x.unidades += i.cant; x.monto = G.r2(x.monto + i.precio * i.cant * f);
      });
    });
    var devU = 0, llevaU = 0;
    cs.forEach(function (c) {
      if (c.monto) { metodos[c.metodo] = G.r2((metodos[c.metodo] || 0) + c.monto); emp[c.usuario || "—"] = G.r2((emp[c.usuario || "—"] || 0) + c.monto); }
      var d = G.diaDe(c.fecha); dias[d] = G.r2((dias[d] || 0) + c.monto);
      if (c.costo_neto != null) costo += c.costo_neto;
      c.devuelve.forEach(function (i) { devU += i.cant; var x = t(i); x.unidades -= i.cant; x.monto = G.r2(x.monto - (i.pagado || 0) * i.cant); });
      c.lleva.forEach(function (i) { llevaU += i.cant; var x = t(i); x.unidades += i.cant; x.monto = G.r2(x.monto + i.precio * i.cant); });
    });
    var sum = function (arr, f) { return G.r2(arr.reduce(function (a, v) { return a + (+v[f] || 0); }, 0)); };
    var total = G.r2(sum(vs, "total") + sum(cs, "monto")), isv = G.r2(sum(vs, "isv") + sum(cs, "isv")), neto = G.r2(total - isv);
    var turnos = (S.turnos || []).filter(function (x) { return x.cerrado && enRango(x.cerrado); });
    return {
      mes: mes, ventas: vs.length, unidades: unidades - devU + llevaU, subtotal: sum(vs, "subtotal"), descuentos: sum(vs, "descuento"),
      isv: isv, total: total, neto: neto, ticket: vs.length ? G.r2(sum(vs, "total") / vs.length) : 0,
      cambios: cs.length, cambiosMonto: sum(cs, "monto"), devueltas: devU,
      hayCostos: hayCostos, costoVendido: G.r2(costo), ganancia: G.r2(neto - costo), costoCompleto: conCosto,
      metodos: metodos, empleados: emp, dias: dias,
      top: Object.keys(top).map(function (k) { return top[k]; }).filter(function (x) { return x.unidades > 0; })
        .sort(function (a, b) { return b.unidades - a.unidades || b.monto - a.monto; }),
      entradas: es.map(function (e) { return { fecha: e.fecha, codigo: e.codigo, nombre: e.nombre, variante: G.etiquetaVar(e), cantidad: e.cantidad, costo: e.costo || 0, nota: e.nota || "", usuario: e.usuario || "" }; }),
      entradasUnidades: es.reduce(function (a, e) { return a + e.cantidad; }, 0),
      entradasCosto: G.r2(es.reduce(function (a, e) { return a + e.cantidad * (e.costo || 0); }, 0)),
      ajustes: aj.reduce(function (a, e) { return a + e.cantidad; }, 0),
      caja: { turnos: turnos.length, diferencia: G.r2(turnos.reduce(function (a, x) { return a + (+x.diferencia || 0); }, 0)) },
      inventario: S.productos.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre) || (a.talla + a.color).localeCompare(b.talla + b.color); })
        .map(function (p) { return { codigo: p.codigo, nombre: p.nombre, talla: p.talla, color: p.color, stock: p.stock, precio: p.precio, costo: p.costo || 0 }; })
    };
  };

  /* Efectivo esperado en un turno abierto */
  G.esperadoTurno = function (S, turno) {
    var v = S.ventas.filter(function (x) { return x.turno_id === turno.id && !x.anulada && x.metodo === "Efectivo"; }).reduce(function (a, x) { return a + x.total; }, 0);
    var c = (S.cambios || []).filter(function (x) { return x.turno_id === turno.id && x.metodo === "Efectivo"; }).reduce(function (a, x) { return a + x.monto; }, 0);
    return { ventas: G.r2(v), cambios: G.r2(c), esperado: G.r2(+turno.fondo + v + c) };
  };

  /* Lista de qué pedir: variantes con poco stock y cuánto conviene pedir */
  G.quePedir = function (S, cfg) {
    var hace30 = Date.now() - 30 * 864e5, vendidos = {};
    S.ventas.forEach(function (v) { if (!v.anulada && new Date(v.fecha).getTime() >= hace30) v.items.forEach(function (i) { vendidos[i.vid] = (vendidos[i.vid] || 0) + i.cant; }); });
    var min = +cfg.stockMin || 0;
    return S.productos.filter(function (p) { return p.stock <= min; }).map(function (p) {
      var v = vendidos[p.id] || 0;
      return { p: p, vendidos30: v, sugerido: Math.max(Math.max(v, min * 2, 1) - p.stock, 1) };
    }).sort(function (a, b) { return a.p.stock - b.p.stock || b.vendidos30 - a.vendidos30; });
  };

  G.csvCierre = function (r, negocio) {
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, n = function (x) { return G.r2(x).toFixed(2); }, f = [];
    var add = function () { f.push(Array.prototype.map.call(arguments, q).join(",")); };
    add("Cierre de mes", negocio, G.mesNombre(r.mes)); add("");
    add("RESUMEN"); add("Ventas", r.ventas); add("Unidades vendidas (neto)", r.unidades); add("Subtotal (L)", n(r.subtotal)); add("Descuentos (L)", n(r.descuentos));
    add("Cambios y devoluciones", r.cambios); add("Ajuste por cambios (L)", n(r.cambiosMonto)); add("ISV (L)", n(r.isv)); add("Total cobrado (L)", n(r.total)); add("Venta sin ISV (L)", n(r.neto));
    if (r.hayCostos) { add("Costo de lo vendido (L)", n(r.costoVendido)); add("Ganancia aprox. (L)", n(r.ganancia)); }
    add("Diferencia de caja (L)", n(r.caja.diferencia));
    Object.keys(r.metodos).forEach(function (m) { add("Cobrado en " + m + " (L)", n(r.metodos[m])); });
    Object.keys(r.empleados).forEach(function (m) { add("Vendido por " + m + " (L)", n(r.empleados[m])); });
    add(""); add("MAS VENDIDOS"); add("Codigo", "Producto", "Talla/Color", "Unidades", "Monto (L)");
    r.top.forEach(function (t) { add(t.codigo, t.nombre, t.variante, t.unidades, n(t.monto)); });
    add(""); add("ENTRADAS DEL MES"); add("Fecha", "Codigo", "Producto", "Talla/Color", "Cantidad", "Costo unit. (L)", "Nota", "Registro");
    r.entradas.forEach(function (e) { add(String(e.fecha).slice(0, 10), e.codigo, e.nombre, e.variante, e.cantidad, e.costo ? n(e.costo) : "", e.nota, e.usuario); });
    add(""); add("INVENTARIO FINAL"); add("Codigo", "Producto", "Talla", "Color", "Existencia", "Precio (L)", "Costo (L)", "Valor a precio (L)");
    r.inventario.forEach(function (p) { add(p.codigo, p.nombre, p.talla, p.color, p.stock, n(p.precio), p.costo ? n(p.costo) : "", n(p.stock * p.precio)); });
    return f.join("\r\n");
  };

  window.LOG = G;
})();
