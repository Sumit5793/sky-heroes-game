# Sky Heroes 3D — Claude ke liye project brief

Ye ek family game-project hai (owner apni Hinglish me baat karte hai — unse Hinglish me hi baat karo).
Kids' 3D action-adventure: bhai-behen apne gayab Mummy-Papa ko dhundhte hai.
**Ye repo hi complete system hai** — web game + Android wrapper + saare assets.

## Live cheezein
- **Game (web):** https://sky-heros.web.app (root → `/3d/` redirect)
- **Android APK:** is repo ki GitHub Releases me (TWA wrapper — website load karta hai, isliye web deploy = app bhi update)
- Firebase Hosting project id: `sky-heros` (owner ke apne Google account me; deploy se pehle `firebase login` us account se)

## Folder map
- `public/3d/index.html` — POORA game (single file, ~1900 lines): Three.js r147 (UMD, self-hosted `three.min.js` + `libs/`), story engine, TTS (English), procedural music, city/jungle/space arenas, clue/star/boss gameplay
- `public/3d/assets/` — HDRIs (Poly Haven CC0), `soldier.glb`/`xbot.glb` (three.js examples ke Mixamo models), PBR textures, kids' portrait images
- `public/index.html` — redirect; `public/.well-known/assetlinks.json` — TWA fullscreen (debug-key SHA-256)
- `android/` — TWA wrapper (package `com.skyheros.game`); Gradle 8.2.1 + JDK17 chahiye; `assembleDebug`
- `archive-2d/` — purana 2D canvas game (retired, sirf backup)
- `tools/cut.html` — sprite background-removal tool (dev-only, deploy me ignored)

## Game flow (design owner ka hai — badalne se pehle unse pucho)
City (raat): 4 clues dhundo (map = M), har clue par guards; powers unlock hote hai (shuru me sirf AIR).
→ Jungle: 5 stars, har star se pehle monster (3rd = black panther)
→ Space: KAAL boss; ladka harne lagta hai to WHITE FLASH me behen prakat hoti hai (water + lightning); combo finisher; galaxy ending; "WAIT FOR NEXT PART".

## Deploy / build
```bash
firebase deploy --only hosting        # is folder se; project sky-heros
# Android (Windows par apna JDK17 + Android SDK chahiye):
cd android && gradle assembleDebug    # APK: app/build/outputs/apk/debug/
```
Note: dusri machine ka debug-keystore alag hoga → us build me TWA URL-bar dikhega jab tak `assetlinks.json` me us machine ka SHA-256 add na ho.

## Seekhe hue sabak (dohraana mat)
- **Xbot materials par emissive kabhi mat lagao** — ACES+bloom me dark emissive bhi magenta bhadak jata hai. Recipe: `color` dark, `emissive` black, glow alag chhote meshes se (eyes/sword).
- Movement: character move-direction ki taraf MUDTA hai; **camera sirf drag se ghoomta hai** — camera auto-follow + yaw-from-movement dono saath = infinite spin (2 baar bhugat chuke).
- Mixamo bone-space **centimeters** me hai (bone par child attach karo to size ~4-60 units).
- Story/finisher me **dono** characters ke mixer update karo, warna dusra T-pose me jam jata hai.
- Firebase **Spark plan `.apk` host nahi karne deta** — APK GitHub Releases par.
- HTML par `no-cache` headers hai (firebase.json) — deploy turant dikhta hai; bhari assets 7-din cache.
- Mobile joystick `#joyZone` ke APNE pointer handlers hai (canvas-half par bharosa mat karna).
- TWA landscape = `SCREEN_ORIENTATION` **meta-data** (activity attribute kaafi nahi).
- **Kaam khatam hone par dev server + game tab dono band karo** — loaded tab bina server ke bhi music bajata rehta hai; page ke andar se `Music.stop(); AC.close()` + verify. Owner ne 2 baar background me chalta pakda hai.
- Dev testing: URL me `?jump=city|jungle|space|girl|fin|end`; console me `window.step3(n)` frames chalata hai.

## Aage ka wishlist (owner ke iraade)
- Kids ke asli chehre 3D characters par (ReadyPlayerMe avatar `.glb` ka wait hai — link mile to soldier/girl replace karo)
- Play Store publish (release keystore + AAB + Play Console; owner ko Play App Signing SHA-256 yaad dilana)
- "Next Part" — Mummy-Papa wali galaxy ki kahani
