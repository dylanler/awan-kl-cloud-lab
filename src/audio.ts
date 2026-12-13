// All sources are synthesized locally after the first user gesture.
export class Soundscape {
  private context?: AudioContext
  private output?: GainNode
  private noise?: AudioBuffer
  private chord = 0
  private timer = 0
  enabled = false

  async toggle() {
    if(!this.context) {
      this.context=new AudioContext()
      const ctx=this.context
      this.output=ctx.createGain()
      this.output.gain.value=0
      this.output.connect(ctx.destination)
      this.noise=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate)
      for(let c=0;c<2;c++){
        const data=this.noise.getChannelData(c)
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
      }
      // Soft filtered rain bed
      for(const hz of [680,5200]){
        const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain()
        src.buffer=this.noise
        src.loop=true
        filter.type='bandpass'
        filter.frequency.value=hz
        filter.Q.value=.54
        gain.gain.value=hz===680?.104:.031
        src.connect(filter).connect(gain).connect(this.output)
        src.start()
      }
    }
    await this.context.resume()
    this.enabled=!this.enabled
    this.output!.gain.setTargetAtTime(this.enabled?.74:0,this.context.currentTime,.18)
    if(this.enabled) this.pad()
    else {
      clearTimeout(this.timer)
      this.timer=window.setTimeout(()=>this.context?.suspend(),950)
    }
    return this.enabled
  }

  private pad() {
    clearTimeout(this.timer)
    if(!this.enabled) return
    const ctx=this.context!, now=ctx.currentTime
    const notes=[[41,48,52,57,60],[40,47,55,59,62],[38,45,53,57,60],[36,43,52,55,59]][this.chord++%4]
    for(const note of notes){
      const wave=ctx.createOscillator(), gain=ctx.createGain()
      wave.type='sine'
      wave.frequency.value=440*2**((note-69)/12)
      wave.detune.value=Math.random()*8-4
      gain.gain.setValueAtTime(0,now)
      gain.gain.linearRampToValueAtTime(note<46?.077:.032,now+2+Math.random())
      gain.gain.exponentialRampToValueAtTime(.0001,now+10)
      wave.connect(gain).connect(this.output!)
      wave.start(now)
      wave.stop(now+10)
    }
    if(this.chord%3===0) this.thunder()
    this.timer=window.setTimeout(()=>this.pad(),6700)
  }

  thunder() {
    if(!this.enabled) return
    const ctx=this.context!, now=ctx.currentTime+1
    const source=ctx.createBufferSource(), low=ctx.createBiquadFilter(), gain=ctx.createGain()
    source.buffer=this.noise!
    low.type='lowpass'
    low.frequency.setValueAtTime(138,now)
    low.frequency.exponentialRampToValueAtTime(48,now+4)
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(1.9,now+.22)
    gain.gain.linearRampToValueAtTime(.8,now+.44)
    gain.gain.linearRampToValueAtTime(1.4,now+.62)
    gain.gain.exponentialRampToValueAtTime(.01,now+5)
    source.connect(low).connect(gain).connect(this.output!)
    source.start(now)
  }
}
