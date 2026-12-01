// 30-second lore intro for Summit Scouts. Runs over the live expedition world;
// the menu camera yields to this controller until the player skips or it ends.
// Public API (unchanged): Intro.play() -> Promise<skipped>, Intro.camera(cam, dt) -> bool, Intro.playing
//
// What the cutscene does:
//  I   THE STORM   : fade up from black on the open sea, lightning, a burning cargo plane roars overhead trailing fire
//  II  THE WRECK   : camera swings to the crash site just as the plane hits (fireball + thunder + camera shake), wreck keeps burning
//  III THE MOUNTAINS: high curved crane shot revealing the massif
//  IV  THE FIRE    : low sweeping pass around the summit fire, then a pull-back to the title card
// Camera moves follow curved paths (quadratic beziers through "via" points) with a delayed look-target for a cinematic feel,
// plus handheld drift, dutch-angle roll, thunder shake, floating embers, film grain, a typewriter caption and a progress line.
const Intro = (() => {
  const DURATION = 30;
  const LINES = [
    { at: 0,    kicker: 'CHAPTER I \u00B7 THE STORM',     title: 'THE STORM TOOK THE PLANE.',        sub: 'A single island. A long way from home.' },
    { at: 5.5,  kicker: 'CHAPTER II \u00B7 THE WRECK',    title: 'FOUR SCOUTS. ONE ISLAND.',         sub: 'The wreck was only the beginning.' },
    { at: 10.5, kicker: 'CHAPTER III \u00B7 THE MOUNTAINS', title: 'SIX MOUNTAINS RISE THROUGH THE FOG.', sub: 'Each summit hides a fire.' },
    { at: 17,   kicker: 'CHAPTER IV \u00B7 THE FIRE',     title: 'REACH THE FIRE.',                  sub: 'When the flame is found, the fog will carry you on.' },
    { at: 24,   title: 'SUMMIT SCOUTS', sub: 'FOUR SCOUTS. ONE ISLAND. HOLD ON.', titleCard: true }
  ];
  const PLANE_T0 = 0.4, PLANE_T1 = 7.0;   // seconds the plane is in the air (impact at PLANE_T1)
  let state = null;
  let root = null;
  let style = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const bez = (A, V, B, k) => { const u = 1 - k; return vec(u * u * A.x + 2 * u * k * V.x + k * k * B.x, u * u * A.y + 2 * u * k * V.y + k * k * B.y, u * u * A.z + 2 * u * k * V.z + k * k * B.z); };
  const grainURL = () => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>') + '")';

  // ------------------------------------------------------------------ shots
  function buildShots() {
    const spawn = SPAWN.clone();
    const summit = vec(PX, PEAK, PZ);
    const down = vec(spawn.x - summit.x, 0, spawn.z - summit.z);
    if (down.lengthSq() < .01) down.set(0, 0, 1);
    down.normalize();
    const side = vec(-down.z, 0, down.x);
    const wreck = LV && LV.crash ? LV.crash.clone() : spawn.clone();
    const fire = SUMFIRE && SUMFIRE.pos ? SUMFIRE.pos.clone() : summit.clone();
    const mid = spawn.clone().lerp(summit, .48);

    // I: low over the sea, looking up the coast as the plane comes over
    const seaPos = spawn.clone().addScaledVector(down, 112).addScaledVector(side, 18);
    seaPos.y = Math.max(4, spawn.y + 1.3);
    const seaLook = spawn.clone(); seaLook.y += 30;

    // II: swing round the burning wreck (B is the pass-through point of the curve)
    const wreckA = wreck.clone().addScaledVector(side, 18).addScaledVector(down, 9); wreckA.y += 8;
    const wreckB = wreck.clone().addScaledVector(side, -15).addScaledVector(down, 4); wreckB.y += 6.5;
    const wreckLook = wreck.clone(); wreckLook.y += 1.4;

    // III: crane up and reveal the massif
    const revealPos = mid.clone().addScaledVector(side, 126).addScaledVector(down, -34);
    revealPos.y = Math.max(PEAK * .6 + 48, spawn.y + 95);
    const revealLook = mid.clone(); revealLook.y = PEAK * .52;
    const revealVia = wreckA.clone().lerp(revealPos, .5); revealVia.y += 26; revealVia.addScaledVector(side, -40);

    // IV: low pass round the summit fire
    const firePosA = fire.clone().addScaledVector(side, 24).addScaledVector(down, 8); firePosA.y += 10;
    const firePosB = fire.clone().addScaledVector(side, -18).addScaledVector(down, 13); firePosB.y += 7;
    const fireLook = fire.clone(); fireLook.y += 1.5;

    const finalePos = mid.clone().addScaledVector(side, 105).addScaledVector(down, -18);
    finalePos.y = Math.max(PEAK * .62 + 56, spawn.y + 100);
    const finaleLook = mid.clone(); finaleLook.y = PEAK * .48;
    const sweepVia = fire.clone().addScaledVector(side, -34).addScaledVector(down, -6); sweepVia.y += 20;

    const plane = {
      from: spawn.clone().addScaledVector(down, 330).addScaledVector(side, -30).setY(Math.max(spawn.y + 120, 120)),
      to: wreck.clone().setY(wreck.y + 2)
    };

    return { plane, shots: [
      { at: 0,    pos: seaPos,    look: seaLook,    fov: 72, roll: .06 },
      { at: 5.5,  pos: wreckA,    look: wreckLook,  fov: 58, roll: 0,  via: null, viaIn: wreckB },
      { at: 10.5, pos: revealPos, look: revealLook, fov: 70, roll: -.03, via: revealVia },
      { at: 17,   pos: firePosA,  look: fireLook,   fov: 54, roll: .04, via: firePosB },
      { at: 24,   pos: finalePos, look: finaleLook, fov: 66, roll: 0,  via: sweepVia },
      { at: 30,   pos: finalePos.clone().addScaledVector(side, 20), look: finaleLook, fov: 72, roll: 0 }
    ] };
  }

  // ------------------------------------------------------------------ 3D extras (plane, trail, fireball, embers)
  function buildPlane() {
    const g = new THREE.Group();
    const dark = new THREE.MeshBasicMaterial({ color: 0x1b2128 }), mid = new THREE.MeshBasicMaterial({ color: 0x2c343d });
    const part = (geom, m, x, y, z) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); g.add(o); return o; };
    part(new THREE.CylinderGeometry(2.1, 2.1, 14, 12).rotateX(Math.PI / 2), mid, 0, 0, 0);            // fuselage (nose = +Z for lookAt)
    part(new THREE.ConeGeometry(2.1, 4.5, 12).rotateX(Math.PI / 2), mid, 0, 0, 9.2);                    // nose
    part(new THREE.BoxGeometry(15, .26, 3.2), dark, 0, -.5, .8);                                        // wings
    part(new THREE.BoxGeometry(.3, 3.3, 2.6), dark, 0, 2.9, -6);                                        // fin
    part(new THREE.BoxGeometry(6, .2, 1.8), dark, 0, 1.1, -6.3);                                        // tailplane
    for (const sx of [-1, 1]) part(new THREE.CylinderGeometry(.45, .45, 2.4, 8).rotateX(Math.PI / 2), dark, sx * 4.8, -.9, 1.6);
    return g;
  }
  function glowSprite(col, size) {
    const m = new THREE.SpriteMaterial({ map: (typeof Props !== 'undefined' && Props.glowTex) || null, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    const s = new THREE.Sprite(m); s.scale.setScalar(size); s.visible = false; s.renderOrder = 800; return s;
  }
  function buildExtras(sc, plan) {
    const ex = { sc, items: [], plane: null, trail: null, fire: null, glowA: null, embers: null };
    const add = o => { sc.add(o); ex.items.push(o); return o; };
    ex.plane = add(buildPlane()); ex.plane.visible = false; ex.plane.position.copy(plan.plane.from);
    ex.glowA = [add(glowSprite(0xff8a30, 9)), add(glowSprite(0xff8a30, 9))];
    ex.fire = add(glowSprite(0xffa040, 10));
    const N = 240, tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const tp = new THREE.Points(tg, new THREE.PointsMaterial({ map: (typeof Props !== 'undefined' && Props.glowTex) || null, size: 3.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    tp.frustumCulled = false; tp.renderOrder = 799; add(tp);
    ex.trail = { pts: tp, N, age: new Float32Array(N).fill(99), head: 0, acc: 0 };
    const EN = 140, eg = new THREE.BufferGeometry(), off = new Float32Array(EN * 3), spd = new Float32Array(EN);
    for (let i = 0; i < EN; i++) { off[i * 3] = (Math.random() - .5) * 60; off[i * 3 + 1] = (Math.random() - .5) * 30; off[i * 3 + 2] = (Math.random() - .5) * 60; spd[i] = .3 + Math.random() * .9; }
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EN * 3), 3));
    const ep = new THREE.Points(eg, new THREE.PointsMaterial({ map: (typeof Props !== 'undefined' && Props.glowTex) || null, color: 0xffb060, size: .32, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    ep.frustumCulled = false; ep.renderOrder = 798; add(ep);
    ex.embers = { pts: ep, N: EN, off, spd };
    return ex;
  }
  function disposeExtras(ex) {
    if (!ex) return;
    for (const o of ex.items) {
      ex.sc.remove(o);
      o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    }
  }
  const _w = new THREE.Vector3(), _l = new THREE.Vector3();
  function extrasStep(s, cam, dt) {
    const ex = s.ex; if (!ex) return;
    const plan = s.plan.plane, pl = ex.plane, T = ex.trail;
    // plane flight: curved descent that steepens toward the crash
    const u = clamp((s.t - PLANE_T0) / (PLANE_T1 - PLANE_T0), 0, 1);
    const at = k => vec(mix(plan.from.x, plan.to.x, k), mix(plan.from.y, plan.to.y, Math.pow(k, 1.7)), mix(plan.from.z, plan.to.z, k));
    const flying = s.t >= PLANE_T0 && u < 1;
    pl.visible = flying;
    if (flying) {
      pl.position.copy(at(u)); pl.lookAt(at(Math.min(1, u + .02)));
      pl.rotateZ(Math.sin(s.t * 2.1) * .35 + u * 1.4);                 // damaged, rolling
      for (let k = 0; k < 2; k++) {
        const g = ex.glowA[k]; pl.updateMatrixWorld(true); _w.set(k ? 4.8 : -4.8, -.9, -1.2); pl.localToWorld(_w);
        g.position.copy(_w); g.visible = true; g.material.opacity = .85 + Math.random() * .15; g.scale.setScalar(7 + Math.random() * 3);
        // emit trail particles
        T.acc += dt * 70; while (T.acc >= 1) { T.acc -= 1; const h = T.head; T.head = (h + 1) % T.N; T.age[h] = 0;
          const a = T.pts.geometry.attributes.position; a.setXYZ(h, _w.x + (Math.random() - .5) * 1.2, _w.y + (Math.random() - .5) * 1.2, _w.z + (Math.random() - .5) * 1.2); }
      }
    } else for (const g of ex.glowA) g.visible = false;
    // trail ageing: fire -> ember red -> gone
    { const col = T.pts.geometry.attributes.color, pos = T.pts.geometry.attributes.position;
      for (let i = 0; i < T.N; i++) { T.age[i] += dt; const k = clamp(1 - T.age[i] / 2.2, 0, 1);
        col.setXYZ(i, k * 1.0, k * k * .55, k * k * k * .18); if (k > 0) pos.setY(i, pos.getY(i) + dt * 1.6); }
      col.needsUpdate = true; pos.needsUpdate = true; }
    // impact
    if (!s.impact && s.t >= PLANE_T1) {
      s.impact = true; s.impactT = s.t; flash();
      ex.fire.position.copy(plan.to); ex.fire.position.y += 3; ex.fire.visible = true;
    }
    if (s.impact) {
      const k = s.t - s.impactT, big = Math.exp(-k * 1.4), flick = .85 + Math.sin(s.t * 17) * .08 + Math.sin(s.t * 29) * .06;
      ex.fire.scale.setScalar(12 + big * 70 + flick * 6);
      ex.fire.material.opacity = clamp(.45 * flick + big * .6, 0, 1);
    }
    // embers drift around the camera (lighter at the start, warm once the wreck is burning)
    const E = ex.embers, ea = E.pts.geometry.attributes.position;
    for (let i = 0; i < E.N; i++) {
      let x = E.off[i * 3] + Math.sin(s.t * .6 + i) * dt * 2, y = E.off[i * 3 + 1] + E.spd[i] * dt * 1.6, z = E.off[i * 3 + 2] + Math.cos(s.t * .5 + i * 2) * dt * 2;
      if (y > 15) y -= 30; E.off[i * 3] = x; E.off[i * 3 + 1] = y; E.off[i * 3 + 2] = z;
      ea.setXYZ(i, cam.position.x + x, cam.position.y + y, cam.position.z + z);
    }
    ea.needsUpdate = true; E.pts.material.opacity = clamp((s.t - 5) / 3, 0, 1) * .75;
  }

  // ------------------------------------------------------------------ DOM
  function addStyle() {
    if (style) return;
    style = document.createElement('style');
    style.textContent = `
      #ss-intro{position:fixed;inset:0;z-index:25;overflow:hidden;display:block;opacity:0;pointer-events:auto;color:#f4ecd6;font-family:Georgia,'Times New Roman',serif;background:transparent;transition:opacity .9s ease}
      #ss-intro.on{opacity:1}
      #ss-intro .ss-vignette{position:absolute;inset:0;background:linear-gradient(180deg,#08111a9c 0%,transparent 24%,transparent 62%,#06101bc4 100%),radial-gradient(ellipse at 50% 48%,transparent 25%,#050b14a8 100%);pointer-events:none}
      #ss-intro .ss-grain{position:absolute;inset:-60px;background-image:${grainURL()};opacity:.09;mix-blend-mode:overlay;pointer-events:none;animation:ssg .55s steps(5) infinite}
      @keyframes ssg{0%{transform:translate(0,0)}20%{transform:translate(-31px,17px)}40%{transform:translate(23px,-29px)}60%{transform:translate(-17px,-23px)}80%{transform:translate(29px,25px)}100%{transform:translate(0,0)}}
      #ss-intro .ss-black{position:absolute;inset:0;background:#02050a;opacity:1;pointer-events:none;transition:opacity 1.8s ease}
      #ss-intro .ss-top,#ss-intro .ss-bottom{position:absolute;left:0;right:0;height:clamp(22px,5vh,58px);background:#080b12e8;transform:scaleY(0);transition:transform .7s cubic-bezier(.2,.8,.2,1)}
      #ss-intro .ss-top{top:0;transform-origin:top}#ss-intro .ss-bottom{bottom:0;transform-origin:bottom}
      #ss-intro.on .ss-top,#ss-intro.on .ss-bottom{transform:scaleY(1)}
      #ss-intro .ss-prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:#f4ecd61a;pointer-events:none}
      #ss-intro .ss-prog i{display:block;height:100%;width:0;background:#e5bd78;box-shadow:0 0 8px #e5bd78aa}
      #ss-intro .ss-copy{position:absolute;left:7vw;right:7vw;bottom:clamp(86px,15vh,150px);max-width:1000px;margin:auto;text-align:left;text-shadow:0 3px 12px #000,0 1px 2px #000;transition:opacity .35s,transform .5s;transform:translateY(12px)}
      #ss-intro.on .ss-copy{transform:translateY(0)}
      #ss-intro .ss-kicker{font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.34em;color:#e5bd78;margin-bottom:12px}
      #ss-intro .ss-heading{font-weight:700;font-size:clamp(24px,4.3vw,52px);line-height:1.08;letter-spacing:.045em;margin:0;max-width:1000px;min-height:1.1em}
      #ss-intro .ss-sub{font:500 clamp(13px,1.5vw,17px)/1.5 system-ui,sans-serif;letter-spacing:.035em;color:#e7e0d1;margin:12px 0 0;max-width:650px;opacity:0;transition:opacity .8s ease}
      #ss-intro .ss-skip{position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));font:700 10px/1.4 system-ui,sans-serif;letter-spacing:.16em;color:#f4ecd6b8;text-shadow:0 2px 6px #000;user-select:none}
      #ss-intro .ss-title{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:radial-gradient(ellipse at center,#07101a18 0%,#07101a62 62%,#07101a9c 100%);opacity:0;transition:opacity 1.2s ease}
      #ss-intro .ss-title.show{opacity:1}
      #ss-intro .ss-title b{font:900 clamp(42px,9vw,100px)/.95 system-ui,sans-serif;letter-spacing:-.055em;color:#f4ecd6;text-shadow:0 5px 0 #0005,0 12px 35px #000a;transform:scale(1.06);transition:transform 6s cubic-bezier(.2,.7,.2,1)}
      #ss-intro .ss-title.show b{transform:scale(1)}
      #ss-intro .ss-title em{font:700 clamp(12px,1.7vw,17px)/1.4 system-ui,sans-serif;font-style:normal;letter-spacing:.42em;margin-top:18px;color:#e7c58d;text-shadow:0 3px 10px #000}
      #ss-intro .ss-title small{font:600 11px/1.4 system-ui,sans-serif;letter-spacing:.2em;margin-top:34px;color:#f4ecd6b8}
      #ss-intro .ss-flash{position:absolute;inset:0;background:#dfeaff;opacity:0;pointer-events:none;mix-blend-mode:screen}
      #ss-intro .ss-range{position:absolute;left:0;right:0;bottom:0;width:100%;height:min(34vh,280px);opacity:0;transition:opacity 1.5s;pointer-events:none;filter:blur(1px)}
      #ss-intro .ss-range.show{opacity:.28}
      @media(max-width:600px){#ss-intro .ss-copy{left:7vw;right:7vw;bottom:14vh}#ss-intro .ss-heading{font-size:clamp(23px,7vw,36px)}#ss-intro .ss-skip{font-size:9px}}
    `;
    document.head.appendChild(style);
  }

  function mount() {
    addStyle();
    root = document.createElement('div');
    root.id = 'ss-intro';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Summit Scouts opening cinematic');
    root.innerHTML = `
      <div class="ss-vignette"></div>
      <svg class="ss-range" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 300L0 210 72 165 126 204 205 112 260 185 337 146 402 218 490 102 554 180 626 132 704 218 790 92 850 170 924 120 1002 214 1080 154 1140 194 1200 145 1200 300Z" fill="#07121c"/>
        <path d="M0 300L0 250 110 206 184 234 270 175 346 230 430 188 515 242 608 170 690 226 782 182 860 244 948 164 1038 230 1114 188 1200 222 1200 300Z" fill="#0b1a24"/>
      </svg>
      <div class="ss-grain"></div>
      <div class="ss-top"></div><div class="ss-bottom"></div>
      <div class="ss-copy" aria-live="polite"><div class="ss-kicker">A SUMMIT SCOUTS STORY</div><h2 class="ss-heading"></h2><p class="ss-sub"></p></div>
      <div class="ss-title"><b>SUMMIT<br>SCOUTS</b><em>FOUR SCOUTS. ONE ISLAND.</em><small>THE CLIMB IS JUST BEGINNING</small></div>
      <div class="ss-flash"></div>
      <div class="ss-prog"><i></i></div>
      <div class="ss-black"></div>
      <div class="ss-skip">SPACE / ENTER / ESC &nbsp;\u00B7&nbsp; CLICK TO SKIP</div>`;
    document.body.appendChild(root);
    root.addEventListener('click', onSkip);
    requestAnimationFrame(() => { if (root) { root.classList.add('on'); const b = root.querySelector('.ss-black'); requestAnimationFrame(() => { if (b) b.style.opacity = '0'; }); } });
  }

  function onSkip(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    finish(true);
  }
  function onKey(e) {
    if (!state || !['Space', 'Enter', 'Escape'].includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation(); finish(true);
  }

  function setLine(t) {
    if (!root || !state) return;
    let idx = 0;
    for (let i = 1; i < LINES.length; i++) if (t >= LINES[i].at) idx = i;
    if (idx === state.line) return;
    state.line = idx;
    const line = LINES[idx];
    const copy = root.querySelector('.ss-copy');
    const title = root.querySelector('.ss-title');
    const range = root.querySelector('.ss-range');
    if (line.titleCard) {
      copy.style.opacity = '0';
      state.typing = null;
      title.classList.add('show');
      range.classList.add('show');
      if (!state.fanfare) { state.fanfare = true; try { if (typeof Sfx !== 'undefined' && Sfx.fanfare) Sfx.fanfare(); } catch (_) {} }
    } else {
      title.classList.remove('show');
      range.classList.toggle('show', idx >= 2);
      root.querySelector('.ss-kicker').textContent = line.kicker || 'A SUMMIT SCOUTS STORY';
      state.h.textContent = '';
      state.p.style.opacity = '0'; state.p.textContent = line.sub;
      state.typing = line.title; state.lineT = state.t;
      copy.style.opacity = '1';
    }
  }

  function flash() {
    if (state) state.shake = 1;
    if (!root) return;
    const el = root.querySelector('.ss-flash');
    el.style.transition = 'none'; el.style.opacity = '.72';
    requestAnimationFrame(() => {
      if (!el.isConnected) return;
      el.style.transition = 'opacity .65s ease-out'; el.style.opacity = '0';
    });
    try { if (typeof Sfx !== 'undefined' && Sfx.introThunder) Sfx.introThunder(); } catch (_) {}
  }

  function frame(cam, dt) {
    const s = state;
    dt = Math.max(0, Math.min(.08, dt || 0));
    s.t = Math.min(DURATION, s.t + dt);
    const shots = s.shots;
    let i = 0;
    while (i < shots.length - 2 && s.t > shots[i + 1].at) i++;
    const a = shots[i], b = shots[i + 1], dur = Math.max(.001, b.at - a.at);
    const k = smooth((s.t - a.at) / dur);
    const kl = smooth((s.t - a.at - .3) / Math.max(.001, dur - .3));      // look target lags a little behind the move
    const via = a.via || a.viaIn;
    const p = via ? bez(a.pos, via, b.pos, k) : a.pos.clone().lerp(b.pos, k);
    const target = a.look.clone().lerp(b.look, kl);
    // handheld drift + thunder shake
    const drift = s.t < 10.5 ? .11 : .045;
    p.x += Math.sin(s.t * .72) * drift;
    p.y += Math.sin(s.t * .91) * drift * .6;
    p.z += Math.cos(s.t * .63) * drift;
    s.shake *= Math.exp(-dt * 3.2);
    if (s.shake > .01) { const m = s.shake * .55; p.x += (Math.random() - .5) * m; p.y += (Math.random() - .5) * m; p.z += (Math.random() - .5) * m; }
    cam.position.copy(p);
    cam.lookAt(target);
    cam.rotateZ(mix(a.roll || 0, b.roll || 0, k) + (Math.random() - .5) * s.shake * .02);
    cam.fov = mix(a.fov, b.fov, k);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    setLine(s.t);
    try { extrasStep(s, cam, dt); } catch (e) { if (!s.exErr) { s.exErr = 1; console.warn('[intro extras]', e); } }

    // caption typewriter + progress
    if (s.typing !== null && s.typing !== undefined) {
      const n = Math.min(s.typing.length, Math.floor((s.t - s.lineT) * 38));
      s.h.textContent = s.typing.slice(0, n);
      if (n >= s.typing.length) { s.p.style.opacity = '1'; s.typing = null; }
    }
    if (s.prog) s.prog.style.width = (s.t / DURATION * 100).toFixed(2) + '%';

    if (!s.thunder1 && s.t >= 2.7) { s.thunder1 = true; flash(); }
    if (!s.thunder2 && s.t >= 8.9) { s.thunder2 = true; flash(); }
    if (s.t >= DURATION) { finish(false); return true; }
    return true;
  }

  function finish(skipped) {
    const s = state;
    if (!s) return;
    state = null;
    clearTimeout(s.guard);
    document.removeEventListener('keydown', onKey, true);
    try { disposeExtras(s.ex); } catch (_) {}
    if (root) {
      root.removeEventListener('click', onSkip);
      root.classList.remove('on');
      const old = root;
      root = null;
      setTimeout(() => { if (old.parentNode) old.parentNode.removeChild(old); }, 950);
    }
    try { if (typeof Sfx !== 'undefined' && Sfx.introStop) Sfx.introStop(); } catch (_) {}
    try { if (typeof camera !== 'undefined') { camera.rotation.z = 0; camera.fov = S.fov || 75; camera.updateProjectionMatrix(); } } catch (_) {}
    s.resolve(!!skipped);
  }

  function play() {
    if (state) return state.promise;
    if (typeof THREE === 'undefined' || typeof SPAWN === 'undefined' || !SPAWN) return Promise.resolve(false);
    let resolve;
    const promise = new Promise(r => { resolve = r; });
    const built = buildShots();
    state = { t: 0, line: -1, shots: built.shots, plan: built, promise, resolve, thunder1: false, thunder2: false, fanfare: false, guard: null,
      shake: 0, typing: null, lineT: 0, impact: false, impactT: 0, ex: null, h: null, p: null, prog: null };
    mount();
    state.h = root.querySelector('.ss-heading'); state.p = root.querySelector('.ss-sub'); state.prog = root.querySelector('.ss-prog i');
    try {
      const sc = (typeof Ctx !== 'undefined' && Ctx && Ctx.scene) || null;
      if (sc) state.ex = buildExtras(sc, built);
    } catch (e) { console.warn('[intro extras]', e); state.ex = null; }
    document.addEventListener('keydown', onKey, true);
    try {
      if (typeof Sfx !== 'undefined') {
        if (Sfx.init) Sfx.init();
        if (Sfx.resume) Sfx.resume();
        if (Sfx.introStart) Sfx.introStart();
      }
    } catch (_) {}
    state.guard = setTimeout(() => finish(false), (DURATION + 8) * 1000);
    return promise;
  }

  return {
    camera(cam, dt) { return state ? frame(cam, dt) : false; },
    play,
    get playing() { return !!state; }
  };
})();
