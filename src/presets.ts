export const formations = [
  { name: 'KL 5PM Ribut', kind: 'Cumulonimbus', location: 'Klang Valley', seed: 1705, erosion: 1.0 },
  { name: 'Genting Awan Karpet', kind: 'Sea of Clouds', location: 'Genting Highlands', seed: 610, erosion: 0.83 },
  { name: 'Langkawi Sunset Cumulus', kind: 'Cumulus', location: 'Langkawi', seed: 1918, erosion: 1.1 },
  { name: 'Kinabalu Lenticular Crown', kind: 'Lenticular', location: 'Sabah', seed: 4095, erosion: 0.21 },
  { name: 'Sumatra Squall Line', kind: 'Shelf Cloud', location: 'Strait of Malacca', seed: 9086, erosion: 0.78 },
  { name: 'Cameron Morning Mist', kind: 'Stratus', location: 'Cameron Highlands', seed: 6152, erosion: 0.56 },
  { name: 'Penang Sea-Breeze Pileus', kind: 'Pileus', location: 'Penang', seed: 1786, erosion: 0.72 },
  { name: 'Perhentian Trade Wisps', kind: 'Cirrus', location: 'Terengganu', seed: 2731, erosion: 0.7 }
]

// Linear radiance for the sky gradient, ambient light at cloud base and top,
// and the sun. The horizon palette is in display space.
export const lights = [
  {
    name: 'KLCC Golden Hour', az: 247, el: 14, colors: ['#5e80a2','#ffad79','#fff2b0'],
    zenith: [0.016,0.101,0.229], mid: [0.238,0.435,0.72], horizon: [2.15,0.505,0.215],
    base: [0.019,0.042,0.1], sky: [0.18,0.265,0.44], sun: [6.35,1.44,0.345],
    land: ['#866273','#4d425e','#292a46','#11192e','#080e1e'], flash: false
  },
  {
    name: '5PM Monsoon Storm', az: 300, el: 15, colors: ['#1b2743','#617499','#e2cca5'],
    zenith: [0.014,0.028,0.075], mid: [0.086,0.15,0.26], horizon: [0.56,0.47,0.46],
    base: [0.008,0.013,0.034], sky: [0.075,0.128,0.225], sun: [0.62,0.60,0.76],
    land: ['#5f6580','#394660','#242b47','#14192b','#070a18'], flash: true
  },
  {
    name: 'Bangsar Twilight', az: 254, el: 3, colors: ['#57429f','#d950a0','#ffb472'],
    zenith: [0.044,0.017,0.165], mid: [0.28,0.078,0.44], horizon: [1.54,0.15,0.31],
    base: [0.034,0.012,0.075], sky: [0.22,0.092,0.38], sun: [4.68,0.69,0.87],
    land: ['#924172','#522657','#301f43','#1a1630','#0c0b1c'], flash: false
  },
  {
    name: 'Genting Dawn', az: 240, el: 6, colors: ['#99a6da','#ffa4a0','#ffe5ac'],
    zenith: [0.065,0.128,0.305], mid: [0.54,0.35,0.54], horizon: [1.75,0.64,0.43],
    base: [0.08,0.074,0.16], sky: [0.51,0.41,0.58], sun: [4.2,1.79,1.18],
    land: ['#b98289','#815d79','#51415d','#252339','#121323'], flash: false
  },
  {
    name: 'Midnight Lightning', az: 248, el: 28, colors: ['#080e30','#233d83','#719cfb'],
    zenith: [0.002,0.004,0.022], mid: [0.013,0.025,0.104], horizon: [0.09,0.11,0.215],
    base: [0.0017,0.0032,0.013], sky: [0.022,0.036,0.108], sun: [0.28,0.45,1.05],
    land: ['#273361','#1b2140','#11172d','#080d1f','#030714'], flash: true
  },
  {
    name: 'Haze Amber', az: 260, el: 5, colors: ['#9a3937','#f16526','#ffd47e'],
    zenith: [0.137,0.041,0.053], mid: [0.57,0.098,0.042], horizon: [2.34,0.49,0.07],
    base: [0.06,0.015,0.024], sky: [0.36,0.134,0.095], sun: [6.6,1.31,0.28],
    land: ['#9e4434','#633137','#401f2b','#231421','#0f0c17'], flash: false
  },
  {
    name: 'Perhentian Noon', az: 230, el: 38, colors: ['#098ed4','#45dbe9','#edffff'],
    zenith: [0.019,0.196,0.44], mid: [0.048,0.57,0.83], horizon: [0.94,1.54,1.82],
    base: [0.069,0.146,0.23], sky: [0.56,0.845,1.07], sun: [6.25,5.93,5.51],
    land: ['#78b5c3','#487e9a','#305275','#19324c','#0c1b2b'], flash: false
  }
]
export const horizons = ['KL Skyline', 'Mount Kinabalu', 'Langkawi Karst', 'None (Pure Sky)']

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
