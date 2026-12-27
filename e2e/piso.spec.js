const { test, expect } = require('@playwright/test');

// Requiere la base recién creada con db/02-ejemplo.sql.
test.describe.configure({ mode: 'serial' });

let page;
const demo = !!process.env.PISO_DEMO;
test.beforeAll(async ({ browser }) => { page = await browser.newPage(); });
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
  for (const titulo of ['Qué necesita tu atención', 'A quién alcanza la lluvia', 'La agenda', 'Cuando algo cambia', 'El acuerdo con el cliente']) {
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
