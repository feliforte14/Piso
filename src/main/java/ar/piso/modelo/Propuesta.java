package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/** Agenda alternativa calculada a partir de un imprevisto. No cambia nada hasta que se aprueba. */
@Entity
public class Propuesta {
    public enum Estado { PENDIENTE, APROBADA, RECHAZADA, REEMPLAZADA }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Imprevisto imprevisto;
    @Enumerated(EnumType.STRING)
    private Estado estado = Estado.PENDIENTE;
    private OffsetDateTime creada = OffsetDateTime.now();
    @OneToMany(mappedBy = "propuesta", cascade = CascadeType.ALL)
    @OrderBy("id")
    private List<Cambio> cambios = new ArrayList<>();

    protected Propuesta() { }

    public Propuesta(Imprevisto imprevisto) { this.imprevisto = imprevisto; }

    public void agregar(Cambio c) { cambios.add(c); }
    public void cerrar(Estado nuevo) { this.estado = nuevo; }

    public Long getId() { return id; }
    public Imprevisto getImprevisto() { return imprevisto; }
    public Estado getEstado() { return estado; }
    public List<Cambio> getCambios() { return cambios; }
}
