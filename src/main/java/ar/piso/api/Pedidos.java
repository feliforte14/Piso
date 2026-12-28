package ar.piso.api;

import ar.piso.modelo.Imprevisto;
import ar.piso.modelo.Labor;
import jakarta.validation.constraints.*;
import java.time.LocalDate;

/** Cuerpos JSON que recibe la API. */
public final class Pedidos {
    private Pedidos() { }

    public static class Entrada {
        @NotBlank(message = "Falta el correo.") @Size(max = 120, message = "El correo es demasiado largo.") public String email;
        @NotBlank(message = "Falta la clave.") @Size(max = 200, message = "La clave es demasiado larga.") public String clave;
    }

    public static class CambioClave {
        @NotBlank(message = "Falta la clave actual.") @Size(max = 200, message = "La clave es demasiado larga.") public String actual;
        @NotNull(message = "Falta la clave nueva.") @Size(min = 10, max = 200, message = "La clave nueva tiene que tener al menos 10 caracteres.") public String nueva;
    }

    public static class NuevaMaquina {
        @NotBlank(message = "Falta el nombre.") @Size(max = 60, message = "El nombre es demasiado largo.") public String nombre;
        @NotNull(message = "Elegí la labor.") public Labor labor;
    }

    public static class NuevoTrabajo {
        @NotNull(message = "Elegí un lote.") public Long loteId;
        @NotNull(message = "Elegí una máquina.") public Long maquinaId;
        @NotBlank(message = "Falta el cultivo.") @Size(max = 60, message = "El cultivo es demasiado largo.") public String cultivo;
        @NotNull(message = "Falta la fecha de inicio.") public LocalDate inicio;
        @Min(value = 1, message = "Tiene que durar al menos un día.") @Max(value = 30, message = "Puede durar hasta 30 días.") public int dias;
        @NotNull(message = "Falta la fecha límite.") public LocalDate limite;
    }

    public static class Mudanza {
        @NotNull(message = "Elegí una máquina.") public Long maquinaId;
        @NotNull(message = "Falta la fecha.") public LocalDate inicio;
    }

    public static class NuevoLote {
        @NotBlank(message = "Falta el cliente.") @Size(max = 80, message = "El nombre es demasiado largo.") public String cliente;
        @Pattern(regexp = "\\d{8,15}", message = "El teléfono lleva solo números, con código de país.") @NotNull(message = "Falta el teléfono.") public String telefono;
        @NotBlank(message = "Falta el nombre del lote.") @Size(max = 80, message = "El nombre es demasiado largo.") public String nombre;
        @NotBlank(message = "Falta la localidad.") @Size(max = 80, message = "La localidad es demasiado larga.") public String localidad;
        @DecimalMin(value = "-90", message = "Latitud inválida.") @DecimalMax(value = "90", message = "Latitud inválida.") public double latitud;
        @DecimalMin(value = "-180", message = "Longitud inválida.") @DecimalMax(value = "180", message = "Longitud inválida.") public double longitud;
        @Min(value = 1, message = "Faltan las hectáreas.") public int hectareas;
    }

    public static class NuevoImprevisto {
        @NotNull(message = "Elegí qué pasó.") public Imprevisto.Tipo tipo;
        public Long loteId;
        public Long maquinaId;
        @Min(value = 0, message = "Radio inválido.") @Max(value = 200, message = "Radio inválido.") public int radioKm;
        @NotNull(message = "Falta la fecha.") public LocalDate desde;
        @Min(value = 1, message = "Tiene que durar al menos un día.") @Max(value = 60, message = "Puede durar hasta 60 días.") public int dias;
        @Size(max = 200, message = "El detalle es demasiado largo.") public String detalle;
    }

    public static class Dias {
        @Min(value = 1, message = "Tiene que durar al menos un día.") @Max(value = 60, message = "Puede durar hasta 60 días.") public int dias;
    }

    public static class Respuesta {
        public boolean acepta;
        public LocalDate fecha;
        @Size(max = 200, message = "El comentario es demasiado largo.") public String comentario;
    }

    public static class NuevaLectura {
        @NotNull(message = "Falta el lote.") public Long loteId;
        @DecimalMin(value = "0", message = "Lluvia inválida.") @DecimalMax(value = "500", message = "Lluvia inválida.") public double lluviaMm;
        @DecimalMin(value = "0", message = "Humedad inválida.") @DecimalMax(value = "100", message = "Humedad inválida.") public double humedadPct;
    }
}
