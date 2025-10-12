import { useEffect, useMemo, useRef, useState } from 'react'
import useLocalStorage from './hooks/useLocalStorage'
import usePomodoroTimer, { MODES } from './hooks/usePomodoroTimer'

const HISTORY_KEY = 'focus-timer.history'
const SETTINGS_KEY = 'focus-timer.settings'

const PRESET_LIBRARY = [
  {
    id: 'classic',
    name: 'Classic 25/5',
    description: 'Default Pomodoro cycle for steady focus.',
    values: { focus: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 }
  },
  {
    id: 'power',
    name: 'Power 45/15',
    description: 'Longer deep work sessions with generous breaks.',
    values: { focus: 45, shortBreak: 10, longBreak: 20, longBreakInterval: 3 }
  },
  {
    id: 'quick',
    name: 'Quick 15/3',
    description: 'Short sprints for rapid iteration and stand-ups.',
    values: { focus: 15, shortBreak: 3, longBreak: 10, longBreakInterval: 4 }
  }
]

const MODE_META = {
  [MODES.FOCUS]: { label: 'Focus', accent: 'bg-focus/10 text-focus', announcement: 'Focus complete' },
  [MODES.SHORT_BREAK]: {
    label: 'Short break',
    accent: 'bg-break/10 text-break',
    announcement: 'Short break complete'
  },
  [MODES.LONG_BREAK]: {
    label: 'Long break',
    accent: 'bg-amber-500/10 text-amber-300',
    announcement: 'Long break complete'
  }
}

const secondsToMinutes = (seconds) => Math.round(seconds / 60)

const formatDuration = (seconds) => {
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

const formatDateTime = (timestamp) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(timestamp))

const clampMinutes = (value) => Math.min(120, Math.max(1, Number(value) || 0))

