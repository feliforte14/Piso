package ar.piso.plan;

import static org.junit.jupiter.api.Assertions.*;

import ar.piso.plan.Planificador.Punto;
import java.util.List;
import org.junit.jupiter.api.Test;

class GrillaTest {
    @Test
    void cubreLosLotesConMargen() {
        var g = Grilla.para(List.of(new Punto(-33.21, -64.44), new Punto(-33.62, -64.02)));
        var puntos = g.puntos();
        assertEquals(g.filas() * g.columnas(), puntos.size());
        assertTrue(puntos.get(0).latitud() <= -34.22 && puntos.get(0).longitud() <= -65.54);
        var ultimo = puntos.get(puntos.size() - 1);
        assertTrue(ultimo.latitud() >= -32.61 && ultimo.longitud() >= -62.92);
    }

    @Test
    void unLoteCercanoNoCambiaLaGrilla() {
        var a = new Punto(-33.21, -64.44);
        assertEquals(Grilla.para(List.of(a)), Grilla.para(List.of(a, new Punto(-33.23, -64.45))));
    }

    @Test
    void agrandaElPasoAntesDePasarseDelCupo() {
        var g = Grilla.para(List.of(new Punto(-27, -66), new Punto(-38, -58)));
        assertTrue(g.filas() * g.columnas() <= Grilla.PUNTOS_MAXIMOS);
        assertTrue(g.paso() > 0.25);
    }
}
