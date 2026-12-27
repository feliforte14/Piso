package ar.piso.modelo;

import jakarta.persistence.*;

@Entity
public class Maquina {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    @Enumerated(EnumType.STRING)
    private Labor labor;

    protected Maquina() { }

    public Maquina(String nombre, Labor labor) {
        this.nombre = nombre;
        this.labor = labor;
    }

    public Long getId() { return id; }
    public String getNombre() { return nombre; }
    public Labor getLabor() { return labor; }
}
