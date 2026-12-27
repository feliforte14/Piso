{
const $ = id => document.getElementById(id);
const e = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const DIAS = 14;
const LABOR = { SIEMBRA: 'Siembra', PULVERIZACION: 'Pulverización', COSECHA: 'Cosecha' };
const dia = s => new Date(s + 'T12:00:00');
const sumar = (s, n) => { const d = dia(s); d.setDate(d.getDate() + n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const entre = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);
const corto = s => `${dia(s).toLocaleDateString('es-AR', { weekday: 'short' })} ${dia(s).getDate()}/${dia(s).getMonth() + 1}`;
const largo = s => dia(s).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const hora = s => new Date(s).toLocaleString('es-AR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
const plural = (n, uno, muchos) => `${n} ${n === 1 ? uno : muchos}`;

let a = null, error = '', reloj = null, espera = 0, pagina = 0, quitarToast = null;

function avisar(t) { clearTimeout(quitarToast); $('toast').textContent = t; $('toast').classList.add('ver'); quitarToast = setTimeout(() => $('toast').classList.remove('ver'), 3200); }

function mostrar(id) {
  for (const m of ['contratista', 'cliente', 'entrada']) $(m).hidden = m !== id;
  $('abajo').hidden = id !== 'contratista';
}

let cuenta = null;
async function iniciar() {
  try { cuenta = await api.cuenta(); }
  catch (x) {
    if (x.estado !== 401) { mostrar('entrada'); $('e-clave').textContent = x.message; return; }
    pedirEntrada();
    return;
  }
  const letras = cuenta.nombre.split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  $('b-cuenta').textContent = letras;
  $('t-cuenta').textContent = cuenta.nombre;
  $('c-correo').textContent = cuenta.email;
  await refrescar();
  if (a && !cuenta.guiaVista && !$('d-bienvenida').open) $('d-bienvenida').showModal();
}
function pedirEntrada() { clearTimeout(reloj); a = null; cuenta = null; document.querySelectorAll('dialog[open]').forEach(d => d.close()); mostrar('entrada'); }

async function refrescar() {
  clearTimeout(reloj);
  try {
    const nueva = await api.ver();
    const cambio = JSON.stringify(nueva) !== JSON.stringify(a);
    a = nueva;
    if ($('contratista').hidden) mostrar('contratista');
    if (cambio || error) { error = ''; pintar(); }
  } catch (x) {
    if (x.estado === 401) { pedirEntrada(); return; }
    if (a) { error = x.message; avisos(); }
    else { mostrar('contratista'); $('titular').textContent = 'No pude cargar la agenda'; }
  }
  // El cálculo llega por JMS: después de una acción se consulta seguido y luego se afloja.
  reloj = setTimeout(refrescar, a?.calculando || espera-- > 0 ? 500 : 8000);
}

async function hacer(ruta, cuerpo, donde) {
  try { await api.enviar(ruta, cuerpo); espera = 6; await refrescar(); return true; }
  catch (x) {
    if (donde) donde.textContent = x.message; else { error = x.message; avisos(); }
    return false;
  }
}

function pintar() { titular(); avisos(); hoy(); mapa(); tablero(); porDia(); opciones(); efecto(); confirmaciones(); listas(); }

function titular() {
  const sugeridos = a.imprevistos.filter(i => i.estado === 'SUGERIDO').length;
  const pedidos = a.confirmaciones.filter(c => c.estado === 'OTRA_FECHA').length;
  $('titular').textContent = a.calculando ? 'Calculando la nueva agenda'
    : !a.trabajos.length ? 'Armemos tu agenda'
    : a.propuesta ? `${plural(a.propuesta.cambios.length, 'trabajo para mover', 'trabajos para mover')}`
    : sugeridos ? 'Un sensor avisa que no hay piso'
    : pedidos ? `${plural(pedidos, 'cliente pide', 'clientes piden')} otra fecha`
    : `Agenda al día, ${plural(a.trabajos.length, 'trabajo', 'trabajos')}`;
}

const atraso = c => { const n = entre(c.inicioAnterior, c.inicioNuevo); return n ? `${plural(n, 'día', 'días')} después` : 'mismo día'; };

function avisos() {
  if (document.activeElement?.matches('#avisos input')) return;
  const pasos = [
    ['maquinas', 'Cargá tus máquinas', 'Con qué trabajás y qué labor hace cada una.', 'd-maquina', 'Cargar máquina'],
    ['lotes', 'Cargá un cliente y su lote', 'Con la ubicación se sabe a quién alcanza la lluvia.', 'd-lote', 'Cargar lote'],
    ['trabajos', 'Agendá el primer trabajo', 'Con la fecha límite se calcula qué mover primero.', 'd-trabajo', 'Agendar'],
  ];
  const falta = pasos.findIndex(p => !a[p[0]].length);
  // Si solo se terminaron los trabajos, la persona ya conoce la app.
  const inicio = falta < 0 || (falta === 2 && a.historial.some(x => /^Se (terminó|canceló)/.test(x.texto))) ? '' : `<div class="pasos"><div><h2>Primeros pasos</h2><p>${falta} de 3 listos</p></div><ol>${pasos.map(([k, t, d, dlg, b], i) =>
    `<li><div><b>${t}</b><small>${d}</small></div>${a[k].length ? '<span class="hecho">Listo</span>' : i === falta ? `<button class="fuerte" data-abrir="${dlg}">${b}</button>` : ''}</li>`).join('')}</ol></div>`;
  const sug = a.imprevistos.filter(i => i.estado === 'SUGERIDO').map(i => `
    <div class="lluvia"><div><h2>¿Hay piso en ${e(i.donde)}?</h2><p>${e(i.detalle)}. Alcanza a los lotes hasta ${i.radioKm} km.</p></div>
    <div class="acciones"><label>Días sin piso <input id="dias-${i.id}" type="number" min="1" max="60" value="${i.dias}"></label>
    <button class="fuerte" data-confirmar="${i.id}">No hay piso, recalcular</button><button data-descartar="${i.id}">Se puede entrar</button></div></div>`);
  const p = a.propuesta;
  const tarde = p?.cambios.filter(c => c.fueraDePlazo).length;
  const prop = p ? `<div class="propuesta"><div><h2>Agenda propuesta por ${e(p.motivo)}</h2><p>${tarde ? `${plural(tarde, 'trabajo no llega', 'trabajos no llegan')} a su fecha límite.` : 'Todos los trabajos llegan a su fecha límite.'}</p></div><ul>${p.cambios.map(c => `
    <li><div><b>${e(c.lote)}</b><small>${e(c.cliente)}, ${atraso(c)}${c.maquinaAnterior !== c.maquinaNueva ? `, pasa a ${e(c.maquinaNueva)}` : ''}</small>${c.fueraDePlazo ? '<span class="tarde">termina fuera de plazo</span>' : ''}</div>
    <span class="salto"><s>${corto(c.inicioAnterior)}</s> → ${corto(c.inicioNuevo)}</span></li>`).join('')}</ul>
    <div class="acciones"><button class="fuerte" data-aprobar="${p.id}">Aprobar y avisar a clientes</button><button data-rechazar="${p.id}">Dejar como está</button></div></div>` : '';
  $('avisos').innerHTML = (error ? `<div class="aviso-error" role="alert">${e(error)}</div>` : '') + inicio + prop + sug.join('');
}

const cubre = (inicio, dias, f) => entre(inicio, f) >= 0 && entre(inicio, f) < dias;
const rotura = (m, f) => a.imprevistos.find(i => i.maquinaId === m.id && i.estado !== 'SUGERIDO' && cubre(i.desde, i.dias, f));

function hoy() {
  $('t-hoy').hidden = !a.maquinas.length;
  $('hoy').innerHTML = a.maquinas.map(m => {
    const mios = a.trabajos.filter(t => t.maquinaId === m.id);
    const t = mios.find(x => cubre(x.inicio, x.dias, a.hoy)), sig = mios.find(x => x.inicio > a.hoy), rota = rotura(m, a.hoy);
    const luego = sig ? `Sigue ${e(sig.lote)}, ${corto(sig.inicio)}` : 'Sin más trabajos agendados';
    return `<li><b>${e(m.nombre)}</b><div>${rota ? `<span class="parada">Fuera de servicio hasta el ${corto(sumar(rota.desde, rota.dias - 1))}</span>`
      : t ? `${e(t.lote)}, ${e(t.localidad)}<small>${LABOR[t.labor]} de ${e(t.cultivo)}, día ${entre(t.inicio, a.hoy) + 1} de ${t.dias}</small>` : 'Libre'}<small>${luego}</small></div></li>`;
  }).join('');
}

/* Esquema a escala: solo lotes y distancias, sin caminos. */
function mapa() {
  const svg = $('mapa'), W = svg.clientWidth, H = svg.clientHeight;
  $('mapa-marco').hidden = !a.lotes.length;
  if (!W || !a.lotes.length) return;
  const lat0 = a.lotes.reduce((s, l) => s + l.latitud, 0) / a.lotes.length, kx = 111.32 * Math.cos(lat0 * Math.PI / 180), ky = 110.57;
  const xs = a.lotes.map(l => l.longitud * kx), ys = a.lotes.map(l => -l.latitud * ky);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const esc = Math.min((W - 150) / Math.max(x1 - x0, 10), (H - 90) / Math.max(y1 - y0, 10));
  const px = l => [W / 2 + (l.longitud * kx - (x0 + x1) / 2) * esc, H / 2 + (-l.latitud * ky - (y0 + y1) / 2) * esc];
  const mueve = new Set((a.propuesta?.cambios ?? []).map(c => a.trabajos.find(t => t.id === c.trabajoId)?.loteId));
  const lluvias = a.imprevistos.filter(i => i.loteId);
  let h = lluvias.map(i => { const l = a.lotes.find(x => x.id === i.loteId), [x, y] = px(l); return `<circle class="zona${i.estado === 'SUGERIDO' ? ' sugerida' : ''}" cx="${x}" cy="${y}" r="${Math.max(i.radioKm * esc, 14)}"/>`; }).join('');
  h += a.maquinas.map(m => { const p = a.trabajos.filter(t => t.maquinaId === m.id).map(t => px(a.lotes.find(l => l.id === t.loteId)).join()); return p.length > 1 ? `<polyline class="ruta" points="${p.join(' ')}"/>` : ''; }).join('');
  const cajas = a.lotes.map(l => { const [x, y] = px(l); return [x - 8, y - 8, x + 8, y + 8]; });
  h += a.lotes.map(l => {
    const [x, y] = px(l), t = a.trabajos.find(z => z.loteId === l.id), w = l.nombre.length * 7.6;
    const lugares = [[x + 13, y + 5, 'start'], [x - 13, y + 5, 'end'], [x, y + 25, 'middle'], [x, y - 14, 'middle']];
    const caja = ([tx, ty, an]) => { const i = an === 'start' ? tx : an === 'end' ? tx - w : tx - w / 2; return [i, ty - 13, i + w, ty + 4]; };
    const ok = lugares.find(q => { const c = caja(q); return c[0] > 4 && c[2] < W - 4 && !cajas.some(o => c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]); }) ?? lugares[0];
    cajas.push(caja(ok));
    const color = mueve.has(l.id) ? 'var(--cambio)' : t ? { SIEMBRA: 'var(--siembra)', PULVERIZACION: 'var(--pulv)', COSECHA: 'var(--cosecha)' }[t.labor] : 'var(--fondo)';
    return `<circle cx="${x}" cy="${y}" r="8" fill="${color}" stroke="var(--tinta)" stroke-width="1.5"/><text x="${ok[0]}" y="${ok[1]}" text-anchor="${ok[2]}">${e(l.nombre)}</text>`;
  }).join('');
  h += `<path d="M16 ${H - 14}h${20 * esc}" stroke="var(--suave)" stroke-width="2"/><text class="escala" x="16" y="${H - 22}">20 km</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = h;
  $('mapa-pie').innerHTML = lluvias.length ? lluvias.map(i => `<b>${i.estado === 'SUGERIDO' ? 'Aviso de lluvia' : 'Sin piso'}</b> en ${e(i.donde)}${i.radioKm ? ` y ${i.radioKm} km a la redonda` : ''}${i.estado === 'SUGERIDO' ? ', sin confirmar' : `, hasta el ${corto(sumar(i.desde, i.dias - 1))}`}`).join('<br>') : 'Sin avisos de lluvia. Las líneas unen los trabajos de cada máquina, en orden.';
}

function tablero() {
  const cambios = new Map((a.propuesta?.cambios ?? []).map(c => [c.trabajoId, c]));
  const clase = f => (dia(f).getDay() % 6 ? '' : ' finde');
  const base = sumar(a.hoy, pagina * DIAS);
  const fechas = Array.from({ length: DIAS }, (_, i) => sumar(base, i));
  $('t-agenda').textContent = `Agenda del ${corto(base)} al ${corto(fechas[DIAS - 1])}`;
  $('b-antes').disabled = !pagina;
  let fila = 2;
  let h = '<div class="maquina" style="border:0;grid-row:1;grid-column:1"></div>' + fechas.map((f, i) =>
    `<div class="dia${clase(f)}${f === a.hoy ? ' hoyes' : ''}" style="grid-row:1;grid-column:${i + 2}">${f === a.hoy ? 'hoy' : dia(f).toLocaleDateString('es-AR', { weekday: 'short' })}<b>${dia(f).getDate()}/${dia(f).getMonth() + 1}</b></div>`).join('');
  for (const m of a.maquinas) {
    const entran = a.trabajos.filter(t => cambios.get(t.id)?.maquinaNuevaId === m.id), carriles = entran.length ? 2 : 1;
    h += `<div class="maquina" style="grid-row:${fila}/span ${carriles};grid-column:1">${e(m.nombre)}<small>${LABOR[m.labor]}</small></div>`;
    h += fechas.map((f, i) => `<div class="celda${clase(f)}${rotura(m, f) ? ' rota' : ''}" style="grid-row:${fila}/span ${carriles};grid-column:${i + 2}"></div>`).join('');
    const ficha = (t, inicio, carril, tipo) => {
      const ini = entre(base, inicio), desde = Math.max(0, ini), hasta = Math.min(DIAS, ini + t.dias);
      if (hasta <= desde) return '';
      const uno = hasta - desde === 1;
      return `<button class="trabajo ${tipo}${uno ? ' uno' : ''}" data-trabajo="${t.id}" title="${e(t.lote)}, ${e(t.cliente)}. Límite ${corto(t.limite)}" style="grid-row:${fila + carril};grid-column:${desde + 2}/${hasta + 2}"><b>${e(t.lote)}</b><span>${e(t.cultivo)}</span>${uno ? '' : `<span>límite ${corto(t.limite)}</span>`}</button>`;
    };
    h += a.trabajos.filter(t => t.maquinaId === m.id).map(t => ficha(t, t.inicio, 0, cambios.has(t.id) ? 'sale' : t.labor)).join('');
    h += entran.map(t => ficha(t, cambios.get(t.id).inicioNuevo, 1, 'entra')).join('');
    fila += carriles;
  }
  const x = $('tablero').scrollLeft;
  $('tablero').innerHTML = h;
  $('tablero').scrollLeft = x;
  flechas();
}

/* Une cada trabajo que sale con su lugar nuevo. */
function flechas() {
  const tb = $('tablero');
  $('flechas')?.remove();
  const pares = [...tb.querySelectorAll('.entra')].map(n => [tb.querySelector(`.sale[data-trabajo="${n.dataset.trabajo}"]`), n]).filter(p => p[0]);
  if (!pares.length || !tb.clientWidth) return;
  const d = pares.map(([v, n]) => {
    const x = v.offsetLeft + v.offsetWidth / 2, y = v.offsetTop + v.offsetHeight, x2 = n.offsetLeft - 3, y2 = n.offsetTop + n.offsetHeight / 2;
    return x2 > x ? `M${x} ${y}V${y2}H${x2}` : `M${x} ${y}V${n.offsetTop - 2}`;
  });
  tb.insertAdjacentHTML('beforeend', `<svg id="flechas" width="${tb.scrollWidth}" height="${tb.scrollHeight}" aria-hidden="true"><defs><marker id="punta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z"/></marker></defs>${d.map(p => `<path d="${p}" marker-end="url(#punta)"/>`).join('')}</svg>`);
}

/* En el celular la grilla no entra: la misma agenda, día por día. */
function porDia() {
  const cambios = new Map((a.propuesta?.cambios ?? []).map(c => [c.trabajoId, c]));
  const base = sumar(a.hoy, pagina * DIAS), tope = sumar(base, DIAS), maq = id => e(a.maquinas.find(m => m.id === id).nombre), items = [];
  for (const t of a.trabajos) {
    const c = cambios.get(t.id);
    items.push({ f: t.inicio < a.hoy ? a.hoy : t.inicio, t, tipo: c ? 'sale' : t.labor, nota: c ? `pasa al ${corto(c.inicioNuevo)}` : `${plural(t.dias, 'día', 'días')}, límite ${corto(t.limite)}`, m: maq(t.maquinaId) });
    if (c) items.push({ f: c.inicioNuevo, t, tipo: 'entra', nota: `viene del ${corto(t.inicio)}`, m: maq(c.maquinaNuevaId) });
  }
  const dias = [...new Set(items.map(i => i.f))].filter(f => f >= base && f < tope).sort();
  $('porDia').innerHTML = dias.map(f => `<h3>${f === a.hoy ? 'Hoy, ' : ''}${largo(f)}</h3>` + items.filter(i => i.f === f).map(i =>
    `<button data-trabajo="${i.t.id}"><i class="${i.tipo}"></i><span><b>${i.tipo === 'sale' ? `<s>${e(i.t.lote)}</s>` : e(i.t.lote)}</b><small>${i.m}, ${e(i.t.cultivo)}</small><small>${i.nota}</small></span></button>`).join('')).join('') || '<p class="vacio">No hay trabajos en estos días.</p>';
}

function efecto() {
  const mm = +$('s-lluvia').value, hu = +$('s-humedad').value, n = mm >= 60 ? 3 : mm >= 35 ? 2 : mm >= 20 || hu >= 38 ? 1 : 0;
  $('s-efecto').textContent = n ? `Con esta lectura se sugieren ${plural(n, 'día', 'días')} sin piso, salvo que el lote ya tenga un aviso.` : 'Con esta lectura no se genera ningún aviso.';
}

function opciones() {
  const lotes = a.lotes.map(l => `<option value="${l.id}">${e(l.nombre)}, ${e(l.localidad)} (${e(l.cliente)})</option>`).join('');
  const maquinas = a.maquinas.map(m => `<option value="${m.id}">${e(m.nombre)}</option>`).join('');
  const pueblos = [...new Set(a.lotes.map(l => l.localidad))].sort().map(p => `<option value="${e(p)}">`).join('');
  if ($('localidades').innerHTML !== pueblos) $('localidades').innerHTML = pueblos;
  for (const [id, h] of [['s-lote', lotes], ['i-lote', lotes], ['n-lote', lotes], ['i-maquina', maquinas], ['n-maquina', maquinas]]) {
    const s = $(id), v = s.value;
    if (s.dataset.h !== h) { s.dataset.h = h; s.innerHTML = h; if (v) s.value = v; }
  }
  for (const id of ['i-desde', 'n-inicio', 'n-limite']) { $(id).min = a.hoy; if (!$(id).value) $(id).value = a.hoy; }
}

const enlace = c => location.origin + location.pathname + '#c-' + c.token;
const mensaje = c => `Hola ${c.cliente}. ${LABOR[c.labor]} de ${c.cultivo} en ${c.lote}: hay que pasarla del ${largo(c.fechaAnterior)} al ${largo(c.fechaPropuesta)}. ¿Te sirve? ${api.demo ? 'https://piso.example/confirmar' : enlace(c)}`;

function confirmaciones() {
  const texto = c => ({
    PENDIENTE: c.recordar ? 'Sin respuesta, conviene recordarle' : 'Esperando respuesta',
    ACEPTADA: 'Aceptado', OTRA_FECHA: `Pide el ${c.fechaPedida ? corto(c.fechaPedida) : ''}`,
  })[c.estado];
  const faltan = a.confirmaciones.filter(c => c.estado === 'OTRA_FECHA' || c.recordar).length;
  $('n-clientes').textContent = faltan || '';
  const orden = { OTRA_FECHA: 0, PENDIENTE: 1, ACEPTADA: 2 };
  $('confirmaciones').innerHTML = [...a.confirmaciones].sort((x, y) => orden[x.estado] - orden[y.estado]).map(c => `
    <article class="pedido ${c.estado}"><div><h3>${e(c.cliente)}</h3><small>${LABOR[c.labor]} en ${e(c.lote)}, ${corto(c.fechaAnterior)} → ${corto(c.fechaPropuesta)}</small></div>
    <span class="estado">${texto(c)}</span>${c.comentario ? `<p>“${e(c.comentario)}”</p>` : ''}
    ${c.estado === 'PENDIENTE' ? `<p class="globo">${e(mensaje(c))}</p><div class="acciones">${api.demo ? '' : `<a class="boton" target="_blank" rel="noopener" href="https://wa.me/${e(c.telefono)}?text=${encodeURIComponent(mensaje(c))}">Abrir WhatsApp</a>`}
      <button data-copiar="${c.id}">Copiar mensaje</button><button data-cliente="${e(c.token)}">Ver como cliente</button></div>` : ''}
    ${c.estado === 'OTRA_FECHA' ? `<div class="acciones"><button class="fuerte" data-acordar="${c.id}">Pasar al ${corto(c.fechaPedida)}</button></div>` : ''}</article>`).join('')
    || '<p class="vacio">Cuando apruebes un cambio, acá aparece el mensaje para cada cliente y su respuesta.</p>';
}

function listas() {
  $('lecturas').innerHTML = a.lecturas.map(l => `<li>${e(l.lote)}: ${Math.round(l.lluviaMm)} mm, humedad ${Math.round(l.humedadPct)} %<small>${hora(l.recibida)}</small></li>`).join('');
  $('historial').innerHTML = a.historial.map(x => `<li>${e(x.texto)}<small>${hora(x.creado)}</small></li>`).join('');
}

function detalle(id) {
  const t = a.trabajos.find(x => x.id === id);
  if (!t) return;
  $('detalle').innerHTML = `<h2>${e(t.lote)}</h2><dl><dt>Labor</dt><dd>${LABOR[t.labor]} de ${e(t.cultivo)}</dd><dt>Cliente</dt><dd>${e(t.cliente)}</dd>
    <dt>Lugar</dt><dd>${e(t.localidad)}, ${t.hectareas} ha</dd><dt>Fechas</dt><dd>${corto(t.inicio)} al ${corto(sumar(t.inicio, t.dias - 1))}</dd><dt>Límite</dt><dd>${corto(t.limite)}</dd></dl>
    <div class="acciones"><button class="fuerte" data-cierre="hecho" data-id="${t.id}">Marcar terminado</button><button data-cierre="cancelado" data-id="${t.id}">Cancelar el trabajo</button><button data-cerrar>Volver</button></div>`;
  $('d-detalle').showModal();
}

/* Lo que ve el cliente al abrir el enlace. */
async function vistaCliente(token) {
  $('toast').classList.remove('ver');
  clearTimeout(reloj);
  mostrar('cliente');
  const volver = a ? '<button type="button" class="enlace" data-volver>Volver a la agenda del contratista</button>' : '';
  let c;
  try { c = await api.pedido(token); }
  catch (x) { $('cliente').innerHTML = `<div class="tarjeta"><p class="marca">Piso</p><h1>No encontramos este pedido</h1><p>${e(x.message)}</p>${volver}</div>`; return; }
  const trabajo = `${LABOR[c.labor]} de ${e(c.cultivo)} en ${e(c.lote)}`;
  const cierre = { ACEPTADA: 'Listo, quedó acordado', OTRA_FECHA: 'Le pasamos tu pedido al contratista', REEMPLAZADA: 'Este pedido ya no corre' }[c.estado];
  const hojita = (f, tipo) => `<div class="fecha ${tipo}">${dia(f).toLocaleDateString('es-AR', { weekday: 'long' })}<b>${dia(f).getDate()}</b>${dia(f).toLocaleDateString('es-AR', { month: 'long' })}</div>`;
  $('cliente').innerHTML = `<form class="tarjeta" id="f-respuesta"><p class="marca">Piso</p><h1>${cierre || `Hola, ${e(c.cliente)}`}</h1><p>${c.estado === 'PENDIENTE' ? 'Hay que cambiar la fecha de este trabajo: ' : ''}${trabajo}, ${plural(c.dias, 'día', 'días')}.</p>
    ${c.estado === 'REEMPLAZADA' ? '<p>El contratista cambió la agenda. Si hace falta, te va a mandar otro enlace.</p>'
      : c.estado === 'PENDIENTE' ? `<div class="fechas">${hojita(c.fechaAnterior, 'vieja')}${hojita(c.fechaPropuesta, 'nueva')}</div>` : `<div class="fechas una">${hojita(c.estado === 'OTRA_FECHA' ? c.fechaPedida : c.fechaPropuesta, 'nueva')}</div>`}
    ${c.estado === 'PENDIENTE' ? `<button class="fuerte" name="acepta" value="si">Me sirve esta fecha</button>
      <div class="alternativa"><label>Prefiero otra fecha <input id="r-fecha" name="fecha" type="date" value="${c.fechaPropuesta}"></label>
      <label>Comentario (opcional) <input id="r-comentario" name="comentario" maxlength="200"></label>
      <button name="acepta" value="no">Pedir esa fecha</button></div>` : ''}<p class="error" role="alert"></p>${volver}</form>`;
  $('f-respuesta').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, si = ev.submitter?.value === 'si';
    try { await api.responder(token, { acepta: si, fecha: si ? null : f.fecha.value || null, comentario: f.comentario.value || null }); vistaCliente(token); }
    catch (x) { f.querySelector('.error').textContent = x.message; }
  };
}

function abrir(id) { const d = $(id); d.querySelector('.error').textContent = ''; d.showModal(); }
function segunTipo() {
  const t = $('f-imprevisto').tipo.value;
  document.querySelectorAll('[data-tipo]').forEach(l => { l.hidden = l.dataset.tipo !== t; });
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.abrir) abrir(d.abrir);
  else if (d.ir) $(d.ir).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  else if ('cerrar' in d) b.closest('dialog').close();
  else if ('volver' in d) { history.replaceState(null, '', location.pathname); a = null; iniciar(); }
  else if (d.trabajo) detalle(+d.trabajo);
  else if (d.cliente) vistaCliente(d.cliente);
  else if (d.copiar) {
    const c = a.confirmaciones.find(x => x.id === +d.copiar);
    try { await navigator.clipboard.writeText(mensaje(c)); b.textContent = 'Copiado'; }
    catch { error = 'No pude copiar. El mensaje es: ' + mensaje(c); avisos(); }
  } else {
    const [ruta, cuerpo] = d.confirmar ? [`imprevistos/${d.confirmar}/confirmar`, { dias: +$('dias-' + d.confirmar).value }]
      : d.descartar ? [`imprevistos/${d.descartar}/descartar`] : d.aprobar ? [`propuestas/${d.aprobar}/aprobar`]
      : d.rechazar ? [`propuestas/${d.rechazar}/rechazar`] : d.acordar ? [`confirmaciones/${d.acordar}/acordar`]
      : d.cierre ? [`trabajos/${d.id}/${d.cierre}`] : [];
    if (!ruta) return;
    b.disabled = true;
    if (await hacer(ruta, cuerpo)) avisar(d.confirmar ? 'Imprevisto registrado' : d.descartar ? 'Aviso descartado' : d.aprobar ? 'Agenda actualizada. Falta avisar a los clientes' : d.rechazar ? 'La agenda queda como estaba' : d.acordar ? 'Fecha acordada' : d.cierre === 'hecho' ? 'Trabajo terminado' : 'Trabajo cancelado');
    b.disabled = false;
    if (d.cierre) $('d-detalle').close();
  }
});

for (const [boton, dialogo] of [['b-imprevisto', 'd-imprevisto'], ['b-trabajo', 'd-trabajo'], ['b-lote', 'd-lote'], ['b-maquina', 'd-maquina']]) $(boton).onclick = () => {
  if (!a) return;
  // Sin lotes o sin máquinas no hay nada para elegir en esos formularios.
  if (['d-imprevisto', 'd-trabajo'].includes(dialogo) && !(a.lotes.length && a.maquinas.length)) { avisar('Primero cargá una máquina y un lote'); return; }
  abrir(dialogo);
};
$('f-imprevisto').onchange = segunTipo;
const NUMEROS = ['loteId', 'maquinaId', 'radioKm', 'dias', 'lluviaMm', 'humedadPct', 'hectareas', 'latitud', 'longitud'];
const datos = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v === '' ? null : NUMEROS.includes(k) ? +v : v]));
for (const [f, ruta, listo] of [['f-imprevisto', 'imprevistos', 'Imprevisto registrado'], ['f-trabajo', 'trabajos', 'Trabajo agendado'], ['f-lote', 'lotes', 'Lote guardado'], ['f-maquina', 'maquinas', 'Máquina guardada'], ['f-cambio', 'cuenta/clave', 'Clave cambiada']]) $(f).onsubmit = async ev => {
  ev.preventDefault();
  if (await hacer(ruta, datos(ev.target), ev.target.querySelector('.error'))) { ev.target.closest('dialog').close(); avisar(listo); if (['f-lote', 'f-maquina', 'f-cambio'].includes(f)) ev.target.reset(); }
};
$('f-sensor').onsubmit = async ev => { ev.preventDefault(); if (await hacer('simulador/lecturas', datos(ev.target))) avisar('Lectura enviada'); };
$('f-sensor').oninput = () => { $('o-lluvia').textContent = $('s-lluvia').value + ' mm'; $('o-humedad').textContent = $('s-humedad').value + ' %'; efecto(); };
$('l-localidad').onchange = ev => {
  const l = a.lotes.find(x => x.localidad.toLowerCase() === ev.target.value.trim().toLowerCase());
  if (l) { $('l-latitud').value = l.latitud; $('l-longitud').value = l.longitud; }
};
$('b-antes').onclick = () => { pagina = Math.max(0, pagina - 1); tablero(); porDia(); };
$('b-despues').onclick = () => { pagina++; tablero(); porDia(); };
const medidas = new ResizeObserver(() => { if (a && !$('contratista').hidden) { mapa(); flechas(); } });
medidas.observe($('mapa-marco'));
medidas.observe($('tablero'));
$('f-clave').onsubmit = async ev => {
  ev.preventDefault();
  $('e-clave').textContent = '';
  $('b-entrar').disabled = true;
  try { await api.entrar($('correo').value, $('clave').value); $('clave').value = api.demo ? 'demo' : ''; await iniciar(); }
  catch (x) { $('e-clave').textContent = x.message; }
  $('b-entrar').disabled = false;
};
$('ver-clave').onchange = ev => { $('clave').type = ev.target.checked ? 'text' : 'password'; };
$('b-cuenta').onclick = () => cuenta && abrir('d-cuenta');
$('b-salir').onclick = async () => { try { await api.salir(); } catch { /* si ya venció, igual se sale */ } pedirEntrada(); };

/* Guía: señala partes reales de la pantalla, las que se ven en ese tamaño. */
const PASOS = [
  ['#avisos > *, #s-hoy .columna', 'Qué necesita tu atención', 'Acá aparecen los avisos de lluvia y las agendas propuestas. Si no hay nada pendiente, ves qué hace hoy cada máquina.'],
  ['#mapa-marco', 'A quién alcanza la lluvia', 'El círculo marca los lotes sin piso. En naranja, los trabajos que habría que mover.'],
  ['#tablero, #porDia', 'La agenda', 'Cada trabajo muestra su fecha límite. Tocalo para ver el detalle o marcarlo como terminado.'],
  ['#b-imprevisto', 'Cuando algo cambia', 'Avisá que no hay piso o que se rompió una máquina. Se calcula una agenda nueva y no cambia nada hasta que la apruebes.'],
  ['#s-clientes', 'El acuerdo con el cliente', 'Al aprobar tenés un mensaje listo para WhatsApp. El cliente acepta o pide otra fecha desde un enlace, sin crear una cuenta.'],
];
let paso = -1, pasos = [], antesDeGuia = null;
const visible = sel => [...document.querySelectorAll(sel)].find(x => x.offsetParent && x.offsetHeight);
function guiar(n) {
  if (n < 0 || n >= pasos.length) {
    paso = -1; $('guia').hidden = true; antesDeGuia?.focus?.();
    if (cuenta && !cuenta.guiaVista) { cuenta.guiaVista = true; api.enviar('cuenta/guia').catch(() => {}); }
    scrollTo({ top: 0 });
    return;
  }
  paso = n;
  const [sel, titulo, texto] = pasos[n];
  $('guia').hidden = false;
  $('g-paso').textContent = `${n + 1} de ${pasos.length}`;
  $('g-titulo').textContent = titulo;
  $('g-texto').textContent = texto;
  $('g-sigue').textContent = n === pasos.length - 1 ? 'Terminar' : 'Siguiente';
  $('g-atras').hidden = !n;
  visible(sel)?.scrollIntoView({ block: 'center' });
  ubicar();
  $('g-titulo').focus({ preventScroll: true });
}
function ubicar() {
  if (paso < 0) return;
  const o = visible(pasos[paso][0]), g = $('g-globo'), alto = innerHeight, ancho = document.documentElement.clientWidth;
  if (!o) return;
  const r = o.getBoundingClientRect(), arriba = Math.max(8, r.top - 6), abajo = Math.min(alto - 8, r.bottom + 6);
  const izq = Math.max(6, r.left - 6), der = Math.min(ancho - 6, r.right + 6);
  Object.assign($('g-foco').style, { left: izq + 'px', top: arriba + 'px', width: der - izq + 'px', height: Math.max(0, abajo - arriba) + 'px' });
  const h = g.offsetHeight, w = g.offsetWidth;
  // Debajo, arriba, al costado o, si la parte ocupa toda la pantalla, encima de su borde inferior.
  let x = Math.min(Math.max(12, izq), ancho - w - 12), y = abajo + 12;
  if (y + h > alto - 8) y = arriba - h - 12;
  if (y < 8) { y = Math.max(8, Math.min(arriba, alto - h - 12)); if (der + w + 24 < ancho) x = der + 12; else if (izq - w - 12 > 0) x = izq - w - 12; else y = alto - h - 12; }
  Object.assign(g.style, { left: x + 'px', top: y + 'px' });
}
function empezarGuia() {
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  antesDeGuia = $('b-cuenta');
  pasos = PASOS.filter(p => visible(p[0]));
  guiar(0);
}
$('b-guia').onclick = $('b-guia-otra').onclick = empezarGuia;
$('b-sin-guia').onclick = () => $('d-bienvenida').close();
$('d-bienvenida').onclose = () => { if ($('guia').hidden) guiar(-1); };
$('g-sigue').onclick = () => guiar(paso + 1);
$('g-atras').onclick = () => guiar(paso - 1);
$('g-saltar').onclick = () => guiar(-1);
addEventListener('resize', ubicar);
addEventListener('scroll', ubicar, { passive: true });
addEventListener('keydown', ev => {
  if (paso < 0) return;
  if (ev.key === 'Escape') guiar(-1);
  if (ev.key === 'Tab') {
    const f = [...$('g-globo').querySelectorAll('button')].filter(b => !b.hidden), i = f.indexOf(document.activeElement);
    ev.preventDefault();
    f[(i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
});

/* Marca en la barra de abajo la sección que se está mirando. */
const mirando = new IntersectionObserver(es => es.forEach(x => {
  if (x.isIntersecting) document.querySelectorAll('[data-ir]').forEach(b => b.toggleAttribute('aria-current', b.dataset.ir === x.target.id));
}), { rootMargin: '-45% 0px -50%' });
document.querySelectorAll('[data-ir]').forEach(b => mirando.observe($(b.dataset.ir)));

/* Dibujo de la entrada */
$('lluvia').innerHTML = Array.from({ length: 90 }, (_, i) => { const x = (i * 97) % 820, y = 190 + (i * 61) % 380; return `<path d="M${x} ${y}l-7 26"/>`; }).join('');
$('surcos').innerHTML = Array.from({ length: 17 }, (_, i) => { const t = i - 8; return `<path d="M${400 + t * 42} 562L${400 + t * 190 - 22} 1020h44z"/>`; }).join('');

if (api.demo) {
  Object.assign($('correo'), { value: 'demo@piso.example', readOnly: true });
  Object.assign($('clave'), { value: 'demo', readOnly: true });
  $('ver-clave').closest('label').hidden = true;
  $('t-entrada').textContent = 'Es una demo con datos inventados: el usuario ya está puesto y no hace falta ninguna clave tuya.';
  $('b-entrar').textContent = 'Entrar a la demo';
  $('f-cambio').hidden = true;
  for (const [id, accion, texto] of [['b-reiniciar', 'reiniciar', 'Volviste a los datos de ejemplo'], ['b-vaciar', 'vaciar', 'Agenda vacía']]) {
    $(id).hidden = false;
    $(id).onclick = () => { api[accion](); $('d-cuenta').close(); pagina = 0; a = null; refrescar(); avisar(texto); };
  }
  $('pie').textContent = 'Demo con datos inventados que se guardan solo en este navegador. ' + $('pie').textContent;
}
const ruta = () => { const m = location.hash.match(/^#c-([\w-]+)$/); m ? vistaCliente(m[1]) : iniciar(); };
addEventListener('hashchange', ruta);
segunTipo();
ruta();
}
