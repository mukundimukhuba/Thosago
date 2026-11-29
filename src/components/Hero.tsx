type HeroProps = {
  compact?: boolean
}

export function Hero({ compact = false }: HeroProps) {
  return (
    <header className={`hero${compact ? ' hero--compact' : ''}`}>
      <div className="hero__media" aria-hidden>
        <img src="/images/hero.jpg" alt="" className="hero__img" />
        <div className="hero__veil" />
        <div className="hero__scan" />
        <div className="hero__pulse" />
      </div>
      <div className="hero__brand">
        <p className="hero__eyebrow">Live pulse · MT robots</p>
        <h1 className="hero__title">
          <span className="hero__title-line">Cyber</span>
          <span className="hero__title-line hero__title-line--accent">Pulse</span>
        </h1>
        <p className="hero__tagline">Command your MetaTrader fleet from one dark signal.</p>
      </div>
    </header>
  )
}