function App() {
  const [settings, setSettings] = useLocalStorage(SETTINGS_KEY, {
    activePresetId: PRESET_LIBRARY[0].id,
    custom: { focus: 30, shortBreak: 5, longBreak: 20, longBreakInterval: 4 },
    autoStartBreaks: false
  })
  const [history, setHistory] = useLocalStorage(HISTORY_KEY, [])
  const [announcement, setAnnouncement] = useState('')

  const presetFromLibrary =
    PRESET_LIBRARY.find((preset) => preset.id === settings.activePresetId)?.values ??
    PRESET_LIBRARY[0].values

  const activePreset =
    settings.activePresetId === 'custom' ? settings.custom : presetFromLibrary

  const timer = usePomodoroTimer({
    preset: activePreset,
    autoStartBreaks: Boolean(settings.autoStartBreaks)
  })

  const durations = timer.preset
  const totalSeconds = durations?.[timer.mode] ?? 1
  const progressFraction = Math.min(
    1,
    Math.max(0, 1 - timer.secondsRemaining / totalSeconds)
  )

  const sessionStreak = timer.streak
  const focusSessionsCompleted = timer.focusSessionsCompleted

  useEffect(() => {
    if (!timer.lastCompletedSession) return
    setHistory((prev) => {
      const next = [
        {
          ...timer.lastCompletedSession,
          completedAt: formatDateTime(timer.lastCompletedSession.completedAt)
        },
        ...prev
      ]
      return next.slice(0, 20)
    })

    const meta = MODE_META[timer.lastCompletedSession.mode] ?? MODE_META[MODES.FOCUS]
    setAnnouncement(`${meta.announcement}. Great job!`)
  }, [timer.lastCompletedSession, setHistory])

  const handlePresetChange = (event) => {
    const nextPresetId = event.target.value
    setSettings((prev) => ({
      ...prev,
      activePresetId: nextPresetId
    }))
  }

  const handleCustomChange = (field, value) => {
    const clamped = clampMinutes(value)
    const nextCustom = {
      ...settings.custom,
      [field]: clamped
    }

    setSettings((prev) => ({
      ...prev,
      custom: nextCustom
    }))

    // Preset effect will react to custom changes automatically.
  }

  const toggleAutoStartBreaks = () => {
    setSettings((prev) => ({
      ...prev,
      autoStartBreaks: !prev.autoStartBreaks
    }))
  }

  const sessionModes = useMemo(
    () => [
      {
        key: MODES.FOCUS,
        title: 'Focus',
        duration: secondsToMinutes(durations.focus),
        description: 'Deep work sprint'
      },
      {
        key: MODES.SHORT_BREAK,
        title: 'Short Break',
        duration: secondsToMinutes(durations.shortBreak),
        description: 'Quick reset between sprints'
      },
      {
        key: MODES.LONG_BREAK,
        title: 'Long Break',
        duration: secondsToMinutes(durations.longBreak),
        description: `Take a longer pause every ${settings?.custom?.longBreakInterval ?? 4} focus sessions`
      }
    ],
    [durations, settings?.custom?.longBreakInterval]
  )

  const presetSignatureRef = useRef(null)

  useEffect(() => {
    const targetPreset =
      settings.activePresetId === 'custom'
        ? settings.custom
        : PRESET_LIBRARY.find((preset) => preset.id === settings.activePresetId)?.values ??
          PRESET_LIBRARY[0].values

    const signature =
      settings.activePresetId === 'custom'
        ? `custom:${JSON.stringify(settings.custom)}`
        : settings.activePresetId

    if (presetSignatureRef.current === signature) return

    timer.controls.applyPreset(targetPreset)
    presetSignatureRef.current = signature
  }, [settings.activePresetId, settings.custom, timer.controls])

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-12 px-6 py-16">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex max-w-fit items-center gap-2 rounded-full bg-focus/10 px-4 py-1 text-sm font-medium text-focus ring-1 ring-focus/40">
            Focus Timer
          </span>
          <span className="text-xs uppercase tracking-wide text-slate-400">
            {focusSessionsCompleted} focus sessions logged
          </span>
        </div>
        <h1 className="text-4xl font-semibold text-white sm:text-5xl">
          Timebox deep work with accessible Pomodoro cycles.
        </h1>
        <p className="text-lg text-slate-300 sm:max-w-3xl">
          Pick a preset, start the clock, and stay accountable with streak tracking, session history,
          and gentle alerts that keep momentum flowing.
        </p>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.3fr,0.9fr]">
        <article className="flex flex-col gap-8 rounded-3xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl backdrop-blur">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3">
              <span
                className={`max-w-fit rounded-full px-4 py-1 text-xs font-medium uppercase tracking-wide ${
                  MODE_META[timer.mode]?.accent ?? MODE_META[MODES.FOCUS].accent
                }`}
              >
                {MODE_META[timer.mode]?.label ?? 'Focus'}
              </span>
              <p className="text-6xl font-semibold text-white sm:text-7xl">{timer.formattedTime}</p>
              <div className="flex gap-4 text-sm text-slate-400">
                <span>
                  Cycle streak:{' '}
                  <span className="font-medium text-slate-200">{sessionStreak}</span>
                </span>
                <span>
                  Focus completed:{' '}
                  <span className="font-medium text-slate-200">{focusSessionsCompleted}</span>
                </span>
              </div>
            </div>

            <div className="relative h-36 w-36">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  stroke="rgba(148,163,184,0.2)"
                  strokeWidth="10"
                  fill="transparent"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  stroke="url(#timerGradient)"
                  strokeWidth="10"
                  strokeDasharray={`${Math.max(progressFraction, 0) * 339} 339`}
                  strokeLinecap="round"
                  fill="transparent"
                />
                <defs>
                  <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#f472b6" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-center text-xs text-slate-400">
                {Math.round(progressFraction * 100)}% complete
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {timer.status !== 'running' ? (
              <button
                type="button"
                onClick={timer.controls.start}
                className="rounded-full bg-focus px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
              >
                {timer.status === 'paused' ? 'Resume' : 'Start focus'}
              </button>
            ) : (
              <button
                type="button"
                onClick={timer.controls.pause}
                className="rounded-full border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                Pause
              </button>
            )}
            <button
              type="button"
              onClick={timer.controls.reset}
              className="rounded-full border border-slate-800 px-5 py-2 text-sm text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={timer.controls.skip}
              className="rounded-full border border-transparent px-5 py-2 text-sm text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              Skip
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {sessionModes.map((mode) => (
              <button
                key={mode.key}
                type="button"
                onClick={() => timer.controls.setMode(mode.key)}
                className={`rounded-2xl border px-4 py-4 text-left transition ${
                  timer.mode === mode.key
                    ? 'border-focus/60 bg-focus/10 text-slate-100'
                    : 'border-slate-800 bg-slate-950/40 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <p className="text-sm font-semibold">{mode.title}</p>
                <p className="text-xl font-semibold text-white">{mode.duration}m</p>
                <p className="mt-2 text-xs text-slate-400">{mode.description}</p>
              </button>
            ))}
          </div>
        </article>

        <aside className="flex flex-col gap-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Presets</h2>
            <label className="flex items-center gap-2 text-xs text-slate-400">
              <input
                type="checkbox"
                checked={Boolean(settings.autoStartBreaks)}
                onChange={toggleAutoStartBreaks}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-focus focus:ring-0"
              />
              Auto-start breaks
            </label>
          </div>

          <select
            value={settings.activePresetId}
            onChange={handlePresetChange}
            className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 outline-none ring-focus/30 transition focus:border-focus/60 focus:ring"
          >
            {PRESET_LIBRARY.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
            <option value="custom">Custom</option>
          </select>

          <div className="grid gap-3 text-xs text-slate-300">
            {(settings.activePresetId === 'custom' ? sessionModes : PRESET_LIBRARY).map((preset) => {
              if (settings.activePresetId !== 'custom') {
                return (
                  <div key={preset.id} className="rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-3">
                    <p className="text-sm font-semibold text-white">{preset.name}</p>
                    <p className="mt-1 text-xs text-slate-400">{preset.description}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      Focus {preset.values.focus}m · Break {preset.values.shortBreak}m · Long{' '}
                      {preset.values.longBreak}m every {preset.values.longBreakInterval} cycles
                    </p>
                  </div>
                )
              }
              return null
            })}

            {settings.activePresetId === 'custom' && (
              <div className="grid gap-3 rounded-2xl border border-focus/30 bg-focus/10 px-4 py-4">
                <p className="text-sm font-semibold text-white">Custom timing</p>
                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span>Focus minutes</span>
                    <input
                      type="number"
                      min="1"
                      max="120"
                      value={settings.custom.focus}
                      onChange={(event) => handleCustomChange('focus', event.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none ring-focus/30 transition focus:border-focus/60 focus:ring"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Short break</span>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={settings.custom.shortBreak}
                      onChange={(event) => handleCustomChange('shortBreak', event.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none ring-focus/30 transition focus:border-focus/60 focus:ring"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Long break</span>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={settings.custom.longBreak}
                      onChange={(event) => handleCustomChange('longBreak', event.target.value)}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none ring-focus/30 transition focus:border-focus/60 focus:ring"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Long break every</span>
                    <input
                      type="number"
                      min="1"
                      max="8"
                      value={settings.custom.longBreakInterval}
                      onChange={(event) =>
                        handleCustomChange('longBreakInterval', event.target.value)
                      }
                      className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none ring-focus/30 transition focus:border-focus/60 focus:ring"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-4 text-xs text-slate-400">
            Tips: Keep break reminders accessible with keyboard shortcuts (space to pause, enter to
            start). Consider pairing with ambient playlists for focus sessions.
          </div>
        </aside>
      </section>

      <section className="grid gap-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl backdrop-blur">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Session history</h2>
            <p className="text-xs text-slate-400">
              Tracks the last 20 focus and break sessions. Reset clears the active timer but keeps
              history.
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="rounded-full border border-slate-700 px-4 py-2 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Clear history
            </button>
          )}
        </header>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 px-6 py-10 text-center text-slate-400">
            Complete a session to see it appear here with completion timestamps and duration.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-4 text-sm text-slate-200"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      MODE_META[item.mode]?.accent ?? MODE_META[MODES.FOCUS].accent
                    }`}
                  >
                    {MODE_META[item.mode]?.label ?? 'Focus'}
                  </span>
                  <span className="text-xs text-slate-400">{item.completedAt}</span>
                </div>
                <p className="mt-3 text-base font-semibold text-white">
                  {formatDuration(item.elapsedSeconds)} / {formatDuration(item.plannedSeconds)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {item.skipped ? 'Skipped early' : 'Completed'}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </main>
  )
}

export default App
