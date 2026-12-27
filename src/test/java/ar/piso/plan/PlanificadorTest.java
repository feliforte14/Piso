package ar.piso.plan;

import static org.junit.jupiter.api.Assertions.*;

import ar.piso.plan.Planificador.*;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PlanificadorTest {
    private static final LocalDate HOY = LocalDate.of(2027, 1, 4);
    private static final Punto HOLMBERG = new Punto(-33.21, -64.44);
    private static final Punto MOLDES = new Punto(-33.62, -64.60);
    private static final Punto BULNES = new Punto(-33.50, -64.68);
    private static final List<Maquina> SEMBRADORAS = List.of(new Maquina(1, "SIEMBRA"), new Maquina(2, "SIEMBRA"));

    private static Trabajo trabajo(long id, long maquina, Punto lugar, int inicio, int dias, int limite) {
        return new Trabajo(id, maquina, lugar, HOY.plusDays(inicio), dias, HOY.plusDays(limite));
    }

    private static List<Movimiento> plan(List<Maquina> maquinas, Bloqueo bloqueo, Trabajo... trabajos) {
        return new Planificador(maquinas, List.of(bloqueo), HOY).reprogramar(List.of(trabajos));
    }

    private static Bloqueo lluvia(double radio, int dias) {
        return Bloqueo.deZona(HOLMBERG, radio, HOY, HOY.plusDays(dias - 1L));
    }

    @Test
    void sinChoquesNoMueveNada() {
        assertTrue(plan(SEMBRADORAS, lluvia(0, 2), trabajo(1, 1, MOLDES, 0, 2, 5)).isEmpty());
    }

    @Test
    void mueveAlPrimerDiaConPisoYConservaLaMaquina() {
        assertEquals(List.of(new Movimiento(1, 1, HOY.plusDays(2), false)),
                plan(SEMBRADORAS, lluvia(0, 2), trabajo(1, 1, HOLMBERG, 0, 2, 5)));
    }

    @Test
    void usaOtraMaquinaCompatibleSiSeLiberaAntes() {
        var r = plan(SEMBRADORAS, lluvia(0, 2), trabajo(1, 1, HOLMBERG, 0, 2, 9), trabajo(2, 1, MOLDES, 2, 4, 9));
        assertEquals(List.of(new Movimiento(1, 2, HOY.plusDays(2), false)), r);
    }

    @Test
    void nuncaPasaAUnaMaquinaDeOtraLabor() {
        var maquinas = List.of(new Maquina(1, "SIEMBRA"), new Maquina(2, "COSECHA"));
        var r = plan(maquinas, Bloqueo.deMaquina(1, HOY, HOY.plusDays(4)), trabajo(1, 1, MOLDES, 0, 1, 9));
        assertEquals(List.of(new Movimiento(1, 1, HOY.plusDays(5), false)), r);
    }

    @Test
    void vaPrimeroElDeLimiteMasCercanoYAvisaElQueNoLlega() {
        var una = List.of(new Maquina(1, "SIEMBRA"));
        var r = plan(una, Bloqueo.deMaquina(1, HOY, HOY.plusDays(3)),
                trabajo(1, 1, MOLDES, 0, 2, 5), trabajo(2, 1, BULNES, 2, 2, 5), trabajo(3, 1, HOLMBERG, 4, 1, 4));
        assertEquals(List.of(1L, 2L), r.stream().map(Movimiento::trabajo).toList());
        assertEquals(HOY.plusDays(5), r.get(0).inicio());
        assertTrue(r.get(0).fueraDePlazo());
        assertEquals(HOY.plusDays(7), r.get(1).inicio());
    }

    @Test
    void limiteDecideAntesQueElOrdenDeCarga() {
        var una = List.of(new Maquina(1, "SIEMBRA"));
        var r = plan(una, Bloqueo.deMaquina(1, HOY, HOY.plusDays(1)), trabajo(1, 1, MOLDES, 0, 1, 9), trabajo(2, 1, BULNES, 1, 1, 2));
        assertEquals(new Movimiento(2, 1, HOY.plusDays(2), false), r.get(0));
        assertEquals(new Movimiento(1, 1, HOY.plusDays(3), false), r.get(1));
    }

    @Test
    void elRadioDefineQueLotesAlcanzaLaLluvia() {
        var cercano = new Punto(-33.23, -64.47);
        assertTrue(plan(SEMBRADORAS, lluvia(0, 1), trabajo(1, 1, cercano, 0, 1, 5)).isEmpty());
        assertEquals(1, plan(SEMBRADORAS, lluvia(10, 1), trabajo(1, 1, cercano, 0, 1, 5)).size());
    }

    @Test
    void loMovidoNoSePisaConLoAgendado() {
        var fijo = trabajo(2, 1, MOLDES, 3, 2, 9);
        var una = List.of(new Maquina(1, "SIEMBRA"));
        var m = plan(una, lluvia(0, 2), trabajo(1, 1, HOLMBERG, 0, 2, 9), fijo).get(0);
        assertEquals(HOY.plusDays(5), m.inicio());
    }
}
