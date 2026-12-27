package ar.piso.plan;

/**
 * Traduce una lectura de sensor a días sin piso. Los umbrales son un punto de partida:
 * dependen del suelo y del peso de la máquina, y hay que calibrarlos en cada campo.
 */
public final class ReglaDePiso {
    static final double HUMEDAD_CRITICA = 38;

    private ReglaDePiso() { }

    public static int diasSinPiso(double lluviaMm, double humedadPct) {
        if (lluviaMm >= 60) {
            return 3;
        }
        if (lluviaMm >= 35) {
            return 2;
        }
        return lluviaMm >= 20 || humedadPct >= HUMEDAD_CRITICA ? 1 : 0;
    }
}
