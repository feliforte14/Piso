package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Trabajo {
    public enum Estado { PROGRAMADO, HECHO, CANCELADO }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Lote lote;
    @ManyToOne(optional = false)
    private Maquina maquina;
    private String cultivo;
    @Column(name = "fecha_inicio")
    private LocalDate inicio;
    @Column(name = "duracion_dias")
    private int dias;
    @Column(name = "fecha_limite")
    private LocalDate limite;
    @Enumerated(EnumType.STRING)
    private Estado estado = Estado.PROGRAMADO;
    @Version
    private int version;

    protected Trabajo() { }

    public Trabajo(Lote lote, Maquina maquina, String cultivo, LocalDate inicio, int dias, LocalDate limite) {
        this.lote = lote;
        this.maquina = maquina;
        this.cultivo = cultivo;
        this.inicio = inicio;
        this.dias = dias;
        this.limite = limite;
    }

    public void mover(Maquina nuevaMaquina, LocalDate nuevoInicio) {
        this.maquina = nuevaMaquina;
        this.inicio = nuevoInicio;
    }

    public void cerrar(Estado nuevo) { this.estado = nuevo; }

    public LocalDate fin() { return inicio.plusDays(dias - 1L); }

    public Long getId() { return id; }
    public Lote getLote() { return lote; }
    public Maquina getMaquina() { return maquina; }
    public String getCultivo() { return cultivo; }
    public LocalDate getInicio() { return inicio; }
    public int getDias() { return dias; }
    public LocalDate getLimite() { return limite; }
    public Estado getEstado() { return estado; }
}
