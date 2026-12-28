package tw.mars.islandtransport;

import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

/** 整個畫面都是遊戲：網頁鋪滿到螢幕邊，狀態列和導覽列藏起來，鏡頭孔由網頁自己避開。 */
public class MainActivity extends BridgeActivity {
    private volatile boolean firstFrame = false;
    private volatile String cutout = "0,0,0,0";
    private long opened = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 網頁說第一格畫好了才拿掉啟動畫面，最多等 4 秒，不會閃白也不會卡住。
        opened = SystemClock.uptimeMillis();
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !firstFrame && SystemClock.uptimeMillis() - opened < 4000);
        super.onCreate(savedInstanceState);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams window = getWindow().getAttributes();
            window.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(window);
        }
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setLongClickable(false);
        webView.setOnLongClickListener(view -> true);
        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
            ViewGroup.MarginLayoutParams box = (ViewGroup.MarginLayoutParams) view.getLayoutParams();
            if (box.leftMargin != 0 || box.topMargin != 0 || box.rightMargin != 0 || box.bottomMargin != 0) {
                box.setMargins(0, 0, 0, 0);
                view.setLayoutParams(box);
            }
            tellCutout(webView, insets.getInsets(WindowInsetsCompat.Type.displayCutout()));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
        hideBars();
    }

    @Override
    protected void load() {
        // 要在網頁開始載入之前加，網頁一開始就問得到缺口多大。
        WebView webView = findViewById(com.getcapacitor.android.R.id.webview);
        if (webView != null) webView.addJavascriptInterface(new Shell(), "IslandShell");
        super.load();
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    /** 從邊緣滑出來的狀態列和導覽列，幾秒後自己收回去。 */
    private void hideBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    /** 把鏡頭孔的大小（CSS 像素）告訴網頁。 */
    private void tellCutout(WebView webView, Insets hole) {
        float density = getResources().getDisplayMetrics().density;
        String now = String.format(Locale.US, "%.1f,%.1f,%.1f,%.1f", hole.left / density, hole.top / density, hole.right / density, hole.bottom / density);
        if (now.equals(cutout)) return;
        cutout = now;
        webView.evaluateJavascript("window.__islandCutout&&window.__islandCutout('" + now + "')", null);
    }

    /** 網頁叫得到的兩件事：第一格畫好了、缺口多大。 */
    private final class Shell {
        @JavascriptInterface
        public void ready() { firstFrame = true; }

        @JavascriptInterface
        public String cutout() { return cutout; }
    }
}
