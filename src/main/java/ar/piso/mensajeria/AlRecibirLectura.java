package ar.piso.mensajeria;

import ar.piso.servicio.Colas;
import ar.piso.servicio.Imprevistos;
import jakarta.ejb.ActivationConfigProperty;
import jakarta.ejb.EJB;
import jakarta.ejb.MessageDriven;
import jakarta.jms.JMSException;
import jakarta.jms.Message;
import jakarta.jms.MessageListener;

/** Decide si una lectura merece un aviso. Si falla, la transacción se deshace y el broker reintenta; agotados los intentos, va a la DLQ. */
@MessageDriven(activationConfig = {
    @ActivationConfigProperty(propertyName = "destinationLookup", propertyValue = Colas.LECTURA),
    @ActivationConfigProperty(propertyName = "destinationType", propertyValue = "jakarta.jms.Queue"),
    @ActivationConfigProperty(propertyName = "maxSession", propertyValue = "1")
})
public class AlRecibirLectura implements MessageListener {
    @EJB
    private Imprevistos servicio;

    @Override
    public void onMessage(Message mensaje) {
        try {
            servicio.evaluarLectura(mensaje.getBody(Long.class));
        } catch (JMSException e) {
            throw new IllegalStateException("Mensaje ilegible", e);
        }
    }
}
