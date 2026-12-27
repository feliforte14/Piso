package ar.piso.modelo;

import jakarta.persistence.*;

@Entity
public class Lote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    private Cliente cliente;
    private String nombre;
    private String localidad;
    private double latitud;
    private double longitud;
    private int hectareas;

    protected Lote() { }

    public Lote(Cliente cliente, String nombre, String localidad, double latitud, double longitud, int hectareas) {
        this.cliente = cliente;
        this.nombre = nombre;
        this.localidad = localidad;
        this.latitud = latitud;
        this.longitud = longitud;
        this.hectareas = hectareas;
    }

    public Long getId() { return id; }
    public Cliente getCliente() { return cliente; }
    public String getNombre() { return nombre; }
    public String getLocalidad() { return localidad; }
    public double getLatitud() { return latitud; }
    public double getLongitud() { return longitud; }
    public int getHectareas() { return hectareas; }
}
