# Focus Timer

A Pomodoro-style productivity timer to experiment with React state management and accessibility.

## Snapshot
- Stack: React + Vite + Tailwind CSS
- Purpose: explore timers, custom hooks, and sound cues
- Status: Timer engine, presets, history, and accessibility scaffolding ready

## Development

```bash
npm install
npm run dev
npm run test
```

Shared ESLint and Prettier rules live at the repo root. Run `npm run lint` before committing to keep formatting aligned.

## Features
- Pomodoro timer with requestAnimationFrame ticks to stay accurate even when the tab throttles.
- Preset selector plus custom minute inputs, with optional auto-start for breaks.
- Session streak tracking, completion history, and skip/reset controls.
- Screen-reader friendly announcements and keyboard-first guidance for inclusive UX.

## Environment
- History and settings persist in `localStorage`; clear history from the UI if you want a fresh start.
- To add sound cues, wire a Web Audio context inside `usePomodoroTimer`’s completion handler.

## TODO
- [ ] Wire optional audio/haptic cues for session transitions
- [ ] Package for deployment with PWA support
- [x] Add unit tests around the timer reducer logic

## Notes
Collect UX ideas, audio assets, or hook patterns here before implementation.
