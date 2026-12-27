package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.Duration;
import java.time.OffsetDateTime;

@Entity
public class Usuario {
    private static final int INTENTOS_MAXIMOS = 5;
    private static final Duration BLOQUEO = Duration.ofMinutes(5);

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private String email;
    private String clave;
    private int intentos;
    @Column(name = "bloqueado_hasta")
    private OffsetDateTime bloqueadoHasta;
    @Column(name = "guia_vista")
    private boolean guiaVista;

    protected Usuario() { }

    public Usuario(String nombre, String email, String claveResumida) {
        this.nombre = nombre;
        this.email = email;
        this.clave = claveResumida;
    }

    public boolean bloqueado() { return bloqueadoHasta != null && bloqueadoHasta.isAfter(OffsetDateTime.now()); }

    public void falloClave() {
        if (++intentos >= INTENTOS_MAXIMOS) {
            bloqueadoHasta = OffsetDateTime.now().plus(BLOQUEO);
            intentos = 0;
        }
    }

    public void entro() {
        intentos = 0;
        bloqueadoHasta = null;
    }

    public void cambiarClave(String claveResumida) { this.clave = claveResumida; }
    public void vioLaGuia() { this.guiaVista = true; }

    public Long getId() { return id; }
    public String getNombre() { return nombre; }
    public String getEmail() { return email; }
    public String getClave() { return clave; }
    public boolean isGuiaVista() { return guiaVista; }
}
