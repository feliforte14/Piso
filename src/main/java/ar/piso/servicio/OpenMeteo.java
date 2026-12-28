package ar.piso.servicio;

import ar.piso.plan.Grilla;
import ar.piso.plan.Planificador.Punto;
import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import java.io.IOException;
import java.io.StringReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;

/** Cliente de open-meteo.com. La versión gratuita es solo para uso no comercial. */
final class OpenMeteo {
    static final int DIAS = 7;

    /** Lluvia y probabilidad por día y por punto, en el orden de {@link Grilla#puntos()}. */
    record Lluvias(List<LocalDate> dias, double[][] milimetros, int[][] probabilidad) { }

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String base;
    private final String clave;

    OpenMeteo(String base, String clave) {
        this.base = base;
        this.clave = clave;
    }

    Lluvias pedir(Grilla grilla) throws IOException, InterruptedException {
        var pedido = HttpRequest.newBuilder(URI.create(url(grilla))).timeout(Duration.ofSeconds(12)).build();
        var r = http.send(pedido, HttpResponse.BodyHandlers.ofString());
        if (r.statusCode() != 200) {
            throw new IOException("Open-Meteo respondió " + r.statusCode());
        }
        try {
            return leer(r.body(), grilla.filas() * grilla.columnas());
        } catch (RuntimeException e) {
            throw new IOException("Respuesta inesperada de Open-Meteo", e);
        }
    }

    String url(Grilla grilla) {
        var puntos = grilla.puntos();
        return base + "/v1/forecast?latitude=" + unir(puntos, Punto::latitud) + "&longitude=" + unir(puntos, Punto::longitud)
                + "&daily=precipitation_sum,precipitation_probability_max&forecast_days=" + DIAS
                + "&timezone=America%2FArgentina%2FBuenos_Aires" + (clave == null || clave.isBlank() ? "" : "&apikey=" + clave);
    }

    static Lluvias leer(String json, int puntos) {
        JsonArray lista;
        try (var lector = Json.createReader(new StringReader(json))) {
            var v = lector.readValue();
            // Con un solo punto devuelve un objeto; con varios, una lista.
            lista = v instanceof JsonArray l ? l : Json.createArrayBuilder().add(v).build();
        }
        if (lista.size() != puntos) {
            throw new IllegalArgumentException("Se pidieron " + puntos + " puntos y llegaron " + lista.size());
        }
        var dias = new ArrayList<LocalDate>();
        for (var d : lista.getJsonObject(0).getJsonObject("daily").getJsonArray("time")) {
            dias.add(LocalDate.parse(((jakarta.json.JsonString) d).getString()));
        }
        var mm = new double[dias.size()][puntos];
        var prob = new int[dias.size()][puntos];
        for (int p = 0; p < puntos; p++) {
            JsonObject diario = lista.getJsonObject(p).getJsonObject("daily");
            for (int d = 0; d < dias.size(); d++) {
                mm[d][p] = numero(diario.getJsonArray("precipitation_sum"), d);
                prob[d][p] = (int) numero(diario.getJsonArray("precipitation_probability_max"), d);
            }
        }
        return new Lluvias(List.copyOf(dias), mm, prob);
    }

    /** Un modelo puede no cubrir un día: llega nulo. */
    private static double numero(JsonArray a, int i) {
        return a != null && i < a.size() && a.get(i) instanceof JsonNumber n ? n.doubleValue() : 0;
    }

    private static String unir(List<Punto> puntos, ToDoubleFunction<Punto> valor) {
        return puntos.stream().map(p -> String.format(Locale.ROOT, "%.2f", valor.applyAsDouble(p))).collect(Collectors.joining(","));
    }
}
