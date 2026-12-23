package app.blackwatch.game;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONObject;

/** Shows the bundled game full screen. Everything it needs is in assets/index.html. */
public class MainActivity extends Activity {
    private WebView web;
    private int left, right;
    private Link link;
    private WifiManager.MulticastLock hear;
    private WifiManager.WifiLock fast;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        p.preferredRefreshRate = 60; // the game draws 60 frames a second, so a 120 Hz screen only adds heat
        getWindow().setAttributes(p);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        hear = wifi.createMulticastLock("blackwatch"); // lets the host hear a friend searching
        hear.setReferenceCounted(false);
        fast = wifi.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "blackwatch");
        fast.setReferenceCounted(false);
        link = new Link((kind, data) -> runOnUiThread(() ->
            web.evaluateJavascript("window.BLACKWATCH&&BLACKWATCH.link(" + JSONObject.quote(kind) + "," + JSONObject.quote(data) + ")", null)));
        open();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 18, 20));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // progress and settings
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) { sendInsets(); }

            // Android may stop the page when memory runs out: start it again instead of crashing
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                v.destroy();
                endLink();
                open();
                return true;
            }
        });
        web.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = in.getDisplayCutout();
                left = c == null ? 0 : c.getSafeInsetLeft();
                right = c == null ? 0 : c.getSafeInsetRight();
                sendInsets();
            }
            return in;
        });
        web.addJavascriptInterface(new Bridge(), "AndroidLink"); // the page is only ever the bundled one
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    /** What the game calls for friend rooms. */
    private class Bridge {
        @JavascriptInterface public void host(String name) { startLink(); link.host(name); }
        @JavascriptInterface public void search() { startLink(); link.search(); }
        @JavascriptInterface public void join(String ip) { link.join(ip); }
        @JavascriptInterface public void send(int to, String line) { link.send(to, line); }
        @JavascriptInterface public void stop() { endLink(); }
    }

    /** Stay on Wi-Fi even when it has no internet: Android would otherwise send our traffic to mobile data. */
    @SuppressWarnings("deprecation")
    private void startLink() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        Network wifi = null;
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities c = cm.getNetworkCapabilities(n);
            if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) wifi = n;
        }
        cm.bindProcessToNetwork(wifi);
        hear.acquire();
        fast.acquire();
    }

    private void endLink() {
        link.stop();
        ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).bindProcessToNetwork(null);
        if (hear.isHeld()) hear.release();
        if (fast.isHeld()) fast.release();
    }

    private void sendInsets() {
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.BLACKWATCH&&BLACKWATCH.insets(" + left / d + "," + right / d + ")", null);
    }

    /** Back pauses the game or steps back through the menus. From the title screen it leaves. */
    private void back() {
        web.evaluateJavascript("!!(window.BLACKWATCH&&BLACKWATCH.back())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); }

    @Override
    protected void onDestroy() { endLink(); super.onDestroy(); }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
}
