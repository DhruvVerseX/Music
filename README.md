# 🎵 Next.js Music Tile Player

A modern, responsive **Next.js 14** web app where you can load music from your local device into interactive **tiles**.  
Play, pause, balance, and equalize audio per tile — all with **Dark Mode** support, keyboard shortcuts, and smooth animations.

---

## ✨ Features

- 🎛 **Interactive Music Tiles** – Load audio via drag-and-drop or file picker.
- 📊 **Audio Controls Per Tile** – Play/pause, seek, volume, mute, stereo balance (panning).
- 🎚 **Master Mixer** – Global volume, 3-band EQ (bass/mid/treble), visual audio level meter.
- 🌓 **Dark/Light Mode Toggle** – Default dark, persisted via `localStorage`.
- ⌨ **Keyboard Shortcuts**  
  - `Space` → Play/Pause focused tile  
  - `↑ / ↓` → Volume +/– 5%  
  - `← / →` → Seek ±5s  
  - `M` → Mute  
  - `S` → Solo (mute all others)  
  - `D` → Toggle Dark Mode
- 📱 **Responsive Design** – 2 columns on mobile, 4+ on desktop.
- ♿ **Accessible** – ARIA labels, focus rings.
- ⚡ **Performance Optimized** – Powered by **Web Audio API**.
- 💾 **State Persistence** – Saves layout and last-used settings in `localStorage`.

---

## 🛠 Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Audio Processing**: Web Audio API
- **State Persistence**: `localStorage`

---

## 📂 Project Structure

