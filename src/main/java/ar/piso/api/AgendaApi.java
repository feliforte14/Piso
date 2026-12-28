package ar.piso.api;

import ar.piso.modelo.Imprevisto;
import ar.piso.modelo.Trabajo;
import ar.piso.servicio.*;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.util.Map;
import java.util.stream.Stream;

/** Operaciones del contratista. */
@Stateless
@Path("/")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AgendaApi {
    @EJB private Repositorio repo;
    @EJB private Agenda agenda;
    @EJB private Imprevistos imprevistos;
    @EJB private Propuestas propuestas;

    @GET
    @Path("agenda")
    public Vistas.AgendaV ver() {
        var hoy = Reloj.hoy();
        var vigentes = repo.imprevistosVigentes(hoy);
        return new Vistas.AgendaV(hoy,
                repo.maquinas().stream().map(Vistas::de).toList(),
                repo.lotes().stream().map(Vistas::de).toList(),
                repo.trabajosProgramados().stream().map(Vistas::de).toList(),
                Stream.concat(repo.imprevistosSugeridos().stream(), vigentes.stream()).map(Vistas::de).toList(),
                repo.propuestaPendiente().map(Vistas::de).orElse(null),
                repo.confirmacionesActuales().stream().map(Vistas::de).toList(),
                repo.ultimasLecturas().stream().map(Vistas::de).toList(),
                repo.ultimosEventos().stream().map(Vistas::de).toList(),
                vigentes.stream().anyMatch(i -> i.getEstado() == Imprevisto.Estado.REGISTRADO));
    }

    @POST
    @Path("trabajos")
    public Map<String, Long> crearTrabajo(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevoTrabajo p) {
        return id(agenda.crearTrabajo(p.loteId, p.maquinaId, p.cultivo, p.inicio, p.dias, p.limite));
    }

    @POST
    @Path("trabajos/{id}/mover")
    public void mover(@PathParam("id") Long id, @Valid @NotNull(message = "Faltan los datos.") Pedidos.Mudanza p) {
        agenda.moverTrabajo(id, p.maquinaId, p.inicio);
    }

    @POST
    @Path("trabajos/{id}/{estado: hecho|cancelado}")
    public void cerrarTrabajo(@PathParam("id") Long id, @PathParam("estado") String estado) {
        agenda.cerrarTrabajo(id, Trabajo.Estado.valueOf(estado.toUpperCase()));
    }

    @POST
    @Path("maquinas")
    public Map<String, Long> crearMaquina(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevaMaquina p) {
        return id(agenda.crearMaquina(p.nombre, p.labor));
    }

    @POST
    @Path("lotes")
    public Map<String, Long> crearLote(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevoLote p) {
        return id(agenda.crearLote(p.cliente, p.telefono, p.nombre, p.localidad, p.latitud, p.longitud, p.hectareas));
    }

    @POST
    @Path("imprevistos")
    public Map<String, Long> registrar(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevoImprevisto p) {
        return id(p.tipo == Imprevisto.Tipo.LLUVIA
                ? imprevistos.registrarLluvia(p.loteId, p.radioKm, p.desde, p.dias, p.detalle)
                : imprevistos.registrarRotura(p.maquinaId, p.desde, p.dias, p.detalle));
    }

    @POST
    @Path("imprevistos/{id}/confirmar")
    public void confirmar(@PathParam("id") Long id, @Valid @NotNull(message = "Faltan los días.") Pedidos.Dias p) {
        imprevistos.confirmarSugerido(id, p.dias);
    }

    @POST
    @Path("imprevistos/{id}/descartar")
    public void descartar(@PathParam("id") Long id) { imprevistos.descartarSugerido(id); }

    @POST
    @Path("propuestas/{id}/aprobar")
    public void aprobar(@PathParam("id") Long id) { propuestas.aprobar(id); }

    @POST
    @Path("propuestas/{id}/rechazar")
    public void rechazar(@PathParam("id") Long id) { propuestas.rechazar(id); }

    @POST
    @Path("confirmaciones/{id}/acordar")
    public void acordar(@PathParam("id") Long id) { propuestas.acordarFechaPedida(id); }

    /** Para probar sin hardware desde la pantalla. Los nodos reales entran por /sensores con su propia clave. */
    @POST
    @Path("simulador/lecturas")
    public void simular(@Valid @NotNull(message = "Faltan los datos.") Pedidos.NuevaLectura l) {
        imprevistos.recibirLectura(l.loteId, l.lluviaMm, l.humedadPct);
    }

    private static Map<String, Long> id(Long id) { return Map.of("id", id); }
}
