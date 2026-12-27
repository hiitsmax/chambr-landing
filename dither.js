// The dither of the app (components/DitherField.tsx, components/Portrait.tsx), for a page that scrolls.
// One grain is 2 CSS pixels. Each canvas has one pixel for each grain, and CSS makes it large again: nothing is ever scaled by a fraction.
export const GRAIN = 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const HEAD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 res; uniform float t;
float b2(vec2 a){a=mod(floor(a),2.);return fract(a.x/2.+a.y*a.y*.75);}
float b4(vec2 a){return b2(.5*a)*.25+b2(a);}
float b8(vec2 a){return b4(.5*a)*.25+b2(a);}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+19.)*.15;}
`;

function program(el, frag, names) {
  const gl = el.getContext("webgl2", { antialias: false, premultipliedAlpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
  if (!gl) return null;
  el.addEventListener("webglcontextlost", (e) => e.preventDefault());
  el.addEventListener("webglcontextrestored", () => location.reload());
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1);}"], [gl.FRAGMENT_SHADER, HEAD + frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  return { gl, u: Object.fromEntries(["res", "t", ...names].map((k) => [k, gl.getUniformLocation(p, k)])) };
}
function fit(el, gl, w, h) {
  const cw = Math.ceil(w / GRAIN), ch = Math.ceil(h / GRAIN);
  el.width = cw; el.height = ch;
  el.style.width = `${cw * GRAIN}px`; el.style.height = `${ch * GRAIN}px`;
  gl.viewport(0, 0, cw, ch);
  return [cw, ch];
}

// The ground: slow noise in four flat inks, the wordmark, and a tide of blue that rises over the orange.
export function ground(el) {
  const p = program(el, `
uniform float word, heat, blue, flow; uniform vec2 mouse; uniform sampler2D tex;
void main(){
  vec2 g=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y); g=floor(g); vec2 uv=vec2(g.x/res.x,1.-g.y/res.y);
  float b=b8(g)+.008, asp=res.x/res.y; vec2 p=vec2(uv.x*asp,uv.y);
  float sp=flow;
  vec2 w=vec2(fbm(p*1.6+sp),fbm(p*1.6-sp+4.));
  float f=fbm(p*2.2+w*(1.6+heat*1.8)+vec2(0,-sp)), m=exp(-7.*distance(p,vec2(mouse.x*asp,mouse.y)));
  f+=.16*sin(9.*f+t*.3)*heat;
  float dark=smoothstep(.50,.98,f+(1.-uv.y)*.24+m*.10), lite=smoothstep(.50,.12,f-uv.y*.10-m*.22);
  bool sea=clamp((blue*1.9-uv.y-(f-.5)*.9)*1.6,0.,1.)>b;
  vec3 c=sea?vec3(.624,.847,.918):vec3(.941,.376,.169);
  if(dark*.9>b) c=sea?vec3(.271,.706,.855):vec3(.780,.255,.090);
  if(lite*.85>b) c=sea?vec3(.827,.922,.941):vec3(1.,.604,.384);
  float gone=1.-word; vec2 q=uv+(w-.5)*(.012+.30*gone*gone)+vec2(0,.10*gone);
  float k=texture(tex,vec2(q.x,1.-q.y)).r;
  k*=(.80+.55*fbm(p*3.+sp*3.)-m*.55)*smoothstep(0.,.55,word);
  if(k>b) c=vec3(.118,.051,.024);
  o=vec4(c,1);
}`, ["word", "heat", "blue", "flow", "mouse"]);
  if (!p) return null;
  const { gl, u } = p;
  return {
    size() {
      const [w, h] = fit(el, gl, innerWidth, innerHeight);
      gl.uniform2f(u.res, w, h);
      const ink = document.createElement("canvas"); ink.width = w; ink.height = h;
      const c = ink.getContext("2d");
      c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 100px Newsreader";
      const size = Math.min((w * 0.86 / c.measureText("chambr").width) * 100, h * 0.62);
      c.font = `700 ${size}px Newsreader`; c.filter = "blur(1.2px)";
      c.fillText("chambr", w / 2, h * 0.27 + size * 0.3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
    },
    paint({ t, flow, word, heat, blue, mouse }) {
      gl.uniform1f(u.flow, flow);
      gl.uniform1f(u.t, t); gl.uniform1f(u.word, word); gl.uniform1f(u.heat, heat); gl.uniform1f(u.blue, blue); gl.uniform2f(u.mouse, mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// The wall: all the faces on one canvas. "stage" goes from 0 to 4 and each whole number is one way to print a face:
// noise, blocks, dots, engraved lines, the 8×8 Bayer grain of the app. "come" and "leave" let the squares arrive and go.
export function wall(el) {
  const p = program(el, `
