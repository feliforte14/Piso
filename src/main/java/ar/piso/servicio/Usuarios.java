package ar.piso.servicio;

import ar.piso.modelo.Sesion;
import ar.piso.modelo.Usuario;
import jakarta.ejb.Stateless;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Optional;

@Stateless
public class Usuarios {
    public static final Duration DURACION = Duration.ofDays(14);
    /** Se compara contra esto si el correo no existe, para que la demora no lo delate. */
    private static final String SENUELO = Resumen.deClave(Resumen.nuevoToken());

    @PersistenceContext
    private EntityManager em;

    /** Vacío si no entra. No lanza excepción: desharía la cuenta de intentos fallidos. */
    public Optional<String> entrar(String email, String clave) {
        var u = em.createQuery("select u from Usuario u where u.email = :e", Usuario.class)
                .setParameter("e", email.trim().toLowerCase(Locale.ROOT)).setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultStream().findFirst().orElse(null);
        boolean coincide = Resumen.coincide(clave, u == null ? SENUELO : u.getClave());
        if (u == null || u.bloqueado()) {
            return Optional.empty();
        }
        if (!coincide) {
            u.falloClave();
            return Optional.empty();
        }
        u.entro();
        em.createQuery("delete from Sesion s where s.vence < :ahora").setParameter("ahora", OffsetDateTime.now()).executeUpdate();
        return Optional.of(abrirSesion(u));
    }

    public Optional<Usuario> deSesion(String token) {
        return Optional.ofNullable(em.find(Sesion.class, Resumen.deToken(token)))
                .filter(s -> !s.vencida()).map(Sesion::getUsuario);
    }

    public void salir(String token) {
        var s = em.find(Sesion.class, Resumen.deToken(token));
        if (s != null) {
            em.remove(s);
        }
    }

    /** Cierra las demás sesiones y devuelve una nueva para quien hizo el cambio. */
    public String cambiarClave(Long usuarioId, String actual, String nueva) {
        var u = em.find(Usuario.class, usuarioId);
        if (!Resumen.coincide(actual, u.getClave())) {
            throw ReglaException.invalido("La clave actual no es correcta.");
        }
        u.cambiarClave(Resumen.deClave(nueva));
        em.createQuery("delete from Sesion s where s.usuario = :u").setParameter("u", u).executeUpdate();
        return abrirSesion(u);
    }

    public void vioLaGuia(Long usuarioId) { em.find(Usuario.class, usuarioId).vioLaGuia(); }

    public void crearPrimero(String nombre, String email, String clave) {
        if (em.createQuery("select count(u) from Usuario u", Long.class).getSingleResult() == 0) {
            em.persist(new Usuario(nombre, email.trim().toLowerCase(Locale.ROOT), Resumen.deClave(clave)));
        }
    }

    private String abrirSesion(Usuario u) {
        var token = Resumen.nuevoToken();
        em.persist(new Sesion(Resumen.deToken(token), u, OffsetDateTime.now().plus(DURACION)));
        return token;
    }
}
