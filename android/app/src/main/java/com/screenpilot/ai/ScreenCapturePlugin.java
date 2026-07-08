package com.screenpilot.ai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

@CapacitorPlugin(name = "ScreenCapture")
public class ScreenCapturePlugin extends Plugin {
    private static final int REQUEST_MEDIA_PROJECTION = 1001;
    private static final int REQUEST_OVERLAY = 1002;

    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private int screenDensity;
    private int screenWidth;
    private int screenHeight;
    private boolean capturing = false;
    private PluginCall pendingPermissionCall;
    private PluginCall pendingOverlayCall;
    private String lastBase64;
    private String lastDataUrl;

    @PluginMethod
    public void requestPermission(PluginCall call) {
        pendingPermissionCall = call;
        MediaProjectionManager manager = (MediaProjectionManager)
            getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        startActivityForResult(call, manager.createScreenCaptureIntent(), REQUEST_MEDIA_PROJECTION);
    }

    @ActivityCallback
    private void onMediaProjectionResult(PluginCall call, androidx.activity.result.ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            if (pendingPermissionCall != null) {
                JSObject ret = new JSObject();
                ret.put("granted", false);
                pendingPermissionCall.resolve(ret);
                pendingPermissionCall = null;
            }
            return;
        }

        MediaProjectionManager manager = (MediaProjectionManager)
            getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        mediaProjection = manager.getMediaProjection(result.getResultCode(), result.getData());

        if (pendingPermissionCall != null) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            pendingPermissionCall.resolve(ret);
            pendingPermissionCall = null;
        }
    }

    @PluginMethod
    public void startCapture(PluginCall call) {
        if (mediaProjection == null) {
            call.reject("Screen permission not granted");
            return;
        }
        setupVirtualDisplay();
        capturing = true;
        call.resolve();
    }

    @PluginMethod
    public void stopCapture(PluginCall call) {
        capturing = false;
        tearDownVirtualDisplay();
        if (mediaProjection != null) {
            mediaProjection.stop();
            mediaProjection = null;
        }
        lastBase64 = null;
        lastDataUrl = null;
        call.resolve();
    }

    @PluginMethod
    public void captureFrame(PluginCall call) {
        if (lastBase64 == null) {
            call.reject("No frame available yet");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("base64", lastBase64);
        ret.put("dataUrl", lastDataUrl);
        call.resolve(ret);
    }

    @PluginMethod
    public void showBubble(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(getContext())) {
            pendingOverlayCall = call;
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName()));
            startActivityForResult(call, intent, REQUEST_OVERLAY);
            return;
        }
        launchBubble(call);
    }

    @ActivityCallback
    private void onOverlayResult(PluginCall call, androidx.activity.result.ActivityResult result) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && Settings.canDrawOverlays(getContext())) {
            launchBubble(pendingOverlayCall != null ? pendingOverlayCall : call);
        } else if (pendingOverlayCall != null) {
            pendingOverlayCall.reject("Overlay permission denied");
            pendingOverlayCall = null;
        }
    }

    private void launchBubble(PluginCall call) {
        String size = call.getString("size", "medium");
        Intent intent = new Intent(getContext(), FloatingBubbleService.class);
        intent.putExtra("size", size);
        getContext().startService(intent);
        if (call != null) call.resolve();
        pendingOverlayCall = null;
    }

    private void setupVirtualDisplay() {
        tearDownVirtualDisplay();

        WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
        DisplayMetrics metrics = new DisplayMetrics();
        wm.getDefaultDisplay().getMetrics(metrics);
        screenDensity = metrics.densityDpi;
        screenWidth = metrics.widthPixels;
        screenHeight = metrics.heightPixels;

        imageReader = ImageReader.newInstance(screenWidth, screenHeight, PixelFormat.RGBA_8888, 2);
        virtualDisplay = mediaProjection.createVirtualDisplay(
            "ScreenPilotCapture",
            screenWidth,
            screenHeight,
            screenDensity,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader.getSurface(),
            null,
            null
        );

        imageReader.setOnImageAvailableListener(reader -> {
            if (!capturing) return;
            Image image = null;
            try {
                image = reader.acquireLatestImage();
                if (image == null) return;
                processImage(image);
            } finally {
                if (image != null) image.close();
            }
        }, new Handler(Looper.getMainLooper()));
    }

    private void processImage(Image image) {
        Image.Plane[] planes = image.getPlanes();
        ByteBuffer buffer = planes[0].getBuffer();
        int pixelStride = planes[0].getPixelStride();
        int rowStride = planes[0].getRowStride();
        int rowPadding = rowStride - pixelStride * screenWidth;

        Bitmap bitmap = Bitmap.createBitmap(
            screenWidth + rowPadding / pixelStride,
            screenHeight,
            Bitmap.Config.ARGB_8888
        );
        bitmap.copyPixelsFromBuffer(buffer);
        Bitmap cropped = Bitmap.createBitmap(bitmap, 0, 0, screenWidth, screenHeight);
        bitmap.recycle();

        ByteArrayOutputStream stream = new ByteArrayOutputStream();
        cropped.compress(Bitmap.CompressFormat.JPEG, 70, stream);
        lastBase64 = Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP);
        lastDataUrl = "data:image/jpeg;base64," + lastBase64;
        cropped.recycle();

        JSObject payload = new JSObject();
        payload.put("base64", lastBase64);
        payload.put("dataUrl", lastDataUrl);
        notifyListeners("frame", payload);
    }

    private void tearDownVirtualDisplay() {
        if (virtualDisplay != null) {
            virtualDisplay.release();
            virtualDisplay = null;
        }
        if (imageReader != null) {
            imageReader.close();
            imageReader = null;
        }
    }
}
