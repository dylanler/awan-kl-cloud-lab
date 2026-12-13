import { random } from './presets'

export const grid = [192, 96, 108] as const
const scale = 12

// Rasterize a smooth union of ellipsoids into a narrow-band signed distance
// volume. The shader can then march any formation with one filtered lookup.
export function scaffold(form: number, seed: number) {
  const [nx,ny,nz] = grid
  const field = new Uint8Array(nx * ny * nz)
  const rand = random(seed)
  const jitter = () => rand()*2-1
  function bulb(x: number, y: number, z: number, a: number, b: number, c: number, blend = 0.12) {
    const smallest = Math.min(a,b,c)
    const bound = Math.min(2.4,1+0.74/smallest)
    const cx = x*scale+nx/2-.5, cy = y*scale+ny/2-.5, cz = z*scale+nz/2-.5
    const dx = a*scale, dy = b*scale, dz = c*scale
    const x0 = Math.max(0,Math.ceil(cx-bound*dx)), x1 = Math.min(nx-1,Math.floor(cx+bound*dx))
    const y0 = Math.max(0,Math.ceil(cy-bound*dy)), y1 = Math.min(ny-1,Math.floor(cy+bound*dy))
    const z0 = Math.max(0,Math.ceil(cz-bound*dz)), z1 = Math.min(nz-1,Math.floor(cz+bound*dz))
    const k = blend*136
    for (let iz=z0;iz<=z1;iz++) {
      const rz = ((iz-cz)/dz)**2
      for (let iy=y0;iy<=y1;iy++) {
        const yz = rz+((iy-cy)/dy)**2
        if (yz>bound*bound) continue
        let i = iz*nx*ny+iy*nx+x0
        for (let ix=x0;ix<=x1;ix++,i++) {
          const d = 107+136*smallest*(1-Math.sqrt(yz+((ix-cx)/dx)**2))
          const old = field[i]
          if (d<=old-k) continue
          const h = Math.max(0,k-Math.abs(old-d))
          field[i] = Math.min(255,Math.max(old,d)+h*h/(4*k)+.5)
        }
      }
    }
  }
  function plume(x: number,y: number,z: number,a: number,b: number,c: number,n = 12) {
    x += jitter()*.16*a
    y += jitter()*.16*b
    bulb(x,y,z,a,b,c,.21)
    for(let i=0;i<n;i++){
      const angle = rand()*Math.PI*2, h = rand()*1.65-.66
      const w = Math.sqrt(1-h*h)
      const r = Math.min(a,b*1.3,c)*(.21+.36*rand())
      const px = x+Math.cos(angle)*w*a*.89, py = y+h*b*.91, pz = z+Math.sin(angle)*w*c*.91
      bulb(px,py,pz,r,r*(.7+rand()*.54),r,.12)
      for (let j=0;j<3;j++) {
        bulb(px+jitter()*r*.85,py+jitter()*r*.8,pz+jitter()*r*.78,r*.46,r*.45,r*.49,.074)
      }
    }
  }
  switch(form) {
    case 0: // tropical convection and a wind-sheared anvil
      bulb(.76,-1.02,-.25,3.87,.61,1.95)
      plume(.6,-.17,-.46,2.28,1.27,1.36,23)
      plume(.42,1.17,-.65,1.43,1.17,1.12,21)
      plume(.9,1.94,-.72,1.12,.72,.91,15)
      plume(2.22,1.72,-1.21,1.97,.55,.95,21)
      plume(1.63,.48,.14,1.04,1.21,1.07)
      plume(-.62,.65,.02,.91,.95,.93)
      plume(-1.26,-.18,.18,.84,.75,.76)
      plume(-.07,-.51,1.06,1.01,.73,.74)
      plume(2.34,-.54,.69,1.38,.85,.98)
      plume(-2.34,-.94,.05,.73,.44,.59)
      plume(3.89,-.63,-.52,1.46,.74,.75)
      break
    case 1: // highland inversion
      for(let i=0;i<46;i++){
        const z = jitter()*3.4
        plume(jitter()*6.9,-.53-z*.13+rand()*.47,z,.85+rand(),.46+rand()*.44,1,6)
      }
      break
    case 2:
      for(const [x,y,z,s] of [[-.42,.04,.2,1.26],[-1.51,-.49,-.6,.74],[.76,-.61,.5,.91],[2.36,-.39,-1.3,1],[2.85,.1,-1.8,.71],[-4.2,-.44,-.6,.94],[5.37,.1,-.53,1.3]]) {
        plume(x,y,z,s,s*.95,s,18)
        plume(x+.25*s,y+s*.61,z-.3,s*.68,s*.81,s*.74)
      }
      break
    case 3:
      for(let j=0;j<4;j++) {
        const r = [3.24,2.89,2.16,1.34][j]
        bulb(.22*j-.23+jitter()*.14,-.8+j*.89,0,r,.43-j*.03,r*.7)
        bulb(.22*j-.28,-.69+j*.89,0,r*.82,.45-j*.03,r*.68)
      }
      break
    case 4:
      for(let j=0;j<3;j++) {
        for(let i=-7;i<=7;i++){
          const z = -.9+Math.cos(i*.43)*1.6+j*.61
          const y = 1.44-j*1.03+i*.13+Math.sin(i*.85)*.23
          bulb(i,y,z,1.7,.69-j*.13,1.15)
          plume(i,y+.1,z+.14,.94,.57-j*.09,.75,6)
        }
      }
      bulb(.2,.9,-1,6.9,1.87,2.1)
      break
    case 5:
      for(let j=0;j<23;j++) {
        const y = rand()*2.66-1.52
        bulb(jitter()*6.6,y,jitter()*2.3,2+rand()*2.2,.15+rand()*.18,rand()+.62)
      }
      break
    case 6:
      plume(0,-.8,0,2.1,.67,1.37,20)
      plume(.1,.1,.1,1.17,1.26,1.03,17)
      plume(.18,1.12,0,.87,.93,.84)
      plume(-1.44,-.41,.65,.74,.58,.62)
      plume(1.49,-.32,-.3,.85,.89,.96)
      bulb(.14,2.19,-.19,1.98,.27,1.43)
      bulb(.19,2.34,-.22,1.33,.37,1.02)
      break
    case 7:
      for(let j=0;j<16;j++) {
        const y = jitter()*1.51+.28, x = jitter()*4, z = jitter()*2
        for(let i=-4;i<=4;i++) {
          bulb(x+i*.64,y+i*.145+.17*Math.cos(i*.74),z+i*.1,1.19,.085+rand()*.17,.58,.045)
        }
      }
      break
  }
  if(form!==7) {
    for(let i=0;i<31;i++){
      const h = .25+rand()*.4
      const x = jitter()*7.7
      const y = -2.42+h*.36+rand()*.21
      const z = rand()*1.72-3.4
      plume(x,y,z,h*(1.1+rand()),h,h,4)
    }
  }
  return field
}

