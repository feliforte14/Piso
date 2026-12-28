/* Mapa de lotes con la lluvia prevista. Usa Leaflet; no conoce la API ni el resto de la pantalla. */
window.Lluvia = {
  // Los cortes de 20, 35 y 60 mm son los de ReglaDePiso: desde ahí se pierden 1, 2 y 3 días.
  ESCALA: [[1, '#a9dcee'], [5, '#5fbbe3'], [10, '#2b8fd6'], [20, '#2458c5'], [35, '#5a38b8'], [60, '#b0267f']],
  color(mm) { return this.ESCALA.findLast(([desde]) => mm >= desde)?.[1]; },
  /**
   * Milímetros en un punto cualquiera. Curva suave (Catmull-Rom) sobre las zonas vecinas, sin pasarse nunca
   * del mínimo y el máximo de las cuatro que lo rodean: no inventa lluvia que el pronóstico no trae.
   */
  en(p, valores, lat, lon) {
    const y = (lat - p.latitud) / p.paso, x = (lon - p.longitud) / p.paso, F = p.filas, C = p.columnas;
    if (y < 0 || x < 0 || y > F - 1 || x > C - 1) return null;
    const f = Math.min(Math.floor(y), F - 2), c = Math.min(Math.floor(x), C - 2), dy = y - f, dx = x - c;
    const v = (i, j) => valores[Math.max(0, Math.min(F - 1, i)) * C + Math.max(0, Math.min(C - 1, j))];
    const curva = (a, b, d, g, t) => b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - g + t * (3 * (b - d) + g - a)));
    const fila = i => curva(v(i, c - 1), v(i, c), v(i, c + 1), v(i, c + 2), dx);
    const r = curva(fila(f - 1), fila(f), fila(f + 1), fila(f + 2), dy), q = [v(f, c), v(f, c + 1), v(f + 1, c), v(f + 1, c + 1)];
    return Math.min(Math.max(r, Math.min(...q)), Math.max(...q));
  },
  total(p) { return p.milimetros[0].map((_, i) => p.milimetros.reduce((s, d) => s + d[i], 0)); },
};

