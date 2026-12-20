import './style.css'
import { createRenderer, type Frame } from './renderer'
import { drawHorizon } from './horizon'
import { formations, lights, horizons } from './presets'
import { Soundscape } from './audio'
import { studio, $, swatch, controls, type Control } from './studio'
import { icon, type Icon } from './icons'
import { SKY_MOODS, createDefaultTuning } from './studio/atmosphere'
import { EasterEggTracker } from './studio/easterEggs'
import { PerfGovernor } from './studio/perfGovernor'
import { StudioHud } from './studio/studioHud'

studio()

const canvas = $<HTMLCanvasElement>('sky'),
  land = $<HTMLCanvasElement>('land')
const panel = $('panel')
// Start Atmosphere drawer collapsed on desktop so the opening hero shot is pure IMAX Malaysian sky cinema!
panel.classList.add('collapsed')

const audio = new Soundscape()
const eggs = new EasterEggTracker()
const perf = new PerfGovernor()
const tuning = createDefaultTuning()
audio.setVolume(tuning.volume)

const compact = matchMedia('(max-width:960px), (max-height:665px), (max-aspect-ratio:6/5)')
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const views = ['orbit', 'fly', 'cinema'] as const
type Mode = (typeof views)[number]
let mode: Mode = 'orbit'
let form = 0,
  rig = 0,
  horizon = 0,
  seed = formations[0].seed
let yaw = 0,
  pitch = 0,
  yawVel = 0,
  pitchVel = 0,
  distance = 10,
  travel = 0
let paused = false,
  hidden = false
let time = 0,
  wind = 0.04,
  flashTime = -10,
  nextFlash = 2.6,
  modeTime = 0
let flashPos: [number, number, number] = [-0.3, 0.15, 0.23]
let wauProgress = 0
let flockProgress = 0
let fireworksLevel = 0
let lastHorizonDraw = -1
let dirty = true,
  resetHistory = true,
  movingUntil = 0
let toastTimer = 0
let currentDpr = 1

const values = { wind: 2.4, density: 75, az: lights[0].az, el: lights[0].el, slice: 0, split: 0 }
const input = (id: string) => $<HTMLInputElement>(id)

function unlockEgg(id: string) {
  const found = eggs.discover(id)
  if (found) audio.discoveryChime()
}

function refresh(moving = false) {
  dirty = true
  resetHistory = true
  if (moving) movingUntil = performance.now() + 160
}

function toast(text: string, delay = 1900) {
  clearTimeout(toastTimer)
  $('message').textContent = text
  $('message').classList.add('visible')
  toastTimer = window.setTimeout(() => $('message').classList.remove('visible'), delay)
}

function changeButton(id: string, glyph: Icon, label: string, size = 18) {
  const b = $(id)
  b.innerHTML = icon(glyph, size)
  b.setAttribute('aria-label', label)
  b.title = label
}

function redrawHorizon(flash = 0) {
  drawHorizon(land, horizon, rig, {
    az: values.az,
    el: values.el,
    flash,
    time,
    wauProgress,
    flockProgress,
    fireworks: fireworksLevel,
  })
}

function resize() {
  const w = Math.max(1, innerWidth)
  const h = Math.max(1, innerHeight)
  const dpr = Math.min(devicePixelRatio || 1, 2)
  currentDpr = Math.min(dpr, Math.sqrt(2550000 / (w * h)))
  canvas.width = Math.max(1, Math.round(w * currentDpr))
  canvas.height = Math.max(1, Math.round(h * currentDpr))
  land.width = Math.max(1, Math.round(w * dpr))
  land.height = Math.max(1, Math.round(h * dpr))
  redrawHorizon(0)
  updatePanel()
  refresh()
}
window.addEventListener('resize', resize)

function updatePanel() {
  const small = compact.matches
  const expanded = small ? panel.classList.contains('open') : !panel.classList.contains('collapsed')
  $('settings').setAttribute('aria-expanded', String(expanded))
  $('collapse').setAttribute('aria-expanded', String(expanded))
  changeButton('collapse', small ? 'close' : expanded ? 'up' : 'down', expanded ? 'Collapse controls' : 'Expand controls')
}

