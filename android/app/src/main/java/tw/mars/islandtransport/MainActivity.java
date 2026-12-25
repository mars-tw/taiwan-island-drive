package tw.mars.islandtransport;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            // WebView 不理會自己的內距，要用外距才會真的縮小網頁，上面的按鈕才不會躲進狀態列或鏡頭孔底下。
            ViewGroup.MarginLayoutParams box = (ViewGroup.MarginLayoutParams) view.getLayoutParams();
            if (box.leftMargin != safe.left || box.topMargin != safe.top || box.rightMargin != safe.right || box.bottomMargin != safe.bottom) {
                box.setMargins(safe.left, safe.top, safe.right, safe.bottom);
                view.setLayoutParams(box);
            }
            return insets;
        });
        ViewCompat.requestApplyInsets(webView);
    }
}
