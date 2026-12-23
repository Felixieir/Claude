// Himmel, Sonne/Mond, Sterne, Tag-Nacht-Verlauf, Lichter, Wolken
import * as THREE from '../../vendor/three.module.min.js';
import { ENV, NOISE } from './env.js'; import { KU, kitMaterial } from './kit.js'; import { buildProp } from './models_props.js';
const C = c => new THREE.Color(c), _a = C('#000'), _b = C('#000'), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const N_TOP = C('#0a1433'), N_HOR = C('#2a3f74'), DUSK_H = C('#ff9a5a'), DUSK_T = C('#5a5a9a'), MOON = C('#8fb0ff'), DUSK_S = C('#ff9a50');
export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...ENV, uNoise: { value: NOISE }, uMoon: { value: new THREE.Vector3(-.45, .5, -.6).normalize() }, uStars: { value: 0 }, uTint: { value: C('#a07bff') } }, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}',
      fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uTop,uHor,uSunDir,uSunCol,uMoon,uTint; uniform float uTime,uNight,uStars,uCloud,uFlash; uniform sampler2D uNoise;
      float h1(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.55,y),.7)); if(d.y<0.) c=mix(uHor,uHor*.8,min(1.,-d.y*4.));
        float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,350.)*3.+pow(s,24.)*.22+pow(s,5.)*.10)*(1.-uNight);
        float m=max(dot(d,uMoon),0.); vec3 mc=vec3(.86,.92,1.); float disc=smoothstep(.99885,.9991,m); float cr=texture2D(uNoise,d.xy*4.).r; c+=mc*(disc*(.75+.5*cr)*1.3+pow(m,90.)*.28)*max(uNight,uStars*.6);
        if(uStars>.02&&d.y>0.){ vec3 q=d*170.; vec3 g=floor(q); float r=h1(g); vec3 f=fract(q)-.5; float st=step(.988,r)*smoothstep(.28,.02,length(f)); st*=.55+.45*sin(uTime*(1.+r*3.)+r*80.); c+=vec3(.8,.88,1.)*st*uStars*1.7*smoothstep(0.,.2,d.y);
          float mw=texture2D(uNoise,d.xz*.55/(d.y+.6)).r*texture2D(uNoise,d.zx*.9/(d.y+.6)+.3).g; float band=exp(-pow(dot(d,normalize(vec3(.6,.3,-.7)))*2.8,2.)); c+=mix(vec3(.25,.3,.6),uTint*.6,.5)*band*mw*uStars*.9; }
        vec2 uv=d.xz/(d.y+.16)*.09; float n=texture2D(uNoise,uv+uTime*.0012).r*.6+texture2D(uNoise,uv*2.7-uTime*.002).g*.4; float cl=smoothstep(.62-uCloud*.32,.86-uCloud*.18,n)*smoothstep(.02,.22,d.y); vec3 cc=mix(uHor*1.05+.08,vec3(1.),.35*(1.-uNight)); cc=mix(cc,uTop*1.6+.04,uNight*.7); c=mix(c,cc,cl*.62); c+=uFlash*vec3(.5,.55,.8)*(.25+cl);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; Object.assign(this.sun.shadow, { bias: -.0004, normalBias: .05 }); this.sun.shadow.mapSize.set(2048, 2048); scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#8a7a58', 1.2); scene.add(this.hemi); scene.fog = new THREE.FogExp2('#bfe0f0', .0045);
    this.night = 0; this.gloom = 0; this.cloudMesh = [];
    this.cmat = kitMaterial({ lambert: true, transparent: true, opacity: .9 }); this.shadowR = 0;
  }
  setRegion(st) {
    this.st = st; for (const c of this.cloudMesh) { c.removeFromParent(); c.dispose(); } this.cloudMesh = []; this.top = C(st.top); this.hor = C(st.hor); this.sunC = C(st.sun); this.fogC = C(st.fog); this.dome.material.uniforms.uTint.value.set(st.hor);
    const kinds = ['cloud_a', 'cloud_b', 'cloud_c'], n = 7; this.clouds = []; for (const [k, id] of kinds.entries()) { const m = new THREE.InstancedMesh(buildProp(id), this.cmat, n); m.frustumCulled = false; m.castShadow = false; m.renderOrder = 5; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 60 + Math.random() * 150; this.clouds.push({ m, i, x: Math.sin(a) * r, z: Math.cos(a) * r, y: 34 + Math.random() * 16, s: 1.3 + Math.random() * 2, r: Math.random() * 6 }); m.setColorAt(i, C(st.cloud)); } this.scene.add(m); this.cloudMesh.push(m); }
  }
  /** p: Tagesfortschritt 0–1, night: 0/1 Ziel, focus: Kameraziel, dist: Kameraabstand */
  update(dt, p, isNight, focus, dist, wx) {
    const st = this.st, k = 1 - Math.exp(-dt * .9); this.night += ((isNight ? 1 : 0) - this.night) * k; this.gloom += (wx.gloom - this.gloom) * (1 - Math.exp(-dt * .5)); const n = Math.max(this.night, st.night), nv = this.night, g = this.gloom; this.n = n;
    const pd = Math.min(1, p), ang = (.14 + .7 * pd) * Math.PI, el = Math.sin(ang), dusk = Math.max(ss(.6, .3, el), ss(.0, .5, nv) * ss(1, .5, nv)) * (1 - ss(.6, 1, nv)) * (st.night > .5 ? .3 : 1);
    const L = ENV.uSunDir.value; if (nv < .5) L.set(Math.cos(ang) * .85, Math.max(.32, el), .5).normalize(); else L.set(-.5, .82, .38).normalize();
    const swap = Math.abs(1 - 2 * nv); // Lichtwechsel Sonne ↔ Mond ohne Sprung
    _a.copy(this.sunC).lerp(DUSK_S, dusk * .75); _b.copy(MOON); const day = nv < .5; this.sun.color.copy(day ? _a : _b); const I = day ? st.sunI * (1 - g * .6) * (1 - .25 * dusk) : 1.35 * (1 - g * .35); this.sun.intensity = I * Math.min(1, swap * 1.6 + .02);
    ENV.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3); ENV.uNight.value = n; KU.uNight.value = Math.max(ss(.2, .7, nv), st.night, g * .5, dusk * .7);
    const T = ENV.uTop.value.copy(this.top).lerp(DUSK_T, dusk * .4).lerp(N_TOP, n * .92), H = ENV.uHor.value.copy(this.hor).lerp(DUSK_H, dusk * .62).lerp(N_HOR, n * .88); if (n > .3) { T.lerp(this.top, (n - .3) * .12); H.lerp(this.hor, (n - .3) * .12); }
    const gr = (T.r + T.g + T.b) / 3 * .8, hg = (H.r + H.g + H.b) / 3 * .8; T.lerp(_a.setRGB(gr * .85, gr * .92, gr), g * .8); H.lerp(_a.setRGB(hg * .9, hg * .95, hg), g * .75);
    const F = ENV.uFogCol.value.copy(this.fogC).lerp(DUSK_H, dusk * .35).lerp(N_HOR, n * .85).lerp(H, .5); this.scene.fog.color.copy(F); const fd = (.0017 + wx.fog * .010) * st.fogD * (1 + n * .25); ENV.uFog.value += (fd - ENV.uFog.value) * Math.min(1, dt); this.scene.fog.density = ENV.uFog.value;
    this.hemi.color.copy(T).lerp(H, .55).lerp(_a.set('#ffffff'), .3 * (1 - n)); this.hemi.groundColor.set(st.dirt).lerp(_a.set('#26305a'), n * .75); this.hemi.intensity = (st.hemi * (1 - g * .15) * (1 - n) + 1.55 * n) + ENV.uFlash.value * 3; ENV.uAmb.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * .5);
    KU.uRim.value.copy(day ? H : MOON); KU.uRimI.value = .22 + .2 * n; ENV.uCloud.value = .3 + g * .7; this.dome.material.uniforms.uStars.value = Math.max(ss(.45, 1, nv), st.night > .5 ? .9 : 0) * (1 - g * .85); this.dome.position.set(0, 0, 0);
    // Schattenkamera folgt dem Blickpunkt, auf Texel gerastet
    const R = Math.round(Math.min(98, Math.max(26, dist * 1.05)) / 6) * 6, sc = this.sun.shadow.camera; if (R !== this.shadowR) { this.shadowR = R; Object.assign(sc, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 320 }); sc.updateProjectionMatrix(); this.sun.shadow.normalBias = .02 + R * .0016; }
    const tx = 2 * R / this.sun.shadow.mapSize.x, fx = Math.round(focus.x / tx / 4) * tx * 4, fz = Math.round(focus.z / tx / 4) * tx * 4; this.sun.target.position.set(fx, 2, fz); this.sun.position.set(fx + L.x * 150, 2 + L.y * 150, fz + L.z * 150);
    // Wolken ziehen
    const o = this._o || (this._o = new THREE.Object3D()); for (const c of this.clouds) { c.x += dt * (1.1 + ENV.uWind.value * .5); if (c.x > 190) c.x = -190; o.position.set(c.x, c.y, c.z); o.rotation.y = c.r; const e = Math.min(1, (190 - Math.abs(c.x)) / 40), cd = Math.hypot(c.x - focus.x, c.z - focus.z); o.scale.setScalar(Math.max(.001, c.s * e * Math.min(1, Math.max(0, (cd - 42) / 25)))); o.updateMatrix(); c.m.setMatrixAt(c.i, o.matrix); } for (const m of this.cloudMesh) m.instanceMatrix.needsUpdate = true;
  }
}
