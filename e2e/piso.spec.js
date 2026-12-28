const { test, expect } = require('@playwright/test');

// Requiere la base recién creada con db/02-ejemplo.sql.
test.describe.configure({ mode: 'serial' });

let page;
const demo = !!process.env.PISO_DEMO;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  // OpenStreetMap pide no usar sus mosaicos con navegadores automáticos. Sin ellos se prueba la cartografía propia.
  await page.route('https://tile.openstreetmap.org/**', r => r.abort());
});
test.afterAll(() => page.close());

test('pide usuario, rechaza una clave equivocada y entra', async () => {
  await page.goto('/');
  if (!demo) {
    expect((await page.request.get('/api/agenda')).status()).toBe(401);
    await page.getByLabel('Correo').fill(process.env.PISO_EMAIL || 'demo@piso.example');
    await page.locator('#clave').fill('equivocada');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.locator('#e-clave')).toContainText('no coinciden');
    await page.locator('#clave').fill(process.env.PISO_CLAVE || 'piso-demo');
  }
  await page.getByRole('button', { name: /^Entrar/ }).click();
  await expect(page.getByRole('heading', { name: 'Te damos la bienvenida' })).toBeVisible();
});

test('la guía recorre la pantalla y no vuelve a aparecer', async () => {
  await page.getByRole('button', { name: 'Ver la guía', exact: true }).click();
  for (const titulo of ['Qué necesita tu atención', 'La lluvia que viene', 'La agenda', 'Cuando algo cambia', 'El acuerdo con el cliente']) {
    await expect(page.locator('#g-titulo')).toHaveText(titulo);
    await page.locator('#g-sigue').click();
  }
  await expect(page.locator('#guia')).toBeHidden();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('#tablero .trabajo').first()).toBeVisible();
  await expect(page.locator('#d-bienvenida')).toBeHidden();
});

const respuesta = lote => page.locator('.pedido', { hasText: lote });

test('el mapa muestra la lluvia prevista por día y avisa qué trabajo toca', async () => {
  await expect(page.locator('#dias-lluvia button')).toHaveCount(8);
  await expect(page.locator('.m-ciudad', { hasText: 'Río Cuarto' })).toHaveCount(1);
  await expect(page.locator('.m-nombre', { hasText: 'La Loma' })).not.toContainText('mm');
  await page.locator('#dias-lluvia button').nth(2).click();
  await expect(page.locator('#mapa .leaflet-lluvia-pane canvas')).toHaveCount(1);
  await expect(page.locator('.m-nombre', { hasText: 'La Loma' })).toContainText(/[34]\d mm/);
  // Don Aldo todavía se está sembrando ese día; La Loma empieza justo ahí.
  await expect(page.locator('.previsto li')).toHaveCount(2);
  await expect(page.locator('.previsto')).toContainText('Don Aldo');
  await expect(page.locator('.previsto')).toContainText('La Loma');
  await page.locator('#mapa').click({ position: { x: 60, y: 200 } });
  await expect(page.locator('.globo-dias li')).toHaveCount(7);
});

