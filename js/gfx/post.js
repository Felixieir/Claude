// HDR-Nachbearbeitung: Bloom (Kawase/Tent-Kette), Tonemapping, Farbabstimmung, Vignette
import * as THREE from '../../vendor/three.module.min.js';
const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.on = true; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vU;' + f, depthTest: false, depthWrite: false, ...o });
    this.down = M({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, 'uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=texture2D(t,vU).rgb*4.; c+=texture2D(t,vU+px*vec2(1.,1.)).rgb+texture2D(t,vU+px*vec2(-1.,1.)).rgb+texture2D(t,vU+px*vec2(1.,-1.)).rgb+texture2D(t,vU-px).rgb; c/=8.; c=min(c,vec3(12.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th+.7,l); } gl_FragColor=vec4(c,1.); }');
    this.up = M({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, 'uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vU+px*vec2(-1.,0.)).rgb*2.+texture2D(t,vU+px*vec2(1.,0.)).rgb*2.+texture2D(t,vU+px*vec2(0.,1.)).rgb*2.+texture2D(t,vU+px*vec2(0.,-1.)).rgb*2.+texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+px*vec2(1.,-1.)).rgb+texture2D(t,vU+px*vec2(-1.,1.)).rgb; gl_FragColor=vec4(c/12.*k,1.); }', { blending: THREE.AdditiveBlending, transparent: true });
    this.fin = M({ t: { value: null }, b: { value: null }, uB: { value: .55 }, uSat: { value: 1.1 }, uVig: { value: .3 }, uTintC: { value: new THREE.Vector3(1, 1, 1) } }, `uniform sampler2D t,b; uniform float uB,uSat,uVig; uniform vec3 uTintC; void main(){ vec3 c=texture2D(t,vU).rgb+texture2D(b,vU).rgb*uB; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.)*uTintC; vec2 q=vU-.5; c*=1.-dot(q,q)*uVig*1.6; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`); this.fin.toneMapped = true;
  }
  size(w, h, aa) { this.w = w; this.h = h; for (const t of [this.main, ...(this.ch || [])]) t?.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: aa }); this.ch = []; for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.ch.push(new THREE.WebGLRenderTarget(w, h, o)); } }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; if (!this.on) { r.setRenderTarget(null); r.render(scene, cam); return; } r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); const info = [r.info.render.calls, r.info.render.triangles]; const ac = r.autoClear; r.autoClear = false; let src = this.main;
    for (let i = 0; i < this.ch.length; i++) { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : .92; this.pass(this.down, this.ch[i]); src = this.ch[i]; }
    for (let i = this.ch.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = this.ch[i].texture; u.px.value.set(1 / this.ch[i].width, 1 / this.ch[i].height); u.k.value = .85; this.pass(this.up, this.ch[i - 1]); }
    this.fin.uniforms.t.value = this.main.texture; this.fin.uniforms.b.value = this.ch[0].texture; this.pass(this.fin, null); r.autoClear = ac; this.info = info;
  }
}
