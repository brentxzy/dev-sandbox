# AGENTS.md

Strict architectural rules for this project. Every change, tool, and dependency must adhere to these constraints without exception.

## 1. Zero Network / 100% Client-Side

- **No outbound network requests**: Never add `fetch()`, `XMLHttpRequest`, `axios`, `WebSocket`, `EventSource`, `navigator.sendBeacon()`, or any other network API.
- **No external assets or telemetry**: Never add third-party analytics, crash reporters, external fonts, or external CDNs (CSS, JS, icons, or images). All assets must be bundled locally.
- **Local-only processing**: Every transformation, calculation, encoding, hashing, and formatting operation must execute 100% locally in the browser.

## 2. Tech Stack

- **Build & PWA**: Vite + `vite-plugin-pwa`
- **Framework & Language**: React + TypeScript (strict mode)
- **Styling**: Tailwind CSS
- **Icons**: `lucide-react`

Do not introduce alternative UI frameworks, CSS-in-JS libraries, or state/network packages that conflict with this stack or violate the Zero Network rule.

## 3. Heavy Computation (Web Workers)

- **Keep the main thread responsive**: Any parsing, formatting, regex evaluation, compression, crypto, or data-transformation work that could block the UI thread on large inputs must run inside a dedicated Web Worker (`*.worker.ts`).
- **Graceful cancellation & feedback**: Long-running worker tasks should support cancellation or termination on stale input and report errors cleanly to the UI.

## 4. UI/UX Standards

- **Aesthetic**: Dark-mode-first developer aesthetic with high information density, crisp monospace data views, and minimal visual clutter.
- **Keyboard-first navigation**: Every core action and tool must be keyboard-accessible, anchored by a global `Cmd/Ctrl+K` command palette for rapid tool switching and actions.
- **Trust & status indicators**: Display explicit, persistent **"Offline Ready"** (service worker / PWA status) and **"Zero Network"** status indicators in the UI.

## 5. Code Quality & Modular Structure

- **Self-contained tools**: Organize developer utilities under `src/tools/<tool-name>/`. Each tool folder must be self-contained and include:
  - Its React UI component(s)
  - Its Web Worker (`*.worker.ts`), if heavy computation is needed
  - Its unit tests (`*.test.ts` / `*.test.tsx`)
- **Shared primitives**: Keep shared shell UI (layout, command palette, status bar) and generic utilities cleanly separated from individual tool implementations so tools remain independent and easy to add or remove.
