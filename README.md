# PeibanPet · 陪办小宠

**An offline Windows desktop companion that combines task reminders, Pomodoro focus sessions, and a cute real-time 3D pet.**

**陪办小宠**是一款轻量的 Windows 桌面效率与陪伴应用：用待办清单管理任务，用番茄钟保持专注，再用一只会呼吸、眨眼和回应互动的 3D 团子猫，让学习与工作多一点温柔的反馈。

[中文说明](README.zh-CN.md) · [Architecture](docs/ARCHITECTURE.md) · [FAQ](docs/FAQ.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE)

> **Platform:** Windows 10/11 x64 · **Runtime:** Electron 28 · **Rendering:** Three.js + local GLB · **Network required:** No · **Account required:** No

![PeibanPet 3D pet](src/renderer/assets/models/peiban-cat-preview.png)

## Download (Windows installer)

Grab the ready-to-run installer — no Node.js or build step needed:

**[⬇️ Download PeibanPet-Setup-1.2.0.exe (73 MB)](https://github.com/WJJ104/PeibanPet/releases/download/v1.2.0/PeibanPet-Setup-1.2.0.exe)** · [All releases](https://github.com/WJJ104/PeibanPet/releases)

> The installer is unsigned. Windows SmartScreen may show a warning on first run — choose **More info → Run anyway**. Needs Windows 10/11 x64. Runs fully offline; no account required.

## What is PeibanPet?

PeibanPet is a **desktop task manager, focus timer, and virtual pet in one small application**. It is designed for students and remote workers who want a calm productivity tool rather than another noisy dashboard.

The pet is not a static illustration. A local 3D model is rendered in real time in the main window, floating desktop pet, widget, and focus-completion celebration. If WebGL is unavailable, the app automatically falls back to an SVG pet while keeping task and focus features available.

**Keywords:** desktop pet, virtual pet for Windows, 3D desktop pet, Pomodoro timer, task reminder app, offline productivity app, study companion, focus timer, 桌面宠物, 桌面萌宠, 番茄钟, 任务提醒, 离线效率工具.

## Quick start

### Run from source

Requirements: Windows 10/11, Node.js 18 or later, and npm 9 or later.

```bash
git clone https://github.com/WJJ104/PeibanPet.git
cd PeibanPet
npm install
npm start
```

The first launch creates a sample task. The floating pet appears near the bottom-right of the screen and the desktop widget appears near the top-right.

### Build a Windows installer

```bash
npm run build:win
```

The NSIS installer is written to:

```text
dist/PeibanPet-Setup-1.2.0.exe
```

The installer supports a custom installation directory, a desktop shortcut, and a Start Menu shortcut. A portable build is also supported:

```bash
npx electron-builder --win portable
```

The current package is unsigned. Windows SmartScreen may show an unknown-publisher warning until a code-signing certificate is configured.

## What can you do with PeibanPet?

### 1. Manage tasks without leaving the desktop

- Create, edit, delete, and complete tasks.
- Add due dates, high/medium/low priorities, tags, and notes.
- Choose one-time, daily, weekday, weekly, or monthly reminders.
- Receive system notifications, in-app bubbles, and sound reminders.
- Switch between Today, Completed, and All tasks.
- Filter by priority, due today, or overdue.

### 2. Stay focused with a Pomodoro timer

- Customizable focus and break durations.
- Start, pause, resume, finish, and reset controls.
- Today and lifetime focus statistics.
- A 3D pet celebration with confetti when a valid session finishes.
- Anti-farming rules: interrupted or reset sessions earn no points; full rewards are capped at 12 sessions per day, followed by reduced consolation rewards.

### 3. Take care of a real-time 3D pet

The cream-orange chibi cat has a large head, tiny paws, blush cheeks, glossy eyes, and soft clay-like materials.

- Idle breathing, blinking, tail movement, and pointer-following motion.
- Six contextual interactions: pet, feed, give water, play, bathe, and walk.
- Hunger, mood, cleanliness, and energy change with elapsed time.
- Proactive messages when a stat becomes low.
- Points, coins, growth, levels, and affection.
- A cosmetics shop with hats, collars, toys, glasses, and flowers mapped to 3D attachment points.

| Interaction | Visual feedback |
| --- | --- |
| Pet | Floating hearts and stars |
| Feed | Food bowl, kibble, and crumbs |
| Give water | Falling droplets and a drinking animation |
| Play | Playful hops and a rolling yarn ball |
| Bathe | Rising bubbles and a small duck |
| Walk | Bouncing steps and falling leaves |

### 4. Keep useful information on the desktop

- Transparent, borderless floating pet window.
- Draggable, resizable, adjustable opacity, and collapsible windows.
- Desktop widget with pending-task count, next task, countdown, pet status, today's points, and focus progress.
- System tray controls for the main window, pet, widget, focus mode, autostart, notifications, sound, and exit.
- Optional Windows autostart.
- Closing a window keeps the app running in the tray.

## Why is PeibanPet different?

| Need | PeibanPet approach |
| --- | --- |
| Task reminders | Local scheduling with one-time and recurring tasks |
| Focus tracking | Pomodoro sessions with explicit anti-farming rules |
| Desktop companionship | Real-time local 3D model with contextual animations |
| Privacy | All user data remains in `%APPDATA%` |
| Offline use | Model, Three.js, loader, sounds, and UI assets are bundled locally |
| Low distraction | Collapsible pet and widget, tray controls, reduced-motion support |
| Compatibility | Automatic SVG fallback when WebGL is unavailable |

## How does PeibanPet work?

PeibanPet uses Electron with native HTML, CSS, and JavaScript. It does not require React, Vue, a remote API, an account system, or a database server.

- **Main process:** task scheduling, focus engine, pet state, rewards, shop logic, tray, windows, and JSON persistence.
- **Preload bridge:** a narrow IPC API between the main process and renderer.
- **Renderer:** three desktop surfaces sharing one pet component.
- **3D layer:** local Three.js and GLTFLoader load an optimized, embedded GLB model.
- **Storage:** a single local JSON file under `%APPDATA%\peiban-pet\`.

See [Architecture](docs/ARCHITECTURE.md) for the module map and data flow.

## Frequently asked questions

### Is PeibanPet free and offline?

Yes. The source code is available under the MIT License. The app does not require network access after installation and does not require an account.

### Where are my tasks and pet data stored?

Data is stored locally at:

```text
%APPDATA%\peiban-pet\peiban-pet.json
```

Uninstalling preserves this folder by default. You can reset all data from the app settings.

### Does PeibanPet work on macOS or Linux?

The current build targets Windows 10/11 x64. The renderer is cross-platform, but tray, transparent-window, notification, and packaging behavior would need platform-specific work for macOS and Linux.

### Does the 3D pet require a powerful GPU?

No discrete GPU is required. The model is optimized to roughly 349 KB and uses lightweight geometry. WebGL-capable integrated graphics are sufficient on most Windows 10/11 devices. An SVG fallback is available.

### Can I use PeibanPet for studying?

Yes. Task reminders, Pomodoro focus sessions, daily statistics, and the pet reward loop are designed for study routines. The app does not block other applications or monitor your computer use.

### What happens if I close the window?

The app stays in the system tray. Use the tray menu to reopen a window or exit completely. Reminders and timers only run while the app process is active.

## Testing

```bash
npm test
```

Tests cover task CRUD, recurring tasks, reminder scheduling, pet interactions and cooldowns, shop purchases, valid focus rewards, anti-farming rules, stat decay, local persistence, and GLB parsing.

## Project structure

```text
peiban-pet/
├── main.js                     # Electron entry point
├── preload.js                  # Safe IPC bridge
├── package.json                # Dependencies, scripts, builder configuration
├── build/icon.png              # Application icon
├── src/main/                   # Business engine, storage, windows, tray, IPC
├── src/renderer/               # Main UI, floating pet, widget, 3D renderer
├── tests/                      # Business-engine and 3D-model tests
├── docs/                       # Architecture, FAQ, discovery notes
└── README.zh-CN.md             # Chinese guide
```

## Roadmap

The current release focuses on a complete single-pet productivity loop. Optional future work includes multiple pets, mini-games, achievement badges, opt-in cloud sync, import/export tools, and scene skins. These features are not implemented in the current version.

## Known limitations

- Reminders and timers require the app to be running.
- An active Pomodoro session is not restored after an application restart.
- Recurring tasks advance to the next period when completed and retain completion history.
- Pet stats decay with real elapsed time, so a pet may need extra care after a long absence.

## License and credits

PeibanPet is released under the [MIT License](LICENSE). It uses [Electron](https://www.electronjs.org/) and [three.js](https://threejs.org/). The 3D pet model was generated for this project and optimized for real-time desktop use.
