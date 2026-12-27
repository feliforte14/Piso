package ar.piso.servicio;

import ar.piso.modelo.*;
import ar.piso.plan.Planificador;

/** Pasa las entidades a los datos simples que entiende el planificador. */
final class Traductor {
    private Traductor() { }

    static Planificador.Trabajo trabajo(Trabajo t) {
        return new Planificador.Trabajo(t.getId() == null ? -1 : t.getId(), t.getMaquina().getId(),
                punto(t.getLote()), t.getInicio(), t.getDias(), t.getLimite());
    }

    static Planificador.Maquina maquina(Maquina m) {
        return new Planificador.Maquina(m.getId(), m.getLabor().name());
    }

    static Planificador.Bloqueo bloqueo(Imprevisto i) {
        return i.getTipo() == Imprevisto.Tipo.ROTURA
                ? Planificador.Bloqueo.deMaquina(i.getMaquina().getId(), i.getDesde(), i.hasta())
                : Planificador.Bloqueo.deZona(punto(i.getLote()), i.getRadioKm(), i.getDesde(), i.hasta());
    }

    private static Planificador.Punto punto(Lote l) {
        return new Planificador.Punto(l.getLatitud(), l.getLongitud());
    }
}
