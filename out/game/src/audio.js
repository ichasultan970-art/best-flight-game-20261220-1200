// Kurir Senja — procedural audio. No sound files: a WebAudio graph builds
// the engine hum from oscillators, the wind from filtered noise, and the
// ring chime and landing jingle from short sine bursts. M toggles it.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let enabled = true;
  let started = false;

  function ensure() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows throttle.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 55 * 1.007;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(lp); osc2.connect(lp);
      lp.connect(engineGain); engineGain.connect(master);
      engineOsc.start(); osc2.start();
      // Wind: looped noise buffer through a bandpass.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf; windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
      windSrc.start();
      started = true;
    } catch {
      ctx = null;
    }
  }

  // Called every frame while flying: engine pitch from throttle, wind
  // loudness from speed, both silent on the title screen.
  function update(throttle, speed, flying) {
    if (!enabled || !ctx) return;
    ensure();
    if (!ctx || ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!started) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(42 + throttle * 58, t, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.06 : 0, t, 0.15);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0011) : 0, t, 0.2);
    windFilter.frequency.setTargetAtTime(400 + speed * 9, t, 0.2);
  }

  function blip(freq, dur, vol, when = 0) {
    if (!enabled || !ctx) return;
    ensure();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    update,
    ring: () => { blip(660, 0.28, 0.22); blip(990, 0.4, 0.18, 0.07); },
    crash: () => { blip(120, 0.5, 0.3); blip(70, 0.7, 0.25, 0.08); },
    land: () => { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.35, 0.2, i * 0.09)); },
    click: () => blip(880, 0.08, 0.12),
    toggle() { enabled = !enabled; if (!enabled && ctx) master.gain.value = 0; else if (ctx) master.gain.value = 0.35; return enabled; },
    get on() { return enabled; },
  };
}
