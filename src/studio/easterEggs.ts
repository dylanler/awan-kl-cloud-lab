export interface SkyEggDef {
  id: string
  title: string
  subtitle: string
  hint: string
}

export const SKY_EGGS: SkyEggDef[] = [
  {
    id: 'petir-menara',
    title: 'Petir Menara KL',
    subtitle: 'Triggered volumetric sheet lightning illuminating the storm anvil & skyline',
    hint: 'Press L (or Shift+Click the cloud) to discharge internal monsoon lightning',
  },
  {
    id: 'wau-bulan-thermal',
    title: 'Wau Bulan Thermal',
    subtitle: 'Caught a traditional Kelantan moon-kite riding the KL evening updraft',
    hint: 'Raise Wind speed above 4.0 m/s or press W to summon a thermal gust',
  },
  {
    id: 'pileus-pelangi',
    title: 'Awan Pileus Pelangi',
    subtitle: 'Witnessed iridescent diffraction shimmer across a sunlit tropical cap',
    hint: 'View Penang Sea-Breeze Pileus (or KL Ribut) with Sun elevation between 10° and 19° & high density',
  },
  {
    id: 'enggang-senja',
    title: 'Kawanan Enggang Senja',
    subtitle: 'Spotted a flock of Malaysian hornbills gliding across the golden horizon',
    hint: 'Orbit or enter Fly-through/Cinema mode during Golden Hour, Dawn, or Twilight',
  },
  {
    id: 'malam-merdeka',
    title: 'Malam Merdeka KLCC',
    subtitle: 'Ignited celebratory sky-blooms above Petronas Twin Towers & Merdeka 118',
    hint: 'Switch Lighting to Midnight Lightning (or press M at dusk/night) with KL Skyline horizon',
  },
]

const STORAGE_KEY = 'awan_my_studio_eggs_v1'

export class EasterEggTracker {
  private discovered = new Set<string>()
  private listeners = new Set<(egg: SkyEggDef | null, count: number) => void>()

  constructor() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string' && SKY_EGGS.some((e) => e.id === id)) {
              this.discovered.add(id)
            }
          }
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  get count() {
    return this.discovered.size
  }

  get total() {
    return SKY_EGGS.length
  }

  has(id: string) {
    return this.discovered.has(id)
  }

  list() {
    return SKY_EGGS.map((egg) => ({ ...egg, found: this.discovered.has(egg.id) }))
  }

  onChange(fn: (egg: SkyEggDef | null, count: number) => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  discover(id: string): SkyEggDef | null {
    if (this.discovered.has(id)) return null
    const egg = SKY_EGGS.find((e) => e.id === id)
    if (!egg) return null
    this.discovered.add(id)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.discovered]))
    } catch {
      // Ignore quota errors
    }
    this.listeners.forEach((fn) => fn(egg, this.discovered.size))
    return egg
  }
}
