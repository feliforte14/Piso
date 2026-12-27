// Simula nodos de campo: node simulador/simular.mjs [segundos entre lecturas]
const URL_API = process.env.PISO_URL || 'http://localhost:8080';
const CLAVE = process.env.PISO_CLAVE_SENSOR || 'sensor-demo';
const LOTES = [1, 2, 3, 4, 5, 6, 7, 8];
const cada = Number(process.argv[2] || 10) * 1000;
const humedad = new Map(LOTES.map(l => [l, 20 + Math.random() * 10]));

async function lectura() {
  const loteId = LOTES[Math.floor(Math.random() * LOTES.length)];
  // Una de cada cinco lecturas trae lluvia. La humedad sube con el agua y baja de a poco.
  const lluviaMm = Math.random() < 0.2 ? Math.round(Math.random() * 80) : 0;
  const humedadPct = Math.min(55, Math.max(12, humedad.get(loteId) + lluviaMm * 0.35 - 1));
  humedad.set(loteId, humedadPct);
  const r = await fetch(`${URL_API}/api/sensores/lecturas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Piso-Clave': CLAVE },
    body: JSON.stringify({ loteId, lluviaMm, humedadPct: Math.round(humedadPct * 10) / 10 }),
  });
  console.log(new Date().toLocaleTimeString('es-AR'), `lote ${loteId}: ${lluviaMm} mm, ${humedadPct.toFixed(1)} % ->`, r.status);
}

for (;;) {
  await lectura().catch(e => console.error('Sin conexión:', e.message));
  await new Promise(r => setTimeout(r, cada));
}
