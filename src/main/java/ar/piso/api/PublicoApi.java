package ar.piso.api;

import ar.piso.servicio.Propuestas;
import ar.piso.servicio.Repositorio;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;

/** Lo que usa el cliente desde el enlace. El token es la credencial. */
@Stateless
@Path("publico/confirmaciones/{token}")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PublicoApi {
    @EJB private Repositorio repo;
    @EJB private Propuestas propuestas;

    @GET
    public Vistas.PedidoClienteV ver(@PathParam("token") String token) {
        return Vistas.paraCliente(repo.confirmacionPorToken(token));
    }

    @POST
    public void responder(@PathParam("token") String token, @Valid @NotNull(message = "Falta la respuesta.") Pedidos.Respuesta r) {
        propuestas.responder(token, r.acepta, r.fecha, r.comentario);
    }
}
