#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 uv;
out vec4 fragColor;
uniform sampler3D uField, uNoise;
uniform vec3 uSky, uBase, uSun, uZenith, uMid, uHorizon;
uniform vec3 uCamera, uSeed, uLight;
uniform mat3 uView;
uniform vec2 uScale, uOrigin, uJitter;
uniform float uPhase, uWind, uDensity, uErode, uSlice, uSplit, uFlash;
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

// The low frequencies move with the main air mass. Small eddies advect
// faster with altitude, breaking up the surface as they pass the updraft.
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

// Distant shadow taps only need the low-frequency extinction field.
float coarse(vec3 p) {
  float d=field(p);
  if(cut(p)>0.||d<-.35) return 0.;
  vec4 n=noise3((p-vec3(.85,.13,-.14)*uWind)*.145+uSeed);
  return smoothstep(-.12,.31,d+uErode*(n.a*.39+n.y*.25-.06));
}

float phaseHG(float v, float g) {
  float k=1.+g*g-2.*g*v;
  return (1.-g*g)/(k*sqrt(k));
}

// High-altitude ice veils, aerial perspective and circumsolar aureole
vec3 atmosphere(vec3 rd, vec3 sun) {
  float y=rd.y+.205;
  float elevation=max(y,0.);
  float d=length(rd-sun);
  float amber=exp(-elevation*14.);
  vec3 col=mix(uMid*.37,uZenith*.55,smoothstep(.04,.53,elevation));
  col=mix(col,uHorizon*.6,amber);
  vec3 r=vec3(rd.x,y+.03,rd.z)/(abs(y+.10)+.26);
  r.z+=uWind*.057;
  vec3 n=vec3(r.x*.34,r.y*1.48,r.z*.61);
  float strand=noise3(n*.57).r*.67+noise3(n*1.4).g*.32+
               noise3(n*3.51).g*.18+noise3(n*8.).x*.083+noise3(n*15.).y*.044;
  float veil=smoothstep(-.06,.38,strand)*(.21+.53*exp(-abs(y-.18)*7.));
  col+=veil*(uSky*.073+uSun*.027*exp(-elevation*4.6));
  // Sunlit strands stretch parallel to the horizon.
  vec3 v=vec3(r.x*.39-uWind*.07,r.y*4.52,r.z*.31)+.82;
  vec4 curl=noise3(v*.4);
  v+=noise3(r*.64).xyz*.10;
  float band=curl.y*.52+noise3(v+curl.xyz*.12).x*.39+noise3(v*2.44+curl.yzx*.13).z*.19+
             noise3(v*5.2+curl.xyz*.32).y*.099+noise3(v*11.+curl.xyz*.57).x*.068;
  float cover=smoothstep(.044,.345,band);
  vec3 lining=mix(uSun*vec3(.23,.194,.174),uMid*.26,smoothstep(.035,.46,band));
  col=mix(col,lining,cover*.9*exp(-elevation*2.5));
  float haze=exp(-abs(y-.134)*6.3);
  vec3 g=vec3(r.x*.66-uWind*.15,y*4.6,r.z*.16);
  vec4 stream=noise3(g*1.06);
  float fine=stream.x*.54+noise3(g*2.9+stream.xyz*.115).y*.39+noise3(g*7.81+stream.yzx*.24).z*.21;
  col+=uSun*vec3(.117,.105,.123)*smoothstep(.11,.38,fine)*haze;
  float glow=exp(-d*7.5);
  col+=uSun*(glow*.037+exp(-d*16.)*.48+exp(-d*73.)*1.9);
  col+=vec3(1.,.89,.74)*dot(uSun,vec3(.5))*(1.-smoothstep(.013,.0165,d))*5.;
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
  vec3 sun=normalize(vec3(uLight.x*min(.78,uScale.x*.88),uLight.y-.27,-uLight.z));
  vec3 light=normalize(vec3(uLight.x*2.1,uLight.y*1.45+.19,-uLight.z*.18));
  float mu=dot(rd,sun);
  bool composite=screen.x>=uSplit;
  vec3 sky=atmosphere(rd,sun);
  vec3 inv=1./rd;
  vec3 a=(-bounds-ro)*inv, b=(bounds-ro)*inv;
  vec3 nearT=min(a,b), farT=max(a,b);
  float start=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
  float end=min(farT.x,min(farT.y,farT.z));
  // Intersect the ray interval analytically with the inspection plane.
  float slope=dot(rd,vec3(.81,0.,.586));
  float crossing=-cut(ro)/slope;
  if(slope<0.) start=max(start,crossing);
  else end=min(end,crossing);
  float rand=hash(gl_FragCoord.xy+uPhase);
  float dt=uQuality==0 ? .16 : uQuality==1 ? .106 : .082;
  float t=start+dt*rand;
  float trans=1.;
  vec3 scatter=vec3(0.);
  float g=clamp(dot(rd,light),-.99,.999);
  float phase=.73*phaseHG(g,.51)+.19*phaseHG(g,-.18)+.08*phaseHG(g,.86);
  float rim=phaseHG(mu,.79);
  float dist=0.;
  float extinction=uDensity*(uForm==7? 2.55:13.5);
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
      // Exponentially distributed secondary samples along the light ray.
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
      float height=smoothstep(-1.6,2.6,p.y);
      float exposure=(.14+.86*height)*(1.-.83*top);
      vec3 ambient=mix(uBase*.71,uSky*.54,exposure);
      vec3 direct=uSun*(.51*phase*exp(-tau)+.018*rim*exp(-tau*1.55));
      // Approximate higher scattering orders with lower attenuation and
      // progressively more isotropic phase functions.
      vec3 multi=uSun*(.136*phaseHG(g,.26)*exp(-.39*tau)+.032*exp(-.138*tau));
      float powder=1.-.49*exp(-v*3.6);
      vec3 radiance=direct*powder;
      if(composite) {
        radiance+=(ambient+multi*powder)+uHorizon*.011*exp(-abs(p.y+1.7));
        radiance+=vec3(.29,.51,1.)*uFlash*exp(-length((p-vec3(-.3,.15,.23))*vec3(1.12,.8,.84))*1.42);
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
    scene+=uMid*.011*(1.-trans)*smoothstep(6.,16.,dist);
    scene+=uSun*(.083*exp(-13.2*length(rd-sun))+.6*exp(-length(rd-sun)*75.));
    scene+=uHorizon*.16*exp(-abs(rd.y+.226)*28.);
    // Sun shafts in suspended moisture at the horizon.
    vec2 delta=(rd-sun).xy;
    float theta=atan(delta.y,delta.x);
    float shafts=noise3(vec3(theta*.89,.25,.34+uWind*.03)).y;
    scene+=uSun*.109*(.46+shafts)*exp(-7.9*length(delta))*(1.-smoothstep(-.12,.24,rd.y));
  }
  fragColor=vec4(sqrt(max(scene,vec3(0.))*.22),1.);
}
