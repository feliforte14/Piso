// Imita a Open-Meteo con un frente siempre igual, para que las pruebas no dependan del clima ni de internet.
import { createServer } from 'node:http';

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const sumar = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// [día, latitud, longitud, milímetros en el centro, ancho en grados]
const TORMENTAS = [[1, -33.6, -65.3, 14, 0.4], [2, -33.4, -64.75, 44, 0.3], [3, -33.1, -63.9, 16, 0.4], [6, -33.8, -64.3, 12, 0.6]];
const mm = (d, lat, lon) => TORMENTAS.filter(t => t[0] === d)
  .reduce((s, [, y, x, m, a]) => s + m * Math.exp(-((lat - y) ** 2 + (lon - x) ** 2) / (2 * a * a)), 0);

createServer((pedido, r) => {
  const q = new URL(pedido.url, 'http://x').searchParams;
  const lat = (q.get('latitude') ?? '').split(',').map(Number), lon = (q.get('longitude') ?? '').split(',').map(Number);
  const dias = Array.from({ length: Number(q.get('forecast_days') ?? 7) }, (_, i) => i);
  const puntos = lat.map((y, i) => {
    const lluvia = dias.map(d => Math.round(mm(d, y, lon[i]) * 10) / 10);
    return { latitude: y, longitude: lon[i], daily: { time: dias.map(d => sumar(hoy(), d)), precipitation_sum: lluvia, precipitation_probability_max: lluvia.map(m => Math.min(95, Math.round(m * 3))) } };
  });
  r.setHeader('Content-Type', 'application/json');
  r.end(JSON.stringify(puntos.length === 1 ? puntos[0] : puntos));
}).listen(Number(process.env.PORT ?? 8091), '0.0.0.0');
