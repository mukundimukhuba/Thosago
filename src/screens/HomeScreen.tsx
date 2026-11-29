type HomeScreenProps = {
  robotCount: number
  runningCount: number
}

export function HomeScreen({ robotCount, runningCount }: HomeScreenProps) {
  return (
    <div className="screen screen--home">
      <div className="home-hero">
        <div className="home-hero__glow" aria-hidden />
        <p className="home-hero__eyebrow">Command center</p>
        <h1 className="home-hero__title">
          <span className="home-hero__title-line">Cyber</span>
          <span className="home-hero__title-line home-hero__title-line--accent">Pulse</span>
        </h1>
        <p className="home-hero__lead">
          Your MetaTrader robots, one signal stream. Dark hub for start, quotes, and host control.
        </p>
      </div>

      <section className="home-pulse glass" aria-label="Pulse summary">
        <h2>Today&apos;s pulse</h2>
        <ul>
          <li>
            <span>Fleet size</span>
            <strong>{robotCount}</strong>
          </li>
          <li>
            <span>Running</span>
            <strong className="is-hot">{runningCount}</strong>
          </li>
          <li>
            <span>Feed</span>
            <strong>Mock · v1</strong>
          </li>
        </ul>
      </section>

      <p className="home-hint">Open MetaTrader to manage robots.</p>
    </div>
  )
}
