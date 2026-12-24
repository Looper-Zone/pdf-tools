# PDF Tools
Free PDF tools: photos to PDF, join, split, arrange, make smaller, password. Files never leave the phone. No ads, no login. Works offline.

- `src/app.js`: the app. `src/looper.js`, `looper-theme.css`, `looper-ui.css`, `cat.js`: shared by all Looper Zone apps. After a change run `python3 build.py`.
- `web/`: the web app for iPhone. `android/`: the Android app.
- Every push builds an APK (Actions > Build APK). To publish a new version, raise `versionCode` and `versionName` in `android/app/build.gradle`, then run the workflow by hand.
- Repository secrets `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD` hold the same signing key as the other Looper Zone apps.
- `src/lib.js` is built from `engine/` (`npm install && npm run build` there) and holds qpdf, pdf-lib and PDF.js. Their licences are in `src/licenses.txt`.
- The Android app asks for no permissions, not even internet. Other apps can open or share PDFs and photos into it.
- A push to the branch `phone-test` runs `tools/phone-test.py` on an Android emulator.
