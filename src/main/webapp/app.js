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
function pedirEntrada() { frenar(); clearTimeout(pronReloj); agrandar(false); a = null; cuenta = null; pron = null; elegido = null; lotesPedidos = ''; document.querySelectorAll('dialog[open]').forEach(d => d.close()); mostrar('entrada'); }

// Una respuesta que llega tarde (ya se abrió otra vista, empezó un arrastre o hubo otro pedido) se descarta.
let turno = 0;
const frenar = () => { turno++; clearTimeout(reloj); };
async function refrescar() {
  frenar();
  const mio = turno;
  try {
    const nueva = await api.ver();
    if (mio !== turno) return;
    const cambio = JSON.stringify(nueva) !== JSON.stringify(a);
    a = nueva;
    if ($('contratista').hidden) mostrar('contratista');
    if (cambio || error) { error = ''; pintar(); }
  } catch (x) {
    if (mio !== turno) return;
    if (x.estado === 401) { pedirEntrada(); return; }
    if (a) { error = x.message; avisos(); }
    else { mostrar('contratista'); $('titular').textContent = 'No pude cargar la agenda'; }
  }
  // El cálculo llega por JMS: después de una acción se consulta seguido y luego se afloja.
  // Con la pestaña oculta no se consulta; al volver se pone al día.
  if (!document.hidden) reloj = setTimeout(refrescar, a?.calculando || espera-- > 0 ? 500 : 8000);
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && a && !$('contratista').hidden) refrescar(); });

