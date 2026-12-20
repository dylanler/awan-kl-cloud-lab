import quad from './quad.vert?raw'
import cloud from './cloud.frag?raw'
import resolve from './resolve.frag?raw'
import grade from './grade.frag?raw'
import { formations, lights, random } from './presets'
import { grid, noiseSize, noiseVolume, scaffold } from './volume'

export interface Frame {
  form: number
  rig: number
  seed: number
  density: number
  az: number
  el: number
  slice: number
  split: number
  wind: number
  flash: number
  flashPos: [number, number, number]
  exposure: number
  silverLining: number
  stormDepth: number
  virga: number
  iridescence: number
  yaw: number
  pitch: number
  distance: number
  center: number
  fly: number
}

const rad = Math.PI / 180

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  })!
  if (!gl) {
    throw Error('This studio requires WebGL 2. Enable hardware acceleration in your browser to view the clouds.')
  }
  function shader(type: number, src: string) {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)!)
    return sh
  }
  function program(src: string) {
    const pid = gl.createProgram()!
    const vs = shader(gl.VERTEX_SHADER, quad)
    const fs = shader(gl.FRAGMENT_SHADER, src)
    gl.attachShader(pid, vs)
    gl.attachShader(pid, fs)
    gl.linkProgram(pid)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(pid, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pid)!)
    const uniforms: Record<string, WebGLUniformLocation> = {}
    for (let i = 0; i < gl.getProgramParameter(pid, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(pid, i)!.name
      uniforms[name.substring(1)] = gl.getUniformLocation(pid, name)!
    }
    return { pid, u: uniforms }
  }
  const march = program(cloud),
    taa = program(resolve),
    post = program(grade)
  const bind = (slot: number, tex: WebGLTexture, dim: number = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(dim, tex)
  }
  function volume(slot: number, dims: readonly number[], data?: Uint8Array) {
    const tex = gl.createTexture()!,
      target = gl.TEXTURE_3D
    bind(slot, tex, target)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
      gl.texParameteri(target, p, data ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    }
    gl.texImage3D(
      target,
      0,
      data ? gl.RGBA8 : gl.R8,
      dims[0],
      dims[1],
      dims[2],
      0,
      data ? gl.RGBA : gl.RED,
      gl.UNSIGNED_BYTE,
      data ?? null,
    )
    return tex
  }
  const noiseTex = volume(3, [noiseSize, noiseSize, noiseSize], noiseVolume())
  const field = volume(2, grid)
  function buffer() {
    const tex = gl.createTexture()!
    bind(0, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fbo, w: 0, h: 0 }
  }
  const frame = buffer()
  let last = buffer(),
    next = buffer()
  function resize(target: ReturnType<typeof buffer>, w: number, h: number) {
    const cw = Math.max(1, w),
      ch = Math.max(1, h)
    if (target.w === cw && target.h === ch) return
    bind(0, target.tex)
    target.w = cw
    target.h = ch
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  }
  let current = '',
    seedOffset = [0, 0, 0],
    index = 0
  const viewMat = new Float32Array(9)

  const draw = (f: Frame, scale: number, blend: number, quality = 2) => {
    const { form, seed, rig, yaw, pitch, wind } = f
    if (current !== form + '-' + seed) {
      current = form + '-' + seed
      const rng = random(seed)
      seedOffset = [rng(), rng(), rng()]
      bind(2, field, gl.TEXTURE_3D)
      gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, ...grid, gl.RED, gl.UNSIGNED_BYTE, scaffold(form, seed))
      blend = 0
    }
    const w = Math.max(1, canvas.width),
      h = Math.max(1, canvas.height)
    const ww = Math.max(1, Math.round(w * scale)),
      hh = Math.max(1, Math.round(h * scale))
    if (w !== next.w || h !== next.h) blend = 0
    resize(frame, ww, hh)
    resize(next, w, h)
    resize(last, w, h)
    gl.useProgram(march.pid)
    const u = march.u
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame.fbo)
    gl.viewport(0, 0, ww, hh)
    gl.uniform1i(u.Field, 2)
    gl.uniform1i(u.Noise, 3)
    gl.uniform1i(u.Form, form)
    gl.uniform1i(u.Quality, quality)
    gl.uniform1i(u.Rig, rig)
    gl.uniform1f(u.Wind, wind)
    gl.uniform1f(u.Flash, f.flash)
    if (u.FlashPos) gl.uniform3f(u.FlashPos, f.flashPos[0], f.flashPos[1], f.flashPos[2])
    if (u.SilverLining) gl.uniform1f(u.SilverLining, f.silverLining)
    if (u.StormDepth) gl.uniform1f(u.StormDepth, f.stormDepth)
    if (u.Virga) gl.uniform1f(u.Virga, f.virga)
    if (u.Iridescence) gl.uniform1f(u.Iridescence, f.iridescence)
    gl.uniform1f(u.Density, f.density)
    gl.uniform1f(u.Erode, formations[form].erosion)
    gl.uniform1f(u.Split, f.split)
    gl.uniform1f(u.Slice, f.slice)
    gl.uniform3fv(u.Seed, seedOffset)
    const l = lights[rig]
    gl.uniform3fv(u.Zenith, l.zenith)
    gl.uniform3fv(u.Mid, l.mid)
    gl.uniform3fv(u.Horizon, l.horizon)
    gl.uniform3fv(u.Base, l.base)
    gl.uniform3fv(u.Sky, l.sky)
    gl.uniform3fv(u.Sun, l.sun)
    gl.uniform3f(
      u.Light,
      Math.sin((f.az - 270) * rad) * Math.cos(f.el * rad),
      Math.sin(f.el * rad),
      Math.cos((f.az - 270) * rad) * Math.cos(f.el * rad),
    )
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch)
    viewMat[0] = cy
    viewMat[1] = 0
    viewMat[2] = -sy
    viewMat[3] = -sy * sp
    viewMat[4] = cp
    viewMat[5] = -cy * sp
    viewMat[6] = sy * cp
    viewMat[7] = sp
    viewMat[8] = cy * cp
    gl.uniformMatrix3fv(u.View, false, viewMat)
    const distance = f.distance - f.fly
    gl.uniform3f(u.Camera, sy * cp * distance, sp * distance, cy * cp * distance)
    const fov = 0.76 * Math.max(1, (0.82 * h) / w)
    gl.uniform2f(u.Scale, (w / h) * fov, fov)
    gl.uniform2f(u.Origin, f.center, 0.5)
    index = blend > 0 ? index + 1 : 0
    const jx = index ? ((index * 0.75487766) % 1 - 0.5) / ww : 0
    const jy = index ? ((index * 0.56984029) % 1 - 0.5) / hh : 0
    gl.uniform2f(u.Jitter, jx, jy)
    gl.uniform1f(u.Phase, (index % 64) * 5.5882)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.useProgram(taa.pid)
    gl.viewport(0, 0, w, h)
    gl.bindFramebuffer(gl.FRAMEBUFFER, next.fbo)
    bind(0, frame.tex)
    bind(1, last.tex)
    gl.uniform1i(taa.u.Frame, 0)
    gl.uniform1i(taa.u.History, 1)
    gl.uniform1f(taa.u.Blend, blend)
    gl.uniform2f(taa.u.Texel, 1 / ww, 1 / hh)
    gl.uniform2f(taa.u.Jitter, jx, jy)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.useProgram(post.pid)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    bind(0, next.tex)
    gl.uniform1i(post.u.Frame, 0)
    gl.uniform2f(post.u.Texel, 1 / ww, 1 / hh)
    gl.uniform1f(post.u.Split, f.split)
    if (post.u.Exposure) gl.uniform1f(post.u.Exposure, f.exposure)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    ;[next, last] = [last, next]
  }

  let pending: WebGLSync | null = null
  function ready() {
    if (!pending) return true
    if (gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return false
    gl.deleteSync(pending)
    pending = null
    return true
  }
  function submit() {
    if (pending) gl.deleteSync(pending)
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
  }
  function dispose() {
    if (pending) gl.deleteSync(pending)
    gl.deleteTexture(noiseTex)
    gl.deleteTexture(field)
    for (const b of [frame, last, next]) {
      gl.deleteTexture(b.tex)
      gl.deleteFramebuffer(b.fbo)
    }
    gl.deleteProgram(march.pid)
    gl.deleteProgram(taa.pid)
    gl.deleteProgram(post.pid)
  }
  return { draw, ready, submit, dispose }
}
