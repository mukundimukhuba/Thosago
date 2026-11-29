import type { Robot } from '../data/robots'

type RobotPanelProps = {
  robot: Robot
  index: number
  onStart: (id: string) => void
  onQuotes: (id: string) => void
  onRemove: (id: string) => void
  onStop: (id: string) => void
}

const STATUS_LABEL: Record<Robot['status'], string> = {
  idle: 'Idle',
  running: 'Running',
  quotes: 'Quotes',
}

export function RobotPanel({
  robot,
  index,
  onStart,
  onQuotes,
  onRemove,
  onStop,
}: RobotPanelProps) {
  return (
    <article
      className={`robot-panel status-${robot.status}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="robot-panel__top">
        <div>
          <h3 className="robot-panel__name">{robot.name}</h3>
          <p className="robot-panel__meta">
            {robot.symbol} · {robot.timeframe}
            {robot.hosted ? ' · Hosted' : ' · Local'}
          </p>
        </div>
        <div className="robot-panel__stats">
          <span className={`robot-panel__status status-${robot.status}`}>
            {STATUS_LABEL[robot.status]}
          </span>
          <span className={`robot-panel__pnl${robot.pnl >= 0 ? ' is-up' : ' is-down'}`}>
            {robot.pnl >= 0 ? '+' : ''}
            {robot.pnl.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="robot-panel__actions">
        {robot.status === 'running' ? (
          <button type="button" className="btn btn--ghost" onClick={() => onStop(robot.id)}>
            STOP
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => onStart(robot.id)}>
            START
          </button>
        )}
        <button
          type="button"
          className={`btn btn--ghost${robot.status === 'quotes' ? ' is-lit' : ''}`}
          onClick={() => onQuotes(robot.id)}
        >
          QUOTES
        </button>
        <button type="button" className="btn btn--danger" onClick={() => onRemove(robot.id)}>
          REMOVE
        </button>
      </div>
    </article>
  )
}
