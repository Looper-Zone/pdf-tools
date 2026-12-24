package com.looperzone.pdftools;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.List;

/** Hands single files from the cache folder to an app the person picked. Nothing else can be read through it. */
public class Outbox extends ContentProvider {
  static final String AUTHORITY = "com.looperzone.pdftools.files";

  static File root(Context c) { File d = new File(c.getCacheDir(), "out"); d.mkdirs(); return d; }

  /** A new empty place for a file with this name. */
  static File place(Context c, String name) {
    File d = new File(root(c), Long.toString(System.nanoTime(), 36));
    d.mkdirs();
    String n = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
    return new File(d, n.isEmpty() || n.startsWith(".") ? "file" + n : n);
  }

  static Uri uri(File f) {
    return new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(f.getParentFile().getName()).appendPath(f.getName()).build();
  }

  /** Shared copies are only needed for a short time. */
  static void clean(Context c) {
    File[] all = root(c).listFiles();
    if (all == null) return;
    for (File d : all) {
      if (System.currentTimeMillis() - d.lastModified() < 24 * 3600 * 1000L) continue;
      File[] in = d.listFiles();
      if (in != null) for (File f : in) f.delete();
      d.delete();
    }
  }

  private File file(Uri u) throws FileNotFoundException {
    List<String> p = u.getPathSegments();
    if (p.size() != 2) throw new FileNotFoundException();
    File top = root(getContext()), f = new File(new File(top, p.get(0)), p.get(1));
    try {
      if (!f.getCanonicalPath().startsWith(top.getCanonicalPath() + File.separator)) throw new FileNotFoundException();
    } catch (FileNotFoundException e) { throw e; } catch (IOException e) { throw new FileNotFoundException(); }
    return f;
  }

  @Override public boolean onCreate() { return true; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.parseMode(mode)); }
  @Override public String getType(Uri u) { return String.valueOf(u.getLastPathSegment()).endsWith(".pdf") ? "application/pdf" : "image/jpeg"; }
  @Override public Cursor query(Uri u, String[] cols, String s, String[] a, String o) {
    if (cols == null) cols = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
    MatrixCursor c = new MatrixCursor(cols, 1);
    try {
      File f = file(u);
      Object[] row = new Object[cols.length];
      for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? f.getName() : OpenableColumns.SIZE.equals(cols[i]) ? (Object) f.length() : null;
      c.addRow(row);
    } catch (FileNotFoundException ignored) { }
    return c;
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
