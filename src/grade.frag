#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D uFrame;
uniform vec2 uTexel;
uniform float uSplit;
uniform float uExposure;

vec3 aces(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}

void main(){
  vec3 c=texture(uFrame,uv).rgb;
  vec3 crossBlur=.25*(texture(uFrame,uv+vec2(uTexel.x,0.)).rgb+texture(uFrame,uv-vec2(uTexel.x,0.)).rgb+
             texture(uFrame,uv+vec2(0.,uTexel.y)).rgb+texture(uFrame,uv-vec2(0.,uTexel.y)).rgb);
  // Suppress sharpening on noisy thin fringes & low-res upscale texels while preserving cauliflower detail
  vec3 diff = c - crossBlur;
  float edgeEnergy = length(diff);
  float upscaleDamp = 1. - smoothstep(0.0014, 0.0024, uTexel.x);
  float wispGuard = smoothstep(0.015, 0.085, dot(crossBlur, vec3(.33))) * (1. - smoothstep(.07, .22, edgeEnergy));
  float strength = (1. - smoothstep(.36, .68, max(crossBlur.r, crossBlur.b))) * wispGuard * upscaleDamp;
  c = mix(c, crossBlur, (1. - upscaleDamp) * .35);
  c = max(c + .65 * strength * diff, vec3(0.));
  c=c*c/.22;
  if(uv.x>=uSplit){
    vec3 bloom=max(crossBlur*crossBlur/.22-.56,0.);
    c+=bloom*.105;
  }
  c *= max(0.5, uExposure);
  c=pow(aces(c),vec3(.525));
  // Subtle Black Myth filmic shadow-cool / highlight-warm micro split tone
  float luma = dot(c, vec3(.2126, .7152, .0722));
  c += vec3(-.006, .002, .014) * (1. - smoothstep(0., .32, luma));
  c *= 1. - .31 * dot(uv - .5, uv - .5);
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  fragColor=vec4(clamp(c + grain * .014, 0., 1.), 1.);
}
