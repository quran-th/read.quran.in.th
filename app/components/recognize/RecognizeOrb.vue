<script setup lang="ts">
/**
 * The voice-search cloud orb: domain-warped fractal noise in a WebGL fragment shader. The mic never moves the
 * clouds directly; it drives the glow outside, and loud peaks give the clouds a gust that coasts to a stop.
 */
const props = defineProps<{
  /** 0–1, how far the colour has risen; eased toward it */
  fill: number;
  /** Mic level 0–1 (dB-mapped); only read while listening */
  level: number;
  listening: boolean;
  /** Searching: no spin or swirl, the clouds keep their calm drift and the glow breathes */
  busy: boolean;
  grey: boolean;
}>();

// Sage, on a white ground in both themes, like a lit sphere
const PALETTE = ["#ffffff", "#8fd0b1", "#0a7d5a", "#ffffff"];

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes,uOff;uniform float uT,uFill,uGrey,uPuff;uniform vec3 uBase,uMid,uDeep,uHi;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
 vec2 p=gl_FragCoord.xy/uRes*2.-1.;
 float d=length(p);
 if(d>1.){gl_FragColor=vec4(0.);return;}
 vec2 q=p;
 float t=uT*.18;
 vec2 w=vec2(fbm(q*1.5+uOff*.6+vec2(t,-t)),fbm(q*1.5+uOff*.6+vec2(-t*.7,t*1.1)+5.2));
 float n=fbm(q*1.7+w*(1.5+uPuff)+uOff+vec2(0.,-uT*.22));
 float line=mix(-1.05,.25,pow(clamp(uFill,0.,1.),.42));
 float m=1.-smoothstep(-.22,.22,p.y-line+(n-.5)*1.);
 vec3 cloud=mix(uMid,uDeep,smoothstep(.32,.78,n));
 cloud=mix(cloud,uBase,smoothstep(.42,.22,n)*.55);
 cloud=mix(cloud,uHi,smoothstep(.6,.86,fbm(q*3.+w*2.+uT*.12))*.55);
 vec3 col=mix(uBase,cloud,m);
 col=mix(col,uHi,(1.-m)*smoothstep(.5,.8,n)*.6);
 col=mix(col,uMid,(1.-m)*smoothstep(.35,.8,n)*.5);
 float g=dot(col,vec3(.299,.587,.114));
 col=mix(col,vec3(g),uGrey);
 float aa=smoothstep(1.,.985,d);
 gl_FragColor=vec4(col*aa,aa);
}`;

const canvas = ref<HTMLCanvasElement | null>(null);
const glow = ref<HTMLElement | null>(null);
const webgl = ref(true);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

let gl: WebGLRenderingContext | null = null;
let uniforms: Record<string, WebGLUniformLocation | null> = {};
let raf = 0;
let last = 0;
const reduce = import.meta.client && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const s = {
  lv: 0, fill: props.fill, grey: props.grey ? 0.85 : 0, t: 0, speed: 0.4, br: 0,
  gust: { target: [0, 0], v: [0, 0], off: [0, 0], puff: 0, puffT: 0, cool: 0, prev: 0 },
};

function setup(): boolean {
  const cv = canvas.value;
  if (!cv) return false;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = cv.clientWidth || 200;
  cv.width = Math.round(size * dpr);
  cv.height = Math.round(size * dpr);
  const ctx = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  if (!ctx) return false;
  const compile = (type: number, src: string) => {
    const sh = ctx.createShader(type)!;
    ctx.shaderSource(sh, src);
    ctx.compileShader(sh);
    return sh;
  };
  const program = ctx.createProgram()!;
  ctx.attachShader(program, compile(ctx.VERTEX_SHADER, VERTEX));
  ctx.attachShader(program, compile(ctx.FRAGMENT_SHADER, FRAGMENT));
  ctx.linkProgram(program);
  if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) {
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
    return false;
  }
  ctx.useProgram(program);
  ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer());
  ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW);
  const loc = ctx.getAttribLocation(program, "a");
  ctx.enableVertexAttribArray(loc);
  ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
  uniforms = Object.fromEntries(["uRes", "uOff", "uPuff", "uT", "uFill", "uGrey", "uBase", "uMid", "uDeep", "uHi"].map((k) => [k, ctx.getUniformLocation(program, k)]));
  const pal = PALETTE.map(rgb);
  ctx.uniform3fv(uniforms.uBase!, pal[0]!);
  ctx.uniform3fv(uniforms.uMid!, pal[1]!);
  ctx.uniform3fv(uniforms.uDeep!, pal[2]!);
  ctx.uniform3fv(uniforms.uHi!, pal[3]!);
  gl = ctx;
  return true;
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  const k = (rate: number) => Math.min(1, dt * rate);
  const level = props.listening ? props.level : 0;
  // Fast enough to track syllables (~50 ms up, ~150 ms down) without flicker
  s.lv += (level - s.lv) * k(level > s.lv ? 20 : 7);
  s.fill += (props.fill - s.fill) * k(1.2);
  // Greys slowly when it needs the reader, but colour comes back fast (~0.3 s) once they answer
  const greyT = props.grey ? 0.85 : 0;
  s.grey += (greyT - s.grey) * k(greyT < s.grey ? 10 : 1.5);
  // Drift eases between phases and never follows the mic, so the clouds stay calm
  const speedT = 0.4 * (1 - s.grey * 0.5);
  s.speed += (speedT - s.speed) * k(0.5);
  if (!reduce) s.t += dt * s.speed;

  // Gusts: a loud peak pushes the clouds, easing in and coasting to a stop, at most one every 0.7 s
  const g = s.gust;
  g.cool -= dt;
  if (props.listening && !reduce && s.lv > 0.72 && s.lv > g.prev && g.cool <= 0) {
    const a = Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const f = 0.35 + (s.lv - 0.72) * 1.6;
    g.target[0]! += Math.cos(a) * f;
    g.target[1]! -= Math.sin(a) * f;
    g.puffT = Math.min(0.9, g.puffT + 0.5);
    g.cool = 0.7;
  }
  g.prev = s.lv;
  const decay = Math.exp(-dt * 1.4);
  g.target[0]! *= decay;
  g.target[1]! *= decay;
  g.puffT *= Math.exp(-dt * 1.1);
  for (let i = 0; i < 2; i++) {
    g.v[i]! += (g.target[i]! - g.v[i]!) * k(3);
    g.off[i]! += g.v[i]! * dt;
  }
  g.puff += (g.puffT - g.puff) * k(2.5);

  // About a 4.4 s breath while searching
  const busy = props.busy && !reduce;
  const breatheT = busy ? 0.5 + 0.5 * Math.sin(now / 700) : 0;
  s.br += (breatheT - s.br) * k(busy ? 6 : 2);
  const glowLevel = Math.max(s.lv, s.br * 0.7);
  if (glow.value) {
    glow.value.style.transform = `scale(${(1 + glowLevel * 0.5).toFixed(4)})`;
    glow.value.style.opacity = (0.35 + glowLevel * 0.65).toFixed(3);
  }

  if (!gl || !canvas.value) return;
  gl.viewport(0, 0, canvas.value.width, canvas.value.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uniforms.uRes!, canvas.value.width, canvas.value.height);
  gl.uniform2f(uniforms.uOff!, g.off[0]!, g.off[1]!);
  gl.uniform1f(uniforms.uPuff!, g.puff);
  gl.uniform1f(uniforms.uT!, s.t);
  gl.uniform1f(uniforms.uFill!, s.fill);
  gl.uniform1f(uniforms.uGrey!, s.grey);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function run() {
  if (raf) return;
  last = 0;
  raf = requestAnimationFrame(frame);
}
function pause() {
  cancelAnimationFrame(raf);
  raf = 0;
}
function onVisibility() {
  if (document.hidden) pause();
  else run();
}

// iOS can drop the context in the background or under memory pressure: show the static orb until it returns
function onContextLost(e: Event) {
  e.preventDefault();
  gl = null;
  webgl.value = false;
}
function onContextRestored() {
  webgl.value = setup();
}

onMounted(() => {
  webgl.value = setup();
  canvas.value?.addEventListener("webglcontextlost", onContextLost);
  canvas.value?.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibility);
  run();
});

onBeforeUnmount(() => {
  pause();
  document.removeEventListener("visibilitychange", onVisibility);
  canvas.value?.removeEventListener("webglcontextlost", onContextLost);
  canvas.value?.removeEventListener("webglcontextrestored", onContextRestored);
  // iOS caps live WebGL contexts, so give this one back rather than waiting for GC
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  gl = null;
});
</script>

<template>
  <div class="relative size-[200px]" aria-hidden="true">
    <span ref="glow" class="orb-glow absolute inset-0 rounded-full will-change-transform" />
    <span class="orb-ripple absolute inset-0 rounded-full opacity-0" :class="{ 'is-on': busy }" />
    <span class="orb-ripple orb-ripple-2 absolute inset-0 rounded-full opacity-0" :class="{ 'is-on': busy }" />
    <canvas
      ref="canvas"
      class="relative z-[1] block size-[200px] rounded-full shadow-[0_10px_36px_-8px_color-mix(in_srgb,var(--color-accent)_28%,transparent),0_2px_8px_rgba(17,20,24,0.06)] dark:shadow-none"
      :class="webgl ? '' : 'orb-fallback'"
      :style="!webgl && grey ? { filter: 'grayscale(0.85)' } : undefined"
    />
  </div>
</template>

<style scoped>
.orb-glow {
  background: radial-gradient(circle, color-mix(in srgb, var(--color-accent) 30%, transparent) 50%, color-mix(in srgb, var(--color-accent) 12%, transparent) 62%, transparent 71%);
  opacity: 0.35;
}
.orb-ripple {
  background: radial-gradient(circle, transparent 58%, color-mix(in srgb, var(--color-accent) 30%, transparent) 68%, transparent 71%);
}
.orb-ripple.is-on {
  animation: orb-ripple 2.4s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
}
.orb-ripple-2.is-on {
  animation-delay: 1.2s;
}
.orb-fallback {
  background: radial-gradient(circle at 50% 75%, #0a7d5a, #8fd0b1 45%, #ffffff 80%);
  transition: filter 0.6s;
}
@keyframes orb-ripple {
  0% { opacity: 0.9; transform: scale(0.95); }
  100% { opacity: 0; transform: scale(1.55); }
}
@media (prefers-reduced-motion: reduce) {
  .orb-ripple.is-on { animation: none; }
}
</style>