function togglePanel() {
  closeMenus()
  panel.classList.toggle(compact.matches ? 'open' : 'collapsed')
  panel.scrollTop = 0
  updatePanel()
  refresh()
}
$('settings').onclick = $('collapse').onclick = togglePanel
$('inspect').onclick = () => {
  const body = $('inspectBody')
  body.hidden = !body.hidden
  $('inspect').setAttribute('aria-expanded', String(!body.hidden))
  panel.scrollTop = body.hidden ? 0 : panel.scrollHeight
}

function range(id: Control, v: number) {
  const [, min, max, step, unit] = controls[id]
  values[id] = v
  input(id).value = String(v)
  $(id).style.setProperty('--level', ((v - min) / (max - min)) * 100 + '%')
  const text = v.toFixed(step === 1 ? 0 : 1) + unit
  $(id + 'Value').textContent = text
  input(id).setAttribute('aria-valuetext', text)
  if (id === 'split') {
    $('splitter').hidden = v === 0 || v === 100
    $('splitter').style.left = v + '%'
  }
  if (id === 'az' || id === 'el') redrawHorizon(0)
  if (id === 'wind' && v >= 4.0 && wauProgress <= 0) {
    wauProgress = 0.001
    unlockEgg('wau-bulan-thermal')
  }
  checkPileusIridescence()
}

function checkPileusIridescence() {
  if ((form === 6 || form === 0) && values.el >= 10 && values.el <= 19 && values.density >= 65) {
    if (time > 2.5) unlockEgg('pileus-pelangi')
  }
}

for (const id of Object.keys(controls) as Control[]) {
  range(id, values[id])
  input(id).oninput = () => {
    range(id, input(id).valueAsNumber)
    refresh(true)
  }
}
$('splitter').onpointerdown = (e) => $('splitter').setPointerCapture(e.pointerId)
$('splitter').onpointermove = (e) => {
  if (!$('splitter').hasPointerCapture(e.pointerId)) return
  range('split', clamp(Math.round((e.clientX * 100) / Math.max(1, innerWidth)), 1, 99))
  refresh(true)
}

type Select = 'lighting' | 'horizon'
const selects: Select[] = ['lighting', 'horizon']
const indexFor = (id: Select) => (id === 'lighting' ? rig : horizon)
function closeMenus() {
  for (const id of selects) {
    $(id + 'Menu').hidden = true
    $(id).setAttribute('aria-expanded', 'false')
  }
}
function updateChoice(id: Select) {
  $(id + 'Name').innerHTML = swatch(id, indexFor(id))
  const list = id === 'lighting' ? lights : horizons
  $(id + 'Menu').innerHTML = list
    .map((_, i) => {
      const selected = indexFor(id) === i
      return `<button role="option" data-option="${i}" aria-selected="${selected}">${swatch(id, i)}${selected ? icon('check', 15) : ''}</button>`
    })
    .join('')
}

function light(i: number) {
  rig = i
  nextFlash = time + 1.65
  flashTime = -10
  range('az', lights[i].az)
  range('el', lights[i].el)
  updateChoice('lighting')
  if (rig === 4 && horizon === 0) {
    fireworksLevel = 1
    unlockEgg('malam-merdeka')
  } else {
    fireworksLevel = 0
  }
  redrawHorizon(0)
  refresh()
}

for (const id of selects) {
  updateChoice(id)
  const menu = $(id + 'Menu')
  const focusOption = (i: number) => (menu.children[i] as HTMLElement)?.focus({ preventScroll: true })
  $(id).onclick = () => {
    const open = menu.hidden
    closeMenus()
    if (open) {
      $(id).setAttribute('aria-expanded', 'true')
      menu.hidden = false
      focusOption(indexFor(id))
      menu.children[indexFor(id)].scrollIntoView({ block: 'nearest' })
    }
  }
  menu.onclick = (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-option]')
    if (!row) return
    const i = Number(row.dataset.option)
    if (id === 'lighting') light(i)
    else {
      horizon = i
      if (rig === 4 && horizon === 0) {
        fireworksLevel = 1
        unlockEgg('malam-merdeka')
      }
      redrawHorizon(0)
      updateChoice('horizon')
    }
    closeMenus()
    $(id).focus({ preventScroll: true })
  }
  menu.onkeydown = (e) => {
    if (e.key === 'Tab') closeMenus()
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const i = Number((e.target as HTMLElement).dataset.option)
    focusOption((i + (e.key === 'ArrowUp' ? -1 : 1) + menu.childElementCount) % menu.childElementCount)
    document.activeElement?.scrollIntoView({ block: 'nearest' })
  }
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget as Node) && e.relatedTarget !== $(id)) closeMenus()
  })
}
document.addEventListener('pointerdown', (e) => {
  const target = e.target as HTMLElement
  if (!target.closest('.select')) closeMenus()
  if (compact.matches && panel.classList.contains('open') && !target.closest('aside,#settings')) togglePanel()
})

