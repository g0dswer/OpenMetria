package org.humantrack.local;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "VaultBiometry")
public class VaultBiometry extends Plugin {
    private static final String ALIAS = "OpenMetria.vault.biometry";
    private static final int STRONG = BiometricManager.Authenticators.BIOMETRIC_STRONG;
    private static final String INVALIDATED = "biometric_set_changed";
    private boolean active;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
    }

    private KeyStore store() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        return ks;
    }

    private boolean available() {
        return BiometricManager.from(getContext()).canAuthenticate(STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    private void clearInvalidatedBinding() {
        try { store().deleteEntry(ALIAS); } catch (Exception ignored) {}
        prefs().edit().clear().commit();
    }

    private boolean enabled() {
        if (!prefs().contains("wrapped")) return false;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            byte[] iv = Base64.decode(prefs().getString("iv", ""), Base64.NO_WRAP);
            cipher.init(Cipher.DECRYPT_MODE, store().getKey(ALIAS, null), new GCMParameterSpec(128, iv));
            return true;
        } catch (KeyPermanentlyInvalidatedException e) {
            clearInvalidatedBinding();
            return false;
        } catch (Exception e) {
            // Keep a configured binding intact for temporary or unrelated errors.
            return true;
        }
    }

    private boolean isInvalidated(Exception error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof KeyPermanentlyInvalidatedException) return true;
        }
        return false;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", available());
        result.put("enabled", enabled());
        call.resolve(result);
    }

    @PluginMethod
    public void disable(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (active) { call.reject("Busy"); return; }
            try {
                store().deleteEntry(ALIAS);
                if (!prefs().edit().clear().commit()) throw new IllegalStateException();
                call.resolve();
            } catch (Exception e) { call.reject("Cannot disable"); }
        });
    }

    @PluginMethod
    public void enable(PluginCall call) { authenticate(call, true); }

    @PluginMethod
    public void unlock(PluginCall call) { authenticate(call, false); }

    private void authenticate(PluginCall call, boolean enroll) {
        getActivity().runOnUiThread(() -> {
            if (active || !available()) { call.reject("Unavailable"); return; }
            active = true;
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                if (enroll) {
                    if (prefs().contains("wrapped") || call.getString("secret") == null)
                        throw new IllegalStateException();
                    KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                        .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setUserAuthenticationRequired(true);
                    if (Build.VERSION.SDK_INT >= 24) spec.setInvalidatedByBiometricEnrollment(true);
                    if (Build.VERSION.SDK_INT >= 30)
                        spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
                    KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
                    gen.init(spec.build());
                    cipher.init(Cipher.ENCRYPT_MODE, gen.generateKey());
                } else {
                    byte[] iv = Base64.decode(prefs().getString("iv", ""), Base64.NO_WRAP);
                    cipher.init(Cipher.DECRYPT_MODE, store().getKey(ALIAS, null), new GCMParameterSpec(128, iv));
                }
                BiometricPrompt prompt = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationError(int code, CharSequence message) {
                            active = false;
                            call.reject("Authentication cancelled");
                        }
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            try {
                                Cipher authenticated = result.getCryptoObject().getCipher();
                                if (authenticated != cipher) throw new IllegalStateException();
                                if (enroll) {
                                    byte[] wrapped = authenticated.doFinal(call.getString("secret").getBytes(StandardCharsets.UTF_8));
                                    if (!prefs().edit()
                                        .putString("wrapped", Base64.encodeToString(wrapped, Base64.NO_WRAP))
                                        .putString("iv", Base64.encodeToString(authenticated.getIV(), Base64.NO_WRAP))
                                        .commit()) throw new IllegalStateException();
                                    call.resolve();
                                } else {
                                    byte[] wrapped = Base64.decode(prefs().getString("wrapped", ""), Base64.NO_WRAP);
                                    JSObject out = new JSObject();
                                    out.put("secret", new String(authenticated.doFinal(wrapped), StandardCharsets.UTF_8));
                                    call.resolve(out);
                                }
                            } catch (Exception e) {
                                if (isInvalidated(e)) {
                                    clearInvalidatedBinding();
                                    call.reject("Biometric enrollment changed", INVALIDATED);
                                } else {
                                    call.reject("Authentication failed");
                                }
                            }
                            finally { active = false; }
                        }
                    });
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle("OpenMetria").setSubtitle(call.getString("reason"))
                    .setAllowedAuthenticators(STRONG).setNegativeButtonText(getContext().getString(android.R.string.cancel))
                    .build();
                prompt.authenticate(info, new BiometricPrompt.CryptoObject(cipher));
            } catch (Exception e) {
                active = false;
                if (!enroll && isInvalidated(e)) {
                    clearInvalidatedBinding();
                    call.reject("Biometric enrollment changed", INVALIDATED);
                } else {
                    call.reject("Biometrics unavailable");
                }
            }
        });
    }
}
