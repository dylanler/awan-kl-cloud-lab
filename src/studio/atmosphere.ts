export interface SkyDirectorMood {
  id: string
  name: string
  subtitle: string
  rig: number
  exposure: number
  silverLining: number
  stormDepth: number
  virga: number
}

export const SKY_MOODS: SkyDirectorMood[] = [
  {
    id: 'ribut-emas-kl',
    name: 'KL 5PM Ribut Emas',
    subtitle: 'Molten golden-hour cauliflower turrets over deep indigo monsoon bellies',
    rig: 0,
    exposure: 1.06,
    silverLining: 1.25,
    stormDepth: 1.22,
    virga: 0.72,
  },
  {
    id: 'monsun-petir',
    name: 'Monsun Petir Hitam',
    subtitle: 'Ominous Klang Valley storm wall with electric internal sheet lightning',
    rig: 1,
    exposure: 1.12,
    silverLining: 1.15,
    stormDepth: 1.5,
    virga: 1.25,
  },
  {
    id: 'senja-bangsar',
    name: 'Senja Ungu Bangsar',
    subtitle: 'Crimson-violet twilight anvil glowing over KLCC & Merdeka 118',
    rig: 2,
    exposure: 1.08,
    silverLining: 1.35,
    stormDepth: 1.28,
    virga: 0.55,
  },
  {
    id: 'subuh-titiwangsa',
    name: 'Subuh Titiwangsa',
    subtitle: 'Highland dawn pearl-amber scattering & luminous pastel stratocumulus',
    rig: 3,
    exposure: 1.04,
    silverLining: 1.1,
    stormDepth: 0.92,
    virga: 0.35,
  },
]

export interface StudioTuning {
  moodIndex: number
  exposure: number
  silverLining: number
  stormDepth: number
  virga: number
  volume: number
}

export function createDefaultTuning(): StudioTuning {
  const m = SKY_MOODS[0]
  return {
    moodIndex: 0,
    exposure: m.exposure,
    silverLining: m.silverLining,
    stormDepth: m.stormDepth,
    virga: m.virga,
    volume: 0.74,
  }
}
