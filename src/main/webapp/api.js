/* Acceso a la API del servidor. La demo publicada reemplaza solo este archivo. */
window.api = (() => {
  async function pedir(ruta, cuerpo, metodo = cuerpo === undefined ? 'GET' : 'POST') {
    const r = await fetch('api/' + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: metodo === 'POST' ? JSON.stringify(cuerpo ?? {}) : undefined,
    });
    const texto = await r.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch { /* una página de error no es JSON */ }
    if (!r.ok) throw Object.assign(new Error(datos?.mensaje || 'El servidor no pudo responder. Probá de nuevo.'), { estado: r.status });
    return datos;
  }
  return {
    demo: false,
    entrar: (email, clave) => pedir('publico/sesion', { email, clave }),
    salir: () => pedir('cuenta/salir', {}),
    cuenta: () => pedir('cuenta'),
    pronostico: () => pedir('pronostico'),
    ver: () => pedir('agenda'),
    enviar: (ruta, cuerpo = {}) => pedir(ruta, cuerpo),
    pedido: token => pedir('publico/confirmaciones/' + encodeURIComponent(token)),
    responder: (token, cuerpo) => pedir('publico/confirmaciones/' + encodeURIComponent(token), cuerpo),
  };
})();
