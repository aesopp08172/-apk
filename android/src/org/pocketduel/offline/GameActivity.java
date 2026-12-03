package org.pocketduel.offline;

import android.app.Activity;
import android.content.Context;
import android.hardware.input.InputManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

public final class GameActivity extends Activity implements InputManager.InputDeviceListener {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private final float[] axes = new float[4];
    private final boolean[] buttons = new boolean[17];
    private int controller = -1;
    private boolean updatePosted;
    private WebView web;
    private InputManager inputs;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff192226);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())) {
                    String path = uri.getPath();
                    if ("/index.html".equals(path) || "/combat.js".equals(path) || "/audio.js".equals(path) || "/models.js".equals(path)) {
                        try {
                            return new WebResourceResponse(path.endsWith(".html") ? "text/html" : "application/javascript",
                                    "UTF-8", getAssets().open(path.substring(1)));
                        } catch (IOException ignored) { /* Return a local 404. */ }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                        new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        setContentView(web);
        web.requestFocus();
        inputs = (InputManager) getSystemService(Context.INPUT_SERVICE);
        web.loadUrl(ORIGIN + "/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        } else {
            clearController();
        }
    }

    @Override protected void onResume() {
        super.onResume();
        inputs.registerInputDeviceListener(this, null);
        web.onResume();
    }

    @Override protected void onPause() {
        clearController();
        inputs.unregisterInputDeviceListener(this);
        web.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        web.destroy();
        web = null;
        super.onDestroy();
    }

    @Override public void onInputDeviceAdded(int id) {}
    @Override public void onInputDeviceChanged(int id) {}
    @Override public void onInputDeviceRemoved(int id) {
        if (controller == id) clearController();
    }

    private void clearController() {
        if (controller == -1) return;
        controller = -1;
        java.util.Arrays.fill(axes, 0f);
        java.util.Arrays.fill(buttons, false);
        pushPad();
    }

    private void pushPad() {
        if (web == null || updatePosted) return;
        updatePosted = true;
        web.postOnAnimation(() -> {
            updatePosted = false;
            if (web == null) return;
            if (controller == -1) {
                web.evaluateJavascript("window.retroidPad=null", null);
                return;
            }
            StringBuilder b = new StringBuilder("window.retroidPad={id:'Android Gamepad',connected:true,mapping:'standard',axes:[");
            for (int i = 0; i < axes.length; i++) {
                if (i != 0) b.append(',');
                b.append(axes[i]);
            }
            b.append("],buttons:[");
            for (int i = 0; i < buttons.length; i++) {
                if (i != 0) b.append(',');
                b.append(buttons[i] ? "{pressed:true,value:1}" : "{pressed:false,value:0}");
            }
            web.evaluateJavascript(b.append("]}").toString(), null);
        });
    }

    private static int buttonIndex(int key) {
        switch (key) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;
            case KeyEvent.KEYCODE_BUTTON_B: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: return 9;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            case KeyEvent.KEYCODE_BUTTON_MODE: return 16;
            default: return -1;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int index = buttonIndex(event.getKeyCode());
        if (index >= 0 && (event.isFromSource(InputDevice.SOURCE_GAMEPAD) ||
                event.isFromSource(InputDevice.SOURCE_JOYSTICK) || event.isFromSource(InputDevice.SOURCE_DPAD)) &&
                event.getAction() != KeyEvent.ACTION_MULTIPLE) {
            controller = event.getDeviceId();
            boolean pressed = event.getAction() == KeyEvent.ACTION_DOWN;
            if (buttons[index] != pressed) {
                buttons[index] = pressed;
                pushPad();
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent event) {
        if (event.isFromSource(InputDevice.SOURCE_JOYSTICK) && event.getAction() == MotionEvent.ACTION_MOVE) {
            controller = event.getDeviceId();
            axes[0] = event.getAxisValue(MotionEvent.AXIS_X);
            axes[1] = event.getAxisValue(MotionEvent.AXIS_Y);
            InputDevice device = event.getDevice();
            boolean usesZ = device == null || device.getMotionRange(MotionEvent.AXIS_Z, event.getSource()) != null;
            axes[2] = event.getAxisValue(usesZ ? MotionEvent.AXIS_Z : MotionEvent.AXIS_RX);
            axes[3] = event.getAxisValue(usesZ ? MotionEvent.AXIS_RZ : MotionEvent.AXIS_RY);
            if (device != null && device.getMotionRange(MotionEvent.AXIS_HAT_X, event.getSource()) != null) {
                float hatX = event.getAxisValue(MotionEvent.AXIS_HAT_X);
                float hatY = event.getAxisValue(MotionEvent.AXIS_HAT_Y);
                buttons[12] = hatY < -0.5f;
                buttons[13] = hatY > 0.5f;
                buttons[14] = hatX < -0.5f;
                buttons[15] = hatX > 0.5f;
            }
            pushPad();
            return true;
        }
        return super.dispatchGenericMotionEvent(event);
    }
}
