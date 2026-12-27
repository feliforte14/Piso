package ar.piso.modelo;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
public class Lectura {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Lote lote;
    @Column(name = "lluvia_mm")
    private double lluviaMm;
    @Column(name = "humedad_pct")
    private double humedadPct;
    private OffsetDateTime recibida = OffsetDateTime.now();

    protected Lectura() { }

    public Lectura(Lote lote, double lluviaMm, double humedadPct) {
        this.lote = lote;
        this.lluviaMm = lluviaMm;
        this.humedadPct = humedadPct;
    }

    public Long getId() { return id; }
    public Lote getLote() { return lote; }
    public double getLluviaMm() { return lluviaMm; }
    public double getHumedadPct() { return humedadPct; }
    public OffsetDateTime getRecibida() { return recibida; }
}
