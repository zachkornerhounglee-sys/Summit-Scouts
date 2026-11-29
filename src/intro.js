// 30-second lore intro for Summit Scouts. Runs over the live expedition world;
// the menu camera yields to this controller until the player skips or it ends.
const Intro = (() => {
  const DURATION = 30;
  const LINES = [
    { at: 0,   title: 'THE STORM TOOK THE PLANE.', sub: 'A single island. A long way from home.' },
    { at: 5.5, title: 'FOUR SCOUTS. ONE ISLAND.', sub: 'The wreck was only the beginning.' },
    { at: 10.5,title: 'SIX MOUNTAINS RISE THROUGH THE FOG.', sub: 'Each summit hides a fire.' },
    { at: 17,  title: 'REACH THE FIRE.', sub: 'When the flame is found, the fog will carry you on.' },
    { at: 24,  title: 'SUMMIT SCOUTS', sub: 'FOUR SCOUTS. ONE ISLAND. HOLD ON.', titleCard: true }
  ];
  let state = null;
  let root = null;
  let style = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);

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

    // Begin beyond the foothills, sweep past the crash site, reveal the massif,
    // then make a close orbit of the summit fire before the title card.
    const seaPos = spawn.clone().addScaledVector(down, 112).addScaledVector(side, 18);
    seaPos.y = Math.max(4, spawn.y + 1.3);
    const seaLook = spawn.clone(); seaLook.y += 22;

    const wreckA = wreck.clone().addScaledVector(side, 18).addScaledVector(down, 9); wreckA.y += 8;
    const wreckB = wreck.clone().addScaledVector(side, -15).addScaledVector(down, 4); wreckB.y += 6.5;
    const wreckLook = wreck.clone(); wreckLook.y += 1.4;

    const revealPos = mid.clone().addScaledVector(side, 126).addScaledVector(down, -34);
    revealPos.y = Math.max(PEAK * .6 + 48, spawn.y + 95);
    const revealLook = mid.clone(); revealLook.y = PEAK * .52;

    const firePosA = fire.clone().addScaledVector(side, 24).addScaledVector(down, 8); firePosA.y += 10;
    const firePosB = fire.clone().addScaledVector(side, -18).addScaledVector(down, 13); firePosB.y += 7;
    const fireLook = fire.clone(); fireLook.y += 1.5;

    const finalePos = mid.clone().addScaledVector(side, 105).addScaledVector(down, -18);
    finalePos.y = Math.max(PEAK * .62 + 56, spawn.y + 100);
    const finaleLook = mid.clone(); finaleLook.y = PEAK * .48;

    return [
      { at: 0,    pos: seaPos,    look: seaLook,   fov: 72 },
      { at: 5.5,  pos: wreckA,    look: wreckLook, fov: 58 },
      { at: 10.5, pos: revealPos, look: revealLook,fov: 70 },
      { at: 17,   pos: firePosA,  look: fireLook,  fov: 54 },
      { at: 24,   pos: finalePos, look: finaleLook,fov: 66 },
      { at: 30,   pos: finalePos.clone().addScaledVector(side, 20), look: finaleLook, fov: 72 }
    ];
  }

  function addStyle() {
    if (style) return;
    style = document.createElement('style');
    style.textContent = `
      #ss-intro{position:fixed;inset:0;z-index:25;overflow:hidden;display:block;opacity:0;pointer-events:auto;color:#f4ecd6;font-family:Georgia,'Times New Roman',serif;background:transparent;transition:opacity .9s ease}
      #ss-intro.on{opacity:1}
      #ss-intro .ss-vignette{position:absolute;inset:0;background:linear-gradient(180deg,#08111a9c 0%,transparent 24%,transparent 62%,#06101bc4 100%),radial-gradient(ellipse at 50% 48%,transparent 25%,#050b14a8 100%);pointer-events:none}
      #ss-intro .ss-top,#ss-intro .ss-bottom{position:absolute;left:0;right:0;height:clamp(22px,5vh,58px);background:#080b12e8;transform:scaleY(0);transition:transform .7s cubic-bezier(.2,.8,.2,1)}
      #ss-intro .ss-top{top:0;transform-origin:top}#ss-intro .ss-bottom{bottom:0;transform-origin:bottom}
      #ss-intro.on .ss-top,#ss-intro.on .ss-bottom{transform:scaleY(1)}
      #ss-intro .ss-copy{position:absolute;left:7vw;right:7vw;bottom:clamp(86px,15vh,150px);max-width:1000px;margin:auto;text-align:left;text-shadow:0 3px 12px #000,0 1px 2px #000;transition:opacity .35s,transform .5s;transform:translateY(12px)}
      #ss-intro.on .ss-copy{transform:translateY(0)}
      #ss-intro .ss-kicker{font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.34em;color:#e5bd78;margin-bottom:12px}
      #ss-intro .ss-heading{font-weight:700;font-size:clamp(24px,4.3vw,52px);line-height:1.08;letter-spacing:.045em;margin:0;max-width:1000px}
      #ss-intro .ss-sub{font:500 clamp(13px,1.5vw,17px)/1.5 system-ui,sans-serif;letter-spacing:.035em;color:#e7e0d1;margin:12px 0 0;max-width:650px}
      #ss-intro .ss-skip{position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));font:700 10px/1.4 system-ui,sans-serif;letter-spacing:.16em;color:#f4ecd6b8;text-shadow:0 2px 6px #000;user-select:none}
      #ss-intro .ss-title{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:radial-gradient(ellipse at center,#07101a18 0%,#07101a62 62%,#07101a9c 100%);opacity:0;transition:opacity 1.2s ease}
      #ss-intro .ss-title.show{opacity:1}
      #ss-intro .ss-title b{font:900 clamp(42px,9vw,100px)/.95 system-ui,sans-serif;letter-spacing:-.055em;color:#f4ecd6;text-shadow:0 5px 0 #0005,0 12px 35px #000a}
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
      <div class="ss-top"></div><div class="ss-bottom"></div>
      <div class="ss-copy" aria-live="polite"><div class="ss-kicker">A SUMMIT SCOUTS STORY</div><h2 class="ss-heading"></h2><p class="ss-sub"></p></div>
      <div class="ss-title"><b>SUMMIT<br>SCOUTS</b><em>FOUR SCOUTS. ONE ISLAND.</em><small>THE CLIMB IS JUST BEGINNING</small></div>
      <div class="ss-flash"></div>
      <div class="ss-skip">SPACE / ENTER / ESC &nbsp;·&nbsp; CLICK TO SKIP</div>`;
    document.body.appendChild(root);
    root.addEventListener('click', onSkip);
    requestAnimationFrame(() => { if (root) root.classList.add('on'); });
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
      title.classList.add('show');
      range.classList.add('show');
      if (!state.fanfare) { state.fanfare = true; try { if (typeof Sfx !== 'undefined' && Sfx.fanfare) Sfx.fanfare(); } catch (_) {} }
    } else {
      copy.style.opacity = '0';
      title.classList.remove('show');
      range.classList.toggle('show', idx >= 2);
      const h = root.querySelector('.ss-heading');
      const p = root.querySelector('.ss-sub');
      h.textContent = line.title;
      p.textContent = line.sub;
      requestAnimationFrame(() => { if (root && state) copy.style.opacity = '1'; });
    }
  }

  function flash() {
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
    s.t = Math.min(DURATION, s.t + Math.max(0, Math.min(.08, dt || 0)));
    const shots = s.shots;
    let i = 0;
    while (i < shots.length - 2 && s.t > shots[i + 1].at) i++;
    const a = shots[i], b = shots[i + 1];
    const k = smooth((s.t - a.at) / Math.max(.001, b.at - a.at));
    const p = a.pos.clone().lerp(b.pos, k);
    const target = a.look.clone().lerp(b.look, k);
    // A very small handheld drift gives the shots life without making the camera seasick.
    const drift = s.t < 10.5 ? .11 : .045;
    p.x += Math.sin(s.t * .72) * drift;
    p.y += Math.sin(s.t * .91) * drift * .6;
    p.z += Math.cos(s.t * .63) * drift;
    cam.position.copy(p);
    cam.lookAt(target);
    cam.fov = mix(a.fov, b.fov, k);
    cam.updateProjectionMatrix();
    setLine(s.t);

    if (!s.thunder1 && s.t >= 2.7) { s.thunder1 = true; flash(); }
    if (!s.thunder2 && s.t >= 8.1) { s.thunder2 = true; flash(); }
    if (s.t >= DURATION) { finish(false); return true; }
    return true;
  }

  function finish(skipped) {
    const s = state;
    if (!s) return;
    state = null;
    clearTimeout(s.guard);
    document.removeEventListener('keydown', onKey, true);
    if (root) {
      root.removeEventListener('click', onSkip);
      root.classList.remove('on');
      const old = root;
      root = null;
      setTimeout(() => { if (old.parentNode) old.parentNode.removeChild(old); }, 950);
    }
    try { if (typeof Sfx !== 'undefined' && Sfx.introStop) Sfx.introStop(); } catch (_) {}
    try { if (typeof camera !== 'undefined') { camera.fov = S.fov || 75; camera.updateProjectionMatrix(); } } catch (_) {}
    s.resolve(!!skipped);
  }

  function play() {
    if (state) return state.promise;
    if (typeof THREE === 'undefined' || typeof SPAWN === 'undefined' || !SPAWN) return Promise.resolve(false);
    let resolve;
    const promise = new Promise(r => { resolve = r; });
    state = { t: 0, line: -1, shots: buildShots(), promise, resolve, thunder1: false, thunder2: false, fanfare: false, guard: null };
    mount();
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