uniform float side, pan, stage, come, leave; uniform vec3 atlas; uniform vec2 pointer; uniform ivec3 seats[3]; uniform sampler2D tex;
float face(float i, vec2 at){ // 0 is ink, 1 is paper
  vec2 cell=vec2(mod(i,atlas.x),floor(i/atlas.x)), q=clamp(at,.012,.988);
  return texture(tex,(cell+q)/atlas.xy).r;
}
void main(){
  vec2 g=floor(vec2(gl_FragCoord.x,res.y-gl_FragCoord.y));
  float x0=floor((res.x-ceil(res.x/side)*side)*.5), col=floor((g.x-x0)/side), dir=mod(col,2.)<.5?-1.:1.;
  float gy=g.y+floor(dir*pan*side), row=floor(gy/side);
  vec2 l=vec2(g.x-x0-col*side,gy-row*side);
  float who=mod(row+col*17.+atlas.z*4.,atlas.z), mine=-1.;
  for(int i=0;i<3;i++) if(ivec2(col,row)==seats[i].xy){ mine=float(i); who=float(seats[i].z); }
  vec2 tile=vec2(col,row); float r=h(tile+3.7), b=b8(l)+.008;
  vec2 px=g-pointer*res; float near=smoothstep(side*1.7,side*.3,length(px));
  // The change runs over the wall as a wave, and each square crosses from one print to the next through the grain.
  float k=clamp(stage+.30-r*.22-(g.x/res.x)*.38+near*.9*step(stage,3.6),0.,4.);
  float s=floor(k)+(smoothstep(.55,1.,fract(k))>b?1.:0.); s=min(s,4.);
  float v; vec3 paper, ink;
  if(s<.5){ float f=face(who,(l+.5)/side); v=mix(h(l+floor(t*9.)*7.1+r*50.),f,.42)>b?1.:0.; paper=vec3(1.,.604,.384); ink=vec3(.659,.204,.063); }
  else if(s<1.5){ vec2 q=floor(l/4.); float f=face(who,(q*4.+2.)/side); v=f>b4(q)+.03?1.:0.; paper=vec3(1.,.604,.384); ink=vec3(.118,.051,.024); }
  else if(s<2.5){ vec2 a=mat2(.7071,-.7071,.7071,.7071)*l/5.; vec2 q=floor(a)+.5; vec2 c=mat2(.7071,.7071,-.7071,.7071)*q*5.; float f=face(who,c/side); v=distance(a,q)>sqrt(1.-f)*.64?1.:0.; paper=vec3(.624,.847,.918); ink=vec3(.027,.188,.247); }
  else if(s<3.5){ float f=face(who,(l+.5)/side); float y=l.y+sin(l.x*.13+t*.6+r*6.)*1.5+(f-.5)*3.; v=abs(fract(y/4.)-.5)*2.>(1.-f)*1.02?1.:0.; paper=vec3(.827,.922,.941); ink=vec3(.055,.404,.518); }
  else { float f=face(who,(l+.5)/side)+sin(l.y*.18-t*4.)*.06; v=f>b?1.:0.; float c=mine>=0.?mine:mod(col+row,3.); paper=c<.5?vec3(.624,.847,.918):c<1.5?vec3(.271,.706,.855):vec3(.827,.922,.941); ink=c<1.5?vec3(.027,.188,.247):vec3(.055,.404,.518); }
  float a=smoothstep(0.,.35,come*1.35-r*.6-(1.-g.y/res.y)*.4); if(mine<0.) a*=1.-smoothstep(0.,.35,leave*1.35-r*.95);
  float e=h(g*.731+tile); // the squares go away grain by grain
  o=a>mix(b,e,.5)?vec4(mix(ink,paper,v),1.):vec4(0.);
}`, ["side", "pan", "stage", "come", "leave", "atlas", "pointer", "seats"]);
  if (!p) return null;
  const { gl, u } = p;
  let w = 1, h = 1, side = 72, people = [], cols = 18, rows = 16, at = { pan: 0 }, seats = [];
  const column = (x) => { const x0 = Math.floor((w - Math.ceil(w / side) * side) * 0.5); return Math.floor((x - x0) / side); };
  const row = (col, y, pan) => Math.floor((y + Math.floor((((col % 2) + 2) % 2 ? 1 : -1) * pan * side)) / side);
  return {
    load(img, data) {
      ({ people, cols, rows } = data);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.uniform3f(u.atlas, cols, rows, people.length);
    },
    // "end": the pan at which the three seats must be in their places.
    size(cw, ch, end, ids) {
      [w, h] = fit(el, gl, cw, ch);
      side = cw < 700 ? 50 : Math.round(clamp(cw / 10.5, 120, 190) / 2 / 2) * 2;
      gl.uniform2f(u.res, w, h); gl.uniform1f(u.side, side);
      const mid = column(w / 2), step = cw < 700 ? 1 : 2, y = h * (cw < 700 ? 0.3 : 0.42);
      seats = ids.map((id, i) => { const c = mid + (i - 1) * step; return [c, row(c, y, end), people.findIndex((p) => p[0] === id)]; });
      gl.uniform3iv(u["seats"], seats.flat());
    },
    paint(s) {
      at = s;
      for (const k of ["t", "pan", "stage", "come", "leave"]) gl.uniform1f(u[k], s[k]);
      gl.uniform2f(u.pointer, s.pointer[0], s.pointer[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // Who is under a point, in CSS pixels of the canvas.
    who(x, y) {
      const c = column(x / GRAIN), r = row(c, y / GRAIN, at.pan), seat = seats.find((s) => s[0] === c && s[1] === r);
      if (at.leave > 0.4 && !seat) return "";
      const n = people.length;
      return people[seat ? seat[2] : (((r + c * 17) % n) + n) % n]?.[1] ?? "";
    },
  };
}

const B2 = [0, 2, 3, 1];
const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
  const x = i & 7, y = i >> 3;
  return (B2[(y & 1) * 2 + (x & 1)] * 16 + B2[((y >> 1) & 1) * 2 + ((x >> 1) & 1)] * 4 + B2[(y >> 2) * 2 + (x >> 2)] + 0.5) / 64;
});
const photos = new Map();
const load = (id) => { const img = new Image(); img.src = `assets/${id}.webp`; return img.decode().then(() => img); };
const photo = (id) => {
  if (!photos.has(id)) photos.set(id, load(id).catch(() => new Promise((r) => setTimeout(r, 800)).then(() => load(id))).catch((e) => { photos.delete(id); throw e; })); // a request can get lost: ask twice
  return photos.get(id);
};

// One face in one ink, the CSS color of the canvas. here: 0 is nothing, 1 is the whole face; between them it condenses out of noise.
export class Face {
  constructor(el, cell = GRAIN) { this.el = el; this.cell = cell; this.ctx = el.getContext("2d"); this.now = ""; this.light = null; this.told = ""; }
  async show(id) {
    if (this.now === id) return;
    this.now = id;
    this.img = this.light = null; // never the old face under the new name
    this.ctx.clearRect(0, 0, this.el.width, this.el.height);
    const img = await photo(id).catch(() => null);
    if (this.now === id && img) { this.img = img; this.measure(); }
  }
  measure() {
    const { el, img, cell, ctx } = this, w = Math.ceil(el.parentElement.clientWidth / cell), h = Math.ceil(el.parentElement.clientHeight / cell);
    if (!img || !w || !h) return;
    el.width = w; el.height = h; Object.assign(el.style, { width: `${w * cell}px`, height: `${h * cell}px` });
    const k = Math.max(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k;
    ctx.drawImage(img, (w - iw) / 2, Math.max(h - ih, Math.min(0, h / 2 - ih * 0.42)), iw, ih);
    const px = ctx.getImageData(0, 0, w, h).data;
    this.light = Float32Array.from({ length: w * h }, (_, i) => px[i * 4] / 255);
    this.out = ctx.createImageData(w, h);
    const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
    for (let i = 0; i < w * h; i++) this.out.data.set([r, g, b, 0], i * 4);
    this.told = "";
    this.draw(...(this.last ?? [1, 0, false]));
  }
  draw(here = 1, ms = 0, alive = false) {
    this.last = [here, ms, alive];
    const told = alive || (here > 0 && here < 1) ? `${here} ${Math.floor(ms / 50)}` : `${here}`; // 20 frames a second, and none for a face at rest
    if (!this.light || told === this.told) return;
    this.told = told;
    const { width: w, height: h } = this.el, d = this.out.data, q = 1 - (1 - here) ** 3;
    for (let y = 0; y < h; y++) {
      const lift = alive ? Math.sin(y * 0.09 - ms * 0.004) * 0.13 : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let l = this.light[i] + lift;
        if (q < 1) l = l * q + (1 - q) * (0.55 + Math.random() * 0.6);
        d[i * 4 + 3] = here > 0 && l < BAYER[(y & 7) * 8 + (x & 7)] ? 255 : 0;
      }
    }
    this.ctx.putImageData(this.out, 0, 0);
  }
}
