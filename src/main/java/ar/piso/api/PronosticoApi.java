package ar.piso.api;

import ar.piso.servicio.Pronostico;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import jakarta.ejb.TransactionAttribute;
import jakarta.ejb.TransactionAttributeType;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Stateless
@Path("pronostico")
@Produces(MediaType.APPLICATION_JSON)
@TransactionAttribute(TransactionAttributeType.NOT_SUPPORTED)
public class PronosticoApi {
    @EJB private Pronostico pronostico;

    @GET
    public Vistas.PronosticoV ver() {
        var z = pronostico.ver();
        var g = z.grilla();
        return new Vistas.PronosticoV(g.latitud(), g.longitud(), g.paso(), g.filas(), g.columnas(), z.dias(),
                z.milimetros(), z.probabilidad(), z.actualizado());
    }
}
