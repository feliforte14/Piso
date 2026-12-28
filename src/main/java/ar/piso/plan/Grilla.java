package ar.piso.plan;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/** Zonas en las que se pide el pronóstico: una cuadrícula que cubre los lotes con margen alrededor. */
public record Grilla(double latitud, double longitud, double paso, int filas, int columnas) {
    private static final double MARGEN_LATITUD = 0.6;
    /** Mayor, porque el mapa se ve más ancho que alto. */
    private static final double MARGEN_LONGITUD = 1.1;
    private static final double PASO_MINIMO = 0.25;
    /** Cada punto es una consulta para el servicio: más zonas agotarían el cupo gratuito. */
    static final int PUNTOS_MAXIMOS = 160;

    /** El primer punto es la esquina sudoeste; las filas van hacia el norte y las columnas hacia el este. */
    public static Grilla para(Collection<Planificador.Punto> lotes) {
        double sur = lotes.stream().mapToDouble(Planificador.Punto::latitud).min().orElseThrow() - MARGEN_LATITUD;
        double norte = lotes.stream().mapToDouble(Planificador.Punto::latitud).max().orElseThrow() + MARGEN_LATITUD;
        double oeste = lotes.stream().mapToDouble(Planificador.Punto::longitud).min().orElseThrow() - MARGEN_LONGITUD;
        double este = lotes.stream().mapToDouble(Planificador.Punto::longitud).max().orElseThrow() + MARGEN_LONGITUD;
        for (double paso = PASO_MINIMO; ; paso *= 2) {
            // Alineada a múltiplos del paso: agregar un lote cercano no cambia la grilla ni descarta la caché.
            double lat = Math.floor(sur / paso) * paso;
            double lon = Math.floor(oeste / paso) * paso;
            int filas = (int) Math.ceil((norte - lat) / paso) + 1;
            int columnas = (int) Math.ceil((este - lon) / paso) + 1;
            if (filas * columnas <= PUNTOS_MAXIMOS) {
                return new Grilla(lat, lon, paso, filas, columnas);
            }
        }
    }

    public List<Planificador.Punto> puntos() {
        var r = new ArrayList<Planificador.Punto>(filas * columnas);
        for (int f = 0; f < filas; f++) {
            for (int c = 0; c < columnas; c++) {
                r.add(new Planificador.Punto(latitud + f * paso, longitud + c * paso));
            }
        }
        return r;
    }
}
