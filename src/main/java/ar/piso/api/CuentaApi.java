package ar.piso.api;

import ar.piso.modelo.Usuario;
import ar.piso.servicio.Usuarios;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.NewCookie;
import jakarta.ws.rs.core.Response;
import java.util.Map;

@Stateless
@Path("/")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class CuentaApi {
    @EJB private Usuarios usuarios;

    @POST
    @Path("publico/sesion")
    public Response entrar(@Valid @NotNull(message = "Faltan los datos.") Pedidos.Entrada p, @Context HttpServletRequest pedido) {
        return usuarios.entrar(p.email, p.clave)
                .map(t -> Response.noContent().cookie(cookie(t, (int) Usuarios.DURACION.toSeconds(), pedido)).build())
                .orElseGet(() -> Response.status(401).entity(Map.of("mensaje",
                        "El correo o la clave no coinciden. Después de 5 intentos hay que esperar 5 minutos.")).build());
    }

    @POST
    @Path("cuenta/salir")
    public Response salir(@CookieParam(Acceso.COOKIE) String token, @Context HttpServletRequest pedido) {
        usuarios.salir(token);
        return Response.noContent().cookie(cookie("", 0, pedido)).build();
    }

    @GET
    @Path("cuenta")
    public Vistas.CuentaV ver(@Context HttpServletRequest pedido) {
        var u = usuario(pedido);
        return new Vistas.CuentaV(u.getNombre(), u.getEmail(), u.isGuiaVista(),
                System.getenv().getOrDefault("PISO_MAPA_URL", "https://tile.openstreetmap.org/{z}/{x}/{y}.png"));
    }

    @POST
    @Path("cuenta/guia")
    public void vioLaGuia(@Context HttpServletRequest pedido) { usuarios.vioLaGuia(usuario(pedido).getId()); }

    @POST
    @Path("cuenta/clave")
    public Response cambiarClave(@Valid @NotNull(message = "Faltan los datos.") Pedidos.CambioClave p, @Context HttpServletRequest pedido) {
        var token = usuarios.cambiarClave(usuario(pedido).getId(), p.actual, p.nueva);
        return Response.noContent().cookie(cookie(token, (int) Usuarios.DURACION.toSeconds(), pedido)).build();
    }

    private static Usuario usuario(HttpServletRequest pedido) { return (Usuario) pedido.getAttribute(Acceso.USUARIO); }

    /** HttpOnly: JavaScript no la lee. Strict: otro sitio no puede usarla. */
    private static NewCookie cookie(String valor, int segundos, HttpServletRequest pedido) {
        boolean https = pedido.isSecure()
                || "https".equals(pedido.getHeader("X-Forwarded-Proto"));
        return new NewCookie.Builder(Acceso.COOKIE).value(valor).path("/").maxAge(segundos)
                .httpOnly(true).secure(https).sameSite(NewCookie.SameSite.STRICT).build();
    }
}
