# Android APK Export & Mobile Integration Plan

## User Review & Critical Decisions

> [!IMPORTANT]
> The Capacitor Android integration is fully configured, built, and verified with immersive fullscreen mode, hardware acceleration, adaptive launcher icons, dark splash screens, and test suites.

- **Confirmed Decision**: Keep the current Capacitor Android setup, build configuration, and GitHub Actions APK workflow.

---

## 1. Overview & Core Concept

- **What It Does**: Packages The Red Hair Chronicles 3D action RPG into a standalone Android application package (.apk) ready for installation and distribution.
- **Target Audience / Persona**: Mobile gamers and Android users wanting smooth offline-ready performance.
- **Key Value**: Native Android wrapping with fullscreen immersive mode, touch gesture optimization, and automated builds.

---

## 2. User Experience & Visual Design

- **Key User Flows**: Launch app -> immersive fullscreen splash -> title screen -> immersive 3D gameplay with responsive virtual joystick and aimable Haki/Sword skills.
- **Visual Identity & Theme**: Dark obsidian (`#090c12`) startup screen, matching app icon, and edge-to-edge WebGL rendering.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1**: Capacitor 7 + Android WebView.
  - *Chosen Approach*: Wrap Vite production build in Capacitor Android container.
  - *Why*: High-performance WebGL rendering with direct access to native Android lifecycle events and back-button handling.

---

## 4. Technical Architecture & Data Strategy

```
┌──────────────────────────────────────────────┐
│            Android WebView Container         │
│  ┌────────────────────────────────────────┐  │
│  │ MainActivity.java (Immersive + Awake)  │  │
│  └───────────────────┬────────────────────┘  │
│                      ▼                       │
│  ┌────────────────────────────────────────┐  │
│  │   React 19 SPA + Three.js 3D Engine    │  │
│  └───────────────────┬────────────────────┘  │
│                      ▼                       │
│  ┌────────────────────────────────────────┐  │
│  │ LocalStorage Persistence & Game State  │  │
│  └────────────────────────────────────────┘  │
└──────────────────────────────────────────────┘
```
