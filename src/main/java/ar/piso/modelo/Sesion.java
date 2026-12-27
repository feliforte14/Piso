package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
public class Sesion {
    @Id
    private String id;
    @ManyToOne(optional = false)
    private Usuario usuario;
    private OffsetDateTime vence;

    protected Sesion() { }

    public Sesion(String id, Usuario usuario, OffsetDateTime vence) {
        this.id = id;
        this.usuario = usuario;
        this.vence = vence;
    }

    public Usuario getUsuario() { return usuario; }
    public boolean vencida() { return vence.isBefore(OffsetDateTime.now()); }
}
