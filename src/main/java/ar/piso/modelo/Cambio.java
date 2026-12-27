package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Cambio {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Propuesta propuesta;
    @ManyToOne(optional = false)
    private Trabajo trabajo;
    @ManyToOne(optional = false)
    @JoinColumn(name = "maquina_anterior_id")
    private Maquina maquinaAnterior;
    @ManyToOne(optional = false)
    @JoinColumn(name = "maquina_nueva_id")
    private Maquina maquinaNueva;
    @Column(name = "inicio_anterior")
    private LocalDate inicioAnterior;
    @Column(name = "inicio_nuevo")
    private LocalDate inicioNuevo;
    @Column(name = "fuera_de_plazo")
    private boolean fueraDePlazo;

    protected Cambio() { }

    public Cambio(Propuesta propuesta, Trabajo trabajo, Maquina maquinaNueva, LocalDate inicioNuevo, boolean fueraDePlazo) {
        this.propuesta = propuesta;
        this.trabajo = trabajo;
        this.maquinaAnterior = trabajo.getMaquina();
        this.inicioAnterior = trabajo.getInicio();
        this.maquinaNueva = maquinaNueva;
        this.inicioNuevo = inicioNuevo;
        this.fueraDePlazo = fueraDePlazo;
    }

    /** El trabajo sigue donde estaba cuando se calculó la propuesta. */
    public boolean vigente() {
        return trabajo.getEstado() == Trabajo.Estado.PROGRAMADO
                && trabajo.getInicio().equals(inicioAnterior)
                && trabajo.getMaquina().getId().equals(maquinaAnterior.getId());
    }

    public Trabajo getTrabajo() { return trabajo; }
    public Maquina getMaquinaAnterior() { return maquinaAnterior; }
    public Maquina getMaquinaNueva() { return maquinaNueva; }
    public LocalDate getInicioAnterior() { return inicioAnterior; }
    public LocalDate getInicioNuevo() { return inicioNuevo; }
    public boolean isFueraDePlazo() { return fueraDePlazo; }
}
