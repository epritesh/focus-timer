import { useEffect, useRef } from 'react'

const DEFAULT_INTERVAL = 1000

export default function useRafInterval(callback, isActive, interval = DEFAULT_INTERVAL) {
  const savedCallback = useRef(callback)
  const startRef = useRef(null)
  const frameRef = useRef(null)

  useEffect(() => {
    savedCallback.current = callback
  }, [callback])

  useEffect(() => {
    if (!isActive) {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      startRef.current = null
      return
    }

    const tick = (timestamp) => {
      if (startRef.current === null) {
        startRef.current = timestamp
      }

      const elapsed = timestamp - startRef.current
      if (elapsed >= interval) {
        startRef.current = timestamp
        savedCallback.current()
      }

      frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      startRef.current = null
    }
  }, [isActive, interval])
}
