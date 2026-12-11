package online.qe.mcqbank;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * "Rechercher une mise à jour": asks GitHub which Android release is the
 * newest. This is the app's only network call, and it runs only when the
 * page asks (the Settings / dashboard button, or the once-a-day automatic
 * check the user can turn off). It sends no data about the user: a plain
 * GET to a public URL. The answer goes back to the page as a JSON string;
 * comparing versions and showing the result is done in assets/app.js.
 *
 * Primary source: the releases API (tag, title, date, notes, APK link).
 * Fallback when the API refuses (rate limit: 60 calls/hour per IP) or fails:
 * github.com/…/releases/latest redirects to …/releases/tag/<tag>, which gives
 * the tag alone.
 *
 * Result: {"ok":true,"tag":"android-v1.7.0","name":…,"published":…,
 *          "notes":…,"apk":…,"page":…}  or  {"ok":false,"error":…}
 */
final class UpdateCheck {
    static final String REPO = "achma-learning/qe";
    static final String APK_NAME = "qe-bank-debug.apk";
    private static final String API_URL = "https://api.github.com/repos/" + REPO + "/releases/latest";
    private static final String LATEST_PAGE = "https://github.com/" + REPO + "/releases/latest";
    private static final int TIMEOUT_MS = 12000;

    private UpdateCheck() {}

    static String fetchLatest() {
        String apiError;
        try {
            return fromApi();
        } catch (Exception e) {
            apiError = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        }
        try {
            return fromRedirect();
        } catch (Exception e) {
            return error(apiError);
        }
    }

    private static String fromApi() throws IOException, JSONException {
        HttpURLConnection c = open(API_URL);
        c.setRequestProperty("Accept", "application/vnd.github+json");
        try {
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code);
            JSONObject rel = new JSONObject(readAll(c.getInputStream()));
            String tag = rel.optString("tag_name", "");
            if (tag.isEmpty()) throw new IOException("no tag");
            String apk = "https://github.com/" + REPO + "/releases/latest/download/" + APK_NAME;
            JSONArray assets = rel.optJSONArray("assets");
            if (assets != null) {
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if (APK_NAME.equals(a.optString("name"))) {
                        apk = a.optString("browser_download_url", apk);
                    }
                }
            }
            return new JSONObject()
                    .put("ok", true)
                    .put("tag", tag)
                    .put("name", rel.optString("name", ""))
                    .put("published", rel.optString("published_at", ""))
                    .put("notes", rel.optString("body", ""))
                    .put("apk", apk)
                    .put("page", rel.optString("html_url", LATEST_PAGE))
                    .toString();
        } finally {
            c.disconnect();
        }
    }

    private static String fromRedirect() throws IOException, JSONException {
        HttpURLConnection c = open(LATEST_PAGE);
        c.setInstanceFollowRedirects(false);
        try {
            int code = c.getResponseCode();
            String loc = c.getHeaderField("Location");
            if (code / 100 != 3 || loc == null || !loc.contains("/releases/tag/")) {
                throw new IOException("HTTP " + code);
            }
            String tag = loc.substring(loc.lastIndexOf('/') + 1);
            return new JSONObject()
                    .put("ok", true)
                    .put("tag", tag)
                    .put("apk", "https://github.com/" + REPO + "/releases/download/" + tag + "/" + APK_NAME)
                    .put("page", loc)
                    .toString();
        } finally {
            c.disconnect();
        }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(TIMEOUT_MS);
        c.setReadTimeout(TIMEOUT_MS);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "qe-mcq-bank-android");
        return c;
    }

    private static String readAll(InputStream in) throws IOException {
        try (InputStream is = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static String error(String why) {
        try {
            return new JSONObject().put("ok", false).put("error", why == null ? "" : why).toString();
        } catch (JSONException e) {
            return "{\"ok\":false}";
        }
    }
}
