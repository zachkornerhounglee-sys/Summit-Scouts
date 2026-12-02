// Lightweight, failure-safe sound layer for Summit Scouts.
// All methods are safe when Web Audio is unavailable or blocked by browser policy.
const Sfx = (() => {
  let ac = null, master = null, enabled = true;
  let introNodes = null;
  const emitters = new Map();
  let exert = 0;
  let windLoop = null, fireLoop = null, ambiencePop = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const volume = () => {
    const base = typeof S !== 'undefined' && Number.isFinite(+S.vol) ? +S.vol : .5;
    const fx = typeof S !== 'undefined' && Number.isFinite(+S.sfx) ? +S.sfx : 1;
    return clamp(base * fx, 0, 1);
  };
  function init() {
    if (!enabled || typeof window === 'undefined') return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!ac) {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = volume();
        master.connect(ac.destination);
      }
      return true;
    } catch (e) { console.warn('Audio could not initialise:', e); return false; }
  }
  function resume() {
    try { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); } catch (_) {}
  }
  function introStart() {
    if (!init() || !ac || !master || introNodes) return;
    try {
      resume();
      const now = ac.currentTime, bus = ac.createGain();
      const a = ac.createOscillator(), b = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      a.type = 'sine'; b.type = 'triangle';
      a.frequency.setValueAtTime(46, now); b.frequency.setValueAtTime(49.5, now);
      filter.type = 'lowpass'; filter.frequency.value = 180;
      bus.gain.setValueAtTime(.0001, now); bus.gain.exponentialRampToValueAtTime(.075, now + 2.2);
      a.connect(filter); b.connect(filter); filter.connect(bus); bus.connect(master);
      a.start(now); b.start(now);
      introNodes = { a, b, bus, filter };
    } catch (_) { introNodes = null; }
  }
  function introStop() {
    const n = introNodes; if (!n || !ac) return; introNodes = null;
    try {
      const now = ac.currentTime;
      n.bus.gain.cancelScheduledValues(now);
      n.bus.gain.setTargetAtTime(.0001, now, .24);
      n.a.stop(now + 1.2); n.b.stop(now + 1.2);
      setTimeout(() => { try { n.a.disconnect(); n.b.disconnect(); n.filter.disconnect(); n.bus.disconnect(); } catch (_) {} }, 1400);
    } catch (_) {}
  }
  function introThunder() {
    noise(.85, .075, 230);
    tone(68, .78, .07, 'triangle', .48);
    setTimeout(() => tone(43, .65, .045, 'sine', .62), 170);
  }
  function vol() { try { if (master && ac) master.gain.setTargetAtTime(volume(), ac.currentTime, .04); } catch (_) {} }
  function tone(freq = 180, dur = .08, gain = .08, type = 'sine', slide = 1) {
    if (!ac || !master || volume() <= 0) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator(), amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(25, freq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freq * slide), now + Math.max(.025, dur));
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(Math.max(.0002, gain) * volume(), now + .008);
      amp.gain.exponentialRampToValueAtTime(.0001, now + Math.max(.035, dur));
      osc.connect(amp); amp.connect(master);
      osc.start(now); osc.stop(now + Math.max(.04, dur) + .02);
      osc.onended = () => { try { osc.disconnect(); amp.disconnect(); } catch (_) {} };
    } catch (_) {}
  }
  function noise(dur = .045, gain = .025, cutoff = 900) {
    if (!ac || !master || volume() <= 0) return;
    try {
      const n = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, n, ac.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
      src.buffer = buf; filter.type = 'lowpass'; filter.frequency.value = cutoff;
      amp.gain.value = gain * volume(); src.connect(filter); filter.connect(amp); amp.connect(master);
      src.start(); src.onended = () => { try { src.disconnect(); filter.disconnect(); amp.disconnect(); } catch (_) {} };
    } catch (_) {}
  }
  function surfaceAt(y, ny = 1) {
    if (typeof Zone !== 'undefined' && Zone.at) {
      const z = Zone.at(y);
      if (z === 'alpine' || z === 'caldera' && y > 120) return 'snow';
      if (z === 'desert') return 'sand';
    }
    if (typeof Weather !== 'undefined' && Weather.st && Weather.st.rain > .45) return 'wet';
    return ny < .45 ? 'rock' : 'dirt';
  }
  function thump(f = 90, t = .12, v = .3) { tone(f, t, clamp(v, 0, .5), 'triangle', .55); }
  function step(surface = 'dirt', running = false, _pos = null, gain = 1) {
    const f = surface === 'snow' ? 150 : surface === 'wet' ? 105 : surface === 'sand' ? 125 : 85;
    noise(running ? .075 : .045, .012 * clamp(gain, 0, 1.5) * (running ? 1.35 : 1), f * 5);
    tone(f, .045, .009 * clamp(gain, 0, 1.5), 'sine', .8);
  }
  function grab() { noise(.045, .018, 650); tone(210, .06, .018, 'triangle', .65); }
  function rope(kind = 'click') { if (kind === 'creak') tone(115, .2, .045, 'sawtooth', .7); else tone(540, .045, .025, 'triangle', .55); }
  function ping() { tone(780, .11, .035, 'sine', 1.4); }
  function fanfare() { tone(520,.16,.035,'triangle',1.25); setTimeout(() => tone(660,.2,.035,'triangle',1.25), 100); setTimeout(() => tone(880,.3,.035,'triangle',1.1), 210); }
  function summitLevel(x = 0) { if (x > .75) tone(430 + x * 180, .12, .018, 'sine', 1.05); }
  function loopNoise(filterType, frequency, q = .6) {
    if (!ac || !master) return null;
    try {
      const length = Math.max(1, Math.floor(ac.sampleRate * 2)), buffer = ac.createBuffer(1, length, ac.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (.72 + .28 * Math.sin(i / length * Math.PI));
      const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
      src.buffer = buffer; src.loop = true; filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = q; amp.gain.value = .0001;
      src.connect(filter); filter.connect(amp); amp.connect(master); src.start();
      return { src, filter, amp };
    } catch (_) { return null; }
  }
  function ensureAmbience() {
    if (!ac || !master) return;
    if (!windLoop) windLoop = loopNoise('lowpass', 440, .45);
    if (!fireLoop) fireLoop = loopNoise('bandpass', 780, .55);
  }
  function update(dt) {
    const p = typeof Ctx !== 'undefined' ? Ctx.P : null;
    if (p) {
      const hanging = !!(p.hand && (p.hand[0] || p.hand[1]));
      const oneHand = hanging && !(p.hand[0] && p.hand[1]);
      const target = clamp((1 - (p.st || 0) / 100) * .45 + (hanging ? .18 : 0) + (oneHand ? .18 : 0), 0, 1);
      exert += (target - exert) * Math.min(1, Math.max(0, dt) * 2.8);
    } else exert *= .96;
    Sfx.exert = exert;
    if (!ac || !master || !enabled) return;
    ensureAmbience();
    const now = ac.currentTime, W = typeof Weather !== 'undefined' && Weather.st ? Weather.st : { wind: .15, storm: 0, rain: 0 };
    const amb = clamp(typeof S !== 'undefined' && Number.isFinite(+S.amb) ? +S.amb : 1, 0, 1);
    const wind = clamp((.002 + (W.wind || 0) * .008 + (W.storm || 0) * .014 + (W.rain || 0) * .004) * amb, 0, .032);
    if (windLoop) { windLoop.amp.gain.setTargetAtTime(wind, now, .75); windLoop.filter.frequency.setTargetAtTime(260 + (W.wind || 0) * 560 + (W.storm || 0) * 260, now, .8); }
    let fireNear = 1e9;
    if (p && typeof Ctx !== 'undefined' && Ctx.FIRES) for (const f of Ctx.FIRES) fireNear = Math.min(fireNear, Math.sqrt(f.pos.distanceToSquared(p.p)));
    const fire = Number.isFinite(fireNear) ? clamp(1 - fireNear / 28, 0, 1) : 0;
    if (fireLoop) fireLoop.amp.gain.setTargetAtTime(.0001 + fire * .012 * amb, now, .45);
    ambiencePop -= Math.max(0, dt);
    if (amb > .01 && fire > .05 && ambiencePop <= 0) { ambiencePop = 1.8 + Math.random() * 3.2; noise(.025 + Math.random() * .035, .004 * fire * amb, 1500); }
  }
  return {
    get on() { return enabled; }, get exert() { return exert; }, set exert(v) { exert = Number.isFinite(v) ? v : 0; },
    init, resume, vol, update, surfaceAt, thump, step, grab, introStart, introStop, introThunder,
    emitter(id, pos, kind, range) { emitters.set(id, { pos, kind, range }); },
    clearEmitters() { emitters.clear(); },
    bird(kind) { tone(kind === 'eagle' ? 900 : 1250, .12, .006, 'sine', 1.2); },
    animal(kind) { tone(kind === 'goat' ? 270 : 190, .16, .009, 'sine', .9); },
    ramWarning() { tone(118, .26, .035, 'triangle', .72); setTimeout(() => tone(92, .2, .025, 'sawtooth', .82), 95); },
    ramCharge() { tone(72, .34, .045, 'sawtooth', 1.8); noise(.16, .018, 420); },
    ramImpact() { noise(.18, .065, 260); tone(58, .26, .075, 'triangle', .52); },
    cook() { tone(520, .09, .026, 'triangle', 1.35); setTimeout(() => tone(760, .12, .022, 'sine', 1.18), 90); noise(.045, .009, 1700); },
    camp() { tone(310, .18, .018, 'sine', .82); setTimeout(() => tone(420, .2, .015, 'sine', 1.08), 110); },
    pebbles(_pos, n = 2) { noise(.09, .009 * clamp(n, 1, 5), 1200); },
    rockfall() { noise(.22, .035, 500); tone(65, .25, .035, 'triangle', .55); },
    rustle() { noise(.09, .012, 1800); },
    fanfare, rope, ping,
    emote(_pos, kind) { if (kind === 'highfive') thump(280, .08, .045); else tone(380, .055, .012, 'sine', 1.1); },
    voice() {}, voiceOff() {}, voicePos() {},
    summitLevel,
    setEnabled(v) { enabled = !!v; if (!enabled && master) master.gain.value = 0; else vol(); }
  };
})();