async function hacer(ruta, cuerpo, donde) {
  try { await api.enviar(ruta, cuerpo); espera = 6; elMapa?.cerrarGlobo(); await refrescar(); return true; }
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
  const lluvias = riesgos();
  const previstos = lluvias.length ? `<div class="previsto"><div><h2>${plural(lluvias.length, 'trabajo', 'trabajos')} con lluvia prevista</h2><p>Todavía es un pronóstico. Podés adelantarte y reacomodar la agenda.</p></div><ul>${lluvias.slice(0, 5).map(x => `
    <li><div><b>${e(x.t.lote)}</b><small>${LABOR[x.t.labor]}, ${corto(x.t.inicio)}. ${Math.round(x.mm)} mm el ${corto(x.f)}, se estiman ${plural(x.dias, 'día', 'días')} sin piso</small></div><button data-anticipar="${x.t.id}">Adelantarme</button></li>`).join('')}</ul></div>` : '';
  $('avisos').innerHTML = (error ? `<div class="aviso-error" role="alert">${e(error)}</div>` : '') + inicio + prop + sug.join('') + previstos;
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

/* --- Lluvia prevista --- */
const sinPiso = (mm, humedad = 0) => (mm >= 60 ? 3 : mm >= 35 ? 2 : mm >= 20 || humedad >= 38 ? 1 : 0);
let pron = null, pronError = '', pronReloj = null, diaLluvia = 0, elMapa = null, pase = null, lotesPedidos = '';

async function cargarPronostico() {
  clearTimeout(pronReloj);
  try { pron = await api.pronostico(); pronError = ''; }
  catch (x) { if (x.estado === 401) return; if (x.estado !== 404) pronError = x.message; }
  if (a) pintar();
  pronReloj = setTimeout(cargarPronostico, pronError ? 3 * 60e3 : 60 * 60e3);
}

const lote = id => a.lotes.find(l => l.id === id);
const previsto = (l, d) => (pron ? Lluvia.en(pron, pron.milimetros[d], l.latitud, l.longitud) ?? 0 : 0);

/** Trabajos que caen en los días sin piso que dejaría la lluvia prevista. */
function riesgos() {
  if (!pron || a.propuesta) return [];
  const r = [];
  for (const t of a.trabajos) {
    const l = lote(t.loteId);
    const ya = f => a.imprevistos.some(i => i.loteId === l.id && cubre(i.desde, i.dias, f));
    const peor = pron.dias.map((f, d) => { const mm = previsto(l, d); return { t, f, d, mm, dias: sinPiso(mm) }; })
      .filter(x => x.dias && x.f >= a.hoy && !ya(x.f) && entre(x.f, t.inicio) < x.dias && entre(t.inicio, x.f) < t.dias)
      .sort((x, y) => y.mm - x.mm)[0];
    if (peor) r.push(peor);
  }
  return r.sort((x, y) => x.f.localeCompare(y.f));
}

/* --- Mapa --- */
const capas = { colores: true, gotas: true, nombres: true, rutas: true };
let elegido = null, verMaquina = 0, buscado = '';
const sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const trabajosDe = l => a.trabajos.filter(t => t.loteId === l.id).sort((x, y) => x.inicio.localeCompare(y.inicio));
function km(p, q) {
  const r = Math.PI / 180, h = Math.sin((q.latitud - p.latitud) * r / 2) ** 2 + Math.cos(p.latitud * r) * Math.cos(q.latitud * r) * Math.sin((q.longitud - p.longitud) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** Lotes que visita una máquina, en orden. */
const parada = m => a.trabajos.filter(t => t.maquinaId === m.id).sort((x, y) => x.inicio.localeCompare(y.inicio)).map(t => lote(t.loteId));

function mapa() {
  $('mapa-marco').hidden = !a.lotes.length;
  if (!a.lotes.length || !$('mapa').clientWidth) return;
  const pedidos = a.lotes.map(l => l.id).join();
  if (pedidos !== lotesPedidos) { lotesPedidos = pedidos; cargarPronostico(); }
  if (!elMapa) {
    elMapa = crearMapa($('mapa'), { url: cuenta?.mapaUrl, tocar: detalleDeZona, elegir: elegirLote, leer });
    elMapa.alCerrar(() => { if (elegido) { elegido = null; pines(); } });
    elMapa.capas(capas);
  }
  elMapa.pronostico(pron);
  if (pron) elMapa.dia(diaLluvia);
  pines();
  $('b-pasar').hidden = $('dias-lluvia').hidden = $('escala').hidden = !pron;
  $('mapa-pie').innerHTML = pron
    ? `${api.demo ? 'Pronóstico de ejemplo, no es el clima real.' : `Pronóstico de <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>, actualizado ${hora(pron.actualizado)}.`} ${pronError ? e(pronError) : 'Tocá un lote o cualquier punto del mapa.'}`
    : pronError ? e(pronError) : 'Buscando el pronóstico…';
  if (!pron) return;
  const maximo = v => Math.max(...a.lotes.map(l => Lluvia.en(pron, v, l.latitud, l.longitud) ?? 0));
  const boton = (i, nombre, v) => { const mm = Math.round(maximo(v)); return `<button data-dia="${i}" aria-pressed="${i === diaLluvia}"><span>${nombre}</span><b>${mm ? mm + ' mm' : 'seco'}</b><i style="background:${Lluvia.color(mm) ?? 'var(--linea)'}"></i></button>`; };
  $('dias-lluvia').innerHTML = pron.dias.map((f, i) => boton(i, f === a.hoy ? 'hoy' : corto(f), pron.milimetros[i])).join('') + boton(-1, 'los 7 días', Lluvia.total(pron));
  $('escala').innerHTML = Lluvia.ESCALA.map(([desde, color], i, t) => `<span><i style="background:${color}"></i>${desde}${t[i + 1] ? ' a ' + t[i + 1][0] : ' o más'}</span>`).join('') + '<span class="nota">mm por día. Desde la línea blanca, 20 mm, se estima que falta piso.</span>';
}

/** Marcadores, recorridos y lista de lotes: lo que cambia al filtrar, buscar o elegir. */
function pines() {
  if (!elMapa || !a?.lotes.length) return;
  if (!a.maquinas.some(m => m.id === verMaquina)) verMaquina = 0;
  const mueve = new Set((a.propuesta?.cambios ?? []).map(c => a.trabajos.find(t => t.id === c.trabajoId)?.loteId));
  const valores = pron && (diaLluvia < 0 ? Lluvia.total(pron) : pron.milimetros[diaLluvia]);
  const mm = l => (pron ? Lluvia.en(pron, valores, l.latitud, l.longitud) ?? 0 : 0);
  const recorrido = verMaquina ? parada({ id: verMaquina }) : [], orden = new Map();
  recorrido.forEach((l, i) => orden.set(l.id, [...(orden.get(l.id) ?? []), i + 1]));
  const clase = l => (mueve.has(l.id) ? 'mueve' : (trabajosDe(l).find(t => !verMaquina || t.maquinaId === verMaquina) ?? trabajosDe(l)[0])?.labor ?? 'libre');
  const aparece = l => (!verMaquina || orden.has(l.id)) && sinTilde(`${l.nombre} ${l.cliente} ${l.localidad}`).includes(sinTilde(buscado.trim()));
  elMapa.datos({
    elegido,
    lotes: a.lotes.map(l => ({ ...l, dato: mm(l) >= 1 ? `${Math.round(mm(l))} mm` : '', clase: clase(l), orden: orden.get(l.id)?.join('·'), tenue: !aparece(l) })),
    zonas: a.imprevistos.filter(i => i.loteId).map(i => ({ ...lote(i.loteId), km: i.radioKm, sugerida: i.estado === 'SUGERIDO' })),
    rutas: capas.rutas ? a.maquinas.filter(m => !verMaquina || m.id === verMaquina)
      .map(m => ({ clase: m.labor, fuerte: !!verMaquina, puntos: parada(m).map(l => [l.latitud, l.longitud]) })).filter(r => r.puntos.length > 1) : [],
  });
  const total = recorrido.slice(1).reduce((s, l, i) => s + km(recorrido[i], l), 0);
  $('recorrido').textContent = !verMaquina ? '' : !recorrido.length ? 'Esta máquina no tiene trabajos agendados.' : `${plural(recorrido.length, 'trabajo', 'trabajos')}, unos ${Math.round(total)} km entre lotes en línea recta.`;
  const primero = l => Math.min(...(orden.get(l.id) ?? [999]));
  const visibles = a.lotes.filter(aparece).sort((x, y) => primero(x) - primero(y) || (trabajosDe(x)[0]?.inicio ?? '9').localeCompare(trabajosDe(y)[0]?.inicio ?? '9'));
  const h = visibles.map(l => {
    const t = trabajosDe(l).find(x => !verMaquina || x.maquinaId === verMaquina);
    return `<li><button data-lote="${l.id}" aria-pressed="${l.id === elegido}"><i class="${clase(l)}">${orden.get(l.id)?.join('·') ?? ''}</i><span><b>${e(l.nombre)}</b><small>${t ? `${LABOR[t.labor]}, ${t.inicio <= a.hoy ? 'en curso' : corto(t.inicio)}` : 'Sin trabajos'}</small></span><em>${mm(l) >= 1 ? Math.round(mm(l)) + ' mm' : ''}</em></button></li>`;
  }).join('') || '<li class="vacio">Ningún lote coincide.</li>';
  if ($('lotes').dataset.h !== h) {
    const foco = document.activeElement?.dataset?.lote;
    $('lotes').innerHTML = $('lotes').dataset.h = h;
    if (foco) $('lotes').querySelector(`[data-lote="${foco}"]`)?.focus({ preventScroll: true });
  }
}

const sieteDias = (lat, lng) => {
  const mm = pron.milimetros.map(v => Lluvia.en(pron, v, lat, lng));
  if (mm[0] === null) return '<p>Este punto queda fuera de las zonas pronosticadas.</p>';
  const tope = Math.max(20, ...mm);
  return `<ol class="globo-dias" aria-label="Lluvia prevista">${pron.dias.map((f, i) => `<li><b>${Math.round(mm[i]) || ''}</b><i style="height:${Math.max(2, mm[i] / tope * 44)}px;background:${Lluvia.color(mm[i]) ?? '#c8d5cc'}"></i><span>${f === a.hoy ? 'hoy' : corto(f).slice(0, 3)}</span><small>${Math.round(Lluvia.en(pron, pron.probabilidad[i], lat, lng))}%</small></li>`).join('')}</ol><p class="globo-pie">Milímetros previstos y probabilidad de lluvia</p>`;
};
function detalleDeZona(ll) {
  elMapa.globo(ll, `${pron ? sieteDias(ll.lat, ll.lng) : ''}<div class="acciones"><button data-crear-lote="${ll.lat.toFixed(4)},${ll.lng.toFixed(4)}">Crear un lote acá</button></div>`);
}
function elegirLote(id, centrar) {
  const l = lote(id);
  if (centrar) {
    elMapa.ir(l);
    // En el celular la lista queda debajo del mapa.
    if ($('mapa').getBoundingClientRect().top < 0) $('mapa').scrollIntoView({ block: 'start' });
  }
  elMapa.globo([l.latitud, l.longitud], `<h3>${e(l.nombre)}</h3><p>${e(l.cliente)}. ${e(l.localidad)}, ${l.hectareas} ha</p>
    ${trabajosDe(l).map(t => `<button class="enlace" data-trabajo="${t.id}">${LABOR[t.labor]} de ${e(t.cultivo)}, ${corto(t.inicio)}</button>`).join('')}
    ${pron ? sieteDias(l.latitud, l.longitud) : ''}<div class="acciones"><button data-agendar="${l.id}">Agendar acá</button><button data-sinpiso="${l.id}">No hay piso</button></div>`, !centrar);
  elegido = id;
  pines();
}
function leer(ll) {
  const mm = ll && pron && capas.colores && matchMedia('(hover:hover)').matches ? Lluvia.en(pron, diaLluvia < 0 ? Lluvia.total(pron) : pron.milimetros[diaLluvia], ll.lat, ll.lng) : null;
  $('lectura').hidden = mm === null;
  if (mm !== null) $('lectura').textContent = `${mm < 1 ? 'Seco' : Math.round(mm) + ' mm'}, ${diaLluvia < 0 ? 'en 7 días' : pron.dias[diaLluvia] === a.hoy ? 'hoy' : corto(pron.dias[diaLluvia])}`;
}
function agrandar(si) {
  $('mapa-marco').classList.toggle('grande', si);
  document.documentElement.classList.toggle('quieta', si);
  $('b-grande').setAttribute('aria-pressed', si);
  $('b-grande').textContent = si ? 'Achicar' : 'Agrandar';
  elMapa?.medir();
}

function verDia(i) { diaLluvia = i; mapa(); }
function pararPase() { clearInterval(pase); pase = null; $('b-pasar').textContent = 'Pasar los días'; }

/* --- Fechas posibles --- */
/** Primera fecha en que la máquina y el lote están libres y no se espera quedar sin piso. */
function sugerir({ id, maquinaId, loteId, dias, limite }) {
  const l = lote(loteId), otros = a.trabajos.filter(t => t.id !== id && t.maquinaId === maquinaId);
  const parado = a.imprevistos.filter(i => i.estado !== 'SUGERIDO' && (i.maquinaId === maquinaId || (i.loteId && km(lote(i.loteId), l) <= Math.max(i.radioKm, 0.01))));
  const mojado = f => pron && pron.dias.some((g, d) => { const n = sinPiso(previsto(l, d)); return n && entre(g, f) >= 0 && entre(g, f) < n; });
  for (let n = 0; n < 120; n++) {
    const ini = sumar(a.hoy, n), dd = Array.from({ length: dias }, (_, i) => sumar(ini, i));
    if (dd.some(f => otros.some(t => cubre(t.inicio, t.dias, f)) || parado.some(i => cubre(i.desde, i.dias, f)) || mojado(f))) continue;
    const fin = dd.at(-1);
    return { fecha: ini, nota: `${corto(ini)}: la máquina está libre${!pron ? '' : fin <= pron.dias.at(-1) ? ' y no se espera quedar sin piso' : ', pero el pronóstico no llega hasta ahí'}.${limite && fin > limite ? ' Termina después de la fecha límite.' : ''}` };
  }
  return { nota: 'No encontré lugar en los próximos cuatro meses.' };
}

/** Abre el formulario ya completo; la decisión sigue siendo de la persona. */
function anticipar(trabajoId) {
  const x = riesgos().find(r => r.t.id === trabajoId);
  if (!x) return;
  const f = $('f-imprevisto');
  f.tipo.value = 'LLUVIA';
  segunTipo();
  Object.assign($('i-lote'), { value: x.t.loteId });
  $('i-radio').value = '10';
  $('i-desde').value = x.f;
  $('i-dias').value = x.dias;
  $('i-detalle').value = `Lluvia prevista: ${Math.round(x.mm)} mm`;
  abrir('d-imprevisto');
}

function tablero() {
  const cambios = new Map((a.propuesta?.cambios ?? []).map(c => [c.trabajoId, c]));
  const clase = f => (dia(f).getDay() % 6 ? '' : ' finde');
  const base = sumar(a.hoy, pagina * DIAS);
  const fechas = Array.from({ length: DIAS }, (_, i) => sumar(base, i));
  $('t-agenda').textContent = `Agenda del ${corto(base)} al ${corto(fechas[DIAS - 1])}`;
  $('b-antes').disabled = !pagina;
  const mojados = new Map(riesgos().map(x => [x.t.id, x]));
  const ha = a.trabajos.reduce((s, t) => s + t.hectareas, 0), tarde = a.trabajos.filter(t => sumar(t.inicio, t.dias - 1) > t.limite).length;
  $('resumen').textContent = !a.trabajos.length ? '' : [`${plural(a.trabajos.length, 'trabajo', 'trabajos')}, ${ha.toLocaleString('es-AR')} ha`, mojados.size && `${mojados.size} con lluvia prevista`, tarde && `${plural(tarde, 'termina', 'terminan')} fuera de plazo`].filter(Boolean).join('. ') + '.';
  let fila = 2;
  let h = '<div class="maquina" style="border:0;grid-row:1;grid-column:1"></div>' + fechas.map((f, i) =>
    `<div class="dia${clase(f)}${f === a.hoy ? ' hoyes' : ''}" style="grid-row:1;grid-column:${i + 2}">${f === a.hoy ? 'hoy' : dia(f).toLocaleDateString('es-AR', { weekday: 'short' })}<b>${dia(f).getDate()}/${dia(f).getMonth() + 1}</b></div>`).join('');
  for (const m of a.maquinas) {
    const entran = a.trabajos.filter(t => cambios.get(t.id)?.maquinaNuevaId === m.id), carriles = entran.length ? 2 : 1;
    h += `<div class="maquina" style="grid-row:${fila}/span ${carriles};grid-column:1">${e(m.nombre)}<small>${LABOR[m.labor]}</small></div>`;
    h += fechas.map((f, i) => `<div class="celda${clase(f)}${rotura(m, f) ? ' rota' : ''}" data-maquina="${m.id}" data-fecha="${f}" style="grid-row:${fila}/span ${carriles};grid-column:${i + 2}"></div>`).join('');
    const ficha = (t, inicio, carril, tipo) => {
      const ini = entre(base, inicio), desde = Math.max(0, ini), hasta = Math.min(DIAS, ini + t.dias);
      if (hasta <= desde) return '';
      const uno = hasta - desde === 1;
      return `<button class="trabajo ${tipo}${uno ? ' uno' : ''}" data-trabajo="${t.id}" title="${e(t.lote)}, ${e(t.cliente)}. Límite ${corto(t.limite)}" style="grid-row:${fila + carril};grid-column:${desde + 2}/${hasta + 2}"><b>${e(t.lote)}</b><span>${e(t.cultivo)}</span>${uno ? '' : `<span>límite ${corto(t.limite)}</span>`}${mojados.has(t.id) ? `<em title="Lluvia prevista el ${corto(mojados.get(t.id).f)}">${Math.round(mojados.get(t.id).mm)} mm</em>` : ''}</button>`;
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
  const mm = +$('s-lluvia').value, hu = +$('s-humedad').value, n = sinPiso(mm, hu);
  $('s-efecto').textContent = n ? `Con esta lectura se sugieren ${plural(n, 'día', 'días')} sin piso, salvo que el lote ya tenga un aviso.` : 'Con esta lectura no se genera ningún aviso.';
}

function opciones() {
  const lotes = a.lotes.map(l => `<option value="${l.id}">${e(l.nombre)}, ${e(l.localidad)} (${e(l.cliente)})</option>`).join('');
  const maquinas = a.maquinas.map(m => `<option value="${m.id}">${e(m.nombre)}</option>`).join('');
  const pueblos = [...new Set(a.lotes.map(l => l.localidad))].sort().map(p => `<option value="${e(p)}">`).join('');
  if ($('localidades').innerHTML !== pueblos) $('localidades').innerHTML = pueblos;
  for (const [id, h] of [['s-lote', lotes], ['i-lote', lotes], ['n-lote', lotes], ['i-maquina', maquinas], ['n-maquina', maquinas], ['ver-maquina', '<option value="0">Todas las máquinas</option>' + maquinas], ['p-maquina', '<option value="0">Todas las máquinas</option>' + maquinas]]) {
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

function detalle(id, destino) {
  const t = a.trabajos.find(x => x.id === id);
  if (!t) return;
  $('detalle').innerHTML = `<h2>${e(t.lote)}</h2><dl><dt>Labor</dt><dd>${LABOR[t.labor]} de ${e(t.cultivo)}</dd><dt>Cliente</dt><dd>${e(t.cliente)}</dd>
    <dt>Lugar</dt><dd>${e(t.localidad)}, ${t.hectareas} ha</dd><dt>Fechas</dt><dd>${corto(t.inicio)} al ${corto(sumar(t.inicio, t.dias - 1))}</dd><dt>Límite</dt><dd>${corto(t.limite)}</dd></dl>
    ${a.propuesta ? '<p class="nota">Para moverlo a mano, primero aprobá o descartá la agenda propuesta.</p>' : `<form id="f-mover" data-id="${t.id}"><h3>Mover</h3><div class="dos">
      <label>Máquina <select id="v-maquina" name="maquinaId">${a.maquinas.filter(m => m.labor === t.labor).map(m => `<option value="${m.id}"${m.id === (destino?.maquinaId ?? t.maquinaId) ? ' selected' : ''}>${e(m.nombre)}</option>`).join('')}</select></label>
      <label>Empieza <input id="v-inicio" name="inicio" type="date" min="${a.hoy}" value="${destino?.inicio ?? t.inicio}" required></label></div>
      <p id="v-nota" class="nota" aria-live="polite">Si cambia la fecha, el cliente tiene que confirmarla de nuevo.</p><p class="error" role="alert"></p>
      <div class="acciones"><button class="fuerte">Mover</button><button type="button" data-sugerir="v">Sugerir fecha</button></div></form>`}
    <div class="acciones"><button data-cierre="hecho" data-id="${t.id}">Marcar terminado</button><button data-cierre="cancelado" data-id="${t.id}">Cancelar el trabajo</button><button data-cerrar>Volver</button></div>`;
  if (!$('d-detalle').open) $('d-detalle').showModal();
}

/* Lo que ve el cliente al abrir el enlace. */
async function vistaCliente(token) {
  $('toast').classList.remove('ver');
  frenar();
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
  if (!b || recienArrastrado) return;
  const d = b.dataset;
  if (d.dia) { pararPase(); verDia(+d.dia); document.querySelector(`[data-dia="${d.dia}"]`)?.focus(); }
  else if (d.lote) { pararPase(); elegirLote(+d.lote, true); }
  else if (d.crearLote) { const [lat, lng] = d.crearLote.split(','); $('l-latitud').value = lat; $('l-longitud').value = lng; abrir('d-lote'); }
  else if (d.agendar) { $('n-lote').value = d.agendar; abrir('d-trabajo'); }
  else if (d.sinpiso) { $('f-imprevisto').tipo.value = 'LLUVIA'; segunTipo(); $('i-lote').value = d.sinpiso; $('i-desde').value = a.hoy; abrir('d-imprevisto'); }
  else if (d.sugerir) {
    const t = d.sugerir === 'v' ? a.trabajos.find(x => x.id === +$('f-mover').dataset.id) : { loteId: +$('n-lote').value, dias: +$('n-dias').value || 1 };
    const r = sugerir({ ...t, maquinaId: +$(d.sugerir + '-maquina').value });
    if (r.fecha) $(d.sugerir + '-inicio').value = r.fecha;
    $(d.sugerir + '-nota').textContent = r.nota;
  }
  else if (d.anticipar) anticipar(+d.anticipar);
  else if (d.abrir) abrir(d.abrir);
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
$('d-detalle').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target, t = a.trabajos.find(x => x.id === +f.dataset.id), c = datos(f);
  if (c.inicio === t.inicio && c.maquinaId === t.maquinaId) { f.querySelector('.error').textContent = 'Elegí otra fecha u otra máquina.'; return; }
  if (await hacer(`trabajos/${t.id}/mover`, c, f.querySelector('.error'))) { $('d-detalle').close(); avisar(c.inicio === t.inicio ? 'Trabajo movido' : 'Trabajo movido. Falta avisar al cliente'); }
});

/* --- Mapa: controles --- */
$('buscar').oninput = ev => { buscado = ev.target.value; pines(); };
$('ver-maquina').onchange = ev => { verMaquina = +ev.target.value; elMapa.cerrarGlobo(); pines(); };
$('b-todo').onclick = () => { elMapa.cerrarGlobo(); elMapa.verTodo(); };
$('b-grande').onclick = () => agrandar(!$('mapa-marco').classList.contains('grande'));
$('capas').onchange = ev => { capas[ev.target.name] = ev.target.checked; elMapa.capas(capas); pines(); };
$('c-gotas').hidden = matchMedia('(prefers-reduced-motion:reduce)').matches;
addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('mapa-marco').classList.contains('grande') && !document.querySelector('dialog[open]')) agrandar(false); });
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('#capas')) $('capas').open = false; });

