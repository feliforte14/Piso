package ar.piso.servicio;

import ar.piso.modelo.*;
import ar.piso.plan.Planificador;
import jakarta.ejb.Stateless;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Stateless
public class Repositorio {
    @PersistenceContext
    private EntityManager em;

    public <T> T guardar(T entidad) {
        em.persist(entidad);
        return entidad;
    }

    public <T> T exigir(Class<T> tipo, Long id, String que) {
        T e = id == null ? null : em.find(tipo, id);
        if (e == null) {
            throw ReglaException.noExiste(que);
        }
        return e;
    }

    /** Bloquea la fila: dos aprobaciones a la vez no pueden pasar las dos. */
    public <T> T exigirBloqueado(Class<T> tipo, Long id, String que) {
        T e = exigir(tipo, id, que);
        em.lock(e, LockModeType.PESSIMISTIC_WRITE);
        em.refresh(e);
        return e;
    }

    /** Serializa los cambios de agenda hasta el fin de la transacción. */
    public void bloquearAgenda() {
        em.createNativeQuery("select id from agenda_candado where id = 1 for update").getSingleResult();
    }

    public List<Trabajo> trabajosProgramados() {
        return em.createQuery("select t from Trabajo t where t.estado = :e order by t.inicio, t.id", Trabajo.class)
                .setParameter("e", Trabajo.Estado.PROGRAMADO).getResultList();
    }

    public List<Maquina> maquinas() {
        return em.createQuery("select m from Maquina m order by m.labor desc, m.id", Maquina.class).getResultList();
    }

    public List<Lote> lotes() {
        return em.createQuery("select l from Lote l order by l.cliente.nombre, l.nombre", Lote.class).getResultList();
    }

    /** Imprevistos confirmados que todavía pesan sobre la agenda. */
    public List<Imprevisto> imprevistosVigentes(LocalDate hoy) {
        return em.createQuery("select i from Imprevisto i where i.estado in :e order by i.id", Imprevisto.class)
                .setParameter("e", List.of(Imprevisto.Estado.REGISTRADO, Imprevisto.Estado.PROCESADO))
                .getResultStream().filter(i -> !i.hasta().isBefore(hoy)).toList();
    }

    public List<Imprevisto> imprevistosSugeridos() {
        return em.createQuery("select i from Imprevisto i where i.estado = :e order by i.id", Imprevisto.class)
                .setParameter("e", Imprevisto.Estado.SUGERIDO).getResultList();
    }

    public Optional<Propuesta> propuestaPendiente() {
        return em.createQuery("select p from Propuesta p where p.estado = :e", Propuesta.class)
                .setParameter("e", Propuesta.Estado.PENDIENTE).getResultStream().findFirst();
    }

    public List<Confirmacion> confirmacionesActuales() {
        return em.createQuery("select c from Confirmacion c where c.estado <> :r order by c.id desc", Confirmacion.class)
                .setParameter("r", Confirmacion.Estado.REEMPLAZADA).setMaxResults(30).getResultList();
    }

    public List<Confirmacion> confirmacionesDe(Trabajo t) {
        return em.createQuery("select c from Confirmacion c where c.trabajo = :t and c.estado <> :r", Confirmacion.class)
                .setParameter("t", t).setParameter("r", Confirmacion.Estado.REEMPLAZADA).getResultList();
    }

    public Confirmacion confirmacionPorToken(String token) {
        return em.createQuery("select c from Confirmacion c where c.token = :t", Confirmacion.class)
                .setParameter("t", token).setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultStream().findFirst().orElseThrow(() -> ReglaException.noExiste("ese pedido de confirmación"));
    }

    public List<Lectura> ultimasLecturas() {
        return em.createQuery("select l from Lectura l order by l.id desc", Lectura.class).setMaxResults(6).getResultList();
    }

    public List<Evento> ultimosEventos() {
        return em.createQuery("select e from Evento e order by e.id desc", Evento.class).setMaxResults(40).getResultList();
    }

    /** Planificador cargado con el estado actual de máquinas e imprevistos. */
    public Planificador planificador(LocalDate hoy) {
        var bloqueos = imprevistosVigentes(hoy).stream().map(Traductor::bloqueo).toList();
        return new Planificador(maquinas().stream().map(Traductor::maquina).toList(), bloqueos, hoy);
    }
}
