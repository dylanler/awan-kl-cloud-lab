#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D uFrame, uHistory;
uniform vec2 uJitter, uTexel;
uniform float uBlend;
void main() {
  vec2 pos=uv-uJitter;
  vec2 delta=fract(pos/uTexel)-.5;
  vec3 now=texture(uFrame,pos-delta*uTexel*(.51*uBlend)).rgb;
  vec3 last=texture(uHistory,uv).rgb;

  float kernel=exp(-13.*dot(delta,delta));
  fragColor=vec4(mix(now,last,min(.973,uBlend*(1.-.48*kernel))),1.);
}
