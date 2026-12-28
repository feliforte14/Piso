package ar.piso.servicio;

import static org.junit.jupiter.api.Assertions.*;

import ar.piso.plan.Grilla;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class OpenMeteoTest {
    private static final String PUNTO = """
            {"latitude":-33.25,"daily":{"time":["2027-01-04","2027-01-05"],"precipitation_sum":[%s,0.0],"precipitation_probability_max":[80,null]}}""";

    @Test
    void leeVariosPuntosYTomaLosNulosComoCero() {
        var l = OpenMeteo.leer("[" + PUNTO.formatted("22.4") + "," + PUNTO.formatted("null") + "]", 2);
        assertEquals(LocalDate.of(2027, 1, 4), l.dias().get(0));
        assertArrayEquals(new double[] {22.4, 0}, l.milimetros()[0]);
        assertArrayEquals(new int[] {0, 0}, l.probabilidad()[1]);
    }

    @Test
    void conUnSoloPuntoLlegaUnObjeto() {
        assertEquals(5, OpenMeteo.leer(PUNTO.formatted("5"), 1).milimetros()[0][0]);
    }

    @Test
    void rechazaUnaRespuestaIncompleta() {
        assertThrows(IllegalArgumentException.class, () -> OpenMeteo.leer("[" + PUNTO.formatted("1") + "]", 4));
    }

    @Test
    void armaLaDireccionConPuntoDecimal() {
        var url = new OpenMeteo("http://x", null).url(new Grilla(-33.5, -64.5, 0.25, 1, 2));
        assertTrue(url.startsWith("http://x/v1/forecast?latitude=-33.50,-33.50&longitude=-64.50,-64.25&daily="), url);
        assertFalse(url.contains("apikey"));
    }
}
