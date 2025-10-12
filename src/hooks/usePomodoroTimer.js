import { useEffect, useMemo, useReducer } from 'react'
import useRafInterval from './useRafInterval.js'

const MODES = {
  FOCUS: 'focus',
  SHORT_BREAK: 'shortBreak',
  LONG_BREAK: 'longBreak'
}

export const defaultPreset = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
  longBreakInterval: 4
}

const toSeconds = (value) => {
  const numeric = Math.max(0, Number(value) || 0)
  if (numeric > 180) {
    // Treat large numbers as already in seconds (e.g. when fed the coerced preset)
    return Math.round(numeric)
  }
  return Math.max(1, Math.round(numeric * 60))
}

const coercePreset = (preset) => {
  const base = { ...defaultPreset, ...preset }
  return {
    focus: toSeconds(base.focus),
    shortBreak: toSeconds(base.shortBreak),
    longBreak: toSeconds(base.longBreak),
    longBreakInterval: Math.max(1, Math.round(base.longBreakInterval ?? defaultPreset.longBreakInterval))
  }
}

const createSessionRecord = ({ mode, plannedSeconds, elapsedSeconds, skipped = false }) => ({
  id: globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10),
  mode,
  plannedSeconds,
  elapsedSeconds,
  skipped,
  completedAt: Date.now()
})

export const createInitialState = (preset) => {
  const durations = coercePreset(preset)
  return {
    preset: durations,
    mode: MODES.FOCUS,
    status: 'idle', // idle | running | paused
    secondsRemaining: durations.focus,
    elapsedSeconds: 0,
    focusSessionsCompleted: 0,
    streak: 0,
    lastCompletedSession: null
  }
}

export const ACTIONS = {
  START: 'START',
  PAUSE: 'PAUSE',
  RESET: 'RESET',
  SET_MODE: 'SET_MODE',
  APPLY_PRESET: 'APPLY_PRESET',
  SKIP: 'SKIP',
  TICK: 'TICK'
}

export const reducer = (state, action) => {
  switch (action.type) {
    case ACTIONS.START:
      if (state.status === 'running') return state
      return {
        ...state,
        status: 'running',
        lastCompletedSession: null
      }
    case ACTIONS.PAUSE:
      if (state.status !== 'running') return state
      return {
        ...state,
        status: 'paused'
      }
    case ACTIONS.RESET: {
      return createInitialState(state.preset)
    }
    case ACTIONS.SET_MODE: {
      const mode = action.payload
      const durations = state.preset
      if (!Object.values(MODES).includes(mode)) return state
      return {
        ...state,
        mode,
        status: 'idle',
        secondsRemaining: durations[mode],
        elapsedSeconds: 0
      }
    }
    case ACTIONS.APPLY_PRESET: {
      const nextPreset = coercePreset(action.payload)
      const nextMode = MODES.FOCUS
      return {
        ...createInitialState(nextPreset),
        mode: nextMode,
        secondsRemaining: nextPreset[nextMode],
        preset: nextPreset,
        focusSessionsCompleted: state.focusSessionsCompleted,
        streak: state.streak
      }
    }
    case ACTIONS.SKIP: {
      const durations = state.preset
      const plannedSeconds = durations[state.mode]
      const completedSession = createSessionRecord({
        mode: state.mode,
        plannedSeconds,
        elapsedSeconds: state.elapsedSeconds,
        skipped: true
      })

      const next = determineNextState(state, {
        durations,
        completedSession,
        completedNaturally: false
      })

      return next
    }
    case ACTIONS.TICK: {
      if (state.status !== 'running') return state
      if (state.secondsRemaining <= 1) {
        const durations = state.preset
        const plannedSeconds = durations[state.mode]
        const completedSession = createSessionRecord({
          mode: state.mode,
          plannedSeconds,
          elapsedSeconds: state.elapsedSeconds + 1,
          skipped: false
        })

        const next = determineNextState(state, {
          durations,
          completedSession,
          completedNaturally: true
        })

        return next
      }

      return {
        ...state,
        secondsRemaining: state.secondsRemaining - 1,
        elapsedSeconds: state.elapsedSeconds + 1
      }
    }
    default:
      return state
  }
}

function determineNextState(state, { durations, completedSession, completedNaturally }) {
  const wasFocus = state.mode === MODES.FOCUS
  const updatedFocusCount = wasFocus && !completedSession.skipped
    ? state.focusSessionsCompleted + 1
    : state.focusSessionsCompleted

  let nextMode = state.mode
  if (state.mode === MODES.FOCUS) {
    if (completedNaturally && updatedFocusCount % state.preset.longBreakInterval === 0) {
      nextMode = MODES.LONG_BREAK
    } else {
      nextMode = MODES.SHORT_BREAK
    }
  } else {
    nextMode = MODES.FOCUS
  }

  return {
    ...state,
    mode: nextMode,
    status: 'idle',
    secondsRemaining: durations[nextMode],
    elapsedSeconds: 0,
    focusSessionsCompleted: updatedFocusCount,
    streak: wasFocus && !completedSession.skipped ? state.streak + 1 : state.streak,
    lastCompletedSession: completedSession
  }
}

export default function usePomodoroTimer({ preset = defaultPreset, autoStartBreaks = false } = {}) {
  const [state, dispatch] = useReducer(reducer, preset, createInitialState)

  useRafInterval(() => dispatch({ type: ACTIONS.TICK }), state.status === 'running', 1000)

  useEffect(() => {
    if (autoStartBreaks && state.status === 'idle' && state.mode !== MODES.FOCUS && state.elapsedSeconds === 0) {
      dispatch({ type: ACTIONS.START })
    }
  }, [autoStartBreaks, state.status, state.mode, state.elapsedSeconds])

  const formattedTime = useMemo(() => {
    const minutes = Math.floor(state.secondsRemaining / 60)
    const seconds = state.secondsRemaining % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }, [state.secondsRemaining])

  const controls = useMemo(
    () => ({
      start: () => dispatch({ type: ACTIONS.START }),
      pause: () => dispatch({ type: ACTIONS.PAUSE }),
      reset: () => dispatch({ type: ACTIONS.RESET }),
      skip: () => dispatch({ type: ACTIONS.SKIP }),
      applyPreset: (payload) => dispatch({ type: ACTIONS.APPLY_PRESET, payload }),
      setMode: (mode) => dispatch({ type: ACTIONS.SET_MODE, payload: mode })
    }),
    []
  )

  return {
    ...state,
    formattedTime,
    controls
  }
}

export { MODES }
