# 🦸 Sky Heroes 3D — The Search for Mom & Dad

Kids' 3D action-adventure game. Do bhai-behen apne gayab Mummy-Papa ko dhundhne nikalte hai —
city ke clues se powers jagao, jungle ke 5 stars jeeto, aur antariksh me KAAL se aakhri takkar.

| | |
|---|---|
| ▶️ **Play (browser)** | **https://sky-heros.web.app** |
| 📱 **Android APK** | [Releases](https://github.com/Sumit5793/sky-heroes-game/releases) se download karke install karo |
| 🕹️ Controls | WASD/joystick chalo • Space/⬆ jump (pakde raho = udna, X/⬇ = turant utarna) • J 👊 • K/L powers • M 🗺️ map |
| ⚙️ Graphics | Menu me **Low / Medium / High / Ultra** — phone par apne aap Low/Medium chunta hai |

## Is repo me kya hai
- `public/` — poora web game (Three.js, koi build-step nahi; static hosting par chalta hai)
- `android/` — Android app wrapper (TWA — website hi load karta hai, isliye web update = app update)
- `archive-2d/` — purana 2D version (backup)
- `CLAUDE.md` — Claude Code ke liye project ka poora context (kisi bhi machine par folder kholo, Claude ready)

## Windows/Mac par chalana (bina kisi install ke khelne ke liye upar wala link hi kaafi hai)
```bash
git clone https://github.com/Sumit5793/sky-heroes-game.git
cd sky-heroes-game
npx serve public        # ya: python -m http.server 8930 --directory public
# phir browser me http://localhost:3000/3d/ (ya :8930/3d/)
```

## Deploy (sirf project owner)
```bash
firebase login          # owner ka Google account
firebase deploy --only hosting
```

## Credits
- Engine: [three.js](https://threejs.org) **r185** (MIT) — ESM + importmap, GTAO / bloom / SMAA / planar reflections • HDRIs/textures: [Poly Haven](https://polyhaven.com) (CC0)
- Character models: three.js examples (Soldier, Xbot) • Character art: owner ke AI-generated renders
- **Made with ❤️ using Claude**
