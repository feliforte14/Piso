package ar.piso.servicio;

import ar.piso.modelo.*;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Base64;

/** Aprobación de la nueva agenda y acuerdo con cada cliente. */
@Stateless
public class Propuestas {
    private static final SecureRandom AZAR = new SecureRandom();

    @EJB
    private Repositorio repo;
    @EJB
    private Colas colas;
    @EJB
    private Agenda agenda;

    public void aprobar(Long id) {
        repo.bloquearAgenda();
        var p = pendiente(id);
        if (!p.getCambios().stream().allMatch(Cambio::vigente) || !sigueLibre(p)) {
            throw ReglaException.conflicto("La agenda cambió desde que se calculó esta propuesta. Rechazala y registrá el imprevisto de nuevo.");
        }
        p.cerrar(Propuesta.Estado.APROBADA);
        for (var c : p.getCambios()) {
            var t = c.getTrabajo();
            t.mover(c.getMaquinaNueva(), c.getInicioNuevo());
            repo.guardar(new Evento(t, "Se movió " + Texto.describir(t) + " del " + Texto.fecha(c.getInicioAnterior())
                    + " al " + Texto.fecha(c.getInicioNuevo()) + "."));
            if (!c.getInicioAnterior().equals(c.getInicioNuevo())) {
                pedirConfirmacion(c);
            }
        }
    }

    public void rechazar(Long id) {
        pendiente(id).cerrar(Propuesta.Estado.RECHAZADA);
        repo.guardar(new Evento(null, "Se rechazó la propuesta. La agenda queda como estaba."));
    }

    /** El contratista acepta la fecha que pidió el cliente. */
    public void acordarFechaPedida(Long confirmacionId) {
        repo.bloquearAgenda();
        var c = repo.exigirBloqueado(Confirmacion.class, confirmacionId, "esa confirmación");
        if (c.getEstado() != Confirmacion.Estado.OTRA_FECHA) {
            throw ReglaException.conflicto("El cliente no tiene un pedido de fecha pendiente.");
        }
        var t = c.getTrabajo();
        agenda.exigirLibre(t, c.getFechaPedida());
        t.mover(t.getMaquina(), c.getFechaPedida());
        c.acordarFechaPedida();
        repo.guardar(new Evento(t, "Se acordó " + Texto.describir(t) + " para el " + Texto.fecha(t.getInicio())
                + ", la fecha que pidió el cliente."));
    }

    public void responder(String token, boolean acepta, LocalDate otraFecha, String comentario) {
        var c = repo.confirmacionPorToken(token);
        if (c.getEstado() != Confirmacion.Estado.PENDIENTE) {
            throw ReglaException.conflicto("Este pedido ya fue respondido o quedó reemplazado por otro.");
        }
        var cliente = c.getTrabajo().getLote().getCliente().getNombre();
        if (acepta) {
            c.aceptar(comentario);
            repo.guardar(new Evento(c.getTrabajo(), cliente + " aceptó el " + Texto.fecha(c.getFechaPropuesta()) + "."));
            return;
        }
        if (otraFecha == null || otraFecha.isBefore(Reloj.hoy())) {
            throw ReglaException.invalido("Elegí una fecha de hoy en adelante.");
        }
        c.pedirOtraFecha(otraFecha, comentario);
        repo.guardar(new Evento(c.getTrabajo(), cliente + " pidió pasar al " + Texto.fecha(otraFecha) + "."));
    }

    public void recordar(Long confirmacionId) {
        var c = repo.exigir(Confirmacion.class, confirmacionId, "esa confirmación");
        if (c.getEstado() == Confirmacion.Estado.PENDIENTE) {
            c.marcarRecordatorio();
        }
    }

    private void pedirConfirmacion(Cambio cambio) {
        repo.confirmacionesDe(cambio.getTrabajo()).forEach(Confirmacion::reemplazar);
        var c = repo.guardar(new Confirmacion(cambio.getTrabajo(), nuevoToken(), cambio.getInicioAnterior()));
        colas.recordarConfirmacion(c.getId(), demoraRecordatorio());
    }

    /** Alguien pudo agendar algo en el hueco mientras la propuesta esperaba. */
    private boolean sigueLibre(Propuesta p) {
        var movidos = p.getCambios().stream().map(c -> c.getTrabajo().getId()).toList();
        var otros = repo.trabajosProgramados().stream().filter(t -> !movidos.contains(t.getId()))
                .map(Traductor::trabajo).toList();
        var plan = repo.planificador(Reloj.hoy());
        return p.getCambios().stream().allMatch(c -> plan.libre(c.getMaquinaNueva().getId(),
                Traductor.trabajo(c.getTrabajo()), c.getInicioNuevo(), otros));
    }

    private Propuesta pendiente(Long id) {
        var p = repo.exigirBloqueado(Propuesta.class, id, "esa propuesta");
        if (p.getEstado() != Propuesta.Estado.PENDIENTE) {
            throw ReglaException.conflicto("Esa propuesta ya no está pendiente.");
        }
        return p;
    }

    private static Duration demoraRecordatorio() {
        return Duration.parse(System.getenv().getOrDefault("PISO_RECORDATORIO", "PT24H"));
    }

    private static String nuevoToken() {
        byte[] b = new byte[24];
        AZAR.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
}
