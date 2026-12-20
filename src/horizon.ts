import { lights, random } from './presets'

export interface HorizonExtras {
  az: number
  el: number
  flash: number
  time: number
  wauProgress: number
  flockProgress: number
  fireworks: number
}

const DEFAULT_EXTRAS: HorizonExtras = {
  az: 247,
  el: 14,
  flash: 0,
  time: 0,
  wauProgress: 0,
  flockProgress: 0,
  fireworks: 0,
}

// Vector silhouettes rendered at display resolution independently of the volumetric
// ray-march budget, with sun-azimuth reactive rim lighting & Malaysian sky life.
export function drawHorizon(
  canvas: HTMLCanvasElement,
  scene: number,
  rig: number,
  extras: HorizonExtras = DEFAULT_EXTRAS,
) {
  const ctx = canvas.getContext('2d')!
  const scale = Math.max(0.001, canvas.height / 1000)
  const w = canvas.width / scale
  const rand = random(68489)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, 1000)

  const sunSide = Math.sin(((extras.az - 270) * Math.PI) / 180) // negative = sun left, positive = sun right
  const rimRight = sunSide > 0.12
  const flashGlow = Math.min(1, extras.flash * 0.22)
  const strobe = 0.55 + 0.45 * Math.sin(extras.time * 4.2)

  // Sky-borne cultural wildlife & Wau Bulan silhouette (renders even in Pure Sky mode!)
  if (extras.wauProgress > 0 && extras.wauProgress < 1) {
    const p = extras.wauProgress
    const wx = w * (0.1 + 0.8 * p)
    const wy = 440 - Math.sin(p * Math.PI) * 140 + Math.sin(extras.time * 3.1) * 16
    ctx.save()
    ctx.translate(wx, wy)
    ctx.rotate(-0.18 + Math.sin(extras.time * 2.4) * 0.09)
    ctx.scale(0.55, 0.55)
    ctx.fillStyle = '#0d1527'
    ctx.strokeStyle = '#ffcf7d'
    ctx.lineWidth = 2.4
    // Wau Bulan wings & crescent tail
    ctx.beginPath()
    ctx.moveTo(0, -34)
    ctx.quadraticCurveTo(22, -26, 62, -18)
    ctx.quadraticCurveTo(54, 4, 10, 6)
    ctx.quadraticCurveTo(44, 14, 48, 38)
    ctx.quadraticCurveTo(26, 52, 0, 50)
    ctx.quadraticCurveTo(-26, 52, -48, 38)
    ctx.quadraticCurveTo(-44, 14, -10, 6)
    ctx.quadraticCurveTo(-54, 4, -62, -18)
    ctx.quadraticCurveTo(-22, -26, 0, -34)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 0.65
    ctx.stroke()
    // Fluttering kite string
    ctx.beginPath()
    ctx.moveTo(0, 12)
    ctx.quadraticCurveTo(-36, 95, -95, 220)
    ctx.strokeStyle = 'rgba(255,216,155,0.28)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
  }

  // Malaysian Hornbill / twilight swiftlet flock gliding past the horizon
  if (extras.flockProgress > 0 && extras.flockProgress < 1) {
    const p = extras.flockProgress
    const bx = w * (0.88 - 0.76 * p)
    const by = 520 - Math.sin(p * Math.PI) * 95
    ctx.save()
    ctx.fillStyle = '#0e1322'
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.78
    for (let i = 0; i < 7; i++) {
      const fx = bx + i * 24 + Math.sin(i * 2.1) * 8
      const fy = by + Math.abs(i - 3) * 14 + Math.sin(extras.time * 5 + i) * 5
      const flap = Math.sin(extras.time * 7.2 + i * 0.9) * 5
      ctx.beginPath()
      ctx.moveTo(fx - 13, fy + flap)
      ctx.quadraticCurveTo(fx - 4, fy - 7, fx, fy)
      ctx.quadraticCurveTo(fx + 5, fy - 7, fx + 14, fy + flap)
      ctx.quadraticCurveTo(fx + 4, fy + 2, fx, fy + 2.5)
      ctx.quadraticCurveTo(fx - 4, fy + 2, fx - 13, fy + flap)
      ctx.fill()
    }
    ctx.restore()
  }

  if (scene === 3) {
    ctx.globalAlpha = 1
    return
  }

  const palette = lights[rig].land
  const dark = palette[4],
    shade = palette[3]
  const sun = flashGlow > 0.2 ? '#98c8ff' : '#ffbc83'
  const gold = '#ffca89',
    lamp = '#ffead0',
    red = '#ff795d'
  const night = rig === 4 || rig === 2 || rig === 1
  const day = rig === 6

  function box(x: number, y: number, b: number, h: number, color: string, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.fillRect(x, y, b, h)
  }
  function shape(coords: number[], color: string, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1])
    ctx.closePath()
    ctx.fill()
  }
  function dot(x: number, y: number, color = red, pulse = 1) {
    box(x - 2.0, y - 2.0, 4.0, 4.0, color, 0.26 * pulse)
    box(x - 0.75, y - 0.75, 1.5, 1.5, color, 0.95 * pulse)
  }

  const values = Array.from({ length: 2048 }, () => rand() - 0.5)
  function noise(x: number) {
    const i = Math.floor(x),
      f = x - i
    return values[i & 2047] * (1 - f) + values[(i + 1) & 2047] * f
  }
  function ridge(y: number, height: number, color: string, alpha: number, offset: number) {
    const points = [-1, 1010]
    for (let x = -1; x <= w + 2; x += 0.9) {
      const t = x + offset
      const q =
        noise(t / 171) +
        0.46 * noise(t / 74) +
        0.23 * noise(t / 28) +
        0.1 * noise(t / 9) +
        0.064 * noise(t / 4) +
        0.032 * noise(t)
      points.push(x, y + height * q)
    }
    shape([...points, w + 2, 1010], color, alpha)
  }

  // Atmospheric valley haze wrap behind skyline to glue towers seamlessly into the volumetric sky
  const hazeGrad = ctx.createLinearGradient(0, 740, 0, 990)
  hazeGrad.addColorStop(0, 'rgba(0,0,0,0)')
  hazeGrad.addColorStop(0.55, flashGlow > 0.2 ? 'rgba(110,165,255,0.22)' : `${palette[0]}38`)
  hazeGrad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hazeGrad
  ctx.fillRect(0, 740, w, 250)

  ridge(785, 68, palette[0], 0.52, 840)
  ridge(803, 68, palette[1], 0.74, 230)

  if (scene === 1) {
    const summit = [
      -600, 813, -416, 746, -298, 740, -244, 687, -163, 663, -131, 603, -118, 629, -80, 650, -42, 612, -21, 593,
      -8, 532, 3, 562, 14, 566, 26, 596, 46, 609, 58, 595, 78, 525, 89, 550, 108, 591, 124, 559, 141, 584, 158,
      580, 225, 682, 310, 724, 390, 750, 630, 819,
    ]
    const x0 = w * 0.477
    const points = [-1, 1010, -1, 830]
    for (let i = 2; i < summit.length; i += 2) {
      const x1 = summit[i - 2],
        x2 = summit[i],
        y1 = summit[i - 1],
        y2 = summit[i + 1]
      for (let x = x1; x < x2; x += 1.2)
        points.push(x0 + x, y1 + ((y2 - y1) * (x - x1)) / (x2 - x1) + noise(x * 0.07) * 16 + noise(x * 0.37) * 8 + rand() * 3)
    }
    shape([...points, w + 1, 830, w + 1, 1010], palette[1])
    for (let i = 0; i < summit.length; i += 2) {
      const x = summit[i] + x0,
        y = summit[i + 1] + 11
      shape([x, y, x + 8, y + 37, x - 25, 792, x - 6, y + 48], palette[0], 0.32)
    }
    ridge(799, 113, palette[2], 0.9, 438)
    ridge(907, 156, shade, 1, 789)
    ridge(967, 102, dark, 1, 244)
  } else if (scene === 2) {
    for (let j = 0; j < 3; j++) {
      const y = 827 + j * 26,
        points = [-1, 1010]
      for (let x = 0; x <= w + 1; x++) {
        const t = x + j * 929
        const crag = Math.max(0, noise(t / 152) + noise(t / 65) * 0.59 + noise(t / 29) * 0.24)
        points.push(x, y - Math.pow(crag, 0.43) * (240 - j * 45) + noise(t / 7) * 8 + rand() * 3)
      }
      shape([...points, w + 1, 1010], palette[j + 1])
      box(0, y + 3, w, 1000 - y, palette[j + 1], 1)
    }
    for (let j = 0; j < 620; j++) box(rand() * w, 884 + rand() * 116, rand() * 51, rand() * 1.7, palette[1], rand() * 0.3)
  } else {
    const base = 862
    function towers(y: number, size: number, color: string, detail: boolean) {
      for (let x = -20; x < w; ) {
        const b = size * (0.14 + rand() * 0.27)
        const h = (0.22 + rand() ** 2 * 0.89) * size,
          top = y - h
        box(x, top, b, h + 105, color)
        if (rand() > 0.43) box(x + b * 0.16, top - 3, b * 0.53, 4, color)
        if (rand() > 0.86) box(x + b * 0.3, top - 7, 1, 14, color)
        box(x + (rimRight ? 0 : b * 0.64), top, b * 0.36, h, shade, 0.28)
        // Sun-azimuth-synced architectural rim highlight
        box(rimRight ? x + b - 0.8 : x, top, 0.8, h, sun, 0.42 + flashGlow * 0.45)
        if (detail) {
          const light = rand() > 0.36 ? gold : '#ffefff'
          const intensity = (night ? 0.91 : day ? 0.18 : 0.68) * rand()
          if (rand() > 0.74) dot(x + b * 0.4, top - 3, red, strobe)
          for (let v = top + 3; v < y; v += 3.8) {
            if (rand() > 0.6) continue
            for (let u = x + 2; u < x + b - 1; u += 3.4) {
              if (rand() > 0.62) box(u, v, rand() * 1.6 + 0.7, rand() + 0.46, light, intensity)
            }
          }
        }
        x += b * (0.66 + rand() * 0.47)
      }
    }
    towers(837, 31, palette[1], false)
    towers(867, 67, palette[2], true)

    const center = w * (w < 920 ? 0.58 : 0.515)

    // Malam Merdeka celebratory KLCC fireworks blooming behind & around the Twin Towers!
    if (extras.fireworks > 0.02) {
      ctx.save()
      const bursts = [
        { x: center - 75, y: 635, col: '#ffd778', phase: 0 },
        { x: center + 88, y: 615, col: '#7affd6', phase: 1.9 },
        { x: center + 10, y: 585, col: '#ff7d9b', phase: 3.4 },
      ]
      for (const b of bursts) {
        const cyc = (extras.time * 0.48 + b.phase) % 2.4
        if (cyc > 1.35) continue
        const p = cyc / 1.35
        const rad = 18 + p * 68
        const alpha = (1 - p) * (1 - p) * extras.fireworks
        ctx.globalAlpha = alpha
        ctx.fillStyle = b.col
        for (let k = 0; k < 22; k++) {
          const ang = (k / 22) * Math.PI * 2 + b.phase
          const rr = rad * (0.72 + 0.28 * Math.sin(k * 3.7))
          ctx.beginPath()
          ctx.arc(b.x + Math.cos(ang) * rr, b.y + Math.sin(ang) * rr + p * p * 18, 1.9 * (1 - p * 0.4), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
    }

    ctx.save()
    ctx.translate(center, base)
    const k = Math.min(1, w / 840 + 0.13)
    ctx.scale(k, k)
    // Menara KL
    const kl = -Math.min(202, w * 0.136)
    box(kl - 3.2, -149, 6.4, 165, shade)
    box(rimRight ? kl + 2.1 : kl - 3.2, -147, 1.1, 156, sun, 0.56 + flashGlow * 0.4)
    shape([kl - 6, -130, kl - 12, -146, kl - 11, -157, kl - 4, -160, kl + 4, -160, kl + 11, -157, kl + 12, -146, kl + 5, -130], shade)
    box(kl - 11, -151, 22, 1.6, gold, 0.76)
    box(kl - 10, -155, 20, 1, lamp, 0.7)
    box(kl - 8, -146, 16, 1, gold, 0.61)
    box(kl - 4, -164, 8, 6, shade)
    box(kl - 1.5, -183, 3, 21, shade)
    box(kl - 0.63, -207, 1.26, 29, shade)
    dot(kl, -207, red, strobe)
    // Merdeka 118
    ctx.save()
    ctx.translate(Math.min(w * 0.122, 178), 0)
    shape([-17, 8, -17, -96, -8, -159, 3, -180, 6, -202, 9, -163, 14, -137, 16, 7], shade)
    shape([-17, -96, -7, -160, 3, -180, -6, -86], palette[2])
    shape([-6, -87, 8, -167, 15, -32], dark, 0.8)
    shape([-17, -96, -6, -86, -6, -84, -17, -95], sun, 0.58 + flashGlow * 0.35)
    box(5.28, -244, 1.44, 55, shade)
    box(4.76, -222, 2.46, 31, shade)
    dot(6, -244, red, 1.15 - strobe * 0.4)
    for (let y = -157; y < -18; y += 3.6) {
      for (let x = -6; x < 10; x += 3.5) if (rand() > 0.63) box(x, y, 2, 0.9, lamp, rand() * 0.59)
    }
    ctx.restore()
    // Petronas Twin Towers + double-deck Skybridge
    box(-16, -83, 32, 5, shade)
    box(-16, -83, 32, 1.05, lamp, 0.82)
    shape([-12, -64, -12, -68, 0, -82, 12, -68, 12, -64, 0, -79], shade)
    for (const cx of [-22, 22]) {
      const steps = [
        [10, 16],
        [-56, 14.6],
        [-94, 12.6],
        [-125, 10.6],
        [-146, 8.7],
        [-161, 6.6],
        [-170, 4.8],
        [-179, 2.8],
        [-187, 1.6],
        [-196, 0.83],
        [-214, 0],
      ]
      for (let i = 1; i < steps.length; i++) {
        const [bottom, b] = steps[i - 1],
          y = steps[i][0]
        box(cx - b, y, b * 2, bottom - y + 0.6, shade)
        box(cx - b, y, b * 0.64, bottom - y, palette[2], 0.64)
        box(cx + b * 0.28, y, b * 0.48, bottom - y, dark, 0.65)
        box(rimRight ? cx + b - 0.9 : cx - b, y, 0.9, bottom - y, sun, 0.62 + flashGlow * 0.35)
        if (y > -196)
          for (let row = y; row < bottom; row += 2.5) {
            box(cx - b - 0.64, row, b * 2 + 1.28, 1.14, shade)
            box(cx - b - 0.64, row, b * 2 + 1.28, 0.64, lamp, night ? 0.62 : 0.28)
            if (rand() > 0.25) box(cx - b, row, b * rand(), 1, gold, 0.72)
            if (rand() > 0.5) box(cx + rand() * b * 0.5, row, b * 0.45, 0.8, lamp, 0.62)
          }
      }
      dot(cx, -214, red, strobe)
    }
    ctx.restore()
    towers(913, 73, shade, true)
    towers(971, 95, dark, true)
    ridge(987, 61, dark, 1, 136)
  }

  // Subtle sunlit atmospheric foreground wrap along lower skyline edge
  const lowMist = ctx.createLinearGradient(0, 860, 0, 1000)
  lowMist.addColorStop(0, 'rgba(6,13,26,0)')
  lowMist.addColorStop(1, 'rgba(6,13,26,0.45)')
  ctx.globalAlpha = 1
  ctx.fillStyle = lowMist
  ctx.fillRect(0, 860, w, 140)
}
