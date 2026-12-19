package com.madar.erp;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;

public class MainActivity extends Activity {

    private WebView wv;
    static WebView WV;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        wv = new WebView(this);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        wv.addJavascriptInterface(new Bridge(this), "ZakaNative");
        wv.setWebChromeClient(new WebChromeClient());
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return false;
            }
        });
        WV = wv;
        setContentView(wv);
        wv.loadUrl(appUrl());
    }

    /* مصدر واجهة البرنامج: نسخة محدَّثة منزّلة، أو النسخة المدمجة */
    private String appUrl() {
        try {
            File f = new File(getFilesDir(), "app/index.html");
            if (f.exists() && f.length() > 20000) return "file://" + f.getAbsolutePath();
        } catch (Exception e) { }
        return "file:///android_asset/index.html";
    }

    @Override
    public void onBackPressed() {
        if (wv != null && wv.canGoBack()) {
            wv.goBack();
        } else if (wv != null && wv.getUrl() != null && !wv.getUrl().endsWith("index.html")) {
            wv.loadUrl(appUrl());
        } else {
            super.onBackPressed();
        }
    }

    public static class Bridge {
        private final Context ctx;

        Bridge(Context c) {
            ctx = c;
        }

        @JavascriptInterface
        public String read() {
            try {
                File f = new File(ctx.getFilesDir(), "erp-data.json");
                if (!f.exists()) return "";
                BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), "UTF-8"));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = r.readLine()) != null) sb.append(line);
                r.close();
                return sb.toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void print() {
            try {
                final WebView v = MainActivity.WV;
                if (v == null) return;
                final Activity act = (Activity) ctx;
                act.runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            PrintManager pm = (PrintManager) ctx.getSystemService(Context.PRINT_SERVICE);
                            String job = "MadarERP-" + System.currentTimeMillis();
                            PrintDocumentAdapter ad = v.createPrintDocumentAdapter(job);
                            pm.print(job, ad, new PrintAttributes.Builder().build());
                        } catch (Exception e) {
                            toast("تعذر فتح نافذة الطباعة");
                        }
                    }
                });
            } catch (Exception e) {
            }
        }

        @JavascriptInterface
        public void write(String data) {
            try {
                File f = new File(ctx.getFilesDir(), "erp-data.json");
                File tmp = new File(ctx.getFilesDir(), "erp-data.tmp");
                FileOutputStream o = new FileOutputStream(tmp);
                o.write(data.getBytes("UTF-8"));
                o.flush();
                o.close();
                if (f.exists()) f.delete();
                tmp.renameTo(f);
            } catch (Exception e) {
            }
        }

        /* تنزيل تحديث: بيكتب واجهة البرنامج الجديدة في مساحة قابلة للكتابة،
           والبيانات (erp-data.json) مش بتتلمس خالص */
        @JavascriptInterface
        public boolean writeApp(String html) {
            try {
                if (html == null || html.length() < 20000) return false;
                File dir = new File(ctx.getFilesDir(), "app");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, "index.html");
                File bak = new File(dir, "index.prev.html");
                File tmp = new File(dir, "index.tmp.html");
                FileOutputStream o = new FileOutputStream(tmp);
                o.write(html.getBytes("UTF-8"));
                o.flush();
                o.close();
                if (f.exists()) { bak.delete(); f.renameTo(bak); }
                return tmp.renameTo(f);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void restartApp() {
            try {
                ((Activity) ctx).runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            Activity a = (Activity) ctx;
                            android.content.Intent i = a.getIntent();
                            a.finish();
                            a.startActivity(i);
                        } catch (Exception e) { }
                    }
                });
            } catch (Exception e) { }
        }

        private void toast(final String msg) {
            try {
                ((Activity) ctx).runOnUiThread(new Runnable() {
                    public void run() {
                        Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show();
                    }
                });
            } catch (Exception e) {
            }
        }

        @JavascriptInterface
        public void saveFile(String name, String content) {
            String path = "";
            try {
                byte[] bytes = content.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, name.endsWith(".json") ? "application/json" : "text/csv");
                    Uri uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri != null) {
                        OutputStream os = ctx.getContentResolver().openOutputStream(uri);
                        os.write(bytes);
                        os.close();
                        path = "Downloads/" + name;
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!dir.exists()) dir.mkdirs();
                    File f = new File(dir, name);
                    FileOutputStream o = new FileOutputStream(f);
                    o.write(bytes);
                    o.close();
                    path = f.getAbsolutePath();
                }
            } catch (Exception e) {
                try {
                    File dir = ctx.getExternalFilesDir(null);
                    File f = new File(dir, name);
                    FileOutputStream o = new FileOutputStream(f);
                    o.write(content.getBytes("UTF-8"));
                    o.close();
                    path = f.getAbsolutePath();
                } catch (Exception e2) {
                    path = "";
                }
            }
            if (path.length() > 0) toast("تم حفظ الملف: " + path);
            else toast("تعذر حفظ الملف");
        }
    }
}
