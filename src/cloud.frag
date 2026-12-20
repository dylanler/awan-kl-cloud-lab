#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 uv;
out vec4 fragColor;
uniform sampler3D uField, uNoise;
uniform vec3 uSky, uBase, uSun, uZenith, uMid, uHorizon;
uniform vec3 uCamera, uSeed, uLight, uFlashPos;
uniform mat3 uView;
uniform vec2 uScale, uOrigin, uJitter;
uniform float uPhase, uWind, uDensity, uErode, uSlice, uSplit, uFlash;
uniform float uSilverLining, uStormDepth, uVirga, uIridescence;
uniform int uForm, uQuality, uRig;

const vec3 bounds = vec3(8.,4.,4.5);
float hash(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

vec4 noise3(vec3 p) {return textureLod(uNoise,p,0.)-.5;}
float field(vec3 p) {return textureLod(uField,p/(2.*bounds)+.5,0.).r*1.875-.787;}

// Tilt the cut plane toward the viewer so both the silhouette and
// illuminated interior remain visible from the initial camera.
float cut(vec3 p) { return dot(p,vec3(.81,0.,.586))-uSlice; }

// Low frequencies advect with the main air mass; small eddies shear faster aloft.
float density(vec3 p, bool fine) {
  if(cut(p)>0.) return 0.;
  float d=field(p);
  if(d<-.62*uErode) return 0.;
  vec3 q=p-vec3(.85,.13,-.14)*uWind;
  if(uForm==7 || uForm==5) q.x*=.33;
  if(uForm==7) q.y-=p.x*.17;
  if(uForm==3 || (uForm==6 && p.y>1.94)) q.xz*=.55;
  vec3 t=q*.145+uSeed;
  vec4 warp=noise3(t);
  vec4 n=noise3(t*2.17+warp.xyz*.088);
  vec3 offset=(warp.xyz*.39+n.xyz*.22)*uErode;
  d=field(p+offset);
  float erode = uForm==6 && p.y>1.92 ? .23 : uErode;
  d+=erode*(warp.a*.51+n.a*.346+warp.y*.27+n.z*.158-.057);
  if(d<-.16) return 0.;
  if(fine) {
    vec3 w=t*4.92+(warp.xyz+n.xyz*.54)*.136;
    w.y-=uWind*.085;
    vec4 f=noise3(w);
    vec4 g=noise3(w*2.21+f.xyz*.086);
    vec4 h=noise3(w*5.13+g.xyz*.104);
    d+=erode*(dot(f.xw,vec2(.115,.241))+dot(g.yw,vec2(.085,.134))+dot(h.zw,vec2(.052,.067)));
  }
  float edge=smoothstep(0.,.43,min(8.-abs(p.x),4.5-abs(p.z)));
  return smoothstep(-.063,.215,d)*edge;
}

float coarse(vec3 p) {
  float d=field(p);
  if(cut(p)>0.||d<-.35) return 0.;
  vec4 n=noise3((p-vec3(.85,.13,-.14)*uWind)*.145+uSeed);
  return smoothstep(-.12,.31,d+uErode*(n.a*.39+n.y*.25-.06));
}

float phaseHG(float v, float g) {
  float k=max(1e-4, 1.+g*g-2.*g*v);
  return (1.-g*g)/(k*sqrt(k));
}

// High-altitude ice veils, aerial perspective and circumsolar aureole
vec3 atmosphere(vec3 rd, vec3 sun) {
  float y=rd.y+.205;
  float elevation=max(y,0.);
  float d=length(rd-sun);
  float amber=exp(-elevation*14.);
  vec3 col=mix(uMid*.37,uZenith*.55,smoothstep(.04,.53,elevation));
  col=mix(col,uHorizon*.64,amber);
  vec3 r=vec3(rd.x,y+.03,rd.z)/(abs(y+.10)+.26);
  r.z+=uWind*.057;
  vec3 n=vec3(r.x*.34,r.y*1.48,r.z*.61);
  float strand=noise3(n*.57).r*.67+noise3(n*1.4).g*.32+
               noise3(n*3.51).g*.18+noise3(n*8.).x*.083+noise3(n*15.).y*.044;
  float veil=smoothstep(-.06,.38,strand)*(.21+.53*exp(-abs(y-.18)*7.));
  col+=veil*(uSky*.073+uSun*.027*exp(-elevation*4.6));
  vec3 v=vec3(r.x*.39-uWind*.07,r.y*4.52,r.z*.31)+.82;
  vec4 curl=noise3(v*.4);
  v+=noise3(r*.64).xyz*.10;
  float band=curl.y*.52+noise3(v+curl.xyz*.12).x*.39+noise3(v*2.44+curl.yzx*.13).z*.19+
             noise3(v*5.2+curl.xyz*.32).y*.099+noise3(v*11.+curl.xyz*.57).x*.068;
  float cover=smoothstep(.044,.345,band);
  vec3 lining=mix(uSun*vec3(.24,.196,.176),uMid*.26,smoothstep(.035,.46,band));
  col=mix(col,lining,cover*.9*exp(-elevation*2.5));
  float haze=exp(-abs(y-.134)*6.3);
  vec3 g=vec3(r.x*.66-uWind*.15,y*4.6,r.z*.16);
  vec4 stream=noise3(g*1.06);
  float fine=stream.x*.54+noise3(g*2.9+stream.xyz*.115).y*.39+noise3(g*7.81+stream.yzx*.24).z*.21;
  col+=uSun*vec3(.12,.108,.125)*smoothstep(.11,.38,fine)*haze;
  float glow=exp(-d*7.5);
  col+=uSun*(glow*.042+exp(-d*16.)*.5+exp(-d*73.)*1.95);
  col+=vec3(1.,.9,.76)*dot(uSun,vec3(.5))*(1.-smoothstep(.013,.0165,d))*5.2;
  if(uRig==4) {
    vec2 tile=rd.xy*286.;
    float star=hash(floor(tile));
    col+=vec3(.68,.8,1.)*smoothstep(.991,1.,star)*exp(-36.*dot(fract(tile)-.5,fract(tile)-.5));
  }
  return col;
}

void main() {
  vec2 screen=uv+uJitter;
  vec3 ro=uCamera;
  vec3 rd=normalize(uView*vec3((screen-uOrigin)*uScale,-1.));
  vec3 sun=normalize(vec3(uLight.x*min(.78,uScale.x*.88),uLight.y-.27,-uLight.z) + vec3(0.,0.,1e-5));
  vec3 light=normalize(vec3(uLight.x*2.1,uLight.y*1.45+.19,-uLight.z*.18) + vec3(0.,0.,1e-5));
  float mu=dot(rd,sun);
  bool composite=screen.x>=uSplit;
  vec3 sky=atmosphere(rd,sun);

  // Zero-safe inverse ray direction prevents Inf/NaN slab intersections
  vec3 safeRd=vec3(
    abs(rd.x)<1e-5 ? (rd.x>=0. ? 1e-5 : -1e-5) : rd.x,
    abs(rd.y)<1e-5 ? (rd.y>=0. ? 1e-5 : -1e-5) : rd.y,
    abs(rd.z)<1e-5 ? (rd.z>=0. ? 1e-5 : -1e-5) : rd.z
  );
  vec3 inv=1./safeRd;
  vec3 a=(-bounds-ro)*inv, b=(bounds-ro)*inv;
  vec3 nearT=min(a,b), farT=max(a,b);
  float start=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
  float end=min(farT.x,min(farT.y,farT.z));
  float slope=dot(rd,vec3(.81,0.,.586));
  if (abs(slope) > 1e-5) {
    float crossing=-cut(ro)/slope;
    if(slope<0.) start=max(start,crossing);
    else end=min(end,crossing);
  }
  float rand=hash(gl_FragCoord.xy+uPhase);
  float dt=uQuality==0 ? .16 : uQuality==1 ? .106 : .082;
  float t=start+dt*rand;
  float trans=1.;
  vec3 scatter=vec3(0.);
  float g=clamp(dot(rd,light),-.99,.999);
  float phase=.70*phaseHG(g,.52)+.18*phaseHG(g,-.18)+.12*phaseHG(g,.87)*uSilverLining;
  float rim=phaseHG(mu,.81)*uSilverLining;
  float dist=0.;
  float extinction=uDensity*(uForm==7? 2.55:13.8);
  if(uDensity==0.) end=start;

  for(int i=0;i<144;i++){
    if(t>=end || trans<.009) break;
    vec3 p=ro+rd*t;
    float sd=field(p);
    if(sd<-.56){
      t+=max(.17,-sd*.675);
      continue;
    }
    float v=density(p,true);
    if(v>.002){
      float tau=0.;
      float l=.07;
      vec3 s=p;
      for(int j=0;j<6;j++){
        if(j>=4 && uQuality==0)break;
        s+=light*l;
        tau+=(j<=uQuality?density(s,j==0):coarse(s))*l;
        l*=1.79;
      }
      tau*=extinction;
      float top=density(p+vec3(0.,.34,0.),false)*.55+coarse(p+vec3(0.,1.,0.))*.45;
      float height=smoothstep(-1.75,2.45,p.y);
      float exposure=(.10+.90*height)*(1.-.85*top);
      // Deepen ominous 5PM Malaysian monsoon slate-indigo bellies vs sunlit anvil crowns
      vec3 stormBelly=uBase*mix(vec3(.78,.86,1.08),vec3(.42,.55,.88),clamp((uStormDepth-.8)*.75,0.,1.));
      vec3 ambient=mix(stormBelly*.68,uSky*.56,exposure);
      vec3 direct=uSun*(.53*phase*exp(-tau)+.026*rim*exp(-tau*1.45));
      vec3 multi=uSun*(.138*phaseHG(g,.26)*exp(-.39*tau)+.034*exp(-.138*tau));
      float powder=1.-.52*exp(-v*3.8);
      vec3 radiance=direct*powder;
      if(composite) {
        radiance+=(ambient+multi*powder)+uHorizon*.012*exp(-abs(p.y+1.7));
        // Multi-pocket internal sheet lightning discharge centered at uFlashPos
        float boltDist = length((p - uFlashPos) * vec3(1.05, .78, .85));
        float boltDist2 = length((p - (uFlashPos + vec3(1.6, -.5, -.4))) * vec3(1.15, .9, .9));
        radiance+=vec3(.34,.62,1.)*uFlash*(exp(-boltDist*1.32)+.55*exp(-boltDist2*1.65));
        // Pearlescent tropical Pileus iridescence along thin sunlit upper caps
        if(uIridescence > 0.01 && p.y > 0.75) {
          float capMask = smoothstep(.75, 2.2, p.y) * smoothstep(.42, .05, v) * exp(-tau * .65);
          vec3 prism = .5 + .5 * cos(vec3(0., 2.09, 4.18) + p.y * 4.5 + mu * 6.5);
          radiance += prism * capMask * uIridescence * .28;
        }
      }
      if(cut(p)>-.14 && composite) {
        float sliceFace=smoothstep(-.14,-.035,cut(p));
        radiance=mix(radiance,ambient*1.45+direct*powder+multi+.09*vec3(.45,.91,1.)*v,sliceFace);
      }
      float opacity=1.-exp(-v*extinction*dt);
      float weight=trans*opacity;
      scatter+=weight*radiance;
      dist+=weight*t;
      trans*=1.-opacity;
    }
    t+=dt;
  }

  vec3 scene=sky*trans+scatter;
  if(composite){
    // Hanging monsoon virga rain shafts beneath dense tropical clouds
    if (uVirga > 0.01 && (uForm == 0 || uForm == 4 || uForm == 6)) {
      float underBand = smoothstep(.04, -.16, rd.y) * smoothstep(-.36, -.12, rd.y);
      float column = exp(-pow((rd.x - .04) * 3.1, 2.));
      float streak = noise3(vec3(rd.x * 16. + rd.y * 4. - uWind * .25, rd.y * 2.5 - uWind * .6, .4)).r + .5;
      float rainVeil = underBand * column * smoothstep(.36, .88, streak) * uVirga * .24;
      scene = mix(scene, mix(uBase * 2.2 + uMid * .16, uHorizon * .32, .35), clamp(rainVeil, 0., .55));
    }
    scene+=uMid*.011*(1.-trans)*smoothstep(6.,16.,dist);
    scene+=uSun*(.088*exp(-13.2*length(rd-sun))+.62*exp(-length(rd-sun)*75.));
    scene+=uHorizon*.165*exp(-abs(rd.y+.226)*28.);
    vec2 delta=(rd-sun).xy;
    float theta=atan(delta.y,delta.x);
    float shafts=noise3(vec3(theta*.89,.25,.34+uWind*.03)).y;
    scene+=uSun*.118*(.46+shafts)*exp(-7.6*length(delta))*(1.-smoothstep(-.12,.24,rd.y));
  }
  fragColor=vec4(sqrt(max(scene,vec3(0.))*.22),1.);
}
