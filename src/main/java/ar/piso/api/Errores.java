package ar.piso.api;

import ar.piso.servicio.ReglaException;
import jakarta.validation.ConstraintViolationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;
import java.util.Map;

public final class Errores {
    private Errores() { }

    @Provider
    public static class DeRegla implements ExceptionMapper<ReglaException> {
        @Override
        public Response toResponse(ReglaException e) { return json(e.getEstado(), e.getMessage()); }
    }

    @Provider
    public static class DeValidacion implements ExceptionMapper<ConstraintViolationException> {
        @Override
        public Response toResponse(ConstraintViolationException e) {
            return json(400, e.getConstraintViolations().iterator().next().getMessage());
        }
    }

    private static Response json(int estado, String mensaje) {
        return Response.status(estado).type(MediaType.APPLICATION_JSON_TYPE).entity(Map.of("mensaje", mensaje)).build();
    }
}
