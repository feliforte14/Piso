package ar.piso.api;

import ar.piso.modelo.Usuario;
import ar.piso.servicio.Usuarios;
import jakarta.ejb.EJB;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.Optional;

/**
 * El contratista entra con su sesión, los sensores con una clave propia y el cliente con el token de su
 * enlace. Sin clave de sensor configurada, no se acepta ninguna lectura.
 */
@Provider
@ApplicationScoped
public class Acceso implements ContainerRequestFilter {
    static final String COOKIE = "piso_sesion";
    static final String USUARIO = "piso.usuario";

    @EJB
    private Usuarios usuarios;

    @Override
    public void filter(ContainerRequestContext pedido) {
        String ruta = pedido.getUriInfo().getPath().replaceFirst("^/+", "");
        if (ruta.startsWith("publico/")) {
            return;
        }
        if (ruta.startsWith("sensores/")) {
            if (!claveDeSensor(pedido.getHeaderString("X-Piso-Clave"))) {
                rechazar(pedido, "Clave incorrecta.");
            }
            return;
        }
        var cookie = pedido.getCookies().get(COOKIE);
        Optional<Usuario> usuario = cookie == null ? Optional.empty() : usuarios.deSesion(cookie.getValue());
        usuario.ifPresentOrElse(u -> pedido.setProperty(USUARIO, u), () -> rechazar(pedido, "Tenés que entrar de nuevo."));
    }

    private static boolean claveDeSensor(String recibida) {
        String clave = System.getenv("PISO_CLAVE_SENSOR");
        return clave != null && !clave.isBlank() && recibida != null
                && MessageDigest.isEqual(clave.getBytes(StandardCharsets.UTF_8), recibida.getBytes(StandardCharsets.UTF_8));
    }

    private static void rechazar(ContainerRequestContext pedido, String mensaje) {
        pedido.abortWith(Response.status(401).type(MediaType.APPLICATION_JSON_TYPE).entity(Map.of("mensaje", mensaje)).build());
    }
}
