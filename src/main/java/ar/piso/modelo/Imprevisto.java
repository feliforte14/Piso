package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Algo que impide trabajar: falta de piso en un lote (y alrededores) o una máquina fuera de servicio. */
@Entity
public class Imprevisto {
    public enum Tipo { LLUVIA, ROTURA }
    public enum Origen { MANUAL, SENSOR }
    public enum Estado { SUGERIDO, REGISTRADO, PROCESADO, DESCARTADO }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    private Tipo tipo;
    @ManyToOne
    private Lote lote;
    @ManyToOne
    private Maquina maquina;
    private LocalDate desde;
    private int dias;
    @Column(name = "radio_km")
    private int radioKm;
    private String detalle;
    @Enumerated(EnumType.STRING)
    private Origen origen;
    @Enumerated(EnumType.STRING)
    private Estado estado;
    private OffsetDateTime creado = OffsetDateTime.now();

    protected Imprevisto() { }

    private Imprevisto(Tipo tipo, LocalDate desde, int dias, String detalle, Origen origen, Estado estado) {
        this.tipo = tipo;
        this.desde = desde;
        this.dias = dias;
        this.detalle = detalle;
        this.origen = origen;
        this.estado = estado;
    }

    public static Imprevisto lluvia(Lote lote, int radioKm, LocalDate desde, int dias, String detalle, Origen origen) {
        var i = new Imprevisto(Tipo.LLUVIA, desde, dias, detalle, origen,
                origen == Origen.SENSOR ? Estado.SUGERIDO : Estado.REGISTRADO);
        i.lote = lote;
        i.radioKm = radioKm;
        return i;
    }

    public static Imprevisto rotura(Maquina maquina, LocalDate desde, int dias, String detalle) {
        var i = new Imprevisto(Tipo.ROTURA, desde, dias, detalle, Origen.MANUAL, Estado.REGISTRADO);
        i.maquina = maquina;
        return i;
    }

    public void confirmar(int nuevosDias) {
        this.dias = nuevosDias;
        this.estado = Estado.REGISTRADO;
    }

    public void descartar() { this.estado = Estado.DESCARTADO; }
    public void procesado() { this.estado = Estado.PROCESADO; }

    public LocalDate hasta() { return desde.plusDays(dias - 1L); }

    public Long getId() { return id; }
    public Tipo getTipo() { return tipo; }
    public Lote getLote() { return lote; }
    public Maquina getMaquina() { return maquina; }
    public LocalDate getDesde() { return desde; }
    public int getDias() { return dias; }
    public int getRadioKm() { return radioKm; }
    public String getDetalle() { return detalle; }
    public Origen getOrigen() { return origen; }
    public Estado getEstado() { return estado; }
}
