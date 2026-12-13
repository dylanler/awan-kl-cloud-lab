import { lights, random } from './presets'

// Vector silhouettes are kept at display resolution independently of the
// ray-march budget. World coordinates are measured in thousandths of height.
export function drawHorizon(canvas: HTMLCanvasElement, scene: number, rig: number) {
  const ctx=canvas.getContext('2d')!
  const scale=canvas.height/1000, w=canvas.width/scale
  const rand=random(68489)
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,w,1000)
  if(scene===3) return
  const palette=lights[rig].land
  const dark=palette[4], shade=palette[3]
  const sun='#ffbc83', gold='#ffca89', lamp='#ffead0', red='#ff795d'
  const night=rig===4||rig===2||rig===1
  const day=rig===6
  function box(x:number,y:number,b:number,h:number,color:string,alpha=1) {
    ctx.globalAlpha=alpha
    ctx.fillStyle=color
    ctx.fillRect(x,y,b,h)
  }
  function shape(coords:number[],color:string,alpha=1) {
    ctx.globalAlpha=alpha
    ctx.fillStyle=color
    ctx.beginPath()
    for(let i=0;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1])
    ctx.closePath()
    ctx.fill()
  }
  function dot(x:number,y:number,color=red) {
    box(x-1.6,y-1.6,3.2,3.2,color,.22)
    box(x-.67,y-.67,1.34,1.34,color,.95)
  }
  // Several scales of continuous ridge noise, from valleys to treetops.
  const values=Array.from({length:2048},()=>rand()-.5)
  function noise(x:number) {
    const i=Math.floor(x), f=x-i
    return values[i&2047]*(1-f)+values[(i+1)&2047]*f
  }
  function ridge(y:number,height:number,color:string,alpha:number,offset:number) {
    const points=[-1,1010]
    for(let x=-1;x<=w+2;x+=.9){
      const t=x+offset
      const q=noise(t/171)+.46*noise(t/74)+.23*noise(t/28)+.1*noise(t/9)+.064*noise(t/4)+.032*noise(t)
      points.push(x,y+height*q)
    }
    shape([...points,w+2,1010],color,alpha)
  }
  ridge(785,68,palette[0],.52,840)
  ridge(803,68,palette[1],.74,230)
  if(scene===1) {
    const summit=[-600,813,-416,746,-298,740,-244,687,-163,663,-131,603,-118,629,-80,650,-42,612,-21,593,-8,532,3,562,14,566,26,596,46,609,58,595,78,525,89,550,108,591,124,559,141,584,158,580,225,682,310,724,390,750,630,819]
    const x0=w*.477
    const points=[-1,1010,-1,830]
    for(let i=2;i<summit.length;i+=2){
      const x1=summit[i-2],x2=summit[i],y1=summit[i-1],y2=summit[i+1]
      for(let x=x1;x<x2;x+=1.2) points.push(x0+x,y1+(y2-y1)*(x-x1)/(x2-x1)+noise(x*.07)*16+noise(x*.37)*8+rand()*3)
    }
    shape([...points,w+1,830,w+1,1010],palette[1])
    for(let i=0;i<summit.length;i+=2){
      const x=summit[i]+x0,y=summit[i+1]+11
      shape([x,y,x+8,y+37,x-25,792,x-6,y+48],palette[0],.32)
    }
    ridge(799,113,palette[2],.9,438)
    ridge(907,156,shade,1,789)
    ridge(967,102,dark,1,244)
  } else if(scene===2) {
    for(let j=0;j<3;j++){
      const y=827+j*26, points=[-1,1010]
      for(let x=0;x<=w+1;x++) {
        const t=x+j*929
        const crag=Math.max(0,noise(t/152)+noise(t/65)*.59+noise(t/29)*.24)
        points.push(x,y-Math.pow(crag,.43)*(240-j*45)+noise(t/7)*8+rand()*3)
      }
      shape([...points,w+1,1010],palette[j+1])
      box(0,y+3,w,1000-y,palette[j+1],1)
    }
    for(let j=0;j<620;j++) box(rand()*w,884+rand()*116,rand()*51,rand()*1.7,palette[1],rand()*.3)
  } else {
    const base=862
    function towers(y:number,size:number,color:string,detail:boolean) {
      for(let x=-20;x<w;) {
        const b=size*(.14+rand()*.27)
        const h=(.22+rand()**2*.89)*size, top=y-h
        box(x,top,b,h+105,color)
        if(rand()>.43)box(x+b*.16,top-3,b*.53,4,color)
        if(rand()>.86)box(x+b*.3,top-7,1,14,color)
        box(x,top,b*.36,h,shade,.27)
        box(x,top,.65,h,sun,.37)
        if(detail) {
          const light=rand()>.36 ? gold:'#ffefff'
          const intensity=(night?.91:day?.18:.68)*rand()
          if(rand()>.74)dot(x+b*.4,top-3)
          for(let v=top+3;v<y;v+=3.8){
            if(rand()>.6)continue
            for(let u=x+2;u<x+b-1;u+=3.4){
              if(rand()>.62)box(u,v,rand()*1.6+.7,rand()+.46,light,intensity)
            }
          }
        }
        x+=b*(.66+rand()*.47)
      }
    }
    towers(837,31,palette[1],false)
    towers(867,67,palette[2],true)
    const center=w*(w<920?.615:.567)
    ctx.save()
    ctx.translate(center,base)
    const k=Math.min(1,w/840+.13)
    ctx.scale(k,k)
    // KL Tower
    const kl=-Math.min(202,w*.136)
    box(kl-3.2,-149,6.4,165,shade)
    box(kl-3.2,-147,1,156,gold,.51)
    shape([kl-6,-130,kl-12,-146,kl-11,-157,kl-4,-160,kl+4,-160,kl+11,-157,kl+12,-146,kl+5,-130],shade)
    box(kl-11,-151,22,1.6,gold,.76)
    box(kl-10,-155,20,1,lamp,.7)
    box(kl-8,-146,16,1,gold,.61)
    box(kl-4,-164,8,6,shade)
    box(kl-1.5,-183,3,21,shade)
    box(kl-.63,-207,1.26,29,shade)
    dot(kl,-207)
    // Merdeka 118, faceted west face and asymmetric spire
    ctx.save()
    ctx.translate(Math.min(w*.122,178),0)
    shape([-17,8,-17,-96,-8,-159,3,-180,6,-202,9,-163,14,-137,16,7],shade)
    shape([-17,-96,-7,-160,3,-180,-6,-86],palette[2])
    shape([-6,-87,8,-167,15,-32],dark,.8)
    shape([-17,-96,-6,-86,-6,-84,-17,-95],gold,.54)
    box(5.28,-244,1.44,55,shade)
    box(4.76,-222,2.46,31,shade)
    dot(6,-244)
    for(let y=-157;y<-18;y+=3.6) {
      for(let x=-6;x<10;x+=3.5)if(rand()>.63)box(x,y,2,.9,lamp,rand()*.59)
    }
    ctx.restore()
    // Twin stepped stainless-steel towers and double-deck skybridge
    box(-16,-83,32,5,shade)
    box(-16,-83,32,.95,lamp,.78)
    shape([-12,-64,-12,-68,0,-82,12,-68,12,-64,0,-79],shade)
    for(const cx of [-22,22]){
      const steps=[[10,16],[-56,14.6],[-94,12.6],[-125,10.6],[-146,8.7],[-161,6.6],[-170,4.8],[-179,2.8],[-187,1.6],[-196,.83],[-214,0]]
      for(let i=1;i<steps.length;i++){
        const [bottom,b]=steps[i-1], y=steps[i][0]
        box(cx-b,y,b*2,bottom-y+.6,shade)
        box(cx-b,y,b*.64,bottom-y,palette[2],.64)
        box(cx+b*.28,y,b*.48,bottom-y,dark,.65)
        box(cx-b,y,.83,bottom-y,lamp,.59)
        if(y>-196)for(let row=y;row<bottom;row+=2.5){
          box(cx-b-.64,row,b*2+1.28,1.14,shade)
          box(cx-b-.64,row,b*2+1.28,.64,lamp,night?.6:.25)
          if(rand()>.25)box(cx-b,row,b*rand(),1,gold,.7)
          if(rand()>.5)box(cx+rand()*b*.5,row,b*.45,.8,lamp,.62)
        }
      }
      dot(cx,-214)
    }
    ctx.restore()
    towers(913,73,shade,true)
    towers(971,95,dark,true)
    ridge(987,61,dark,1,136)
  }
  ctx.globalAlpha=1
}
