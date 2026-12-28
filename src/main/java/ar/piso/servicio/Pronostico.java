package ar.piso.servicio;

import ar.piso.plan.Grilla;
import ar.piso.plan.Planificador;
import jakarta.ejb.ConcurrencyManagement;
import jakarta.ejb.ConcurrencyManagementType;
import jakarta.ejb.EJB;
import jakarta.ejb.Singleton;
import jakarta.ejb.TransactionAttribute;
import jakarta.ejb.TransactionAttributeType;
import java.io.IOException;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.concurrent.locks.ReentrantLock;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Pronóstico de lluvia por zonas, con caché. Si el servicio falla, se sigue mostrando el último que llegó.
 * Sin transacción: una consulta a internet no tiene que retener una conexión a la base.
 */
@Singleton
@ConcurrencyManagement(ConcurrencyManagementType.BEAN)
@TransactionAttribute(TransactionAttributeType.NOT_SUPPORTED)
public class Pronostico {
    private static final Logger LOG = Logger.getLogger(Pronostico.class.getName());
    private static final Duration VIGENCIA = Duration.ofHours(3);
    private static final Duration ESPERA_TRAS_FALLA = Duration.ofMinutes(2);

    public record Zonas(Grilla grilla, List<LocalDate> dias, double[][] milimetros, int[][] probabilidad, OffsetDateTime actualizado) { }

    @EJB
    private Repositorio repo;

    private final OpenMeteo servicio = new OpenMeteo(
            System.getenv().getOrDefault("PISO_PRONOSTICO_URL", "https://api.open-meteo.com"), System.getenv("PISO_PRONOSTICO_CLAVE"));
    private final ReentrantLock turno = new ReentrantLock();
    private volatile Zonas ultimo;
    private volatile OffsetDateTime ultimaFalla;

    public Zonas ver() {
        var lotes = repo.lotes();
        if (lotes.isEmpty()) {
            throw ReglaException.noExiste("ningún lote para pronosticar");
        }
        var grilla = Grilla.para(lotes.stream().map(l -> new Planificador.Punto(l.getLatitud(), l.getLongitud())).toList());
        if (!sirve(ultimo, grilla)) {
            turno.lock();
            try {
                if (!sirve(ultimo, grilla) && !falloRecien()) {
                    actualizar(grilla);
                }
            } finally {
                turno.unlock();
            }
        }
        var z = ultimo;
        if (z == null || z.dias().get(z.dias().size() - 1).isBefore(Reloj.hoy())) {
            throw new ReglaException(503, "El servicio de pronóstico no responde. Se vuelve a intentar en unos minutos.");
        }
        return z;
    }

    private void actualizar(Grilla grilla) {
        try {
            var l = servicio.pedir(grilla);
            ultimo = new Zonas(grilla, l.dias(), l.milimetros(), l.probabilidad(), OffsetDateTime.now());
            ultimaFalla = null;
        } catch (IOException e) {
            ultimaFalla = OffsetDateTime.now();
            LOG.log(Level.WARNING, "No se pudo actualizar el pronóstico: {0}", e.toString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static boolean sirve(Zonas z, Grilla grilla) {
        return z != null && z.grilla().equals(grilla) && z.dias().get(0).equals(Reloj.hoy())
                && z.actualizado().plus(VIGENCIA).isAfter(OffsetDateTime.now());
    }

    private boolean falloRecien() {
        var f = ultimaFalla;
        return f != null && f.plus(ESPERA_TRAS_FALLA).isAfter(OffsetDateTime.now());
    }
}
