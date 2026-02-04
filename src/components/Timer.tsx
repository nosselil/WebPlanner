import { useState, useEffect, useRef } from 'react'
import './Timer.css'

const STORAGE_KEY = 'planner-timer-rests'

export interface TimerRest {
  id: string
  seconds: number
  pauses: number
}

function loadRests(): TimerRest[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : []
  } catch {
    return []
  }
}

function saveRests(rests: TimerRest[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rests))
}

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function Timer() {
  const [seconds, setSeconds] = useState(0)
  const [running, setRunning] = useState(false)
  const [pauses, setPauses] = useState(0)
  const [rests, setRests] = useState<TimerRest[]>(loadRests)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    saveRests(rests)
  }, [rests])

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1)
      }, 1000)
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [running])

  const reset = () => {
    if (seconds > 0) {
      setRests((prev) => [
        { id: crypto.randomUUID(), seconds, pauses },
        ...prev,
      ])
    }
    setRunning(false)
    setSeconds(0)
    setPauses(0)
  }

  const toggle = () => {
    if (running) setPauses((p) => p + 1)
    setRunning((r) => !r)
  }

  const removeRest = (id: string) => {
    setRests((prev) => prev.filter((r) => r.id !== id))
  }

  return (
    <div className="timer">
      <div className="timer-display">{formatTime(seconds)}</div>
      <div className="timer-controls">
        <button className="timer-btn primary" onClick={toggle}>
          {running ? 'Pause' : 'Start'}
        </button>
        <button className="timer-btn" onClick={reset}>
          Reset
        </button>
      </div>
      {rests.length > 0 && (
        <section className="timer-rests">
          <h3 className="timer-rests-title">Recent resets</h3>
          <ul className="timer-rests-list">
            {rests.map((rest) => (
              <li key={rest.id} className="timer-rest-card">
                <span className="timer-rest-time">{formatTime(rest.seconds)}</span>
                <span className="timer-rest-pauses">
                  {rest.pauses} pause{rest.pauses !== 1 ? 's' : ''}
                </span>
                <button
                  className="timer-rest-remove"
                  onClick={() => removeRest(rest.id)}
                  aria-label="Remove"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default Timer
