TREATS BY FIDDY — INSTALLABLE PHONE APP FILES

This package adds Progressive Web App (PWA) install support to the existing website.
It does not publish a native app to the Apple App Store or Google Play Store.

UPLOAD THESE ITEMS TO THE ROOT OF THE EXISTING GITHUB REPOSITORY:
- index.html (replace the existing index.html)
- manifest.webmanifest
- sw.js
- icons/ (upload the whole folder with all three PNG files)

IMPORTANT: Keep main.jsx, supabase.js, style.css and all other existing files. Do not replace them.

After committing the files, wait for Cloudflare to finish deploying, then open:
https://treats-by-fiddy1.w2dh44tsyn.workers.dev

IPHONE INSTALL:
1. Open the link in Safari (not an in-app browser).
2. Tap the Share icon (square with upward arrow).
3. Scroll and tap Add to Home Screen.
4. Keep the name Treats By Fiddy, then tap Add.

ANDROID INSTALL:
1. Open the link in Chrome.
2. Tap the three-dot menu.
3. Tap Install app (or Add to Home screen), then confirm.

Orders, account sign-in and chat still require an internet connection. The service worker caches the app shell; it does not make Supabase ordering work offline.
