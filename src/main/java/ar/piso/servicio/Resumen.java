package ar.piso.servicio;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** Resúmenes de contraseñas (PBKDF2, lento a propósito) y de tokens (SHA-256: ya son azar puro). */
final class Resumen {
    private static final SecureRandom AZAR = new SecureRandom();
    private static final int VUELTAS = 600_000;

    private Resumen() { }

    static String deClave(String clave) {
        byte[] sal = new byte[16];
        AZAR.nextBytes(sal);
        var b64 = Base64.getEncoder();
        return VUELTAS + ":" + b64.encodeToString(sal) + ":" + b64.encodeToString(derivar(clave, sal, VUELTAS));
    }

    static boolean coincide(String clave, String guardado) {
        String[] p = guardado.split(":");
        var b64 = Base64.getDecoder();
        return MessageDigest.isEqual(b64.decode(p[2]), derivar(clave, b64.decode(p[1]), Integer.parseInt(p[0])));
    }

    static String nuevoToken() {
        byte[] b = new byte[32];
        AZAR.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    static String deToken(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static byte[] derivar(String clave, byte[] sal, int vueltas) {
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(new PBEKeySpec(clave.toCharArray(), sal, vueltas, 256)).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
