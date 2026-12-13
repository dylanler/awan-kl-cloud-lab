#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D uFrame;
uniform vec2 uTexel;
uniform float uSplit;
vec3 aces(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  vec3 c=texture(uFrame,uv).rgb;
  vec3 crossBlur=.25*(texture(uFrame,uv+vec2(uTexel.x,0.)).rgb+texture(uFrame,uv-vec2(uTexel.x,0.)).rgb+
             texture(uFrame,uv+vec2(0.,uTexel.y)).rgb+texture(uFrame,uv-vec2(0.,uTexel.y)).rgb);
  // Preserve the soft roll-off around very bright sun and moon discs.
  float strength=1.-smoothstep(.36,.68,max(crossBlur.r,crossBlur.b));
  c=max(c+.87*strength*(c-crossBlur),vec3(0.));
  c=c*c/.22;
  if(uv.x>=uSplit){
    // The neighboring HDR samples also give us a local bloom estimate.
    vec3 bloom=max(crossBlur*crossBlur/.22-.58,0.);
    c+=bloom*.09;
  }
  c=pow(aces(c),vec3(.53));
  c*=1.-.34*dot(uv-.5,uv-.5);
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  fragColor=vec4(c+grain*.024,1.);
}
