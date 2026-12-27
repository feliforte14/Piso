package ar.piso.api;

import ar.piso.servicio.Imprevistos;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

/** Entrada de los nodos de campo, o de quien los simule. Responde enseguida y evalúa después, por JMS. */
@Stateless
@Path("sensores/lecturas")
@Consumes(MediaType.APPLICATION_JSON)
public class SensoresApi {
    @EJB private Imprevistos imprevistos;

    @POST
    public Response recibir(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevaLectura l) {
        imprevistos.recibirLectura(l.loteId, l.lluviaMm, l.humedadPct);
        return Response.accepted().build();
    }
}
