package ar.piso.servicio;

import java.time.LocalDate;
import java.time.ZoneId;

/** "Hoy" es el del campo, no el del servidor. */
public final class Reloj {
    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private Reloj() { }

    public static LocalDate hoy() { return LocalDate.now(ZONA); }
}
