package ar.piso.mensajeria;

import ar.piso.servicio.Colas;
import ar.piso.servicio.Imprevistos;
import jakarta.ejb.ActivationConfigProperty;
import jakarta.ejb.EJB;
import jakarta.ejb.MessageDriven;
import jakarta.jms.JMSException;
import jakarta.jms.Message;
import jakarta.jms.MessageListener;

/** Calcula la nueva agenda, de a un imprevisto por vez. Si falla, la transacción se deshace y el broker reintenta; agotados los intentos, va a la DLQ. */
@MessageDriven(activationConfig = {
    @ActivationConfigProperty(propertyName = "destinationLookup", propertyValue = Colas.IMPREVISTO),
    @ActivationConfigProperty(propertyName = "destinationType", propertyValue = "jakarta.jms.Queue"),
    @ActivationConfigProperty(propertyName = "maxSession", propertyValue = "1")
})
public class AlRegistrarImprevisto implements MessageListener {
    @EJB
    private Imprevistos servicio;

    @Override
    public void onMessage(Message mensaje) {
        try {
            servicio.reprogramar(mensaje.getBody(Long.class));
        } catch (JMSException e) {
            throw new IllegalStateException("Mensaje ilegible", e);
        }
    }
}
