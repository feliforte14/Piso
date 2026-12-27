package ar.piso.servicio;

import jakarta.annotation.PostConstruct;
import jakarta.ejb.EJB;
import jakarta.ejb.Singleton;
import jakarta.ejb.Startup;

/** Crea el primer usuario a partir de la configuración, solo si todavía no hay ninguno. */
@Singleton
@Startup
public class Arranque {
    @EJB
    private Usuarios usuarios;

    @PostConstruct
    void crearPrimerUsuario() {
        var email = System.getenv("PISO_EMAIL");
        var clave = System.getenv("PISO_CLAVE");
        if (email != null && !email.isBlank() && clave != null && !clave.isBlank()) {
            usuarios.crearPrimero(System.getenv().getOrDefault("PISO_NOMBRE", "Contratista"), email, clave);
        }
    }
}
