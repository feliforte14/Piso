package ar.piso.servicio;

import ar.piso.modelo.*;
import jakarta.ejb.EJB;
import jakarta.ejb.Stateless;
import java.time.LocalDate;

/** Altas y cierres de trabajos. */
@Stateless
public class Agenda {
    @EJB
    private Repositorio repo;
    @EJB
    private Acuerdos acuerdos;

    public Long crearTrabajo(Long loteId, Long maquinaId, String cultivo, LocalDate inicio, int dias, LocalDate limite) {
        if (inicio.isBefore(Reloj.hoy())) {
            throw ReglaException.invalido("La fecha de inicio ya pasó.");
        }
        if (limite.isBefore(inicio.plusDays(dias - 1L))) {
            throw ReglaException.invalido("El trabajo termina después de la fecha límite.");
        }
        repo.bloquearAgenda();
        var trabajo = new Trabajo(repo.exigir(Lote.class, loteId, "ese lote"),
                repo.exigir(Maquina.class, maquinaId, "esa máquina"), cultivo, inicio, dias, limite);
        exigirLibre(trabajo, inicio);
        repo.guardar(trabajo);
        repo.guardar(new Evento(trabajo, "Se agendó " + Texto.describir(trabajo) + " para el " + Texto.fecha(inicio) + "."));
        return trabajo.getId();
    }

    public Long crearMaquina(String nombre, Labor labor) {
        return repo.guardar(new Maquina(nombre, labor)).getId();
    }

    public Long crearLote(String cliente, String telefono, String nombre, String localidad,
                          double latitud, double longitud, int hectareas) {
        var c = repo.guardar(new Cliente(cliente, telefono));
        return repo.guardar(new Lote(c, nombre, localidad, latitud, longitud, hectareas)).getId();
    }

    /** Cambio a mano. Si varía la fecha, hay que volver a acordarla con el cliente. */
    public void moverTrabajo(Long id, Long maquinaId, LocalDate inicio) {
        if (inicio.isBefore(Reloj.hoy())) {
            throw ReglaException.invalido("La fecha de inicio ya pasó.");
        }
        repo.bloquearAgenda();
        if (repo.propuestaPendiente().isPresent()) {
            throw ReglaException.conflicto("Primero aprobá o descartá la agenda propuesta.");
        }
        var t = repo.exigir(Trabajo.class, id, "ese trabajo");
        if (t.getEstado() != Trabajo.Estado.PROGRAMADO) {
            throw ReglaException.conflicto("Ese trabajo ya estaba cerrado.");
        }
        var maquina = repo.exigir(Maquina.class, maquinaId, "esa máquina");
        if (maquina.getLabor() != t.getMaquina().getLabor()) {
            throw ReglaException.invalido(maquina.getNombre() + " no hace esa labor.");
        }
        var anterior = t.getInicio();
        var maquinaAnterior = t.getMaquina();
        if (anterior.equals(inicio) && maquinaAnterior.getId().equals(maquinaId)) {
            return;
        }
        t.mover(maquina, inicio);
        exigirLibre(t, inicio);
        if (anterior.equals(inicio)) {
            repo.guardar(new Evento(t, "Se pasó " + Texto.describir(t) + " de " + maquinaAnterior.getNombre() + " a " + maquina.getNombre() + "."));
            return;
        }
        repo.guardar(new Evento(t, "Se movió " + Texto.describir(t) + " del " + Texto.fecha(anterior) + " al " + Texto.fecha(inicio) + "."));
        acuerdos.pedir(t, anterior);
    }

    public void cerrarTrabajo(Long id, Trabajo.Estado estado) {
        repo.bloquearAgenda();
        var t = repo.exigir(Trabajo.class, id, "ese trabajo");
        if (t.getEstado() != Trabajo.Estado.PROGRAMADO) {
            throw ReglaException.conflicto("Ese trabajo ya estaba cerrado.");
        }
        t.cerrar(estado);
        repo.confirmacionesDe(t).stream().filter(c -> c.getEstado() != Confirmacion.Estado.ACEPTADA)
                .forEach(Confirmacion::reemplazar);
        repo.guardar(new Evento(t, (estado == Trabajo.Estado.HECHO ? "Se terminó " : "Se canceló ") + Texto.describir(t) + "."));
    }

    /** Público porque lo llama otro EJB: el contenedor no permite métodos de paquete. */
    public void exigirLibre(Trabajo t, LocalDate inicio) {
        var otros = repo.trabajosProgramados().stream().map(Traductor::trabajo).toList();
        if (!repo.planificador(Reloj.hoy()).libre(t.getMaquina().getId(), Traductor.trabajo(t), inicio, otros)) {
            throw ReglaException.conflicto(t.getMaquina().getNombre() + " no está disponible el "
                    + Texto.fecha(inicio) + ", o el lote no tiene piso.");
        }
    }
}
