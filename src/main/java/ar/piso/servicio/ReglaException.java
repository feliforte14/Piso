package ar.piso.servicio;

import jakarta.ejb.ApplicationException;

/** Pedido válido en forma pero que una regla del negocio no permite. Deshace la transacción. */
@ApplicationException(rollback = true)
public class ReglaException extends RuntimeException {
    private final int estado;

    public ReglaException(int estado, String mensaje) {
        super(mensaje);
        this.estado = estado;
    }

    public static ReglaException noExiste(String que) { return new ReglaException(404, "No existe " + que + "."); }
    public static ReglaException conflicto(String mensaje) { return new ReglaException(409, mensaje); }
    public static ReglaException invalido(String mensaje) { return new ReglaException(400, mensaje); }

    public int getEstado() { return estado; }
}
