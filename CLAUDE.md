# Sky Heroes 3D — Claude ke liye project brief

Ye ek family game-project hai (owner apni Hinglish me baat karte hai — unse Hinglish me hi baat karo).
Kids' 3D action-adventure: bhai-behen apne gayab Mummy-Papa ko dhundhte hai.
**Ye repo hi complete system hai** — web game + Android wrapper + saare assets.

## Live cheezein
- **Game (web):** https://sky-heros.web.app (root → `/3d/` redirect)
- **Android APK:** is repo ki GitHub Releases me (TWA wrapper — website load karta hai, isliye web deploy = app bhi update)
- Firebase Hosting project id: `sky-heros` (owner ke apne Google account me; deploy se pehle `firebase login` us account se)

## Folder map
- `public/3d/index.html` — POORA game (single file, ~1800 lines): **Three.js r185 (ESM + importmap)**, render pipeline, story engine, TTS (English), procedural music, city/jungle/space arenas, clue/star/boss gameplay
- `public/3d/libs/` — `three.module.min.js` + `three.core.min.js` (r185 build) aur `libs/jsm/` me sirf wahi addons jo import hote hai (dependency-resolved copy; koi build-step nahi)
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


## Render pipeline (r185) — "Engine5" look
Game ab modern Three.js par hai. Poora stack `index.html` ke RENDER PIPELINE section me hai.
- **Assets jo load hote hai:** `jungle.hdr` (lazy - sirf jungle me ghusne par), `grass_*`,
  `soldier.glb`, `xbot.glb`, `michelle.glb`, dono portraits.
  **`city.hdr` ab load NAHI hota** - city aur space apna environment `gradEnv()` se banate hai
  (file repo me hai, kisi din kaam aa sakti hai).
  `sky.hdr` aur `sand_diff/nor/rough.jpg` **delete kar diye** (2026-08-29) - kahin reference
  nahi the. Wapas chahiye to git history me hai:
  `git checkout b74502e -- public/3d/assets/sky.hdr`
  Pehla load ab ~25 MB se ghat kar **~11.6 MB** (live par gzip ke saath ~6.4 MB) ho gaya hai.

- **Color/tone:** `outputColorSpace = SRGBColorSpace`, ACES Filmic tone mapping, exposure per-arena.
  Purana `outputEncoding` / `texture.encoding` r185 me hai hi nahi — ab `colorSpace` use karo.
- **Post chain:** RenderPass → GTAO (contact shadows) → UnrealBloom → filmic grade
  (vignette + grain + chromatic aberration) → SMAA → OutputPass.
  **OutputPass hamesha last** — wahi tonemap + sRGB encode karta hai.
- **Shadows:** ek directional light jiska shadow-frustum player ke saath chalta hai
  (`updateSunShadow()`, `sunSpan` per-arena). Fixed ±40 box ki jagah tight box = kai guna
  zyada texels per metre, isliye shadows crisp hai.
- **City:** geeli sadak = `Reflector` strip ke upar semi-transparent rough asphalt sheet.
  Lamp posts me asli `PointLight` + emissive bulb + glow sprite.
- **Jungle:** layered canopy, crossed-billboard ferns, god-ray cones, FogExp2.
- **Space:** emissive energy-grid deck, nebula sprites, rim uplights.

### Quality tiers
`QP` object me 4 tier hai — `low / med / high / ultra`. Auto-detect `autoTier()` se hota hai
(touch device + deviceMemory + cores). Menu me chips se badal sakte ho, ya console me
`setQuality('high')` (localStorage me save + reload).
Tier ye control karta hai: pixel ratio, shadow map size, GTAO on/off, road reflection on/off,
bloom, SMAA, grade, **lamp PointLight budget**, aur jungle tree count.

### Dev handles
Module scope ki wajah se ab kuch bhi apne aap `window` par nahi jaata. Deliberate handle:
- `window.step3(n)` — n frames chalao (pehle jaisa)
- `window.SH` — `{scene, camera, renderer, composer, G, P, dl, hemi, lampLights, setArena, setQuality, QUALITY, gtaoPass, bloomPass, gradePass, charsReady}`

## Seekhe hue sabak (dohraana mat)
- **Xbot materials par emissive kabhi mat lagao** — ACES+bloom me dark emissive bhi magenta bhadak jata hai. Recipe: `color` dark, `emissive` black, glow alag chhote meshes se (eyes/sword).
- Movement: character move-direction ki taraf MUDTA hai; **camera sirf drag se ghoomta hai** — camera auto-follow + yaw-from-movement dono saath = infinite spin (2 baar bhugat chuke).
- Mixamo bone-space **centimeters** me hai (bone par child attach karo to size ~4-60 units).
- Story/finisher me **dono** characters ke mixer update karo, warna dusra T-pose me jam jata hai.
- Firebase **Spark plan `.apk` host nahi karne deta** — APK GitHub Releases par.
- HTML par `no-cache` headers hai (firebase.json) — deploy turant dikhta hai; bhari assets 7-din cache.
- Mobile joystick `#joyZone` ke APNE pointer handlers hai (canvas-half par bharosa mat karna).
- TWA landscape = `SCREEN_ORIENTATION` **meta-data** (activity attribute kaafi nahi).
- **Kaam khatam hone par dev server + game tab dono band karo** — loaded tab bina server ke bhi music bajata rehta hai; page ke andar se `SH.shutdown()` + verify. Owner ne 2 baar background me chalta pakda hai.
- Dev testing: URL me `?jump=city|jungle|space|girl|fin|end`; console me `window.step3(n)` frames chalata hai.
- **`city.hdr` daytime capture hai.** Raat ke city ko usse light/reflect karoge to geeli sadak
  grazing angle par safed bhadak jayegi. City aur space dono apna **gradient environment**
  (`gradEnv()`) use karte hai; `city.hdr` sirf jungle/backup ke liye load hota hai.
- **Asphalt metal nahi hai.** Wet look `metalness:0` + low roughness (Fresnel) se aata hai;
  metalness badhaoge to sadak chandi ki tarah chamkegi.
- r185 me **point/spot light intensity candela me hai** (r155+). Purani r147 values ~10-25x
  choti lagengi — lamp ke liye ~26 candela sahi hai, 1.3 nahi.
- **Dynamic lights phone par sabse mehnga cheez hai.** Isliye lamp ka PointLight budgeted hai
  (`qp().lamps`); bulb mesh + glow sprite hamesha rehte hai (wo free hai). Jis tier me lamp
  lights band hai, wahan `hemi` badha kar sadak readable rakhi gayi hai.
- ESM migrate karte waqt **duplicate top-level `const`** poore module ko parse-error kar deta hai
  (ek hi `isTouch` do jagah declare tha) — module fail ho to koi import fetch hi nahi hota,
  isliye console me sirf 404-jaise clues dikhte hai. Pehle syntax check karo.

## Aage ka wishlist (owner ke iraade)
- Kids ke asli chehre 3D characters par (ReadyPlayerMe avatar `.glb` ka wait hai — link mile to soldier/girl replace karo)
- Play Store publish (release keystore + AAB + Play Console; owner ko Play App Signing SHA-256 yaad dilana)
- "Next Part" — Mummy-Papa wali galaxy ki kahani