function setSeed(n: number) {
  seed = clamp(Math.round(n), 0, 999999)
  input('seed').value = String(seed)
  wind = 0.04
  refresh()
}
$('random').onclick = () => setSeed(Math.floor(Math.random() * 1000000))
input('seed').onchange = () => setSeed(input('seed').valueAsNumber >= 0 ? input('seed').valueAsNumber : seed)
input('seed').onkeydown = (e) => {
  if (e.key === 'Enter') input('seed').blur()
  if (e.key === 'Escape') {
    input('seed').value = String(seed)
    input('seed').blur()
  }
}

const thumbs = document.querySelectorAll<HTMLButtonElement>('.thumb')
function formation(i: number) {
  form = (i + formations.length) % formations.length
  const f = formations[form]
  $('name').textContent = f.name
  $('kind').textContent = f.kind
  $('number').textContent = String(form + 1).padStart(2, '0')
  thumbs.forEach((thumb, j) => thumb.setAttribute('aria-current', String(form === j)))
  thumbs[form].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  setSeed(f.seed)
  modeTime = 0
  travel = 0
  pitch = form === 1 ? 0.29 : form === 5 ? 0.085 : 0
  yaw = 0
  yawVel = pitchVel = 0
  distance = 10
  checkPileusIridescence()
}
thumbs.forEach((t, i) => (t.onclick = () => formation(i)))
$('prev').onclick = () => formation(form - 1)
$('next').onclick = () => formation(form + 1)
formation(0)

function pause(value: boolean) {
  paused = value
  changeButton('pause', paused ? 'play' : 'pause', (paused ? 'Resume' : 'Pause') + ' animation (Space)', 16)
  $('live').classList.toggle('paused', paused)
  $('live').lastElementChild!.textContent = paused ? 'Paused' : 'Live'
  refresh()
}

function camera(next: Mode) {
  mode = next
  modeTime = 0
  travel = 0
  $('fade').style.opacity = '0'
  land.style.opacity = '1'
  for (const id of views) $(id).setAttribute('aria-pressed', String(mode === id))
  $('dragHint').textContent = mode === 'fly' ? 'Drag to steer' : 'Drag to orbit'
  $('zoomHint').textContent = mode === 'fly' ? 'Scroll for speed' : 'Scroll to zoom'
  if (mode !== 'orbit') {
    pause(false)
    if ((rig === 0 || rig === 2 || rig === 3) && flockProgress <= 0) {
      flockProgress = 0.001
      unlockEgg('enggang-senja')
    }
  }
  refresh()
}
for (const id of views) $(id).onclick = () => camera(id)
camera('orbit')
$('pause').onclick = () => pause(!paused)
$('reset').onclick = () => {
  formation(form)
  range('wind', 2.4)
  range('density', 75)
  range('slice', 0)
  range('split', 0)
  light(0)
  horizon = 0
  updateChoice('horizon')
  redrawHorizon(0)
  camera('orbit')
  pause(false)
  toast('Atmosphere reset')
}

let savedFocus: HTMLElement | null = null
function hide() {
  hidden = !hidden
  closeMenus()
  if (hidden) savedFocus = document.activeElement as HTMLElement
  document.body.classList.toggle('clean', hidden)
  $('studio').inert = hidden
  if (!hidden) savedFocus?.focus({ preventScroll: true })
  else $('message').classList.remove('visible')
}
$('hide').title = 'Hide UI (H) · Tap the sky to restore'
$('hide').onclick = hide

