package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Pedido de conformidad al cliente. Se responde con un enlace, sin usuario ni contraseña. */
@Entity
public class Confirmacion {
    public enum Estado { PENDIENTE, ACEPTADA, OTRA_FECHA, REEMPLAZADA }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Trabajo trabajo;
    private String token;
    @Column(name = "fecha_anterior")
    private LocalDate fechaAnterior;
    @Column(name = "fecha_propuesta")
    private LocalDate fechaPropuesta;
    @Enumerated(EnumType.STRING)
    private Estado estado = Estado.PENDIENTE;
    @Column(name = "fecha_pedida")
    private LocalDate fechaPedida;
    private String comentario;
    private boolean recordar;
    private OffsetDateTime creada = OffsetDateTime.now();
    private OffsetDateTime respondida;

    protected Confirmacion() { }

    public Confirmacion(Trabajo trabajo, String token, LocalDate fechaAnterior) {
        this.trabajo = trabajo;
        this.token = token;
        this.fechaAnterior = fechaAnterior;
        this.fechaPropuesta = trabajo.getInicio();
    }

    public void aceptar(String comentario) {
        responder(Estado.ACEPTADA, comentario);
    }

    public void pedirOtraFecha(LocalDate fecha, String comentario) {
        this.fechaPedida = fecha;
        responder(Estado.OTRA_FECHA, comentario);
    }

    /** El contratista acepta la fecha que pidió el cliente: queda acordada sin preguntar de nuevo. */
    public void acordarFechaPedida() {
        this.fechaPropuesta = fechaPedida;
        this.estado = Estado.ACEPTADA;
    }

    private void responder(Estado nuevo, String texto) {
        this.estado = nuevo;
        this.comentario = texto;
        this.recordar = false;
        this.respondida = OffsetDateTime.now();
    }

    public void reemplazar() { this.estado = Estado.REEMPLAZADA; this.recordar = false; }
    public void marcarRecordatorio() { this.recordar = true; }

    public Long getId() { return id; }
    public Trabajo getTrabajo() { return trabajo; }
    public String getToken() { return token; }
    public LocalDate getFechaAnterior() { return fechaAnterior; }
    public LocalDate getFechaPropuesta() { return fechaPropuesta; }
    public Estado getEstado() { return estado; }
    public LocalDate getFechaPedida() { return fechaPedida; }
    public String getComentario() { return comentario; }
    public boolean isRecordar() { return recordar; }
}
