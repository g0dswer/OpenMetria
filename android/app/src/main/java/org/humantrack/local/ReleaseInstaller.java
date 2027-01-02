package org.humantrack.local;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "ReleaseInstaller")
public class ReleaseInstaller extends Plugin {
    private static final String BASE = "https://github.com/g0dswer/OpenMetria/releases/download/";
    private final AtomicBoolean busy = new AtomicBoolean();

    @PluginMethod
    public void install(PluginCall call) {
        String tag = call.getString("tag", "");
        String digest = call.getString("digest", "");
        if (!tag.matches("v[0-9][0-9a-zA-Z.-]{1,98}") || !digest.matches("[0-9a-f]{64}")) {
            call.reject("Invalid release");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("Busy");
            return;
        }
        new Thread(() -> {
            try {
                String id = getContext().getPackageName();
                PackageManager pm = getContext().getPackageManager();
                if (Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls()) {
                    launch(call, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + id)), true);
                    return;
                }
                File apk = new File(getContext().getCacheDir(), "openmetria-update.apk");
                try {
                    download(tag, digest, apk);
                    PackageInfo current = pm.getPackageInfo(id, PackageManager.GET_SIGNATURES);
                    PackageInfo update = pm.getPackageArchiveInfo(apk.getPath(), PackageManager.GET_SIGNATURES);
                    if (update == null || !id.equals(update.packageName)
                            || !tag.substring(1).equals(update.versionName)
                            || version(update) <= version(current)
                            || current.signatures == null || current.signatures.length == 0
                            || !Arrays.equals(current.signatures, update.signatures)) {
                        throw new IOException("Invalid update");
                    }
                    Uri content = FileProvider.getUriForFile(getContext(), id + ".fileprovider", apk);
                    launch(call, new Intent(Intent.ACTION_VIEW)
                        .setDataAndType(content, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), false);
                } catch (Exception e) {
                    apk.delete();
                    throw e;
                }
            } catch (Exception e) {
                busy.set(false);
                call.reject("Update unavailable");
            }
        }, "OpenMetria-update").start();
    }

    private void launch(PluginCall call, Intent intent, boolean permission) {
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(intent);
                JSObject result = new JSObject();
                result.put("permission", permission);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("No installer");
            } finally {
                busy.set(false);
            }
        });
    }

    private static long version(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    private static void download(String tag, String digest, File apk) throws Exception {
        URL url = new URL(BASE + tag + "/openmetria-release.apk");
        for (int i = 0; i < 4; i++) {
            if (!"https".equals(url.getProtocol()) || !(url.getHost().equals("github.com")
                    || url.getHost().equals("release-assets.githubusercontent.com")
                    || url.getHost().equals("objects.githubusercontent.com"))) {
                throw new IOException("Invalid host");
            }
            HttpsURLConnection conn = (HttpsURLConnection) url.openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(30000);
            conn.setInstanceFollowRedirects(false);
            try {
                int code = conn.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    url = new URL(url, conn.getHeaderField("Location"));
                    continue;
                }
                if (code != 200) throw new IOException("Download failed");
                MessageDigest sha = MessageDigest.getInstance("SHA-256");
                try (InputStream input = conn.getInputStream(); FileOutputStream output = new FileOutputStream(apk)) {
                    byte[] buffer = new byte[65536];
                    int total = 0, n;
                    while ((n = input.read(buffer)) != -1) {
                        if ((total += n) > 200 * 1024 * 1024) throw new IOException("Too large");
                        output.write(buffer, 0, n);
                        sha.update(buffer, 0, n);
                    }
                }
                byte[] bytes = sha.digest();
                for (int j = 0; j < bytes.length; j++) {
                    if ((bytes[j] & 255) != Integer.parseInt(digest.substring(2*j, 2*j+2), 16))
                        throw new IOException("Invalid checksum");
                }
                return;
            } finally {
                conn.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }
}
