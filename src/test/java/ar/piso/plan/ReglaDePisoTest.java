package ar.piso.plan;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ReglaDePisoTest {
    @ParameterizedTest
    @CsvSource({"0,20,0", "19.9,37.9,0", "20,10,1", "0,38,1", "35,10,2", "42,41,2", "60,10,3"})
    void traduceLecturaADias(double lluvia, double humedad, int dias) {
        assertEquals(dias, ReglaDePiso.diasSinPiso(lluvia, humedad));
    }
}
