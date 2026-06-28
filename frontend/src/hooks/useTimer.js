/**
 * useTimer - Countdown timer hook for cooking steps
 *
 * Usage:
 *   const { seconds, isRunning, start, pause, reset, formattedTime } = useTimer(durationSeconds)
 */

import { useState, useRef, useEffect, useCallback } from 'react'

export function useTimer(initialSeconds = 0) {
  const [seconds, setSeconds] = useState(initialSeconds)
  const [isRunning, setIsRunning] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const intervalRef = useRef(null)

  const clear = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const start = useCallback((duration = null) => {
    if (duration !== null) setSeconds(duration)
    setIsComplete(false)
    setIsRunning(true)
  }, [])

  const pause = useCallback(() => {
    setIsRunning(false)
  }, [])

  const reset = useCallback((duration = null) => {
    clear()
    setIsRunning(false)
    setIsComplete(false)
    setSeconds(duration !== null ? duration : initialSeconds)
  }, [initialSeconds])

  // Countdown effect
  useEffect(() => {
    if (isRunning && seconds > 0) {
      intervalRef.current = setInterval(() => {
        setSeconds(prev => {
          if (prev <= 1) {
            setIsRunning(false)
            setIsComplete(true)
            clear()
            // Play completion sound via Web Audio API
            playBeep()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      clear()
    }
    return clear
  }, [isRunning])

  const formattedTime = formatTime(seconds)

  return {
    seconds,
    isRunning,
    isComplete,
    start,
    pause,
    reset,
    formattedTime,
  }
}

function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)

    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(880, ctx.currentTime)

    gainNode.gain.setValueAtTime(0.3, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8)

    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.8)
  } catch (e) {
    // Audio not supported - silently ignore
  }
}