function triggerLightning(nx = 0.5, ny = 0.45) {
  flashTime = time
  flashPos = [(nx - 0.5) * 6.5, (0.5 - ny) * 3.8, 0.2]
  audio.thunder((nx - 0.5) * 1.3, true)
  redrawHorizon(5)
  refresh()
  unlockEgg('petir-menara')
}

const studioHud = new StudioHud(tuning, eggs, perf, {
  onMoodSelect: (moodIdx) => {
    const mood = SKY_MOODS[moodIdx]
    if (!mood) return
    light(mood.rig)
    refresh()
  },
  onTuningChange: () => {
    audio.setVolume(tuning.volume)
    refresh()
  },
  onTogglePhotoMode: () => hide(),
})

$('audio').title = 'Play monsoon rain, altitude wind, distant thunder and ambient pads'
$('audio').setAttribute('aria-pressed', 'false')
$('audio').onclick = async () => {
  try {
    const on = await audio.toggle()
    changeButton('audio', on ? 'sound' : 'mute', on ? 'Mute ambient sound' : 'Play ambient sound', 19)
    $('audio').setAttribute('aria-pressed', String(on))
  } catch {
    toast('Audio unavailable in this browser')
  }
}
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('Fullscreen unavailable in this browser')
  }
}
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement
  changeButton('fullscreen', full ? 'shrink' : 'expand', full ? 'Exit full screen' : 'Full screen')
})
if (!document.fullscreenEnabled) $('fullscreen').hidden = true

window.addEventListener('keydown', (e) => {
  if (e.code === 'F2') {
    e.preventDefault()
    studioHud.toggle()
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    e.target instanceof HTMLSelectElement
  )
    return

  if (e.key === 'Escape') {
    if (hidden) hide()
    else if (studioHud.isOpen) studioHud.setOpen(false)
    else if (selects.some((id) => !$(id + 'Menu').hidden)) closeMenus()
    else if (compact.matches && panel.classList.contains('open')) togglePanel()
    else if (mode !== 'orbit') camera('orbit')
    return
  }
  if (e.key.toLowerCase() === 'h' && !e.repeat) {
    hide()
    return
  }
  if (e.key.toLowerCase() === 'l' && !e.repeat) {
    triggerLightning(0.38 + Math.random() * 0.24, 0.35 + Math.random() * 0.2)
    return
  }
  if (e.key.toLowerCase() === 'w' && !e.repeat) {
    if (values.wind < 4.5) range('wind', 5.2)
    wauProgress = 0.001
    unlockEgg('wau-bulan-thermal')
    toast('Wau Bulan riding the evening thermal')
    return
  }
  if (e.key.toLowerCase() === 'm' && !e.repeat) {
    if (horizon !== 0) {
      horizon = 0
      updateChoice('horizon')
    }
    fireworksLevel = fireworksLevel > 0 ? 0 : 1
    if (fireworksLevel > 0) unlockEgg('malam-merdeka')
    redrawHorizon(0)
    return
  }
  if (e.code === 'Space' && !(e.target as HTMLElement)?.closest('button,input')) {
    e.preventDefault()
    if (!e.repeat) pause(!paused)
    return
  }
  if ((e.target as HTMLElement)?.closest('input,.menu')) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    formation(form + (e.key === 'ArrowLeft' ? -1 : 1))
  }
})

let flightSpeed = 1
function zoom(delta: number) {
  if (mode === 'fly') flightSpeed = clamp(flightSpeed * Math.exp(-delta), 0.3, 3.5)
  else distance = clamp(distance * Math.exp(delta), 4.7, 19)
  refresh(true)
}
canvas.onwheel = (e) => {
  e.preventDefault()
  zoom(clamp(e.deltaY * (e.deltaMode === 1 ? 0.032 : 0.001), -0.35, 0.35))
}
const pointers = new Map<number, [number, number]>()
function span() {
  const [a, b] = Array.from(pointers.values())
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}
let moved = 0
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return
  if (e.shiftKey) {
    triggerLightning(e.clientX / Math.max(1, innerWidth), e.clientY / Math.max(1, innerHeight))
    return
  }
  if (!pointers.size) moved = 0
  pointers.set(e.pointerId, [e.clientX, e.clientY])
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const dx = e.clientX - prev[0],
    dy = e.clientY - prev[1]
  const before = pointers.size === 2 ? span() : 0
  pointers.set(e.pointerId, [e.clientX, e.clientY])
  moved += Math.abs(dx) + Math.abs(dy)
  if (before > 0) {
    zoom(Math.log(before / Math.max(20, span())))
    return
  }
  yawVel = -dx * 0.0052
  pitchVel = dy * 0.0042
  yaw += yawVel
  pitch = clamp(pitch + pitchVel, -1.05, 1.05)
  if ((rig === 0 || rig === 2 || rig === 3) && moved > 180 && flockProgress <= 0) {
    flockProgress = 0.001
    unlockEgg('enggang-senja')
  }
  refresh(true)
}
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  if (hidden && moved < 5) hide()
}
canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
canvas.ondblclick = () => {
  yaw = pitch = yawVel = pitchVel = 0
  distance = 10
  refresh()
}

