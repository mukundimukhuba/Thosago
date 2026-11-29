import { useCallback, useState } from 'react'
import { createRobot, INITIAL_ROBOTS, type Robot, type RobotStatus } from '../data/robots'

export function useRobots() {
  const [robots, setRobots] = useState<Robot[]>(INITIAL_ROBOTS)

  const setStatus = useCallback((id: string, status: RobotStatus) => {
    setRobots((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
  }, [])

  const start = useCallback((id: string) => setStatus(id, 'running'), [setStatus])
  const quotes = useCallback((id: string) => setStatus(id, 'quotes'), [setStatus])
  const stop = useCallback((id: string) => setStatus(id, 'idle'), [setStatus])

  const remove = useCallback((id: string) => {
    setRobots((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const add = useCallback((name: string, symbol: string, hosted = false) => {
    setRobots((prev) => [createRobot(name, symbol, hosted), ...prev])
  }, [])

  return { robots, start, quotes, stop, remove, add }
}
