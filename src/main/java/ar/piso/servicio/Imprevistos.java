package ar.piso.servicio;

import ar.piso.modelo.*;
import ar.piso.plan.ReglaDePiso;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import java.time.LocalDate;

/** Lecturas, imprevistos y el cálculo de la propuesta. */
@Stateless
public class Imprevistos {
    static final int RADIO_SENSOR_KM = 10;

    @EJB
    private Repositorio repo;
    @EJB
    private Colas colas;

    public Long recibirLectura(Long loteId, double lluviaMm, double humedadPct) {
        var l = repo.guardar(new Lectura(repo.exigir(Lote.class, loteId, "ese lote"), lluviaMm, humedadPct));
        colas.lecturaRecibida(l.getId());
        return l.getId();
    }

    /** Un sensor nunca cambia la agenda: solo sugiere, y una persona confirma. */
    public void evaluarLectura(Long lecturaId) {
        var l = repo.exigir(Lectura.class, lecturaId, "esa lectura");
        int dias = ReglaDePiso.diasSinPiso(l.getLluviaMm(), l.getHumedadPct());
        var hoy = Reloj.hoy();
        boolean yaAvisado = repo.imprevistosSugeridos().stream().anyMatch(i -> mismoLote(i, l))
                || repo.imprevistosVigentes(hoy).stream().anyMatch(i -> mismoLote(i, l) && !i.getDesde().isAfter(hoy));
        if (dias == 0 || yaAvisado) {
            return;
        }
        var detalle = "Sensor: " + Math.round(l.getLluviaMm()) + " mm, humedad " + Math.round(l.getHumedadPct()) + " %";
        repo.guardar(Imprevisto.lluvia(l.getLote(), RADIO_SENSOR_KM, hoy, dias, detalle, Imprevisto.Origen.SENSOR));
    }

    public Long registrarLluvia(Long loteId, int radioKm, LocalDate desde, int dias, String detalle) {
        exigirNoPasado(desde);
        return registrar(Imprevisto.lluvia(repo.exigir(Lote.class, loteId, "ese lote"), radioKm, desde, dias, detalle,
                Imprevisto.Origen.MANUAL));
    }

    public Long registrarRotura(Long maquinaId, LocalDate desde, int dias, String detalle) {
        exigirNoPasado(desde);
        return registrar(Imprevisto.rotura(repo.exigir(Maquina.class, maquinaId, "esa máquina"), desde, dias, detalle));
    }

    public void confirmarSugerido(Long id, int dias) {
        var i = sugerido(id);
        i.confirmar(dias);
        anunciar(i);
    }

    public void descartarSugerido(Long id) { sugerido(id).descartar(); }

    /** Idempotente: si el mensaje llega dos veces, la segunda no hace nada. */
    public void reprogramar(Long imprevistoId) {
        repo.bloquearAgenda();
        var imprevisto = repo.exigirBloqueado(Imprevisto.class, imprevistoId, "ese imprevisto");
        if (imprevisto.getEstado() != Imprevisto.Estado.REGISTRADO) {
            return;
        }
        // La propuesta anterior no contemplaba este imprevisto. Como no se aplicó, la nueva la incluye.
        repo.propuestaPendiente().ifPresent(p -> p.cerrar(Propuesta.Estado.REEMPLAZADA));
        calcular(imprevisto);
        imprevisto.procesado();
    }

    private void calcular(Imprevisto motivo) {
        var trabajos = repo.trabajosProgramados();
        var movimientos = repo.planificador(Reloj.hoy()).reprogramar(trabajos.stream().map(Traductor::trabajo).toList());
        if (movimientos.isEmpty()) {
            repo.guardar(new Evento(null, "El imprevisto no afecta ningún trabajo agendado."));
            return;
        }
        var propuesta = new Propuesta(motivo);
        for (var m : movimientos) {
            propuesta.agregar(new Cambio(propuesta, repo.exigir(Trabajo.class, m.trabajo(), "ese trabajo"),
                    repo.exigir(Maquina.class, m.maquina(), "esa máquina"), m.inicio(), m.fueraDePlazo()));
        }
        repo.guardar(propuesta);
    }

    private Long registrar(Imprevisto i) {
        repo.guardar(i);
        anunciar(i);
        return i.getId();
    }

    private void anunciar(Imprevisto i) {
        var que = i.getTipo() == Imprevisto.Tipo.LLUVIA
                ? "Sin piso en " + i.getLote().getNombre() + (i.getRadioKm() > 0 ? " y " + i.getRadioKm() + " km a la redonda" : "")
                : i.getMaquina().getNombre() + " fuera de servicio";
        repo.guardar(new Evento(null, que + ", del " + Texto.fecha(i.getDesde()) + " al " + Texto.fecha(i.hasta()) + "."));
        colas.imprevistoRegistrado(i.getId());
    }

    private Imprevisto sugerido(Long id) {
        var i = repo.exigirBloqueado(Imprevisto.class, id, "ese imprevisto");
        if (i.getEstado() != Imprevisto.Estado.SUGERIDO) {
            throw ReglaException.conflicto("Ese aviso ya estaba resuelto.");
        }
        return i;
    }

    private static boolean mismoLote(Imprevisto i, Lectura l) {
        return i.getLote() != null && i.getLote().getId().equals(l.getLote().getId());
    }

    private static void exigirNoPasado(LocalDate desde) {
        if (desde.isBefore(Reloj.hoy())) {
            throw ReglaException.invalido("La fecha del imprevisto ya pasó.");
        }
    }
}
