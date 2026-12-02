import { useState } from 'react'

type BrokerLogoProps = {
  letter: string
  logoUrl?: string | null
  large?: boolean
}

export function BrokerLogo({ letter, logoUrl, large = false }: BrokerLogoProps) {
  const [failed, setFailed] = useState(false)
  const cls = `broker-logo${large ? ' broker-logo--lg' : ''}${logoUrl && !failed ? ' broker-logo--img' : ''}`

  if (logoUrl && !failed) {
    return (
      <span className={cls} aria-hidden>
        <img src={logoUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      </span>
    )
  }

  return (
    <span className={cls} aria-hidden>
      {letter}
    </span>
  )
}
