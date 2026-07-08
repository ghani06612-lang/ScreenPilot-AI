# ScreenPilot AI

**ScreenPilot AI** is a professional AI screen assistant for **Windows** and **Android**. It uses the [Mesh API](https://meshapi.ai) for vision and chat, provides a draggable floating bubble, continuous screen analysis with automatic voice guidance, and never accesses your screen without explicit permission.

## Features

- **ScreenPilot AI branding** with modern floating circular assistant logo
- **Windows (Electron)** — shared-screen analysis after user grants permission
- **Android (Capacitor)** — MediaProjection screen sharing with overlay bubble
- **Floating bubble** — Messenger-style chat head, draggable, always on top
- **Live monitoring** — continuous AI analysis with automatic spoken guidance
- **Voice conversation** — speech-to-text input and natural text-to-speech output
- **Always-on-top floating panel** — compact assistant window
- **Premium dark UI** with settings panel
- **Conversation memory** — persists across sessions
- **Production-ready structure** — Electron Builder for Windows, Gradle for Android

## Quick Start (Windows)

```bash
npm install
copy .env.example .env
# Set MESH_API_KEY in .env
npm start
```

### First run

1. Click **Grant Screen Permission** — you must approve before any capture
2. Click **Start Live Monitoring** — confirm the dialog; AI analyzes and speaks automatically
3. Use the **floating bubble** (bottom-right) to open the panel or toggle monitoring
4. Adjust settings: voice, bubble size, language, monitoring

## Quick Start (Android)

Requirements: Android Studio, JDK 17+, Android SDK 34+

```bash
npm install
npx cap sync android
npx cap open android
```

In Android Studio, build and run on a device. The app will:

1. Ask for **MediaProjection** permission before screen sharing
2. Ask for **overlay permission** before showing the floating bubble
3. Continuously analyze shared frames when monitoring is enabled

Set your Mesh API key in the app settings or configure via build-time env injection.

## Settings

| Setting | Description |
|---------|-------------|
| Screen monitoring | Enable continuous AI analysis |
| Voice output | Automatic TTS for guidance |
| Voice input | Hold mic to speak |
| Floating bubble | Show/hide chat-head bubble |
| Bubble size | Small / Medium / Large |
| Language | STT/TTS and AI response language |

## Permission model

ScreenPilot AI **never** captures your screen without consent:

- **Windows**: In-app permission modal + OS screen-recording prompt
- **Android**: MediaProjection system dialog before capture
- **Revoke anytime** from the Screen Sharing panel

## Project structure

```
screenpilot-ai/
├── index.js                 # Electron entry
├── package.json
├── capacitor.config.json    # Android Capacitor config
├── assets/                  # Logo & app icon
├── www/                     # Android web UI
├── android/                 # Native Android (MediaProjection + bubble)
└── src/
    ├── shared/              # Constants & prompts
    ├── services/            # Mesh, screen, analysis, settings, memory
    ├── main/                # Electron main, bubble, panel windows
    └── renderer/            # Premium dark UI
```

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `MESH_API_KEY` | — | Mesh API key (required) |
| `MESH_API_BASE_URL` | `https://api.meshapi.ai` | API base URL |
| `MESH_MODEL` | `openai/gpt-4o-mini` | Vision-capable model |
| `SCREEN_WATCH_INTERVAL_MS` | `8000` | Frame capture interval |
| `MAX_MEMORY_MESSAGES` | `100` | Conversation memory limit |

## Build for production

```bash
# Windows installer
npm run build:win

# Android APK (after sync)
npm run android:build
```

## License

MIT
