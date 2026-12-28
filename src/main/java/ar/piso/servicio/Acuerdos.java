package ar.piso.servicio;

import ar.piso.modelo.Confirmacion;
import ar.piso.modelo.Trabajo;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import java.time.Duration;
import java.time.LocalDate;

/** Pedido de conformidad al cliente cuando cambia la fecha de su trabajo. */
@Stateless
public class Acuerdos {
    @EJB
    private Repositorio repo;
    @EJB
    private Colas colas;

    /** El trabajo ya tiene la fecha nueva. Un pedido anterior sin cerrar deja de valer. */
    public void pedir(Trabajo t, LocalDate fechaAnterior) {
        repo.confirmacionesDe(t).forEach(Confirmacion::reemplazar);
        var c = repo.guardar(new Confirmacion(t, Resumen.nuevoToken(), fechaAnterior));
        colas.recordarConfirmacion(c.getId(), demoraRecordatorio());
    }

    private static Duration demoraRecordatorio() {
        return Duration.parse(System.getenv().getOrDefault("PISO_RECORDATORIO", "PT24H"));
    }
}
