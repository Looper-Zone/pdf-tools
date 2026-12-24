package com.looperzone.pdftools;

import android.app.Activity;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
  /** Reserved address for in-app pages; nothing is loaded from the internet. Do not change it: My files belongs to this address. */
  private static final String HOME = "https://appassets.androidplatform.net/";
  private static final int SAVE = 1, OPEN = 2, CAMERA = 3;
  private WebView web;
  private ValueCallback<Uri[]> picker;
  private boolean pictures;                                  // the open file picker is for photos
  private Uri photo;                                         // where the camera app puts its picture
  private final List<Uri> incoming = Collections.synchronizedList(new ArrayList<>()); // files other apps sent here
  private volatile boolean fresh;                            // incoming files the page has not seen yet
  private final List<File> out = Collections.synchronizedList(new ArrayList<>());     // finished files on their way out
  private OutputStream stream;
  private final ArrayDeque<File> toSave = new ArrayDeque<>(); // Android 8 and 9: one save screen per file

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    if (b == null) { take(getIntent()); new Thread(() -> Outbox.clean(getApplicationContext())).start(); }
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.bg));
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (r.hasGesture() && "https".equals(u.getScheme()) && !u.toString().startsWith(HOME)) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { say("No browser found"); }
        }
        return true;
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        String p = u.toString().startsWith(HOME) ? String.valueOf(u.getPath()) : "";
        try {
          if (p.equals("/")) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
          if (p.equals("/lib.js")) return new WebResourceResponse("text/javascript", "utf-8", getAssets().open("lib.js"));
          if (p.equals("/licenses.txt")) return new WebResourceResponse("text/plain", "utf-8", getAssets().open("licenses.txt"));
          if (p.startsWith("/in/")) {
            InputStream s = getContentResolver().openInputStream(readable(incoming.get(Integer.parseInt(p.substring(4)))));
            if (s != null) return new WebResourceResponse("application/octet-stream", null, s);
          }
        } catch (Exception ignored) { }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
      }
      /** A file far too big for the phone can end the page. Start it again instead of closing the app; My files is safe. */
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
        v.destroy();
        picker = null;
        say("That was too big for this phone. Try fewer pages or photos.");
        recreate();
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picker != null) picker.onReceiveValue(null);
        picker = cb;
        String[] t = p.getAcceptTypes();
        pictures = t != null && t.length > 0 && t[0].startsWith("image");
        boolean many = p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        try {
          if (pictures && p.isCaptureEnabled()) {
            photo = Outbox.uri(Outbox.place(MainActivity.this, "photo.jpg"));
            startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION), CAMERA);
            return true;
          }
          Intent i;
          if (pictures && Build.VERSION.SDK_INT >= 33) {
            i = new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*").putExtra("android.provider.extra.PICK_IMAGES_IN_ORDER", true);
            if (many) i.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, Math.min(100, MediaStore.getPickImagesMaxLimit()));
          } else {
            i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(pictures ? "image/*" : "application/pdf").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many);
          }
          startActivityForResult(i, OPEN);
        } catch (Exception e) {
          picker = null;
          say(pictures && p.isCaptureEnabled() ? "No camera app found" : "No file app found");
          return false;
        }
        return true;
      }
    });
    setContentView(web);
    web.loadUrl(HOME);
  }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    setIntent(i);
    take(i);
    if (fresh) web.evaluateJavascript("window.lzIncoming&&lzIncoming()", null);
  }

  /** Remembers PDFs and photos that another app opened with, or shared to, this app. */
  @SuppressWarnings("deprecation")
  private void take(Intent i) {
    if (i == null || i.getAction() == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    List<Uri> l = new ArrayList<>();
    switch (i.getAction()) {
      case Intent.ACTION_VIEW: l.add(i.getData()); break;
      case Intent.ACTION_SEND: l.add(i.getParcelableExtra(Intent.EXTRA_STREAM)); break;
      case Intent.ACTION_SEND_MULTIPLE: List<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) l.addAll(m); break;
      default: return;
    }
    l.removeIf(u -> u == null || !"content".equals(u.getScheme()) || Outbox.AUTHORITY.equals(u.getAuthority()));
    if (l.isEmpty()) return;
    synchronized (incoming) { incoming.clear(); incoming.addAll(l); }
    fresh = true;
  }

  /** Phones can store photos as HEIC, which web pages cannot show, so those are turned into JPG first. */
  private Uri readable(Uri u) {
    String t = getContentResolver().getType(u);
    if (Build.VERSION.SDK_INT < 28 || t == null || !(t.startsWith("image/heic") || t.startsWith("image/heif"))) return u;
    File f = Outbox.place(this, "photo.jpg");
    try (OutputStream o = new FileOutputStream(f)) {
      Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), u), (d, info, s) -> {
        d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
        int w = info.getSize().getWidth(), h = info.getSize().getHeight(), m = Math.max(w, h);
        if (m > 4000) d.setTargetSize(Math.max(1, w * 4000 / m), Math.max(1, h * 4000 / m));
      });
      b.compress(Bitmap.CompressFormat.JPEG, 93, o);
      b.recycle();
      return Outbox.uri(f);
    } catch (IOException | RuntimeException | OutOfMemoryError e) { return u; }
  }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    super.onActivityResult(req, res, data);
    if (req == SAVE) {
      File f = toSave.poll();
      if (res == RESULT_OK && data != null && data.getData() != null && f != null) {
        Uri to = data.getData();
        new Thread(() -> { boolean ok = copy(f, to); runOnUiThread(() -> { say(ok ? "Saved" : "Could not save the file"); saveNext(); }); }).start();
      } else toSave.clear();
      return;
    }
    if (picker == null) return;
    ValueCallback<Uri[]> cb = picker;
    picker = null;
    List<Uri> l = new ArrayList<>();
    if (res == RESULT_OK && req == CAMERA) l.add(photo);
    else if (res == RESULT_OK && data != null) {
      ClipData c = data.getClipData();
      if (c != null) for (int i = 0; i < c.getItemCount(); i++) l.add(c.getItemAt(i).getUri());
      else if (data.getData() != null) l.add(data.getData());
    }
    if (l.isEmpty()) { cb.onReceiveValue(null); return; }
    boolean pics = pictures;
    new Thread(() -> {
      Uri[] u = new Uri[l.size()];
      for (int i = 0; i < u.length; i++) u[i] = pics ? readable(l.get(i)) : l.get(i);
      runOnUiThread(() -> cb.onReceiveValue(u));
    }).start();
  }

  private boolean copy(File f, Uri to) {
    try (InputStream i = new FileInputStream(f); OutputStream o = getContentResolver().openOutputStream(to)) {
      byte[] b = new byte[65536];
      for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
      return true;
    } catch (Exception e) { return false; }
  }

  /** Android 10 and later: straight into the Downloads folder. */
  private boolean download(File f) {
    ContentValues v = new ContentValues();
    v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName());
    v.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
    Uri u = null;
    try {
      u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
      if (u == null || !copy(f, u)) throw new IOException();
      v.clear();
      v.put(MediaStore.MediaColumns.IS_PENDING, 0);
      getContentResolver().update(u, v, null, null);
      return true;
    } catch (Exception e) {
      if (u != null) getContentResolver().delete(u, null, null);
      return false;
    }
  }

  private void saveNext() {
    File f = toSave.peek();
    if (f == null) return;
    try {
      startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE, f.getName()), SAVE);
    } catch (Exception e) { toSave.clear(); say("No file app found"); }
  }

  private void save(List<File> l) {
    if (Build.VERSION.SDK_INT < 29) { toSave.clear(); toSave.addAll(l); saveNext(); return; }
    new Thread(() -> {
      int n = 0;
      for (File f : l) if (download(f)) n++;
      String m = n == 0 ? "Could not save. Phone storage may be full." : n < l.size() ? n + " of " + l.size() + " saved in Downloads" : n == 1 ? "Saved in Downloads" : n + " files saved in Downloads";
      runOnUiThread(() -> say(m));
    }).start();
  }

  private void share(List<File> l) {
    ArrayList<Uri> u = new ArrayList<>();
    for (File f : l) u.add(Outbox.uri(f));
    Intent i = u.size() == 1 ? new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, u.get(0)) : new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, u);
    ClipData c = ClipData.newRawUri("PDF", u.get(0));
    for (int n = 1; n < u.size(); n++) c.addItem(new ClipData.Item(u.get(n)));
    i.setType("application/pdf").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(c);
    try { startActivity(Intent.createChooser(i, null).putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[]{new ComponentName(this, MainActivity.class)})); } catch (Exception e) { say("Could not share"); }
  }

  private void say(String m) { Toast.makeText(this, m, Toast.LENGTH_LONG).show(); }

  @Override public void onBackPressed() {
    web.evaluateJavascript("lzBack()", r -> { if (!"true".equals(r)) finish(); });
  }

  private class Bridge {
    @JavascriptInterface public void setBars(String page, String bar, boolean light) {
      runOnUiThread(() -> {
        try {
          getWindow().setStatusBarColor(Color.parseColor(page));
          getWindow().setNavigationBarColor(Color.parseColor(bar));
          web.setBackgroundColor(Color.parseColor(page));
        } catch (IllegalArgumentException e) { return; }
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(light ? flags : 0);
      });
    }
    /** Files another app sent: [{n, name, type}]. The page then reads each one from in/n. Given once. */
    @JavascriptInterface public String incoming() {
      JSONArray a = new JSONArray();
      if (!fresh) return "[]";
      fresh = false;
      try {
        for (int n = 0; n < incoming.size(); n++) {
          Uri u = incoming.get(n);
          String name = "PDF", type = getContentResolver().getType(u);
          try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
          } catch (Exception ignored) { }
          a.put(new JSONObject().put("n", n).put("name", name).put("type", type == null ? "" : type));
        }
      } catch (Exception e) { return "[]"; }
      return a.toString();
    }
    /** A finished file comes over in pieces, because a big one does not fit in a single call. */
    @JavascriptInterface public boolean fileStart(String name, boolean first) {
      if (first) out.clear();
      try {
        if (stream != null) stream.close();
        File f = Outbox.place(MainActivity.this, name);
        stream = new BufferedOutputStream(new FileOutputStream(f));
        out.add(f);
        return true;
      } catch (IOException e) { return false; }
    }
    @JavascriptInterface public boolean fileChunk(String base64) {
      try { stream.write(Base64.decode(base64, Base64.NO_WRAP)); return true; } catch (Exception e) { return false; }
    }
    @JavascriptInterface public boolean fileEnd() {
      try { stream.close(); stream = null; return true; } catch (Exception e) { return false; }
    }
    @JavascriptInterface public void fileSend(String how) {
      List<File> l = new ArrayList<>(out);
      out.clear();
      if (!l.isEmpty()) runOnUiThread(() -> { if (how.equals("share")) share(l); else save(l); });
    }
  }
}