/* --- Parte de la semana --- */
function parte() {
  const cual = +$('p-maquina').value, hasta = sumar(a.hoy, 6);
  const texto = a.maquinas.filter(m => !cual || m.id === cual).map(m => {
    const mios = a.trabajos.filter(t => t.maquinaId === m.id && t.inicio <= hasta && sumar(t.inicio, t.dias - 1) >= a.hoy).sort((x, y) => x.inicio.localeCompare(y.inicio));
    return `*${m.nombre}*\n` + (mios.map(t => {
      const l = lote(t.loteId), fin = sumar(t.inicio, t.dias - 1), moja = pron?.dias.map((f, d) => [f, previsto(l, d)]).filter(([f, mm]) => cubre(t.inicio, t.dias, f) && mm >= 5).sort((x, y) => y[1] - x[1])[0];
      return `- ${corto(t.inicio)}${t.dias > 1 ? ' al ' + corto(fin) : ''}: ${LABOR[t.labor].toLowerCase()} de ${t.cultivo} en ${t.lote}, ${t.localidad} (${t.hectareas} ha)${moja ? `. Lluvia prevista: ${Math.round(moja[1])} mm el ${corto(moja[0])}` : ''}\n  https://maps.google.com/?q=${l.latitud},${l.longitud}`;
    }).join('\n') || '- Sin trabajos');
  }).join('\n\n');
  $('p-texto').value = `Trabajos del ${corto(a.hoy)} al ${corto(hasta)}\n\n${texto}`;
  enlazarParte();
}
const enlazarParte = () => { $('p-whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent($('p-texto').value); };
$('b-parte').onclick = () => { if (!a) return; parte(); abrir('d-parte'); };
$('p-maquina').onchange = parte;
$('p-texto').oninput = enlazarParte;
$('f-parte').onsubmit = async ev => {
  ev.preventDefault();
  try { await navigator.clipboard.writeText($('p-texto').value); $('d-parte').close(); avisar('Parte copiado'); }
  catch { $('p-texto').select(); ev.target.querySelector('.error').textContent = 'No pude copiar solo. Ya quedó seleccionado: copialo con el teclado.'; }
};

/* --- Arrastrar un trabajo en la agenda. Al soltar se abre el detalle; nada cambia sin confirmarlo. --- */
let arrastre = null, recienArrastrado = false;
$('tablero').addEventListener('pointerdown', ev => {
  const n = ev.target.closest('.trabajo');
  // Con el dedo se desplaza la grilla: ahí se mueve desde el detalle.
  if (!n || ev.pointerType === 'touch' || ev.button || a.propuesta) return;
  const t = a.trabajos.find(x => x.id === +n.dataset.trabajo), base = sumar(a.hoy, pagina * DIAS), r = n.getBoundingClientRect();
  const ancho = r.width / Math.max(1, Math.min(t.dias, entre(t.inicio, sumar(base, DIAS))) - Math.max(0, entre(t.inicio, base)));
  arrastre = { n, t, x: ev.clientX, y: ev.clientY, dia: Math.floor((ev.clientX - r.left) / ancho) + Math.max(0, entre(t.inicio, base)), celda: null };
});
addEventListener('pointermove', ev => {
  if (!arrastre) return;
  const { n, t, x, y } = arrastre, dx = ev.clientX - x, dy = ev.clientY - y;
  if (!arrastre.va && Math.hypot(dx, dy) < 7) return;
  arrastre.va = true;
  frenar(); // un refresco redibujaría la agenda en medio del movimiento
  n.classList.add('lleva');
  n.style.translate = `${dx}px ${dy}px`;
  const c = document.elementsFromPoint(ev.clientX, ev.clientY).find(q => q.matches('.celda'));
  document.querySelectorAll('.celda.destino').forEach(q => q.classList.remove('destino'));
  const inicio = c && sumar(c.dataset.fecha, -arrastre.dia), m = c && a.maquinas.find(q => q.id === +c.dataset.maquina);
  arrastre.celda = m?.labor === t.labor && inicio >= a.hoy ? { maquinaId: m.id, inicio } : null;
  if (arrastre.celda) for (let i = 0; i < t.dias; i++) document.querySelector(`.celda[data-maquina="${m.id}"][data-fecha="${sumar(inicio, i)}"]`)?.classList.add('destino');
});
function soltar() {
  if (!arrastre) return;
  const { n, t, va, celda } = arrastre;
  arrastre = null;
  n.classList.remove('lleva');
  n.style.translate = '';
  document.querySelectorAll('.celda.destino').forEach(q => q.classList.remove('destino'));
  if (!va) return;
  recienArrastrado = true;
  setTimeout(() => { recienArrastrado = false; });
  refrescar();
  if (celda && (celda.inicio !== t.inicio || celda.maquinaId !== t.maquinaId)) detalle(t.id, celda);
}
addEventListener('pointerup', soltar);
addEventListener('pointercancel', () => { if (arrastre) { arrastre.celda = null; soltar(); } });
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
const medidas = new ResizeObserver(() => { if (a && !$('contratista').hidden) { if (elMapa) elMapa.medir(); else mapa(); flechas(); } });
medidas.observe($('s-mapa'));
$('b-pasar').onclick = () => {
  if (pase) { pararPase(); return; }
  $('b-pasar').textContent = 'Detener';
  elMapa.cerrarGlobo();
  verDia(0);
  pase = setInterval(() => { if (diaLluvia >= pron.dias.length - 1) pararPase(); else verDia(diaLluvia + 1); }, 1300);
};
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
  ['#avisos > *, .hoja', 'Qué necesita tu atención', 'Acá aparecen los avisos de lluvia y las agendas propuestas. Si no hay nada pendiente, ves qué hace hoy cada máquina.'],
  ['#mapa-marco', 'La lluvia que viene', 'El color muestra cuánto se espera en cada zona. Elegí un día o tocá un lote para ver sus trabajos y agendar ahí. Los círculos son zonas donde ya no hay piso.'],
  ['#tablero, #porDia', 'La agenda', 'Cada trabajo muestra su fecha límite. Tocalo para moverlo o marcarlo como terminado. Con el mouse también podés arrastrarlo.'],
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
    $(id).onclick = () => { api[accion](); $('d-cuenta').close(); pagina = 0; a = null; pron = null; lotesPedidos = ''; diaLluvia = 0; refrescar(); avisar(texto); };
  }
  $('pie').textContent = 'Demo con datos inventados que se guardan solo en este navegador. ' + $('pie').textContent;
}
const ruta = () => { const m = location.hash.match(/^#c-([\w-]+)$/); m ? vistaCliente(m[1]) : iniciar(); };
addEventListener('hashchange', ruta);
segunTipo();
ruta();
}
