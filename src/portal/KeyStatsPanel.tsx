import type { LicenseKey } from '../data/portalStore'

type KeyStatsPanelProps = {
  licenses: LicenseKey[]
}

export function KeyStatsPanel({ licenses }: KeyStatsPanelProps) {
  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">Key Stats</h2>
      <p className="portal-panel__lead">Keys generated and the people who received them.</p>

      <div className="portal-stat-hero glass">
        <span>Keys generated</span>
        <strong>{licenses.length}</strong>
      </div>

      {licenses.length === 0 ? (
        <p className="portal-empty">No keys yet — generate one to see people listed here.</p>
      ) : (
        <ul className="portal-people">
          {licenses.map((lic) => (
            <li key={lic.id} className="glass">
              <strong>{lic.name}</strong>
              <span>{lic.email}</span>
              <small>
                {lic.eaName} · {lic.key}
              </small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
