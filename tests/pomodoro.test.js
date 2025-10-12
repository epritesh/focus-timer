import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ACTIONS,
  MODES,
  reducer,
  createInitialState,
  defaultPreset
} from '../src/hooks/usePomodoroTimer.js'

const runTicks = (state, count) => {
  let next = state
  for (let index = 0; index < count; index += 1) {
    next = reducer(next, { type: ACTIONS.TICK })
  }
  return next
}

test('initial state defaults to focus mode with 25 minute timer', () => {
  const state = createInitialState(defaultPreset)
  assert.equal(state.mode, MODES.FOCUS)
  assert.equal(state.secondsRemaining, 25 * 60)
  assert.equal(state.status, 'idle')
})

test('start, tick, pause flow updates status and remaining seconds', () => {
  const initial = createInitialState(defaultPreset)
  let state = reducer(initial, { type: ACTIONS.START })
  assert.equal(state.status, 'running')

  state = reducer(state, { type: ACTIONS.TICK })
  assert.equal(state.secondsRemaining, 25 * 60 - 1)
  assert.equal(state.elapsedSeconds, 1)

  state = reducer(state, { type: ACTIONS.PAUSE })
  assert.equal(state.status, 'paused')
})

test('reset returns to focus mode without leftover streak', () => {
  const initial = createInitialState(defaultPreset)
  let state = reducer(initial, { type: ACTIONS.START })
  state = reducer(state, { type: ACTIONS.TICK })
  state = reducer(state, { type: ACTIONS.RESET })
  assert.equal(state.mode, MODES.FOCUS)
  assert.equal(state.status, 'idle')
  assert.equal(state.secondsRemaining, 25 * 60)
  assert.equal(state.streak, 0)
})

test('completing a focus session advances to short break', () => {
  const preset = { focus: 1, shortBreak: 1, longBreak: 5, longBreakInterval: 4 }
  let state = createInitialState(preset)
  state = reducer(state, { type: ACTIONS.START })
  state = runTicks(state, 60)

  assert.equal(state.mode, MODES.SHORT_BREAK)
  assert.equal(state.status, 'idle')
  assert.equal(state.focusSessionsCompleted, 1)
  assert.equal(state.lastCompletedSession.mode, MODES.FOCUS)
})

test('long break is scheduled after configured interval', () => {
  const preset = { focus: 1, shortBreak: 1, longBreak: 5, longBreakInterval: 1 }
  let state = createInitialState(preset)
  state = reducer(state, { type: ACTIONS.START })
  state = runTicks(state, 60)
  assert.equal(state.mode, MODES.LONG_BREAK)
})

test('skip marks session as skipped and jumps modes without streak increase', () => {
  const preset = { focus: 1, shortBreak: 1, longBreak: 5, longBreakInterval: 2 }
  let state = createInitialState(preset)
  state = reducer(state, { type: ACTIONS.START })
  state = reducer(state, { type: ACTIONS.SKIP })

  assert.equal(state.mode, MODES.SHORT_BREAK)
  assert.equal(state.streak, 0)
  assert.equal(state.lastCompletedSession.skipped, true)
})

test('applying a new preset resets to focus mode with updated duration', () => {
  const initial = createInitialState(defaultPreset)
  let state = reducer(initial, {
    type: ACTIONS.APPLY_PRESET,
    payload: { focus: 15, shortBreak: 3, longBreak: 20, longBreakInterval: 3 }
  })

  assert.equal(state.mode, MODES.FOCUS)
  assert.equal(state.secondsRemaining, 15 * 60)
})
