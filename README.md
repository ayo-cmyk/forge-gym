# Forge

A personal gym tracker that installs on an iPhone home screen (a progressive web app). Black and platinum, red indexing, 3D icons.

- **Library**: about 90 exercises tagged by muscle, equipment and movement pattern, plus your own custom exercises.
- **Logging**: sets, reps and weight, a rest timer, and your previous numbers next to each set.
- **Progress**: estimated 1RM curves, weekly volume, sets per muscle, and personal records.
- **Build**: give it your time and goal (strength, muscle, endurance or fat loss) and it builds a session from your own history. It rotates muscle groups by recovery and suggests weights with double progression.

All data stays on the phone in IndexedDB. Use **You → Export** to back it up.

## Install on iPhone

1. Open https://ayo-cmyk.github.io/forge-gym/ in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Launch it from the icon. It runs full-screen and works offline.

## Develop

```sh
npm install
npm run dev        # local dev server
npm run build      # type-check + production build to dist/
npm run icons      # re-render the 3D icon set (needs Playwright + Chromium)
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.