test('en el mapa se busca, se filtra por máquina y se abre un lote', async () => {
  await page.locator('#buscar').fill('ombu');
  await expect(page.locator('#lotes button')).toHaveCount(1);
  await page.locator('#buscar').fill('');
  await page.locator('#ver-maquina').selectOption({ label: 'Sembradora 1' });
  await expect(page.locator('#recorrido')).toContainText(/^3 trabajos, unos \d+ km/);
  await expect(page.locator('#lotes i')).toHaveText(['1', '2', '3']);
  await page.locator('#lotes button', { hasText: 'La Loma' }).click();
  await expect(page.locator('.leaflet-popup')).toContainText('Siembra de soja de segunda');
  await expect(page.locator('.m-pin.elegido')).toContainText('La Loma');
  await page.locator('.leaflet-popup').getByRole('button', { name: 'Agendar acá' }).click();
  await expect(page.locator('#n-lote option:checked')).toContainText('La Loma');
  await page.locator('#f-trabajo').getByRole('button', { name: 'Volver' }).click();
  await page.locator('#ver-maquina').selectOption('0');
  await page.locator('#b-grande').click();
  await expect(page.locator('#mapa-marco')).toHaveClass(/grande/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#mapa-marco')).not.toHaveClass(/grande/);
});

test('tocar el mapa sirve para ubicar un lote nuevo', async () => {
  await page.locator('#b-todo').click();
  await page.waitForTimeout(400);
  await page.locator('#mapa').click({ position: { x: 60, y: 300 } });
  await page.getByRole('button', { name: 'Crear un lote acá' }).click();
  await expect(page.locator('#l-latitud')).toHaveValue(/^-3\d\.\d+$/);
  await expect(page.locator('#l-longitud')).toHaveValue(/^-6\d\.\d+$/);
  await page.locator('#f-lote').getByRole('button', { name: 'Volver' }).click();
});

test('el parte de la semana trae los trabajos de la máquina elegida', async () => {
  await page.getByRole('button', { name: 'Parte de la semana' }).click();
  await page.locator('#p-maquina').selectOption({ label: 'Sembradora 1' });
  await expect(page.locator('#p-texto')).toHaveValue(/\*Sembradora 1\*[^]*La Loma, Sampacho[^]*Lluvia prevista: \d+ mm/);
  await expect(page.locator('#p-texto')).not.toHaveValue(/Sembradora 2/);
  await page.locator('#f-parte').getByRole('button', { name: 'Volver' }).click();
});

test('adelantarse completa el imprevisto con los datos del pronóstico', async () => {
  await page.locator('.previsto li', { hasText: 'La Loma' }).getByRole('button', { name: 'Adelantarme' }).click();
  await expect(page.locator('#i-lote option:checked')).toContainText('La Loma');
  await expect(page.locator('#i-detalle')).toHaveValue(/^Lluvia prevista: \d+ mm$/);
  await page.locator('#f-imprevisto').getByRole('button', { name: 'Volver' }).click();
});

test('un aviso del sensor se confirma y genera una propuesta', async () => {
  await expect(page.getByRole('heading', { name: '¿Hay piso en El Ombú, Holmberg?' })).toBeVisible();
  await page.getByRole('button', { name: 'No hay piso, recalcular' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2 trabajos para mover');
  const cambios = page.locator('.propuesta li');
  await expect(cambios.filter({ hasText: 'Bajo del Tala' })).toContainText('termina fuera de plazo');
  await expect(cambios.filter({ hasText: 'El Ombú' })).toContainText('pasa a Sembradora 2');
  await expect(page.locator('.trabajo.entra')).toHaveCount(2);
});

test('al aprobar se mueve la agenda y se pide confirmación', async () => {
  await page.getByRole('button', { name: 'Aprobar y avisar a clientes' }).click();
  await expect(page.locator('.pedido')).toHaveCount(2);
  await expect(page.locator('.propuesta')).toHaveCount(0);
  await expect(page.locator('#historial')).toContainText('Se movió la siembra de maíz tardío en El Ombú');
});

test('mirar el pedido y volver no responde por el cliente', async () => {
  await respuesta('El Ombú').getByRole('button', { name: 'Ver como cliente' }).click();
  await page.getByRole('button', { name: 'Volver a la agenda' }).click();
  await expect(respuesta('El Ombú')).toContainText('Esperando respuesta');
});

test('una actualización que llega tarde no saca de la vista del cliente', async () => {
  test.skip(demo, 'La demo no usa la red.');
  let salio;
  const pedida = new Promise(r => { salio = r; });
  await page.route('**/api/agenda', async r => { const x = await r.fetch(); salio(); await new Promise(f => setTimeout(f, 1200)); await r.fulfill({ response: x }); });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await pedida;
  await respuesta('El Ombú').getByRole('button', { name: 'Ver como cliente' }).click();
  await page.waitForTimeout(1800);
  await expect(page.getByRole('button', { name: 'Me sirve esta fecha' })).toBeVisible();
  await page.unroute('**/api/agenda');
  await page.getByRole('button', { name: 'Volver a la agenda' }).click();
});

test('un cliente acepta y no puede responder dos veces', async () => {
  await respuesta('El Ombú').getByRole('button', { name: 'Ver como cliente' }).click();
  await page.getByRole('button', { name: 'Me sirve esta fecha' }).click();
  await expect(page.getByRole('heading', { name: 'Listo, quedó acordado' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Me sirve esta fecha' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Volver a la agenda' }).click();
  await expect(respuesta('El Ombú')).toContainText('Aceptado');
});

test('otro cliente pide una fecha y el contratista la acuerda', async () => {
  await respuesta('Bajo del Tala').getByRole('button', { name: 'Ver como cliente' }).click();
  const propuesta = await page.locator('#r-fecha').inputValue();
  const d = new Date(propuesta + 'T12:00:00');
  d.setDate(d.getDate() + 2);
  await page.locator('#r-fecha').fill(d.toISOString().slice(0, 10));
  await page.getByLabel('Comentario').fill('El martes no hay nadie en el campo');
  await page.getByRole('button', { name: 'Pedir esa fecha' }).click();
  await expect(page.getByRole('heading', { name: 'Le pasamos tu pedido' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a la agenda' }).click();
  await respuesta('Bajo del Tala').getByRole('button', { name: /^Pasar al/ }).click();
  await expect(respuesta('Bajo del Tala')).toContainText('Aceptado');
});

test('una rotura manual también reprograma y se puede rechazar', async () => {
  await page.getByRole('button', { name: 'Registrar imprevisto' }).click();
  await page.getByLabel('Se rompió una máquina').check();
  await page.locator('#i-maquina').selectOption({ label: 'Sembradora 1' });
  await page.locator('#i-dias').fill('4');
  await page.getByRole('button', { name: 'Calcular nueva agenda' }).click();
  await expect(page.locator('.propuesta')).toContainText('La Loma');
  await expect(page.locator('.celda.rota')).toHaveCount(4);
  await page.getByRole('button', { name: 'Dejar como está' }).click();
  await expect(page.locator('.propuesta')).toHaveCount(0);
});

test('no deja agendar sobre una máquina ocupada', async () => {
  await page.getByRole('button', { name: 'Agendar trabajo' }).click();
  await page.locator('#n-maquina').selectOption({ label: 'Sembradora 2' });
  await page.getByLabel('Cultivo').fill('sorgo');
  await page.locator('#f-trabajo').getByRole('button', { name: 'Agendar' }).click();
  await expect(page.locator('#f-trabajo .error')).toContainText('Sembradora 2 no está disponible');
  await page.locator('#f-trabajo').getByRole('button', { name: 'Volver' }).click();
});

test('un trabajo se mueve a la fecha sugerida y se le avisa al cliente', async () => {
  const ficha = page.locator('#tablero .trabajo', { hasText: 'La Loma' });
  await ficha.click();
  const antes = await page.locator('#v-inicio').inputValue();
  await page.locator('#f-mover').getByRole('button', { name: 'Mover' }).click();
  await expect(page.locator('#f-mover .error')).toContainText('Elegí otra fecha');
  // Encima de otro trabajo de la misma máquina no se puede.
  const hoy = await page.locator('#v-inicio').getAttribute('min');
  const ocupado = new Date(hoy + 'T12:00:00'); // Lote 7 empieza dentro de cinco días
  ocupado.setDate(ocupado.getDate() + 5);
  await page.locator('#v-inicio').fill(ocupado.toISOString().slice(0, 10));
  await page.locator('#f-mover').getByRole('button', { name: 'Mover' }).click();
  await expect(page.locator('#f-mover .error')).toContainText('no está disponible');
  await page.locator('#f-mover').getByRole('button', { name: 'Sugerir fecha' }).click();
  await expect(page.locator('#v-nota')).toContainText('la máquina está libre');
  expect(await page.locator('#v-inicio').inputValue()).not.toBe(antes);
  await page.locator('#f-mover').getByRole('button', { name: 'Mover' }).click();
  await expect(respuesta('La Loma')).toContainText('Esperando respuesta');
  await expect(page.locator('#historial')).toContainText('Se movió la siembra de soja de segunda en La Loma');
});

test('arrastrar un trabajo propone la fecha y no cambia nada sin confirmar', async () => {
  await page.locator('#s-agenda').scrollIntoViewIfNeeded();
  const ficha = page.locator('#tablero .trabajo', { hasText: 'Santa Rita' });
  await ficha.scrollIntoViewIfNeeded();
  const lugar = () => ficha.evaluate(n => getComputedStyle(n).gridColumn + getComputedStyle(n).gridRow);
  const antes = await lugar(), r = await ficha.boundingBox();
  const celda = await page.locator('#tablero .celda').first().boundingBox();
  await page.mouse.move(r.x + 12, r.y + 40);
  await page.mouse.down();
  await page.mouse.move(r.x + 12 + celda.width * 4, r.y + 40, { steps: 8 });
  await expect(page.locator('.celda.destino').first()).toBeAttached();
  await page.mouse.up();
  const d = new Date((await page.locator('#v-inicio').inputValue()) + 'T12:00:00');
  const viejo = new Date((await page.locator('#v-inicio').getAttribute('min')) + 'T12:00:00');
  expect(Math.round((d - viejo) / 864e5)).toBeGreaterThan(4);
  await page.locator('#detalle').getByRole('button', { name: 'Volver' }).click();
  expect(await lugar()).toBe(antes);
});

test('el simulador solo avisa cuando la lectura supera el umbral', async () => {
  const enviar = async (lote, mm) => {
    await page.locator('#s-lote').selectOption({ label: lote });
    await page.locator('#s-lluvia').fill(String(mm));
    await page.getByRole('button', { name: 'Enviar lectura' }).click();
  };
  await enviar('Los Teros, General Cabrera (Daniel Fusero)', 5);
  await expect(page.locator('#lecturas')).toContainText('Los Teros: 5 mm');
  await enviar('Santa Rita, Adelia María (Silvia Quiroga)', 70);
  await expect(page.getByRole('heading', { name: '¿Hay piso en Santa Rita, Adelia María?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Los Teros/ })).toHaveCount(0);
});

test('se cargan una máquina y un lote, y el lote toma la ubicación de su localidad', async () => {
  await page.getByRole('button', { name: 'Nueva máquina' }).click();
  await page.locator('#m-nombre').fill('Cosechadora');
  await page.locator('#m-labor').selectOption('COSECHA');
  await page.getByRole('button', { name: 'Guardar máquina' }).click();
  await expect(page.locator('#hoy')).toContainText('Cosechadora');
  await page.getByRole('button', { name: 'Nuevo lote' }).click();
  await page.locator('#l-cliente').fill('Nora Vélez');
  await page.locator('#l-telefono').fill('5493585550199');
  await page.locator('#l-nombre').fill('El Mistol');
  await page.locator('#l-hectareas').fill('50');
  await page.locator('#l-localidad').fill('Sampacho');
  await page.locator('#l-localidad').blur();
  await expect(page.locator('#l-latitud')).toHaveValue('-33.38');
  await page.getByRole('button', { name: 'Guardar lote' }).click();
  await expect(page.locator('#mapa')).toContainText('El Mistol');
});

test('en el celular se ve por día, sin desbordes', async () => {
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator('#tablero')).toBeHidden();
  await expect(page.locator('#porDia button').first()).toBeVisible();
  await expect(page.locator('#abajo')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 1280, height: 900 });
});

test('al salir la sesión deja de servir', async () => {
  await page.getByRole('button', { name: 'Tu cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.locator('#f-clave')).toBeVisible();
  if (!demo) expect((await page.request.get('/api/agenda')).status()).toBe(401);
});
