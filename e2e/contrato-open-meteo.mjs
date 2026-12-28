// Comprueba que el servicio real siga respondiendo con la forma que espera OpenMeteo.java.
const url = 'https://api.open-meteo.com/v1/forecast?latitude=-33.25,-33.50&longitude=-64.50,-64.50'
  + '&daily=precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=America%2FArgentina%2FBuenos_Aires';
const r = await fetch(url);
const datos = await r.json();
const ok = r.ok && Array.isArray(datos) && datos.length === 2 && datos.every(p =>
  p.daily.time.length === 7 && /^\d{4}-\d\d-\d\d$/.test(p.daily.time[0]) && p.daily.precipitation_sum.length === 7 && p.daily.precipitation_probability_max.length === 7);
console.log(ok ? 'Open-Meteo responde como se espera' : 'Cambió la respuesta: ' + JSON.stringify(datos).slice(0, 600));
if (ok) console.log(datos[0].daily);
process.exit(ok ? 0 : 1);