export const noiseSize = 96

// Seamless gradient noise and Worley F1, packed in one repeating 3D texture.
export function noiseVolume() {
  const n=noiseSize, count=n**3, data = new Uint8Array(count*4)
  const rand=random(5319)
  const m = 6, cell=n/m
  const grads = new Float32Array(m**3*3)
  const fade = (x:number) => x*x*x*(x*(x*6-15)+10)
  const mix = (a:number,b:number,t:number) => a+(b-a)*t
  const at = (x:number,y:number,z:number) => 3*((z%m*m+y%m)*m+x%m)
  const dot = (i:number,x:number,y:number,z:number) => grads[i]*x+grads[i+1]*y+grads[i+2]*z
  for(let channel=0;channel<3;channel++) {
    for(let i=0;i<grads.length;i+=3) {
      const a = rand()*6.283185, z = rand()*2-1, w=Math.sqrt(1-z*z)
      grads[i]=Math.cos(a)*w
      grads[i+1]=Math.sin(a)*w
      grads[i+2]=z
    }
    let index=channel
    for(let z=0;z<n;z++){
      const k = Math.floor(z/cell), fz=z/cell-k, tz=fade(fz)
      for(let y=0;y<n;y++){
        const j=Math.floor(y/cell), fy=y/cell-j, ty=fade(fy)
        for(let i=0;i<m;i++){
          const g0=at(i,j,k),g1=at(i+1,j,k),g2=at(i,j+1,k),g3=at(i+1,j+1,k)
          const g4=at(i,j,k+1),g5=at(i+1,j,k+1),g6=at(i,j+1,k+1),g7=at(i+1,j+1,k+1)
          for(let x=0;x<cell;x++){
            const fx=x/cell,tx=fade(fx)
            const p=mix(
              mix(mix(dot(g0,fx,fy,fz),dot(g1,fx-1,fy,fz),tx),mix(dot(g2,fx,fy-1,fz),dot(g3,fx-1,fy-1,fz),tx),ty),
              mix(mix(dot(g4,fx,fy,fz-1),dot(g5,fx-1,fy,fz-1),tx),mix(dot(g6,fx,fy-1,fz-1),dot(g7,fx-1,fy-1,fz-1),tx),ty),tz)
            data[index]=Math.min(255,Math.max(0,128+232*p))
            index+=4
          }
        }
      }
    }
  }
  const worley=new Float32Array(count).fill(cell*cell)
  for(let a=0;a<m;a++) for(let b=0;b<m;b++) for(let c=0;c<m;c++) {
    const cx=(a+rand())*cell,cy=(b+rand())*cell,cz=(c+rand())*cell
    for(let z=Math.floor(cz)-cell;z<=cz+cell;z++) {
      for(let y=Math.floor(cy)-cell;y<=cy+cell;y++) {
        const yz=(y-cy)**2+(z-cz)**2
        const row=(((z+n)%n)*n+(y+n)%n)*n
        for(let x=Math.floor(cx)-cell;x<=cx+cell;x++) {
          const i=row+(x+n)%n
          worley[i]=Math.min(worley[i],yz+(x-cx)**2)
        }
      }
    }
  }
  for(let i=0;i<count;i++) data[i*4+3]=255*(1-Math.sqrt(worley[i])/cell)
  return data
}
