import { SKY_MOODS, type StudioTuning } from './atmosphere'
import type { EasterEggTracker, SkyEggDef } from './easterEggs'
import type { PerfGovernor } from './perfGovernor'

export interface StudioHudCallbacks {
  onMoodSelect: (moodIndex: number) => void
  onTuningChange: () => void
  onTogglePhotoMode: () => void
}

export class StudioHud {
  private drawer: HTMLElement
  private toggleBtn: HTMLButtonElement
  private toastEl: HTMLElement
  private perfEl: HTMLElement
  private eggsEl: HTMLElement
  private toastTimer = 0
  private open = false
  private perfInterval = 0

  constructor(
    private tuning: StudioTuning,
    private eggs: EasterEggTracker,
    private perf: PerfGovernor,
    private callbacks: StudioHudCallbacks,
  ) {
    this.toggleBtn = document.createElement('button')
    this.toggleBtn.id = 'studio-pill'
    this.toggleBtn.className = 'studio-pill'
    this.toggleBtn.type = 'button'
    this.toggleBtn.title = 'Studio Director & Telemetry (F2)'
    this.toggleBtn.setAttribute('aria-label', 'Open Studio Director HUD (F2)')
    this.toggleBtn.setAttribute('aria-expanded', 'false')
    this.toggleBtn.innerHTML = `<span class="dot"></span><span>Director</span><kbd class="pill-kbd">F2</kbd>`

    this.drawer = document.createElement('aside')
    this.drawer.id = 'studio-hud'
    this.drawer.className = 'studio-hud'
    this.drawer.hidden = true
    this.drawer.setAttribute('aria-label', 'AWAN MY Studio Director')

    this.toastEl = document.createElement('div')
    this.toastEl.id = 'egg-toast'
    this.toastEl.className = 'egg-toast'
    this.toastEl.setAttribute('role', 'status')
    this.toastEl.setAttribute('aria-live', 'polite')

    this.drawer.innerHTML = `
      <div class="studio-head">
        <div>
          <div class="studio-kicker">AWAN MY STUDIO DIRECTOR</div>
          <h3>Volumetric Cinematography</h3>
        </div>
        <button type="button" class="studio-close" aria-label="Close Studio Director">✕</button>
      </div>
      <div class="studio-section">
        <div class="studio-label">Malaysian Sky Mood</div>
        <div class="studio-moods">
          ${SKY_MOODS.map(
            (m, i) =>
              `<button type="button" class="studio-mood" data-mood="${i}" aria-pressed="${i === tuning.moodIndex}">${m.name}</button>`,
          ).join('')}
        </div>
      </div>
      <div class="studio-section studio-sliders">
        <label><span>Filmic Exposure</span><output data-out="exposure">${tuning.exposure.toFixed(2)}</output>
          <input type="range" data-key="exposure" min="0.75" max="1.45" step="0.01" value="${tuning.exposure}" />
        </label>
        <label><span>Silver-Lining Scatter</span><output data-out="silverLining">${tuning.silverLining.toFixed(2)}</output>
          <input type="range" data-key="silverLining" min="0.50" max="2.00" step="0.05" value="${tuning.silverLining}" />
        </label>
        <label><span>Monsoon Base Depth</span><output data-out="stormDepth">${tuning.stormDepth.toFixed(2)}</output>
          <input type="range" data-key="stormDepth" min="0.60" max="1.80" step="0.05" value="${tuning.stormDepth}" />
        </label>
        <label><span>Virga Rain Curtains</span><output data-out="virga">${tuning.virga.toFixed(2)}</output>
          <input type="range" data-key="virga" min="0.00" max="1.60" step="0.05" value="${tuning.virga}" />
        </label>
        <label><span>Master Volume</span><output data-out="volume">${Math.round(tuning.volume * 100)}%</output>
          <input type="range" data-key="volume" min="0" max="1" step="0.02" value="${tuning.volume}" />
        </label>
      </div>
      <div class="studio-section studio-actions">
        <button type="button" data-action="photo">Clean Cinema <em>H</em></button>
      </div>
      <div class="studio-section">
        <div class="studio-label"><span>Malaysian Sky Secrets</span><strong data-egg-count>${eggs.count} / ${eggs.total}</strong></div>
        <div class="studio-eggs"></div>
      </div>
      <div class="studio-perf" data-perf>60 FPS · 16.7ms · 3 draws</div>
    `

    this.perfEl = this.drawer.querySelector<HTMLElement>('[data-perf]')!
    this.eggsEl = this.drawer.querySelector<HTMLElement>('.studio-eggs')!

    document.body.append(this.toggleBtn, this.drawer, this.toastEl)

    this.bindEvents()
    this.renderEggs()
    this.eggs.onChange((egg) => {
      this.renderEggs()
      if (egg) this.showEggToast(egg)
    })

    this.perfInterval = window.setInterval(() => {
      if (!this.open) return
      const s = this.perf.getSnapshot()
      if (!s) return
      this.perfEl.textContent = `${s.fps} FPS · ${s.frameMs}ms · ${s.drawCalls} draws · effDPR ${s.dpr} (${s.qualityTier})`
    }, 350)
  }

