export type QualityTier = 'ultra' | 'high' | 'balanced'

export interface StudioPerfSnapshot {
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  dpr: number
  qualityTier: QualityTier
  easterEggsFound: number
  mood: string
}

export class PerfGovernor {
  private avgMs = 16.67
  private lastPublish = 0
  qualityTier: QualityTier = 'ultra'

  sample(
    rawFrameMs: number,
    now: number,
    rayScale: number,
    dpr: number,
    easterEggsFound: number,
    mood: string,
  ) {
    if (rawFrameMs > 0 && rawFrameMs < 250) {
      this.avgMs = this.avgMs * 0.9 + rawFrameMs * 0.1
    }
    this.qualityTier = rayScale >= 0.72 ? 'ultra' : rayScale >= 0.45 ? 'high' : 'balanced'

    if (now - this.lastPublish >= 250) {
      this.lastPublish = now
      const snap: StudioPerfSnapshot = {
        fps: Math.round(Math.min(240, 1000 / Math.max(1, this.avgMs))),
        frameMs: +this.avgMs.toFixed(1),
        drawCalls: 3, // Volumetric raymarch + TAA resolve + ACES filmic grade
        triangles: 3,
        geometries: 1,
        textures: 5, // 2x 3D volumes + 3x FBO ping-pong targets
        dpr: +(dpr * rayScale).toFixed(2),
        qualityTier: this.qualityTier,
        easterEggsFound,
        mood,
      }
      ;(window as unknown as { __STUDIO_PERF__: StudioPerfSnapshot }).__STUDIO_PERF__ = snap
    }
  }

  getSnapshot(): StudioPerfSnapshot | null {
    return (window as unknown as { __STUDIO_PERF__?: StudioPerfSnapshot }).__STUDIO_PERF__ ?? null
  }
}