window.crearMapa = (caja, { url, tocar, elegir, leer }) => {
  const texto = v => { const s = document.createElement('span'); s.textContent = v; return s.innerHTML; };
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mapa = L.map(caja, { zoomControl: false, scrollWheelZoom: false, fadeAnimation: false, zoomAnimation: !quieto, zoomSnap: 0.5, minZoom: 6, maxZoom: 15 }).setView([-33.3, -64.4], 8);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(mapa);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapa);
  mapa.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  for (const [nombre, z] of [['fondo', 210], ['lluvia', 300], ['gotas', 310], ['rotulos', 320]]) mapa.createPane(nombre).style.zIndex = z;
  for (const n of ['lluvia', 'gotas', 'rotulos']) mapa.getPane(n).style.pointerEvents = 'none';
  // La rueda mueve la página hasta que se toca el mapa.
  mapa.on('click', ev => { mapa.scrollWheelZoom.enable(); tocar(ev.latlng); });
  mapa.on('mousemove', ev => leer(ev.latlng));
  mapa.on('mouseout', () => { mapa.scrollWheelZoom.disable(); leer(null); });
  const porZoom = () => { caja.dataset.lejos = mapa.getZoom() < 7.5 ? 'si' : 'no'; };
  mapa.on('zoomend', porZoom);
  porZoom();

  /* --- Cartografía propia, sin internet --- */
  let propio = false;
  async function fondoPropio() {
    if (propio) return;
    propio = true;
    try {
      const b = await (await fetch('mapa/base.json')).json();
      const lienzo = L.canvas({ pane: 'fondo', padding: 0.4 }), muestra = L.DomUtil.create('i', '', caja);
      // El lienzo no entiende light-dark(): se le pasa el color ya resuelto.
      const tinta = n => { muestra.style.color = `var(${n})`; return getComputedStyle(muestra).color; };
      muestra.hidden = true;
      const capas = [];
      const linea = (l, color, weight, dashArray) => { const c = L.polyline(l, { renderer: lienzo, interactive: false, weight, dashArray, smoothFactor: 1.2 }); capas.push([c, color]); c.setStyle({ color: tinta(color) }).addTo(mapa); };
      const mancha = (l, color) => { const c = L.polygon(l.map(x => [x]), { renderer: lienzo, interactive: false, stroke: false, fillOpacity: 1 }); capas.push([c, color]); c.setStyle({ fillColor: tinta(color) }).addTo(mapa); };
      linea(b.departamentos, '--m-depto', 1);
      mancha(b.urbano, '--m-urbano');
      mancha(b.lagunas, '--m-agua');
      linea(b.rios, '--m-agua', 2);
      linea(b.vias, '--m-via', 1.2, '5 4');
      linea(b.rutas, '--m-borde', 4.5);
      linea(b.rutas, '--m-ruta', 2.6);
      linea(b.provincias, '--m-limite', 1.8, '9 4 2 4');
      const rotulo = (lat, lon, nombre, clase) => L.marker([lat, lon], { pane: 'rotulos', interactive: false, keyboard: false, icon: L.divIcon({ className: clase, html: texto(nombre), iconSize: null }) }).addTo(mapa);
      const ciudad = new Set(b.ciudades.map(c => c[2]));
      for (const [lat, lon, nombre] of b.nombres) if (!ciudad.has(nombre)) rotulo(lat, lon, nombre, 'm-depto');
      for (const [lat, lon, nombre, gente] of b.ciudades) rotulo(lat, lon, nombre, 'm-ciudad' + (gente > 100000 ? ' grande' : ''));
      mapa.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com">Natural Earth</a>, departamentos: IGN');
      const repintar = () => capas.forEach(([c, color]) => c.setStyle(c instanceof L.Polygon ? { fillColor: tinta(color) } : { color: tinta(color) }));
      matchMedia('(prefers-color-scheme:dark)').addEventListener('change', repintar);
      new MutationObserver(repintar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch { propio = false; }
  }
  if (url) {
    const mosaicos = L.tileLayer(url, { maxZoom: 19, className: 'm-mosaico', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
    let fallas = 0, llegaron = 0;
    mosaicos.on('tileload', () => { llegaron++; });
    mosaicos.on('tileerror', () => { if (++fallas >= 3 && !llegaron) { mosaicos.remove(); fondoPropio(); } });
  } else fondoPropio();

  /* --- Capa de lluvia: cada día se calcula una vez; pasar de uno a otro es solo mezclar --- */
  const N = 16, Z = 5, PASOS = 16, PALETA = new Uint8ClampedArray(121 * PASOS * 4);
  {
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), E = Lluvia.ESCALA;
    for (let i = 0; i < 121 * PASOS; i++) {
      const mm = i / PASOS, k = E.findLastIndex(([d]) => mm >= d);
      if (k < 0) { PALETA.set([...rgb(E[0][1]), mm * 110], i * 4); continue; }
      const sig = E[k + 1], t = sig ? (mm - E[k][0]) / (sig[0] - E[k][0]) : 0, a = rgb(E[k][1]), b = sig ? rgb(sig[1]) : a;
      PALETA.set([...a.map((v, j) => v + (b[j] - v) * t * 0.85), 120 + Math.min(80, mm * 2.4)], i * 4);
    }
  }
  let campos = null, W = 0, H = 0, pron = null, capa = null, tela = null, chica = null, imagen = null, desde = null, actual = null, cuadro = 0;
  function campo(valores) {
    const r = new Float32Array(W * H), R = Math.PI / 180, merc = g => Math.asinh(Math.tan(g * R)), sur = merc(pron.latitud), norte = merc(pron.latitud + (pron.filas - 1) * pron.paso);
    for (let y = 0; y < H; y++) {
      const lat = Math.atan(Math.sinh(sur + (norte - sur) * (H - y - 0.5) / H)) / R; // filas parejas en el mapa, no en grados
      for (let x = 0; x < W; x++) r[y * W + x] = Lluvia.en(pron, valores, lat, pron.longitud + (x + 0.5) / N * pron.paso);
    }
    return r;
  }
  /** Curvas de nivel (marching squares) sobre una malla de paso 2: líneas nítidas a cualquier acercamiento. */
  function curvas(g, v) {
    const S = 2, m = (x, y) => v[Math.min(H - 1, y) * W + Math.min(W - 1, x)];
    for (const [nivel] of Lluvia.ESCALA) {
      g.beginPath();
      for (let y = 0; y < H - 1; y += S) for (let x = 0; x < W - 1; x += S) {
        const a = m(x, y), b = m(x + S, y), c = m(x + S, y + S), d = m(x, y + S);
        if ((a < nivel) === (b < nivel) && (b < nivel) === (c < nivel) && (c < nivel) === (d < nivel)) continue;
        const q = [], t = (p, r) => (nivel - p) / (r - p) * S;
        if ((a < nivel) !== (b < nivel)) q.push(x + t(a, b), y);
        if ((b < nivel) !== (c < nivel)) q.push(x + S, y + t(b, c));
        if ((c < nivel) !== (d < nivel)) q.push(x + S - t(c, d), y + S);
        if ((d < nivel) !== (a < nivel)) q.push(x, y + S - t(d, a));
        for (let k = 0; k + 3 < q.length; k += 4) { g.moveTo((q[k] + 0.5) * Z, (q[k + 1] + 0.5) * Z); g.lineTo((q[k + 2] + 0.5) * Z, (q[k + 3] + 0.5) * Z); }
      }
      // La de 20 mm, donde empieza a faltar piso, va más marcada.
      g.strokeStyle = `rgba(255,255,255,${nivel === 20 ? 0.95 : 0.4})`;
      g.lineWidth = nivel === 20 ? 3.6 : 2;
      g.stroke();
    }
  }
  function dibujar(v) {
    const d = imagen.data, g = tela.getContext('2d');
    for (let i = 0; i < v.length; i++) {
      const j = Math.min(120 * PASOS, Math.round(v[i] * PASOS)) * 4, o = i * 4;
      d[o] = PALETA[j]; d[o + 1] = PALETA[j + 1]; d[o + 2] = PALETA[j + 2]; d[o + 3] = PALETA[j + 3];
    }
    chica.getContext('2d').putImageData(imagen, 0, 0);
    g.clearRect(0, 0, tela.width, tela.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(chica, 0, 0, tela.width, tela.height);
    curvas(g, v);
  }

  /* --- Gotas: caen más seguido donde se espera más agua --- */
  const gotas = L.DomUtil.create('canvas', 'm-gotas', mapa.getPane('gotas'));
  let caen = [], gotasSi = !quieto, visible = false, vuelta = 0;
  function acomodar() {
    const t = mapa.getSize(), r = Math.min(2, devicePixelRatio || 1);
    L.DomUtil.setPosition(gotas, mapa.containerPointToLayerPoint([0, 0]));
    if (gotas.width !== Math.round(t.x * r) || gotas.height !== Math.round(t.y * r)) {
      Object.assign(gotas, { width: Math.round(t.x * r), height: Math.round(t.y * r) });
      Object.assign(gotas.style, { width: t.x + 'px', height: t.y + 'px' });
    }
  }
  mapa.on('move zoomend resize viewreset', acomodar);
  const mmEn = ll => {
    if (!actual) return 0;
    const x = Math.floor((ll.lng - pron.longitud) / pron.paso * N), y = H - 1 - Math.floor((ll.lat - pron.latitud) / pron.paso * N);
    return x < 0 || y < 0 || x >= W || y >= H ? 0 : actual[y * W + x];
  };
  function llover() {
    vuelta = 0;
    const g = gotas.getContext('2d'), r = gotas.width / (mapa.getSize().x || 1), t = mapa.getSize();
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, t.x, t.y);
    if (!gotasSi || !visible || document.hidden || !actual) return;
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * t.x, y = Math.random() * t.y, mm = mmEn(mapa.containerPointToLatLng([x, y]));
      if (mm >= 1 && Math.random() < 0.12 + mm / 45 && caen.length < 320) caen.push({ x, y: y - 26, fin: y, v: 5 + Math.random() * 3 });
    }
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 1.3;
    g.beginPath();
    for (const p of caen) { p.y += p.v; p.x -= p.v * 0.18; g.moveTo(p.x, p.y); g.lineTo(p.x + 1.8, p.y - 10); }
    g.stroke();
    caen = caen.filter(p => p.y < p.fin);
    vuelta = requestAnimationFrame(llover);
  }
  const animar = () => { if (!vuelta) vuelta = requestAnimationFrame(llover); };
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { acomodar(); animar(); } }).observe(caja);
  document.addEventListener('visibilitychange', animar);

  /* --- Lotes, recorridos y zonas sin piso --- */
  const pines = new Map(), otros = L.layerGroup().addTo(mapa);
  let encuadre = '', todos = null;
  return {
    pronostico(p) {
      if (p === pron) return;
      pron = p;
      capa?.remove();
      capa = campos = actual = null;
      if (!p) return;
      W = (p.columnas - 1) * N; H = (p.filas - 1) * N;
      chica = Object.assign(document.createElement('canvas'), { width: W, height: H });
      tela = Object.assign(document.createElement('canvas'), { width: W * Z, height: H * Z });
      imagen = new ImageData(W, H);
      campos = [...p.milimetros, Lluvia.total(p)].map(campo);
      capa = L.svgOverlay(tela, [[p.latitud, p.longitud], [p.latitud + (p.filas - 1) * p.paso, p.longitud + (p.columnas - 1) * p.paso]], { pane: 'lluvia', interactive: false }).addTo(mapa);
    },
    /** Pasa al día indicado mezclando con lo que se ve ahora; -1 es el total. */
    dia(i) {
      if (!campos) return;
      const hasta = campos.at(i);
      cancelAnimationFrame(cuadro);
      if (!actual || quieto) { actual = hasta; dibujar(actual); animar(); return; }
      if (actual === hasta) return;
      desde = actual;
      const mezcla = new Float32Array(hasta.length), inicio = performance.now();
      const paso = ahora => {
        const t = Math.min(1, (ahora - inicio) / 450), s = t * t * (3 - 2 * t);
        for (let k = 0; k < mezcla.length; k++) mezcla[k] = desde[k] + (hasta[k] - desde[k]) * s;
        actual = t < 1 ? mezcla : hasta;
        dibujar(actual);
        if (t < 1) cuadro = requestAnimationFrame(paso);
      };
      cuadro = requestAnimationFrame(paso);
      animar();
    },
    capas({ colores, gotas: g, nombres }) {
      mapa.getPane('lluvia').style.display = colores ? '' : 'none';
      gotasSi = g && !quieto;
      caja.dataset.nombres = nombres ? 'si' : 'no';
      animar();
    },
    /** lotes: {id, latitud, longitud, nombre, dato, clase, orden, tenue}; zonas: {latitud, longitud, km, sugerida, nota}; rutas: {puntos, clase, fuerte}. */
    datos({ lotes, zonas, rutas, elegido }) {
      otros.clearLayers();
      for (const z of zonas) L.circle([z.latitud, z.longitud], { radius: Math.max(z.km, 1) * 1000, className: 'm-zona' + (z.sugerida ? ' sugerida' : ''), interactive: false }).addTo(otros);
      for (const r of rutas) L.polyline(r.puntos, { className: `m-recorrido ${r.clase}${r.fuerte ? ' fuerte' : ''}`, interactive: false }).addTo(otros);
      const vivos = new Set(lotes.map(l => l.id));
      for (const [id, m] of pines) if (!vivos.has(id)) { m.remove(); pines.delete(id); }
      for (const l of lotes) {
        // Si hay otro lote pegado al este, el nombre va del otro lado.
        const vecino = lotes.some(o => o !== l && Math.abs(o.latitud - l.latitud) < 0.08 && o.longitud >= l.longitud && o.longitud - l.longitud < 0.3);
        const html = `<i class="${l.clase}">${l.orden ?? ''}</i><span class="m-nombre">${texto(l.nombre)}${l.dato ? ` <b>${texto(l.dato)}</b>` : ''}</span>`;
        const clase = `m-pin${vecino ? ' izq' : ''}${l.id === elegido ? ' elegido' : ''}${l.tenue ? ' tenue' : ''}`;
        let m = pines.get(l.id);
        if (!m) { m = L.marker([l.latitud, l.longitud], { riseOnHover: true, title: '', alt: l.nombre }).on('click', () => elegir(l.id)); pines.set(l.id, m); }
        if (m.firma !== html + clase) { m.firma = html + clase; m.setIcon(L.divIcon({ className: clase, html, iconSize: [30, 30], iconAnchor: [15, 15] })); }
        if (!mapa.hasLayer(m)) m.addTo(mapa);
        m.setZIndexOffset(l.id === elegido ? 1000 : 0);
      }
      todos = L.latLngBounds(lotes.map(l => [l.latitud, l.longitud])).pad(0.14);
      const clave = lotes.map(l => [l.latitud, l.longitud]).join('|');
      if (clave !== encuadre && caja.clientWidth) { encuadre = clave; mapa.invalidateSize(); this.verTodo(false); acomodar(); }
    },
    verTodo(animado = true) { if (todos) mapa.fitBounds(todos, { maxZoom: 11, animate: animado && !quieto }); },
    /** Lleva el lote al centro, un poco abajo para que entre su ficha. */
    ir(l) {
      const z = Math.max(mapa.getZoom(), 9.5);
      mapa.setView(mapa.unproject(mapa.project([l.latitud, l.longitud], z).subtract([0, 120]), z), z, { animate: !quieto });
    },
    globo(ll, html, acomodar = true) { L.popup({ maxWidth: 300, minWidth: 256, offset: [0, -10], autoPan: acomodar, autoPanPaddingTopLeft: [12, 60], autoPanPaddingBottomRight: [56, 12] }).setLatLng(ll).setContent(html).openOn(mapa); },
    cerrarGlobo() { mapa.closePopup(); },
    alCerrar(f) { mapa.on('popupclose', f); },
    medir() { mapa.invalidateSize(); acomodar(); },
  };
};
