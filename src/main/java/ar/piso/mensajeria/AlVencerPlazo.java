package ar.piso.mensajeria;

import ar.piso.servicio.Colas;
import ar.piso.servicio.Propuestas;
import jakarta.ejb.ActivationConfigProperty;
import jakarta.ejb.EJB;
import jakarta.ejb.MessageDriven;
import jakarta.jms.JMSException;
import jakarta.jms.Message;
import jakarta.jms.MessageListener;

/** Marca al cliente que no respondió a tiempo. Si falla, la transacción se deshace y el broker reintenta; agotados los intentos, va a la DLQ. */
@MessageDriven(activationConfig = {
    @ActivationConfigProperty(propertyName = "destinationLookup", propertyValue = Colas.RECORDATORIO),
    @ActivationConfigProperty(propertyName = "destinationType", propertyValue = "jakarta.jms.Queue"),
    @ActivationConfigProperty(propertyName = "maxSession", propertyValue = "5")
})
public class AlVencerPlazo implements MessageListener {
    @EJB
    private Propuestas servicio;

    @Override
    public void onMessage(Message mensaje) {
        try {
            servicio.recordar(mensaje.getBody(Long.class));
        } catch (JMSException e) {
            throw new IllegalStateException("Mensaje ilegible", e);
        }
    }
}
