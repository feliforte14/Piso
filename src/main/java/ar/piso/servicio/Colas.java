package ar.piso.servicio;

import jakarta.annotation.Resource;
import jakarta.ejb.Stateless;
import jakarta.inject.Inject;
import jakarta.jms.JMSContext;
import jakarta.jms.JMSDestinationDefinition;
import jakarta.jms.Queue;
import java.time.Duration;

/**
 * Único punto de envío a JMS. Se manda solo el id: el consumidor lee el estado actual de la base,
 * así un mensaje repetido o demorado no trabaja con datos viejos.
 */
@JMSDestinationDefinition(name = Colas.LECTURA, interfaceName = "jakarta.jms.Queue", destinationName = "lectura.recibida")
@JMSDestinationDefinition(name = Colas.IMPREVISTO, interfaceName = "jakarta.jms.Queue", destinationName = "imprevisto.registrado")
@JMSDestinationDefinition(name = Colas.RECORDATORIO, interfaceName = "jakarta.jms.Queue", destinationName = "confirmacion.recordatorio")
@Stateless
public class Colas {
    public static final String LECTURA = "java:app/jms/lecturaRecibida";
    public static final String IMPREVISTO = "java:app/jms/imprevistoRegistrado";
    public static final String RECORDATORIO = "java:app/jms/confirmacionRecordatorio";

    @Inject
    private JMSContext jms;
    @Resource(lookup = LECTURA)
    private Queue lectura;
    @Resource(lookup = IMPREVISTO)
    private Queue imprevisto;
    @Resource(lookup = RECORDATORIO)
    private Queue recordatorio;

    public void lecturaRecibida(Long id) { enviar(lectura, id, Duration.ZERO); }
    public void imprevistoRegistrado(Long id) { enviar(imprevisto, id, Duration.ZERO); }

    /** El broker guarda el mensaje y lo entrega cuando vence el plazo. */
    public void recordarConfirmacion(Long id, Duration demora) { enviar(recordatorio, id, demora); }

    private void enviar(Queue cola, Long id, Duration demora) {
        jms.createProducer().setDeliveryDelay(demora.toMillis()).send(cola, id);
    }
}
