package ar.piso.plan;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Regla de reprogramación. No conoce la base ni el servidor: recibe datos y devuelve movimientos.
 *
 * <p>Los trabajos que no chocan con un bloqueo no se tocan. Los afectados se ubican, de a uno, en el
 * primer hueco de una máquina compatible. Va primero el de fecha límite más cercana; si empatan, el
 * lote más próximo al trabajo anterior de su máquina.</p>
 */
public final class Planificador {
    private static final int HORIZONTE_DIAS = 365;

    public record Punto(double latitud, double longitud) {
        public double km(Punto o) {
            double dLat = Math.toRadians(o.latitud - latitud);
            double dLon = Math.toRadians(o.longitud - longitud);
            double a = Math.pow(Math.sin(dLat / 2), 2)
                    + Math.cos(Math.toRadians(latitud)) * Math.cos(Math.toRadians(o.latitud)) * Math.pow(Math.sin(dLon / 2), 2);
            return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
        }
    }

    public record Maquina(long id, String labor) { }

    public record Trabajo(long id, long maquina, Punto lugar, LocalDate inicio, int dias, LocalDate limite) {
        LocalDate fin() { return inicio.plusDays(dias - 1L); }
    }

    /** Días en que no se puede trabajar en una zona ({@code maquina} nula) o con una máquina. */
    public record Bloqueo(Long maquina, Punto centro, double radioKm, LocalDate desde, LocalDate hasta) {
        public static Bloqueo deMaquina(long maquina, LocalDate desde, LocalDate hasta) {
            return new Bloqueo(maquina, null, 0, desde, hasta);
        }

        public static Bloqueo deZona(Punto centro, double radioKm, LocalDate desde, LocalDate hasta) {
            return new Bloqueo(null, centro, radioKm, desde, hasta);
        }

        boolean impide(long idMaquina, Punto lugar, LocalDate inicio, LocalDate fin) {
            if (inicio.isAfter(hasta) || fin.isBefore(desde)) {
                return false;
            }
            // 100 m de tolerancia: con radio 0 alcanza solo al propio lote.
            return maquina != null ? maquina == idMaquina : centro.km(lugar) <= radioKm + 0.1;
        }
    }

    public record Movimiento(long trabajo, long maquina, LocalDate inicio, boolean fueraDePlazo) { }

    private final Map<Long, Maquina> maquinas = new HashMap<>();
    private final Collection<Bloqueo> bloqueos;
    private final LocalDate hoy;

    public Planificador(Collection<Maquina> maquinas, Collection<Bloqueo> bloqueos, LocalDate hoy) {
        maquinas.forEach(m -> this.maquinas.put(m.id(), m));
        this.bloqueos = bloqueos;
        this.hoy = hoy;
    }

    public List<Movimiento> reprogramar(Collection<Trabajo> trabajos) {
        List<Trabajo> fijos = new ArrayList<>();
        List<Trabajo> afectados = new ArrayList<>();
        for (Trabajo t : trabajos) {
            boolean choca = !t.fin().isBefore(hoy) && bloqueado(t.maquina(), t.lugar(), t.inicio(), t.fin());
            (choca ? afectados : fijos).add(t);
        }
        afectados.sort(Comparator.comparing(Trabajo::limite)
                .thenComparingDouble(t -> distanciaAlAnterior(t.maquina(), t.lugar(), t.inicio(), fijos))
                .thenComparingLong(Trabajo::id));

        List<Movimiento> movimientos = new ArrayList<>();
        for (Trabajo t : afectados) {
            Trabajo nuevo = primerHueco(t, fijos);
            fijos.add(nuevo);
            movimientos.add(new Movimiento(t.id(), nuevo.maquina(), nuevo.inicio(), nuevo.fin().isAfter(t.limite())));
        }
        return movimientos;
    }

    public boolean libre(long maquina, Trabajo t, LocalDate inicio, Collection<Trabajo> otros) {
        LocalDate fin = inicio.plusDays(t.dias() - 1L);
        return !bloqueado(maquina, t.lugar(), inicio, fin)
                && otros.stream().noneMatch(o -> o.id() != t.id() && o.maquina() == maquina
                        && !inicio.isAfter(o.fin()) && !fin.isBefore(o.inicio()));
    }

    private Trabajo primerHueco(Trabajo t, List<Trabajo> ocupados) {
        String labor = maquinas.get(t.maquina()).labor();
        LocalDate desde = t.inicio().isBefore(hoy) ? hoy : t.inicio();
        for (int d = 0; d < HORIZONTE_DIAS; d++) {
            LocalDate dia = desde.plusDays(d);
            var candidata = maquinas.values().stream()
                    .filter(m -> m.labor().equals(labor) && libre(m.id(), t, dia, ocupados))
                    // Si hay varias libres el mismo día, conserva la máquina; si no, la que viene de más cerca.
                    .min(Comparator.<Maquina>comparingInt(m -> m.id() == t.maquina() ? 0 : 1)
                            .thenComparingDouble(m -> distanciaAlAnterior(m.id(), t.lugar(), dia, ocupados))
                            .thenComparingLong(Maquina::id));
            if (candidata.isPresent()) {
                return new Trabajo(t.id(), candidata.get().id(), t.lugar(), dia, t.dias(), t.limite());
            }
        }
        throw new IllegalStateException("Sin lugar en la agenda para el trabajo " + t.id());
    }

    private boolean bloqueado(long maquina, Punto lugar, LocalDate inicio, LocalDate fin) {
        return bloqueos.stream().anyMatch(b -> b.impide(maquina, lugar, inicio, fin));
    }

    private static double distanciaAlAnterior(long maquina, Punto lugar, LocalDate antesDe, List<Trabajo> trabajos) {
        return trabajos.stream()
                .filter(o -> o.maquina() == maquina && o.inicio().isBefore(antesDe))
                .max(Comparator.comparing(Trabajo::inicio))
                .map(o -> o.lugar().km(lugar))
                .orElse(0d);
    }
}
