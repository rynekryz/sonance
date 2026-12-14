<div align="center">
<img src="public/favicon.svg" width="160" height="160" style="display: block; margin: 0 auto"/>
<h1>Sonance</h1>
<p>A little web app for testing your speakers, headphones, and microphone.</p>
<p>Tones, sweeps, channel and phase checks, and a mic recorder, all running in your browser with the Web Audio API.</p>
</div>
<p align="center">
  <a href="https://github.com/rynekryz/sonance/stargazers"><img src="assets/badges/stars.svg" alt="GitHub stars" height="30"/></a>
  <img src="assets/badges/astro.svg" alt="Astro"/>
  <img src="assets/badges/javascript.svg" alt="TypeScript"/>
  <img src="assets/badges/css.svg" alt="CSS"/>
</p>

<p align="center">
  <a href="https://github.com/rynekryz/sonance"><img src="assets/badges/getgithub.svg" alt="Get it on GitHub" height="56"/></a>
</p>

Live at https://rynekryz.github.io/sonance.

---

## Screenshots

<div align="center">
<img src="Screenshots/light.png" width="49%" />
<img src="Screenshots/dark.png" width="49%" />
</div>

---

## Features

- Tone generator from 20 Hz to 20 kHz, logarithmic so the low end gets room to breathe
- Sine, square, saw, and triangle waveforms
- Quick presets for the usual test notes
- Channel test for left, right, or both
- Bass response tones for subwoofer checks
- Frequency sweep with your own start, end, and duration
- Stereo imaging with pan sweeps and alternating channels
- Phase check, in phase or out of phase
- Microphone level meter, plus recording and playback
- One shared volume, so you do not have to set it twice
- Monochrome Material 3 look with a light and dark toggle
- Runs entirely in your browser, nothing to install and nothing tracked
- Works on desktop and mobile
- etc.

---

## Technical Stack

- **Framework:** Astro
- **UI:** BeerCSS with Material Design 3
- **Audio:** Web Audio API and MediaRecorder
- **Language:** TypeScript
- **Build:** npm
- **Deploy:** GitHub Actions to GitHub Pages

---

## Development

You'll need Node.js 22 or newer.

```sh
npm install
npm run dev      # http://localhost:4321/
npm run build    # static site in ./dist
npm run preview  # serve ./dist locally
```

## Deploying

Push to `main`, then set **Settings → Pages → Source** to **GitHub Actions**. Every push builds and publishes through `.github/workflows/deploy.yml`, and the base path comes from the repo name.

---

## Project Structure

```
sonance/
├── src/
│   ├── components/
│   ├── data/
│   ├── layouts/
│   ├── pages/
│   ├── scripts/
│   └── styles/
├── public/
├── assets/badges/
└── Screenshots/
```

---

## License

Licensed under MIT. See [LICENSE](LICENSE).

<div align="center">
<strong>Made with ♥︎ by Ryne</strong>
</div>
<div align="center">
  <a href="https://discord.gg/YKhWXXhKmC"><img src="assets/badges/discord.svg" alt="Discord"/></a>
  <a href="https://tiktok.com/@rynekryz"><img src="assets/badges/tiktok.svg" alt="TikTok"/></a>
</div>