  private bindEvents() {
    this.toggleBtn.onclick = () => this.toggle()
    this.drawer.querySelector<HTMLButtonElement>('.studio-close')!.onclick = () => this.setOpen(false)

    this.drawer.querySelectorAll<HTMLButtonElement>('.studio-mood').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.mood)
        const mood = SKY_MOODS[idx]
        if (!mood) return
        this.tuning.moodIndex = idx
        this.tuning.exposure = mood.exposure
        this.tuning.silverLining = mood.silverLining
        this.tuning.stormDepth = mood.stormDepth
        this.tuning.virga = mood.virga
        this.syncControls()
        this.callbacks.onMoodSelect(idx)
      }
    })

    this.drawer.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((input) => {
      input.oninput = () => {
        const key = input.dataset.key as keyof Pick<
          StudioTuning,
          'exposure' | 'silverLining' | 'stormDepth' | 'virga' | 'volume'
        >
        const val = input.valueAsNumber
        this.tuning[key] = val
        const out = this.drawer.querySelector<HTMLElement>(`[data-out="${key}"]`)
        if (out) out.textContent = key === 'volume' ? `${Math.round(val * 100)}%` : val.toFixed(2)
        this.callbacks.onTuningChange()
      }
    })

    this.drawer.querySelector<HTMLButtonElement>('[data-action="photo"]')!.onclick = () => {
      this.setOpen(false)
      this.callbacks.onTogglePhotoMode()
    }
  }

  syncControls() {
    this.drawer.querySelectorAll<HTMLButtonElement>('.studio-mood').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === this.tuning.moodIndex))
    })
    for (const key of ['exposure', 'silverLining', 'stormDepth', 'virga', 'volume'] as const) {
      const input = this.drawer.querySelector<HTMLInputElement>(`input[data-key="${key}"]`)
      const out = this.drawer.querySelector<HTMLElement>(`[data-out="${key}"]`)
      if (input) input.value = String(this.tuning[key])
      if (out) out.textContent = key === 'volume' ? `${Math.round(this.tuning[key] * 100)}%` : this.tuning[key].toFixed(2)
    }
  }

  renderEggs() {
    const countEl = this.drawer.querySelector<HTMLElement>('[data-egg-count]')
    if (countEl) countEl.textContent = `${this.eggs.count} / ${this.eggs.total}`
    this.eggsEl.innerHTML = this.eggs
      .list()
      .map(
        (egg) => `
      <div class="studio-egg ${egg.found ? 'found' : ''}">
        <span class="egg-mark">${egg.found ? '✦' : '◇'}</span>
        <div>
          <strong>${egg.found ? egg.title : 'Undiscovered Secret'}</strong>
          <span>${egg.found ? egg.subtitle : egg.hint}</span>
        </div>
      </div>`,
      )
      .join('')
  }

  showEggToast(egg: SkyEggDef) {
    clearTimeout(this.toastTimer)
    this.toastEl.innerHTML = `
      <span class="egg-badge">✦ ${this.eggs.count}/${this.eggs.total}</span>
      <div><strong>${egg.title}</strong><span>${egg.subtitle}</span></div>
    `
    this.toastEl.classList.add('show')
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 4600)
  }

  setOpen(open: boolean) {
    this.open = open
    this.drawer.hidden = !open
    this.toggleBtn.setAttribute('aria-expanded', String(open))
  }

  toggle() {
    this.setOpen(!this.open)
  }

  get isOpen() {
    return this.open
  }

  dispose() {
    clearInterval(this.perfInterval)
    clearTimeout(this.toastTimer)
  }
}
