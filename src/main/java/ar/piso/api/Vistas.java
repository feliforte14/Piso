package ar.piso.api;

import ar.piso.modelo.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/** Lo que devuelve la API. Las entidades no salen del servidor. */
public final class Vistas {
    private Vistas() { }

    public record CuentaV(String nombre, String email, boolean guiaVista, String mapaUrl) { }
    public record MaquinaV(Long id, String nombre, String labor) { }
    public record LoteV(Long id, String nombre, String localidad, String cliente, int hectareas,
                        double latitud, double longitud) { }
    public record TrabajoV(Long id, Long maquinaId, Long loteId, String labor, String cultivo, String lote, String localidad, String cliente,
                           int hectareas, LocalDate inicio, int dias, LocalDate limite) { }
    public record ImprevistoV(Long id, String tipo, String donde, Long maquinaId, Long loteId, int radioKm, LocalDate desde,
                              int dias, String detalle, String origen, String estado) { }
    public record CambioV(Long trabajoId, String cliente, String lote, String maquinaAnterior, Long maquinaNuevaId, String maquinaNueva,
                          LocalDate inicioAnterior, LocalDate inicioNuevo, int dias, boolean fueraDePlazo) { }
    public record PropuestaV(Long id, String motivo, List<CambioV> cambios) { }
    public record ConfirmacionV(Long id, String token, String cliente, String telefono, String labor, String cultivo, String lote,
                                LocalDate fechaAnterior, LocalDate fechaPropuesta, String estado, LocalDate fechaPedida,
                                String comentario, boolean recordar) { }
    public record LecturaV(Long id, String lote, double lluviaMm, double humedadPct, OffsetDateTime recibida) { }
    public record EventoV(Long id, String texto, OffsetDateTime creado) { }
    public record AgendaV(LocalDate hoy, List<MaquinaV> maquinas, List<LoteV> lotes, List<TrabajoV> trabajos,
                          List<ImprevistoV> imprevistos, PropuestaV propuesta, List<ConfirmacionV> confirmaciones,
                          List<LecturaV> lecturas, List<EventoV> historial, boolean calculando) { }
    /** Milímetros y probabilidad por día y por punto de la grilla, desde la esquina sudoeste. */
    public record PronosticoV(double latitud, double longitud, double paso, int filas, int columnas, List<LocalDate> dias,
                              double[][] milimetros, int[][] probabilidad, OffsetDateTime actualizado) { }
    /** Lo único que ve el cliente: su propio trabajo. */
    public record PedidoClienteV(String cliente, String labor, String cultivo, String lote, LocalDate fechaAnterior,
                                 LocalDate fechaPropuesta, int dias, String estado, LocalDate fechaPedida) { }

    static MaquinaV de(Maquina m) { return new MaquinaV(m.getId(), m.getNombre(), m.getLabor().name()); }

    static LoteV de(Lote l) {
        return new LoteV(l.getId(), l.getNombre(), l.getLocalidad(), l.getCliente().getNombre(), l.getHectareas(),
                l.getLatitud(), l.getLongitud());
    }

    static TrabajoV de(Trabajo t) {
        var l = t.getLote();
        return new TrabajoV(t.getId(), t.getMaquina().getId(), l.getId(), t.getMaquina().getLabor().name(), t.getCultivo(), l.getNombre(),
                l.getLocalidad(), l.getCliente().getNombre(), l.getHectareas(), t.getInicio(), t.getDias(), t.getLimite());
    }

    static ImprevistoV de(Imprevisto i) {
        boolean lluvia = i.getTipo() == Imprevisto.Tipo.LLUVIA;
        return new ImprevistoV(i.getId(), i.getTipo().name(),
                lluvia ? i.getLote().getNombre() + ", " + i.getLote().getLocalidad() : i.getMaquina().getNombre(),
                lluvia ? null : i.getMaquina().getId(), lluvia ? i.getLote().getId() : null, i.getRadioKm(), i.getDesde(),
                i.getDias(), i.getDetalle(), i.getOrigen().name(), i.getEstado().name());
    }

    static PropuestaV de(Propuesta p) {
        return new PropuestaV(p.getId(), de(p.getImprevisto()).donde(), p.getCambios().stream().map(c -> new CambioV(
                c.getTrabajo().getId(), c.getTrabajo().getLote().getCliente().getNombre(), c.getTrabajo().getLote().getNombre(),
                c.getMaquinaAnterior().getNombre(), c.getMaquinaNueva().getId(), c.getMaquinaNueva().getNombre(),
                c.getInicioAnterior(), c.getInicioNuevo(), c.getTrabajo().getDias(), c.isFueraDePlazo())).toList());
    }

    static ConfirmacionV de(Confirmacion c) {
        var t = c.getTrabajo();
        var cl = t.getLote().getCliente();
        return new ConfirmacionV(c.getId(), c.getToken(), cl.getNombre(), cl.getTelefono(), t.getMaquina().getLabor().name(),
                t.getCultivo(), t.getLote().getNombre(), c.getFechaAnterior(), c.getFechaPropuesta(), c.getEstado().name(),
                c.getFechaPedida(), c.getComentario(), c.isRecordar());
    }

    static PedidoClienteV paraCliente(Confirmacion c) {
        var t = c.getTrabajo();
        return new PedidoClienteV(t.getLote().getCliente().getNombre(), t.getMaquina().getLabor().name(), t.getCultivo(),
                t.getLote().getNombre(), c.getFechaAnterior(), c.getFechaPropuesta(), t.getDias(), c.getEstado().name(), c.getFechaPedida());
    }

    static LecturaV de(Lectura l) {
        return new LecturaV(l.getId(), l.getLote().getNombre(), l.getLluviaMm(), l.getHumedadPct(), l.getRecibida());
    }

    static EventoV de(Evento e) { return new EventoV(e.getId(), e.getTexto(), e.getCreado()); }
}
