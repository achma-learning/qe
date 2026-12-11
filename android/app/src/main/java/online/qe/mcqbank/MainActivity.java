package online.qe.mcqbank;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.SequenceInputStream;
import java.nio.charset.StandardCharsets;

/**
 * The whole app is the static site from the repo root (index.html and its
 * sibling pages: report.html, high-yield.html, curriculum.html,
 * playlist-fmpm.html, data.html, planner.html, validation.html, and the per-module viewers
 * under modules/). This activity is a thin WebView shell around it — no
 * network, no server, no separate native UI to keep in sync with the site.
 * Every page already works from file:// (see CONTEXT.md), so nothing in the
 * bundled assets needs to change to run inside this wrapper.
 */
public class MainActivity extends AppCompatActivity {

    // On a phone screen the topbar/sidebar chrome eats a lot of the viewport,
    // so the app defaults to the site's own "focus mode" (Z / toggleFocus())
    // there — hides the topbar/sidebar, widens the question pane. Tablets
    // (smallest width >= 600dp) have room for the sidebar and keep the normal
    // layout (see seedJs() below). This is
    // Android-only: seeded by prepending one line to assets/app.js as it's
    // served (see shouldInterceptRequest below), not by forking app.js, so
    // `android/README.md`'s plain `cp assets/app.js ...` sync step still
    // works unmodified. It only sets the *default* — writes qe:focusMode
    // only if that key has never been set, so a user's own Z-key toggle
    // (on or off) always wins on every later launch.
    private static final String SEED_DEFAULT_FOCUS_MODE_JS =
            "try{if(localStorage.getItem('qe:focusMode')===null){"
            + "localStorage.setItem('qe:focusMode','true');}}catch(e){}\n";

    // Back button: close an open overlay (lesson filter, settings, palette…)
    // before navigating back a page. Returns 'true' if it closed one.
    private static final String CLOSE_OVERLAY_JS =
            "(function(){var o=document.querySelectorAll('.overlay');"
            + "if(!o.length)return false;o.forEach(function(x){x.remove();});return true;})()";

    // Volume buttons turn questions like pages in a reader app (ReadEra-style):
    // ▼ = check the answer, then next question · ▲ = previous question.
    // Only on a question page (modules/*.html) and only while the setting is on
    // (Settings → "Volume buttons", default on); everywhere else they still
    // change the volume. Stored here, not in localStorage, because
    // dispatchKeyEvent must decide synchronously whether to swallow the key.
    private static final String PREF_VOLUME_NAV = "volumeNav";

    private WebView webView;
    private SharedPreferences prefs;
    private volatile boolean volumeNav = true;
    private String versionName = "";

    /**
     * The only native API the pages can call, as window.QEAndroid: the
     * installed version, the update check, the volume-button setting and
     * sharing a bundled file. JS calls arrive on a background thread, hence
     * the volatile flag. Only our own bundled pages run in the WebView: http(s)
     * links are handed to the browser, never loaded here.
     */
    private final class AppBridge {
        @JavascriptInterface
        public String appVersion() {
            return versionName;
        }

        @JavascriptInterface
        public boolean isVolumeNav() {
            return volumeNav;
        }

        @JavascriptInterface
        public void setVolumeNav(boolean on) {
            volumeNav = on;
            prefs.edit().putBoolean(PREF_VOLUME_NAV, on).apply();
        }