let contextLost = false
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  contextLost = true
  toast('Reconnecting to the graphics processor…', 60000)
})
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false
  location.reload()
})

document.addEventListener('visibilitychange', () => {
  audio.duck(document.hidden)
})

const cinemaLights = [0, 3, 5, 2, 4, 3, 6, 1]
function advance(dt: number) {
  // Smooth inertial glide when user finishes dragging orbit
  if (!pointers.size && (Math.abs(yawVel) > 0.0001 || Math.abs(pitchVel) > 0.0001)) {
    const damp = Math.exp(-dt * 8.5)
    yawVel *= damp
    pitchVel *= damp
    yaw += yawVel
    pitch = clamp(pitch + pitchVel, -1.05, 1.05)
    refresh(true)
  }

  if (paused) return
  time += dt
  wind += dt * values.wind * 0.008
  modeTime += dt
  if (mode === 'fly') {
    travel += dt * flightSpeed * 0.83
    if (travel >= 16) travel %= 16
  }
  if (mode === 'cinema' && modeTime >= 14) {
    formation(form + 1)
    light(cinemaLights[form])
  }
  if (lights[rig].flash && time > nextFlash) {
    flashPos = [(Math.random() - 0.5) * 3.8, (Math.random() - 0.3) * 1.8, 0.23]
    audio.thunder(flashPos[0] * 0.25)
    flashTime = time
    nextFlash = time + 4 + Math.random() * 5
  }
  if (wauProgress > 0) {
    wauProgress += dt * 0.075
    if (wauProgress >= 1) wauProgress = 0
  }
  if (flockProgress > 0) {
    flockProgress += dt * 0.085
    if (flockProgress >= 1) flockProgress = 0
  }
  audio.updateSpatial(values.wind, yaw, mode === 'fly' ? flightSpeed * 0.7 : 0)
}

function cameraFrame(): Frame {
  const age = time - flashTime
  const hasFlash = age >= 0 && age < 1.2
  const flash = hasFlash ? 6.6 * Math.exp(-age * 9) + 3.6 * Math.exp(-Math.abs(age - 0.22) * 19) : 0
  let pan = yaw,
    tilt = pitch,
    dist = distance,
    fly = 0,
    fade = 0
  let foreground = 1
  if (mode === 'cinema') {
    const t = modeTime / 14
    pan += (t - 0.5) * 0.62 * (form % 2 ? -1 : 1)
    tilt += Math.sin(t * Math.PI) * 0.104
    dist *= 1.12 - 0.29 * t
    fade = Math.max(0, (Math.abs(t - 0.5) - 0.445) / 0.055)
  } else if (mode === 'fly') {
    fly = travel
    pan += Math.sin(travel * 0.53) * 0.11
    tilt += Math.sin(travel * 0.73) * 0.052
    dist = 10
    fade = clamp((travel - 14.6) / 1.4, 0, 1) + clamp((0.75 - travel) / 0.75, 0, 1)
    foreground = clamp(1 - travel * 0.19, 0, 1)
  }
  $('fade').style.opacity = String(fade)
  land.style.opacity = String(foreground)

  const panelExpanded = !compact.matches && !panel.classList.contains('collapsed')
  const pileusIrid =
    (form === 6 || form === 0) && values.el >= 9 && values.el <= 20 && values.density >= 60 ? 1.0 : 0.22

  return {
    form,
    rig,
    seed,
    wind,
    flash,
    flashPos,
    exposure: tuning.exposure,
    silverLining: tuning.silverLining,
    stormDepth: tuning.stormDepth,
    virga: tuning.virga,
    iridescence: pileusIrid,
    fly,
    density: values.density / 100,
    az: values.az,
    el: values.el,
    split: values.split / 100,
    slice: 9.2 - values.slice * 0.184,
    center: panelExpanded ? 0.427 : 0.5,
    yaw: pan,
    pitch: tilt,
    distance: dist,
  }
}

