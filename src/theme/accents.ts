export type AccentId = 'crimson' | 'amber' | 'cyan' | 'violet' | 'lime'

export type AccentTheme = {
  id: AccentId
  label: string
  pulse: string
  pulseHot: string
  pulseDeep: string
  glow: string
  glowSoft: string
}

export const ACCENTS: AccentTheme[] = [
  {
    id: 'crimson',
    label: 'Crimson',
    pulse: '#ff1a3c',
    pulseHot: '#ff4d6a',
    pulseDeep: '#b30022',
    glow: 'rgba(255, 26, 60, 0.5)',
    glowSoft: 'rgba(255, 26, 60, 0.22)',
  },
  {
    id: 'amber',
    label: 'Amber',
    pulse: '#ff8a1a',
    pulseHot: '#ffb04d',
    pulseDeep: '#b35a00',
    glow: 'rgba(255, 138, 26, 0.5)',
    glowSoft: 'rgba(255, 138, 26, 0.22)',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    pulse: '#12d6ff',
    pulseHot: '#5ae4ff',
    pulseDeep: '#007a99',
    glow: 'rgba(18, 214, 255, 0.5)',
    glowSoft: 'rgba(18, 214, 255, 0.22)',
  },
  {
    id: 'violet',
    label: 'Violet',
    pulse: '#a855ff',
    pulseHot: '#c489ff',
    pulseDeep: '#6b21a8',
    glow: 'rgba(168, 85, 255, 0.5)',
    glowSoft: 'rgba(168, 85, 255, 0.22)',
  },
  {
    id: 'lime',
    label: 'Lime',
    pulse: '#7dff3a',
    pulseHot: '#a6ff73',
    pulseDeep: '#3d9900',
    glow: 'rgba(125, 255, 58, 0.45)',
    glowSoft: 'rgba(125, 255, 58, 0.2)',
  },
]

export function applyAccent(accent: AccentTheme) {
  const root = document.documentElement
  root.style.setProperty('--pulse', accent.pulse)
  root.style.setProperty('--pulse-hot', accent.pulseHot)
  root.style.setProperty('--pulse-deep', accent.pulseDeep)
  root.style.setProperty('--glow', accent.glow)
  root.style.setProperty('--glow-soft', accent.glowSoft)
}

export function accentById(id: AccentId): AccentTheme {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
}