        /**
         * "Rechercher une mise à jour": asks GitHub for the newest release on a
         * background thread (UpdateCheck), then hands the JSON answer to the
         * page through window.QEUpdate.done(json) — app.js compares versions
         * and shows the result.
         */
        @JavascriptInterface
        public void checkUpdate() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    final String result = UpdateCheck.fetchLatest();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (webView == null) return;
                            webView.evaluateJavascript(
                                    "window.QEUpdate&&QEUpdate.done(" + JSONObject.quote(result) + ")", null);
                        }
                    });
                }
            }).start();
        }

        /**
         * "Partager" on a bundled document (validation.html): the WebView has
         * no Web Share API, so the page hands us the file's URL path
         * ("/android_asset/docs/validation/x.pdf") and we open the system
         * share sheet with the file itself attached.
         */
        @JavascriptInterface
        public void shareAsset(final String urlPath, final String title) {
            final String assetPath = AssetDocs.assetPathFromUrlPath(urlPath);
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (assetPath == null) toast("Fichier introuvable dans l'application");
                    else shareAssetFile(assetPath, title);
                }
            });
        }
    }

    /** Phones get focus mode by default; tablets keep the sidebar layout. */
    private String seedJs() {
        boolean tablet = getResources().getConfiguration().smallestScreenWidthDp >= 600;
        return tablet ? "" : SEED_DEFAULT_FOCUS_MODE_JS;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        // Same as the site's dark --bg, so no white flash before the first paint.
        webView.setBackgroundColor(0xFF0B1020);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // localStorage is how the app persists progress, exam sessions and
        // planner settings — required for the whole app to be useful.
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        try {
            versionName = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            versionName = "";
        }
        prefs = getSharedPreferences("qe", MODE_PRIVATE);
        volumeNav = prefs.getBoolean(PREF_VOLUME_NAV, true);
        // Must be added before the first loadUrl() to exist on every page.
        webView.addJavascriptInterface(new AppBridge(), "QEAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    // External resources (Data page archives/playlists, high-yield
                    // source links, the "⬇ Mettre à jour" APK download, etc.):
                    // hand off to the user's browser instead of navigating the
                    // offline shell — the app itself has no INTERNET permission.
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException e) {
                        toast("Aucun navigateur installé pour ouvrir ce lien");
                    }
                    return true;
                }
                if (request.isForMainFrame()) {
                    // High-yield "Ouvrir ↗" / "Télécharger ↓" on a bundled PDF or
                    // .docx. The WebView has no viewer for those, so navigating
                    // would just fail — hand the file to an app that can show it.
                    String assetPath = AssetDocs.assetPathFromUrlPath(uri.getPath());
                    if (assetPath != null && AssetDocs.opensExternally(assetPath)) {
                        openAssetInExternalViewer(assetPath);
                        return true;
                    }
                }
                return false; // ordinary file:// page navigation stays in the WebView
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String path = request.getUrl().getPath(); // e.g. /android_asset/assets/app.js
                if (path == null) return null;

                if (path.endsWith("/assets/app.js")) {
                    String seed = seedJs();
                    if (seed.isEmpty()) return null; // tablet: serve app.js untouched
                    try {
                        InputStream original = getAssets().open("assets/app.js");
                        InputStream seeded = new SequenceInputStream(
                                new ByteArrayInputStream(seed.getBytes(StandardCharsets.UTF_8)),
                                original);
                        return new WebResourceResponse("application/javascript", "UTF-8", seeded);
                    } catch (IOException e) {
                        return null; // fall through to normal asset loading
                    }
                }

                // The high-yield page's "Aperçu" opens the doc in an <iframe>.
                // A WebView renders nothing at all for a PDF there, which reads
                // as a broken page — say what's going on instead. (.txt/.md
                // previews render fine and are left alone.)
                if (!request.isForMainFrame()) {
                    String assetPath = AssetDocs.assetPathFromUrlPath(path);
                    if (assetPath != null && AssetDocs.opensExternally(assetPath)) {
                        byte[] html = AssetDocs
                                .previewUnavailableHtml(AssetDocs.fileNameOf(assetPath))
                                .getBytes(StandardCharsets.UTF_8);
                        return new WebResourceResponse("text/html", "UTF-8", new ByteArrayInputStream(html));
                    }
                }
                return null;
            }
        });

        webView.loadUrl("file:///android_asset/index.html");

        // The site is a normal multi-page app (index.html, modules/*.html,
        // report.html, planner.html, ...) navigated via <a href>, so the
        // WebView's own back/forward stack already matches user expectation —
        // no custom in-page JS hook needed here, unlike a single-page app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // An open panel (filter, settings, palette, help…) closes first,
                // like a dialog; only then does Back leave the page.
                webView.evaluateJavascript(CLOSE_OVERLAY_JS, closed -> {
                    if ("true".equals(closed)) return;
                    if (webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        moveTaskToBack(true);
                    }
                });
            }
        });
    }

    /**
     * Volume ▼ / ▲ → QE.hwNav(+1 / -1) on a question page (see app.js). The
     * key is swallowed there — down, auto-repeat and up — so the volume stays
     * put; holding the button doesn't race through questions (repeats ignored).
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        boolean volumeKey = code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP;
        if (volumeKey && volumeNav && onQuestionPage()) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                int dir = code == KeyEvent.KEYCODE_VOLUME_DOWN ? 1 : -1;
                webView.evaluateJavascript("window.QE&&QE.hwNav&&QE.hwNav(" + dir + ")", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    /** True on modules/<slug>.html — the pages that show questions. */
    private boolean onQuestionPage() {
        String url = webView == null ? null : webView.getUrl();
        if (url == null) return false;
        String path = Uri.parse(url).getPath();
        return path != null && path.startsWith("/android_asset/modules/");
    }

    /**
     * Copies a bundled document out of the APK's assets (they aren't real files
     * on disk, so no other app can read them in place) into our cache dir, then
     * opens it with whatever the device uses for that type. From there the user
     * can share or save it themselves.
     */
    private void openAssetInExternalViewer(final String assetPath) {
        // Small files (~200 KB each), but this is still disk I/O — keep it off
        // the UI thread and only touch the WebView/Activity back on it.
        new Thread(new Runnable() {
            @Override
            public void run() {
                File copied = copyAssetToCache(assetPath);
                final File ready = copied;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (ready == null) {
                            toast("Fichier introuvable dans l'application");
                            return;
                        }
                        Uri shared = FileProvider.getUriForFile(
                                MainActivity.this, getPackageName() + ".fileprovider", ready);
                        Intent open = new Intent(Intent.ACTION_VIEW)
                                .setDataAndType(shared, AssetDocs.mimeFor(assetPath))
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                                        | Intent.FLAG_ACTIVITY_NEW_TASK);
                        try {
                            startActivity(open);
                        } catch (ActivityNotFoundException e) {
                            toast("Aucune application installée pour ouvrir ce type de fichier");
                        }
                    }
                });
            }
        }).start();
    }

    private void shareAssetFile(final String assetPath, final String title) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final File ready = copyAssetToCache(assetPath);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (ready == null) {
                            toast("Fichier introuvable dans l'application");
                            return;
                        }
                        Uri shared = FileProvider.getUriForFile(
                                MainActivity.this, getPackageName() + ".fileprovider", ready);
                        String subject = title == null || title.isEmpty() ? ready.getName() : title;
                        Intent send = new Intent(Intent.ACTION_SEND)
                                .setType(AssetDocs.mimeFor(assetPath))
                                .putExtra(Intent.EXTRA_STREAM, shared)
                                .putExtra(Intent.EXTRA_SUBJECT, subject)
                                .putExtra(Intent.EXTRA_TITLE, subject)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try {
                            startActivity(Intent.createChooser(send, "Partager « " + subject + " »"));
                        } catch (ActivityNotFoundException e) {
                            toast("Aucune application pour partager ce fichier");
                        }
                    }
                });
            }
        }).start();
    }

    /** Returns the cached copy, or null if the asset is missing/unreadable. */
    private File copyAssetToCache(String assetPath) {
        File out = new File(new File(getCacheDir(), "docs"), AssetDocs.fileNameOf(assetPath));
        File parent = out.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) return null;
        try (InputStream in = getAssets().open(assetPath);
             OutputStream os = new FileOutputStream(out)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            return out;
        } catch (IOException e) {
            return null;
        }
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }
}