function run() {
  resize()
  const renderer = createRenderer(canvas)
  let previous = 0,
    sampleCount = 0,
    slowFrames = 0,
    fastFrames = 0,
    scale = 0.56
  let wasMoving = false

  function animate(now: number) {
    requestAnimationFrame(animate)
    if (document.hidden || contextLost || !renderer.ready()) {
      previous = now
      return
    }
    const elapsed = previous ? now - previous : 16.67
    if (!dirty && paused && sampleCount >= 6) {
      previous = now
      perf.sample(16.67, now, scale, currentDpr, eggs.count, SKY_MOODS[tuning.moodIndex]?.id ?? 'ribut-emas-kl')
      return
    }
    if (!paused && previous && !dirty) {
      if (elapsed > 20.5) {
        slowFrames++
        fastFrames = 0
        if (slowFrames >= 3 || elapsed > 54) {
          scale = Math.max(0.42, scale * (elapsed > 54 ? 0.84 : 0.91))
          slowFrames = 0
        }
      } else if (elapsed < 17.9) {
        slowFrames = 0
        if (++fastFrames >= 35) {
          scale = Math.min(1, scale * 1.07)
          fastFrames = 0
        }
      }
    }
    // Strictly clamp dt <= 0.05 to prevent tab-switch simulation spikes
    advance(previous ? Math.min(0.05, Math.max(0, elapsed / 1000)) : 0)
    previous = now
    const moving = now < movingUntil
    if (resetHistory || moving !== wasMoving) sampleCount = 0
    const frame = cameraFrame()

    // Smoothly redraw skyline when animated Easter eggs, aviation strobes, or lightning are active (~15 Hz)
    const needsHorizonAnim = wauProgress > 0 || flockProgress > 0 || fireworksLevel > 0 || frame.flash > 0.1
    if ((needsHorizonAnim && now - lastHorizonDraw > 55) || now - lastHorizonDraw > 450) {
      redrawHorizon(frame.flash)
      lastHorizonDraw = now
    }

    const interactive = moving || (mode !== 'orbit' && !paused)
    const res = moving ? Math.min(0.32, scale * 0.78) : paused ? Math.max(0.7, scale) : scale
    const blend =
      sampleCount === 0 ? 0 : mode === 'fly' ? 0.25 : mode === 'cinema' ? 0.54 : frame.flash > 0.1 ? 0.23 : 0.992
    renderer.draw(frame, res, blend, moving ? 0 : res < 0.44 || interactive ? 1 : 2)
    renderer.submit()
    perf.sample(elapsed, now, res, currentDpr, eggs.count, SKY_MOODS[tuning.moodIndex]?.id ?? 'ribut-emas-kl')
    wasMoving = moving
    sampleCount++
    resetHistory = false
    dirty = false
  }
  requestAnimationFrame(animate)

  window.addEventListener('pagehide', () => {
    studioHud.dispose()
    renderer.dispose()
  })

  $('capture').onclick = () => {
    const shot = document.createElement('canvas')
    shot.width = canvas.width
    shot.height = canvas.height
    const ctx = shot.getContext('2d')!
    const frame = cameraFrame()
    renderer.draw(frame, 1, 0)
    ctx.drawImage(canvas, 0, 0)
    ctx.globalAlpha = Number(land.style.opacity)
    ctx.drawImage(land, 0, 0, shot.width, shot.height)
    shot.toBlob((blob) => {
      if (!blob) {
        toast('Image capture failed')
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'AWAN-MY-' + formations[form].name.replaceAll(' ', '-') + '-' + seed + '.png'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(a.href), 15000)
      toast('Image captured')
    })
    refresh()
  }
}

try {
  run()
} catch (error) {
  toast(error instanceof Error ? error.message : 'Cloud renderer unavailable', 86400000)
  console.error(error)
}
