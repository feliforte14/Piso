package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

/** Renglón del historial de acuerdos. Solo se agregan, nunca se editan. */
@Entity
public class Evento {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    private Trabajo trabajo;
    private String texto;
    private OffsetDateTime creado = OffsetDateTime.now();

    protected Evento() { }

    public Evento(Trabajo trabajo, String texto) {
        this.trabajo = trabajo;
        this.texto = texto;
    }

    public Long getId() { return id; }
    public String getTexto() { return texto; }
    public OffsetDateTime getCreado() { return creado; }
}
