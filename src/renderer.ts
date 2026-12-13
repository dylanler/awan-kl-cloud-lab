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
  yaw: number
  pitch: number
  distance: number
  center: number
  fly: number
}

const rad = Math.PI/180

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference:'high-performance'})!
  if(!gl) throw Error('This studio requires WebGL 2. Enable hardware acceleration in your browser to view the clouds.')
  function shader(type:number, src:string) {
    const shader=gl.createShader(type)!
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)!)
    return shader
  }
  function program(src:string) {
    const pid=gl.createProgram()!
    gl.attachShader(pid,shader(gl.VERTEX_SHADER,quad))
    gl.attachShader(pid,shader(gl.FRAGMENT_SHADER,src))
    gl.linkProgram(pid)
    if(!gl.getProgramParameter(pid,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pid)!)
    const uniforms: Record<string,WebGLUniformLocation> = {}
    for(let i=0;i<gl.getProgramParameter(pid,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(pid,i)!.name
      uniforms[name.substring(1)]=gl.getUniformLocation(pid,name)!
    }
    return {pid, u:uniforms}
  }
  const march=program(cloud), taa=program(resolve), post=program(grade)
  const bind=(slot:number,tex:WebGLTexture,dim:number=gl.TEXTURE_2D)=>{
    gl.activeTexture(gl.TEXTURE0+slot)
    gl.bindTexture(dim,tex)
  }
  function volume(slot:number, dims:readonly number[], data?:Uint8Array) {
    const tex=gl.createTexture()!, target=gl.TEXTURE_3D
    bind(slot,tex,target)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]){
      gl.texParameteri(target,p,data?gl.REPEAT:gl.CLAMP_TO_EDGE)
    }
    gl.texImage3D(target,0,data?gl.RGBA8:gl.R8,dims[0],dims[1],dims[2],0,data?gl.RGBA:gl.RED,gl.UNSIGNED_BYTE,data??null)
    return tex
  }
  volume(3,[noiseSize,noiseSize,noiseSize],noiseVolume())
  const field=volume(2,grid)
  function buffer() {
    const tex=gl.createTexture()!
    bind(0,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    const fbo=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    return {tex,fbo,w:0,h:0}
  }
  const frame=buffer()
  let last=buffer(), next=buffer()
  function resize(target:ReturnType<typeof buffer>,w:number,h:number) {
    if(target.w===w && target.h===h) return
    bind(0,target.tex)
    target.w=w
    target.h=h
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  }
  let current='', seedOffset=[0,0,0], index=0
  const draw=(f:Frame,scale:number,blend:number,quality=2)=>{
    const {form,seed,rig,yaw,pitch,wind}=f
    if(current!==form+'-'+seed) {
      current=form+'-'+seed
      const rng=random(seed)
      seedOffset=[rng(),rng(),rng()]
      bind(2,field,gl.TEXTURE_3D)
      gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,...grid,gl.RED,gl.UNSIGNED_BYTE,scaffold(form,seed))
      blend=0
    }
    const {width:w,height:h}=canvas
    const ww=Math.round(w*scale),hh=Math.round(h*scale)
    if(w!==next.w || h!==next.h) blend=0
    resize(frame,ww,hh)
    resize(next,w,h)
    resize(last,w,h)
    gl.useProgram(march.pid)
    const u=march.u
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame.fbo)
    gl.viewport(0,0,ww,hh)
    gl.uniform1i(u.Field,2)
    gl.uniform1i(u.Noise,3)
    gl.uniform1i(u.Form,form)
    gl.uniform1i(u.Quality,quality)
    gl.uniform1i(u.Rig,rig)
    gl.uniform1f(u.Wind,wind)
    gl.uniform1f(u.Flash,f.flash)
    gl.uniform1f(u.Density,f.density)
    gl.uniform1f(u.Erode,formations[form].erosion)
    gl.uniform1f(u.Split,f.split)
    gl.uniform1f(u.Slice,f.slice)
    gl.uniform3fv(u.Seed,seedOffset)
    const l=lights[rig]
    gl.uniform3fv(u.Zenith,l.zenith)
    gl.uniform3fv(u.Mid,l.mid)
    gl.uniform3fv(u.Horizon,l.horizon)
    gl.uniform3fv(u.Base,l.base)
    gl.uniform3fv(u.Sky,l.sky)
    gl.uniform3fv(u.Sun,l.sun)
    gl.uniform3f(u.Light,Math.sin((f.az-270)*rad)*Math.cos(f.el*rad),Math.sin(f.el*rad),Math.cos((f.az-270)*rad)*Math.cos(f.el*rad))
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch)
    gl.uniformMatrix3fv(u.View,false,[cy,0,-sy,-sy*sp,cp,-cy*sp,sy*cp,sp,cy*cp])
    const distance=f.distance-f.fly
    gl.uniform3f(u.Camera,sy*cp*distance,sp*distance,cy*cp*distance)
    const fov=.76*Math.max(1, .82*h/w)
    gl.uniform2f(u.Scale,w/h*fov,fov)
    gl.uniform2f(u.Origin,f.center,.5)
    index=blend>0?index+1:0
    const jx=index?((index*.75487766)%1-.5)/ww:0
    const jy=index?((index*.56984029)%1-.5)/hh:0
    gl.uniform2f(u.Jitter,jx,jy)
    gl.uniform1f(u.Phase,(index%64)*5.5882)
    gl.drawArrays(gl.TRIANGLES,0,3)

    gl.useProgram(taa.pid)
    gl.viewport(0,0,w,h)
    gl.bindFramebuffer(gl.FRAMEBUFFER,next.fbo)
    bind(0,frame.tex)
    bind(1,last.tex)
    gl.uniform1i(taa.u.Frame,0)
    gl.uniform1i(taa.u.History,1)
    gl.uniform1f(taa.u.Blend,blend)
    gl.uniform2f(taa.u.Texel,1/ww,1/hh)
    gl.uniform2f(taa.u.Jitter,jx,jy)
    gl.drawArrays(gl.TRIANGLES,0,3)

    gl.useProgram(post.pid)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    bind(0,next.tex)
    gl.uniform1i(post.u.Frame,0)
    gl.uniform2f(post.u.Texel,1/ww,1/hh)
    gl.uniform1f(post.u.Split,f.split)
    gl.drawArrays(gl.TRIANGLES,0,3)
    ;[next,last]=[last,next]
  }
  // Avoid queuing expensive frames faster than a slow driver can present
  // them. In particular this keeps the controls usable on integrated GPUs.
  let pending: WebGLSync | null = null
  function ready(){
    if(!pending) return true
    if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED) return false
    gl.deleteSync(pending)
    pending=null
    return true
  }
  function submit(){
    if(pending)gl.deleteSync(pending)
    pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
  }
  return {draw,ready,submit}
}
