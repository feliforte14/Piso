/* Demo sin servidor: la misma pantalla, con las reglas de Planificador.java y ReglaDePiso.java pasadas a JavaScript. */
window.api = (() => {
  const LLAVE = 'piso-demo-1', RADIO_SENSOR = 10;
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  const dia = s => new Date(s + 'T12:00:00');
  const sumar = (s, n) => { const d = dia(s); d.setDate(d.getDate() + n); return iso(d); };
  const hoy = () => iso(new Date());
  const fin = t => sumar(t.inicio, t.dias - 1);
  const fecha = s => dia(s).toLocaleDateString('es-AR', { weekday: 'long' }) + ' ' + dia(s).getDate() + '/' + (dia(s).getMonth() + 1);
  const falla = (estado, m) => { throw Object.assign(new Error(m), { estado }); };
  const LABOR = { SIEMBRA: 'la siembra', PULVERIZACION: 'la pulverización', COSECHA: 'la cosecha' };
  let b;

  function inicial() {
    const h = hoy(), ahora = new Date().toISOString();
    const lote = (id, cliente, telefono, nombre, localidad, lat, lon, hectareas) => ({ id, cliente, telefono, nombre, localidad, lat, lon, hectareas });
    const trabajo = (id, loteId, maquinaId, cultivo, d, dias, l) => ({ id, loteId, maquinaId, cultivo, inicio: sumar(h, d), dias, limite: sumar(h, l), estado: 'PROGRAMADO' });
    return {
      creada: h, n: 100,
      lotes: [lote(1, 'Marta Giordano', '5493585550101', 'El Ombú', 'Holmberg', -33.21, -64.44, 95), lote(2, 'Rubén Pereyra', '5493585550102', 'La Loma', 'Sampacho', -33.38, -64.72, 120),
        lote(3, 'La Aurora SA', '5493585550103', 'Lote 7', 'Bulnes', -33.5, -64.68, 140), lote(4, 'Hnos. Bertorello', '5493585550104', 'Don Aldo', 'Coronel Moldes', -33.62, -64.6, 180),
        lote(5, 'Silvia Quiroga', '5493585550105', 'Santa Rita', 'Adelia María', -33.63, -64.02, 110), lote(6, 'Daniel Fusero', '5493585550106', 'Los Teros', 'General Cabrera', -32.81, -63.87, 80),
        lote(7, 'Marta Giordano', '5493585550101', 'Bajo del Tala', 'Holmberg', -33.23, -64.47, 60), lote(8, 'La Aurora SA', '5493585550103', 'La Tapera', 'Las Higueras', -33.09, -64.29, 70)],
      maquinas: [{ id: 1, nombre: 'Sembradora 1', labor: 'SIEMBRA' }, { id: 2, nombre: 'Sembradora 2', labor: 'SIEMBRA' }, { id: 3, nombre: 'Pulverizadora', labor: 'PULVERIZACION' }],
      trabajos: [trabajo(1, 1, 1, 'maíz tardío', 0, 2, 8), trabajo(2, 2, 1, 'soja de segunda', 2, 2, 6), trabajo(3, 3, 1, 'soja de segunda', 5, 2, 9), trabajo(4, 4, 2, 'maíz tardío', 0, 3, 7),
        trabajo(5, 5, 2, 'soja de segunda', 4, 2, 8), trabajo(6, 6, 3, 'barbecho para soja', 0, 1, 3), trabajo(7, 7, 3, 'soja', 1, 1, 1), trabajo(8, 8, 3, 'maíz', 3, 1, 5)],
      imprevistos: [{ id: 1, tipo: 'LLUVIA', loteId: 1, desde: h, dias: 2, radioKm: RADIO_SENSOR, detalle: 'Sensor: 42 mm, humedad 41 %', origen: 'SENSOR', estado: 'SUGERIDO' }],
      propuesta: null, confirmaciones: [],
      lecturas: [{ id: 2, loteId: 1, lluviaMm: 42, humedadPct: 41, recibida: ahora }, { id: 1, loteId: 3, lluviaMm: 4, humedadPct: 24, recibida: ahora }],
      historial: [{ id: 1, texto: 'Se cargó la agenda de la semana.', creado: ahora }],
    };
  }
  let sesion = false;
  try { sesion = localStorage.getItem(LLAVE + '-sesion') === '1'; } catch { /* en memoria */ }
  const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(b)); } catch { /* sigue en memoria */ } };
  try { b = JSON.parse(localStorage.getItem(LLAVE)); } catch { /* sin almacenamiento */ }
  if (!b || b.creada !== hoy()) b = inicial();

  const lote = id => b.lotes.find(l => l.id === id) || falla(404, 'No existe ese lote.');
  const maquina = id => b.maquinas.find(m => m.id === id) || falla(404, 'No existe esa máquina.');
  const programados = () => b.trabajos.filter(t => t.estado === 'PROGRAMADO').sort((x, y) => x.inicio.localeCompare(y.inicio) || x.id - y.id);
  const vigentes = () => b.imprevistos.filter(i => ['REGISTRADO', 'PROCESADO'].includes(i.estado) && fin({ inicio: i.desde, dias: i.dias }) >= hoy());
  const anotar = texto => { b.historial.unshift({ id: ++b.n, texto, creado: new Date().toISOString() }); };
  const describir = t => `${LABOR[maquina(t.maquinaId).labor]} de ${t.cultivo} en ${lote(t.loteId).nombre} (${lote(t.loteId).cliente})`;

  /* --- Planificador --- */
  const km = (p, q) => {
    const r = Math.PI / 180, s = Math.sin((q.lat - p.lat) * r / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(q.lat * r) * Math.sin((q.lon - p.lon) * r / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
  };
  const bloqueado = (m, l, ini, f) => vigentes().some(i => !(ini > sumar(i.desde, i.dias - 1) || f < i.desde)
    && (i.tipo === 'ROTURA' ? i.maquinaId === m : km(lote(i.loteId), lote(l)) <= i.radioKm + 0.1));
  const libre = (m, t, ini, otros) => {
    const f = sumar(ini, t.dias - 1);
    return !bloqueado(m, t.loteId, ini, f) && !otros.some(o => o.id !== t.id && o.maquinaId === m && ini <= fin(o) && f >= o.inicio);
  };
  const distancia = (m, l, antes, ts) => {
    const o = ts.filter(x => x.maquinaId === m && x.inicio < antes).sort((x, y) => y.inicio.localeCompare(x.inicio))[0];
    return o ? km(lote(o.loteId), lote(l)) : 0;
  };
  function reprogramar() {
    const h = hoy(), fijos = [], afectados = [];
    for (const t of programados()) (fin(t) >= h && bloqueado(t.maquinaId, t.loteId, t.inicio, fin(t)) ? afectados : fijos).push(t);
    const cerca = new Map(afectados.map(t => [t.id, distancia(t.maquinaId, t.loteId, t.inicio, fijos)]));
    afectados.sort((x, y) => x.limite.localeCompare(y.limite) || cerca.get(x.id) - cerca.get(y.id) || x.id - y.id);
    return afectados.map(t => {
      for (let d = t.inicio < h ? h : t.inicio, n = 0; n < 365; n++, d = sumar(d, 1)) {
        const m = b.maquinas.filter(x => x.labor === maquina(t.maquinaId).labor && libre(x.id, t, d, fijos))
          .sort((x, y) => (x.id !== t.maquinaId) - (y.id !== t.maquinaId) || distancia(x.id, t.loteId, d, fijos) - distancia(y.id, t.loteId, d, fijos) || x.id - y.id)[0];
        if (m) {
          const nuevo = { ...t, maquinaId: m.id, inicio: d };
          fijos.push(nuevo);
          return { trabajoId: t.id, maquinaAnteriorId: t.maquinaId, maquinaNuevaId: m.id, inicioAnterior: t.inicio, inicioNuevo: d, fueraDePlazo: fin(nuevo) > t.limite };
        }
      }
      falla(500, 'No hay lugar en la agenda.');
    });
  }
  const diasSinPiso = (mm, h) => (mm >= 60 ? 3 : mm >= 35 ? 2 : mm >= 20 || h >= 38 ? 1 : 0);

  /* --- Casos de uso --- */
  const donde = i => (i.tipo === 'LLUVIA' ? `${lote(i.loteId).nombre}, ${lote(i.loteId).localidad}` : maquina(i.maquinaId).nombre);
  function procesar(i) {
    i.estado = 'REGISTRADO';
    anotar(`${i.tipo === 'LLUVIA' ? 'Sin piso en ' + lote(i.loteId).nombre + (i.radioKm ? ` y ${i.radioKm} km a la redonda` : '') : maquina(i.maquinaId).nombre + ' fuera de servicio'}, del ${fecha(i.desde)} al ${fecha(sumar(i.desde, i.dias - 1))}.`);
    const cambios = reprogramar();
    b.propuesta = cambios.length ? { id: ++b.n, imprevistoId: i.id, cambios } : null;
    if (!cambios.length) anotar('El imprevisto no afecta ningún trabajo agendado.');
    i.estado = 'PROCESADO';
  }
  const sugerido = id => { const i = b.imprevistos.find(x => x.id === id); return i?.estado === 'SUGERIDO' ? i : falla(409, 'Ese aviso ya estaba resuelto.'); };
  const pendiente = id => (b.propuesta?.id === id ? b.propuesta : falla(409, 'Esa propuesta ya no está pendiente.'));
  const exigirDias = (d, max) => { if (!(d >= 1 && d <= max)) falla(400, `Tiene que durar entre 1 y ${max} días.`); };
  const exigirLibre = (t, ini) => { if (!libre(t.maquinaId, t, ini, programados())) falla(409, `${maquina(t.maquinaId).nombre} no está disponible el ${fecha(ini)}, o el lote no tiene piso.`); };
  const reemplazar = t => b.confirmaciones.filter(c => c.trabajoId === t.id).forEach(c => { c.estado = 'REEMPLAZADA'; });

  const pedirAcuerdo = (t, antes) => {
    reemplazar(t);
    b.confirmaciones.unshift({ id: ++b.n, token: 'demo-' + b.n, trabajoId: t.id, fechaAnterior: antes, fechaPropuesta: t.inicio, estado: 'PENDIENTE', recordar: false });
  };

  const rutas = [
    [/^imprevistos$/, (_, c) => {
      exigirDias(c.dias, 60);
      if (!c.desde || c.desde < hoy()) falla(400, 'La fecha del imprevisto ya pasó.');
      const i = { id: ++b.n, tipo: c.tipo, loteId: c.tipo === 'LLUVIA' ? c.loteId : null, maquinaId: c.tipo === 'ROTURA' ? c.maquinaId : null, radioKm: c.tipo === 'LLUVIA' ? c.radioKm : 0, desde: c.desde, dias: c.dias, detalle: c.detalle, origen: 'MANUAL' };
      b.imprevistos.push(i);
      procesar(i);
    }],
    [/^imprevistos\/(\d+)\/confirmar$/, (id, c) => { exigirDias(c.dias, 60); const i = sugerido(id); i.dias = c.dias; procesar(i); }],
    [/^imprevistos\/(\d+)\/descartar$/, id => { sugerido(id).estado = 'DESCARTADO'; }],
    [/^propuestas\/(\d+)\/rechazar$/, id => { pendiente(id); b.propuesta = null; anotar('Se rechazó la propuesta. La agenda queda como estaba.'); }],
    [/^propuestas\/(\d+)\/aprobar$/, id => {
      const p = pendiente(id), ids = p.cambios.map(c => c.trabajoId), otros = programados().filter(t => !ids.includes(t.id));
      const ok = p.cambios.every(c => { const t = b.trabajos.find(x => x.id === c.trabajoId); return t.estado === 'PROGRAMADO' && t.inicio === c.inicioAnterior && t.maquinaId === c.maquinaAnteriorId && libre(c.maquinaNuevaId, t, c.inicioNuevo, otros); });
      if (!ok) falla(409, 'La agenda cambió desde que se calculó esta propuesta. Rechazala y registrá el imprevisto de nuevo.');
      for (const c of p.cambios) {
        const t = b.trabajos.find(x => x.id === c.trabajoId);
        Object.assign(t, { inicio: c.inicioNuevo, maquinaId: c.maquinaNuevaId });
        anotar(`Se movió ${describir(t)} del ${fecha(c.inicioAnterior)} al ${fecha(c.inicioNuevo)}.`);
        if (c.inicioAnterior === c.inicioNuevo) continue;
        pedirAcuerdo(t, c.inicioAnterior);
      }
      b.propuesta = null;
    }],
    [/^confirmaciones\/(\d+)\/acordar$/, id => {
      const c = b.confirmaciones.find(x => x.id === id);
      if (c?.estado !== 'OTRA_FECHA') falla(409, 'El cliente no tiene un pedido de fecha pendiente.');
      const t = b.trabajos.find(x => x.id === c.trabajoId);
      exigirLibre(t, c.fechaPedida);
      t.inicio = c.fechaPropuesta = c.fechaPedida;
      c.estado = 'ACEPTADA';
      anotar(`Se acordó ${describir(t)} para el ${fecha(t.inicio)}, la fecha que pidió el cliente.`);
    }],
    [/^cuenta\/guia$/, () => { b.guia = true; }],
    [/^cuenta\/clave$/, () => falla(400, 'En la demo la clave no se puede cambiar.')],
    [/^maquinas$/, (_, c) => { if (!c.nombre?.trim()) falla(400, 'Falta el nombre.'); b.maquinas.push({ id: ++b.n, nombre: c.nombre, labor: c.labor }); }],
    [/^lotes$/, (_, c) => {
      if (![c.cliente, c.nombre, c.localidad].every(x => x?.trim())) falla(400, 'Faltan datos del lote.');
      if (!/^\d{8,15}$/.test(c.telefono ?? '')) falla(400, 'El teléfono lleva solo números, con código de país.');
      if (!(Math.abs(c.latitud) <= 90 && Math.abs(c.longitud) <= 180)) falla(400, 'Revisá la ubicación.');
      if (!(c.hectareas >= 1)) falla(400, 'Faltan las hectáreas.');
      b.lotes.push({ id: ++b.n, cliente: c.cliente, telefono: c.telefono, nombre: c.nombre, localidad: c.localidad, lat: c.latitud, lon: c.longitud, hectareas: c.hectareas });
    }],
    [/^trabajos$/, (_, c) => {
      exigirDias(c.dias, 30);
      if (!c.cultivo?.trim()) falla(400, 'Falta el cultivo.');
      if (!c.inicio || c.inicio < hoy()) falla(400, 'La fecha de inicio ya pasó.');
      const t = { id: ++b.n, loteId: c.loteId, maquinaId: c.maquinaId, cultivo: c.cultivo, inicio: c.inicio, dias: c.dias, limite: c.limite, estado: 'PROGRAMADO' };
      if (!c.limite || t.limite < fin(t)) falla(400, 'El trabajo termina después de la fecha límite.');
      exigirLibre(t, t.inicio);
      b.trabajos.push(t);
      anotar(`Se agendó ${describir(t)} para el ${fecha(t.inicio)}.`);
    }],
    [/^trabajos\/(\d+)\/mover$/, (id, c) => {
      const t = b.trabajos.find(x => x.id === id), m = maquina(c.maquinaId);
      if (!c.inicio || c.inicio < hoy()) falla(400, 'La fecha de inicio ya pasó.');
      if (b.propuesta) falla(409, 'Primero aprobá o descartá la agenda propuesta.');
      if (t?.estado !== 'PROGRAMADO') falla(409, 'Ese trabajo ya estaba cerrado.');
      if (m.labor !== maquina(t.maquinaId).labor) falla(400, `${m.nombre} no hace esa labor.`);
      if (t.inicio === c.inicio && t.maquinaId === m.id) return;
      exigirLibre({ ...t, maquinaId: m.id }, c.inicio);
      const antes = t.inicio, otra = maquina(t.maquinaId).nombre;
      Object.assign(t, { inicio: c.inicio, maquinaId: m.id });
      if (antes === c.inicio) { anotar(`Se pasó ${describir(t)} de ${otra} a ${m.nombre}.`); return; }
      anotar(`Se movió ${describir(t)} del ${fecha(antes)} al ${fecha(c.inicio)}.`);
      pedirAcuerdo(t, antes);
    }],
    [/^trabajos\/(\d+)\/(hecho|cancelado)$/, (id, _, estado) => {
      const t = b.trabajos.find(x => x.id === id);
      if (t?.estado !== 'PROGRAMADO') falla(409, 'Ese trabajo ya estaba cerrado.');
      t.estado = estado.toUpperCase();
      b.confirmaciones.filter(c => c.trabajoId === id && c.estado !== 'ACEPTADA').forEach(c => { c.estado = 'REEMPLAZADA'; });
      anotar(`${estado === 'hecho' ? 'Se terminó' : 'Se canceló'} ${describir(t)}.`);
    }],
    [/^simulador\/lecturas$/, (_, c) => {
      b.lecturas.unshift({ id: ++b.n, loteId: c.loteId, lluviaMm: c.lluviaMm, humedadPct: c.humedadPct, recibida: new Date().toISOString() });
      const dias = diasSinPiso(c.lluviaMm, c.humedadPct), h = hoy();
      const avisado = b.imprevistos.some(i => i.loteId === c.loteId && i.estado === 'SUGERIDO') || vigentes().some(i => i.loteId === c.loteId && i.desde <= h);
      if (dias && !avisado) b.imprevistos.push({ id: ++b.n, tipo: 'LLUVIA', loteId: c.loteId, desde: h, dias, radioKm: RADIO_SENSOR, detalle: `Sensor: ${c.lluviaMm} mm, humedad ${c.humedadPct} %`, origen: 'SENSOR', estado: 'SUGERIDO' });
    }],
  ];
  const pedido = token => b.confirmaciones.find(c => c.token === token) || falla(404, 'No existe ese pedido de confirmación.');
  const verTrabajo = t => { const l = lote(t.loteId); return { id: t.id, maquinaId: t.maquinaId, loteId: t.loteId, labor: maquina(t.maquinaId).labor, cultivo: t.cultivo, lote: l.nombre, localidad: l.localidad, cliente: l.cliente, hectareas: l.hectareas, inicio: t.inicio, dias: t.dias, limite: t.limite }; };

  /* Pronóstico inventado: el mismo frente que usan las pruebas (e2e/pronostico-falso.mjs), en la grilla de Grilla.java. */
  const TORMENTAS = [[1, -33.6, -65.3, 14, 0.4], [2, -33.4, -64.75, 44, 0.3], [3, -33.1, -63.9, 16, 0.4], [6, -33.8, -64.3, 12, 0.6]];
  function pronosticar() {
    if (!b.lotes.length) falla(404, 'No existe ningún lote para pronosticar.');
    const lat = b.lotes.map(l => l.lat), lon = b.lotes.map(l => l.lon);
    for (let paso = 0.25; ; paso *= 2) {
      const latitud = Math.floor((Math.min(...lat) - 0.6) / paso) * paso, longitud = Math.floor((Math.min(...lon) - 1.1) / paso) * paso;
      const filas = Math.ceil((Math.max(...lat) + 0.6 - latitud) / paso) + 1, columnas = Math.ceil((Math.max(...lon) + 1.1 - longitud) / paso) + 1;
      if (filas * columnas > 160) continue;
      const mm = d => Array.from({ length: filas * columnas }, (_, i) => TORMENTAS.filter(t => t[0] === d).reduce((s, [, y, x, m, w]) =>
        s + m * Math.exp(-((latitud + Math.floor(i / columnas) * paso - y) ** 2 + (longitud + (i % columnas) * paso - x) ** 2) / (2 * w * w)), 0));
      const milimetros = [0, 1, 2, 3, 4, 5, 6].map(mm);
      return { latitud, longitud, paso, filas, columnas, dias: milimetros.map((_, d) => sumar(hoy(), d)), milimetros, probabilidad: milimetros.map(v => v.map(m => Math.min(95, Math.round(m * 3)))), actualizado: new Date().toISOString() };
    }
  }

  return {
    demo: true,
    async pronostico() { return pronosticar(); },
    async entrar() { sesion = true; try { localStorage.setItem(LLAVE + '-sesion', '1'); } catch { /* en memoria */ } },
    async salir() { sesion = false; try { localStorage.removeItem(LLAVE + '-sesion'); } catch { /* en memoria */ } },
    async cuenta() { return sesion ? { nombre: 'Juan Demaría', email: 'demo@piso.example', guiaVista: !!b.guia } : falla(401, 'Tenés que entrar.'); },
    reiniciar() { b = inicial(); guardar(); },
    vaciar() { b = { ...inicial(), lotes: [], maquinas: [], trabajos: [], imprevistos: [], propuesta: null, confirmaciones: [], lecturas: [], historial: [], guia: true }; guardar(); },
    async ver() {
      const p = b.propuesta;
      return structuredClone({
        hoy: hoy(), maquinas: b.maquinas, lotes: b.lotes.map(({ lat, lon, ...l }) => ({ ...l, latitud: lat, longitud: lon })), trabajos: programados().map(verTrabajo), calculando: false,
        imprevistos: [...b.imprevistos.filter(i => i.estado === 'SUGERIDO'), ...vigentes()].map(i => ({ ...i, donde: donde(i) })),
        propuesta: p && { id: p.id, motivo: donde(b.imprevistos.find(i => i.id === p.imprevistoId)), cambios: p.cambios.map(c => { const t = b.trabajos.find(x => x.id === c.trabajoId); return { ...c, cliente: lote(t.loteId).cliente, lote: lote(t.loteId).nombre, maquinaAnterior: maquina(c.maquinaAnteriorId).nombre, maquinaNueva: maquina(c.maquinaNuevaId).nombre, dias: t.dias }; }) },
        confirmaciones: b.confirmaciones.filter(c => c.estado !== 'REEMPLAZADA').map(c => { const t = verTrabajo(b.trabajos.find(x => x.id === c.trabajoId)); return { ...c, cliente: t.cliente, labor: t.labor, cultivo: t.cultivo, lote: t.lote }; }),
        lecturas: b.lecturas.slice(0, 6).map(l => ({ ...l, lote: lote(l.loteId).nombre })), historial: b.historial.slice(0, 40),
      });
    },
    async enviar(ruta, cuerpo = {}) {
      for (const [patron, accion] of rutas) {
        const m = ruta.match(patron);
        if (m) { accion(m[1] && +m[1], cuerpo, m[2]); guardar(); return; }
      }
      falla(404, 'No existe esa acción.');
    },
    async pedido(token) { const c = pedido(token), t = verTrabajo(b.trabajos.find(x => x.id === c.trabajoId)); return { ...c, cliente: t.cliente, labor: t.labor, cultivo: t.cultivo, lote: t.lote, dias: t.dias }; },
    async responder(token, r) {
      const c = pedido(token), t = b.trabajos.find(x => x.id === c.trabajoId), quien = lote(t.loteId).cliente;
      if (c.estado !== 'PENDIENTE') falla(409, 'Este pedido ya fue respondido o quedó reemplazado por otro.');
      if (!r.acepta && (!r.fecha || r.fecha < hoy())) falla(400, 'Elegí una fecha de hoy en adelante.');
      c.comentario = r.comentario;
      if (r.acepta) { c.estado = 'ACEPTADA'; anotar(`${quien} aceptó el ${fecha(c.fechaPropuesta)}.`); }
      else { c.estado = 'OTRA_FECHA'; c.fechaPedida = r.fecha; anotar(`${quien} pidió pasar al ${fecha(r.fecha)}.`); }
      guardar();
    },
  };
})();
