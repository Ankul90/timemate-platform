# TimeMate Android packaging preparation

## Selected Android identity

- Android application ID: `com.timemate.app`
- Packaging approach: Trusted Web Activity (TWA) using Bubblewrap
- Website source: the existing Cloudflare Pages/Workers production site
- Existing web manifest: `/manifest.webmanifest`
- Existing Firebase service worker: `/sw.js`

The package ID is syntactically valid for Android (lowercase reverse-domain segments). Its availability as a new Google Play application ID must still be checked in the Play Console before the first release; application IDs are permanent after publication.

## Existing web app checks

The repository already contains:
- `public/manifest.webmanifest` with standalone display, scope and start URL.
- `public/sw.js` for Firebase Cloud Messaging background notifications.
- `index.html` linking the web manifest.
- SVG app icon sources in `public/icons/`.

Before Android release:
1. Confirm the exact production HTTPS origin in Cloudflare. Use that exact host (no preview or staging hostname) as Bubblewrap's TWA host.
2. Test the production manifest and service worker from that origin.
3. Add 512x512 PNG Play Store artwork and verify adaptive/maskable icon appearance. Keep the existing SVG artwork as the source of truth.
4. Run Bubblewrap initialization against the production manifest URL.
5. Generate the Android signing key securely and store it outside the repository. Never commit keystores or passwords.
6. Publish `/.well-known/assetlinks.json` with the final package ID and SHA-256 fingerprint of the app-signing certificate.
7. Build and test a signed AAB on real Android devices before Play Console submission.

## Bubblewrap initialization (after production origin is confirmed)

```bash
npm install --global @bubblewrap/cli
bubblewrap init --manifest=https://YOUR_CONFIRMED_PRODUCTION_HOST/manifest.webmanifest
bubblewrap build
```

During initialization, use `com.timemate.app` as the package ID. Do not use a preview URL, and do not generate a release until the production host and signing details are confirmed.

## Release gates

- [ ] Production HTTPS host confirmed in Cloudflare
- [ ] PWA installability checked on Android Chrome
- [ ] Login, signup, profile, booking, chat and theme tested in installed PWA
- [ ] FCM foreground and background notifications tested
- [ ] Play Store 512x512 icon and store artwork ready
- [ ] TWA package initialized with `com.timemate.app`
- [ ] Signing key backed up securely (not in Git)
- [ ] Digital Asset Links verified on the production host
- [ ] Signed AAB installed and tested
- [ ] Privacy policy, Data Safety, age rating and Play Console testing completed

This file is a preparation checklist, not a claim that an APK/AAB has already been built or published.
