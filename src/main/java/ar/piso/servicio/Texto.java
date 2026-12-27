package ar.piso.servicio;

import ar.piso.modelo.Labor;
import ar.piso.modelo.Trabajo;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

final class Texto {
    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("EEEE d/M", Locale.of("es", "AR"));

    private Texto() { }

    static String fecha(LocalDate f) { return FECHA.format(f); }

    static String labor(Labor l) {
        return switch (l) {
            case SIEMBRA -> "la siembra";
            case PULVERIZACION -> "la pulverización";
            case COSECHA -> "la cosecha";
        };
    }

    static String describir(Trabajo t) {
        return labor(t.getMaquina().getLabor()) + " de " + t.getCultivo() + " en " + t.getLote().getNombre()
                + " (" + t.getLote().getCliente().getNombre() + ")";
    }
}
