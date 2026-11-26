/* Töne über die Web-Audio-API – ohne Audiodateien. */
const Sound = (() => {
  let ctx = null;
  let enabled = true;
  let active = [];

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // 'f#/4' → MIDI-Nummer
  function keyToMidi(key) {
    const [name, octave] = key.split('/');
    const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[name[0]];
    let shift = 0;
    for (const ch of name.slice(1)) shift += ch === '#' ? 1 : ch === 'b' ? -1 : 0;
    return 12 * (Number(octave) + 1) + base + shift;
  }

  function tone(midi, start, length, volume = 0.22, type = 'triangle') {
    const ac = audio();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(volume * 0.6, start + Math.max(0.05, length * 0.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + length + 0.05);
    active.push(osc);
    osc.onended = () => { active = active.filter((o) => o !== osc); };
  }

  function stop() {
    active.forEach((o) => { try { o.stop(); } catch (e) { /* schon beendet */ } });
    active = [];
  }

  // seq: [{ key:'g/4' | null (Pause), beats:1, short:true (staccato), vol }]
  function play(seq, bpm = 96) {
    if (!seq || !seq.length) return;
    stop();
    const ac = audio();
    const beat = 60 / bpm;
    let t = ac.currentTime + 0.06;
    for (const s of seq) {
      const len = s.beats * beat;
      if (s.key) tone(keyToMidi(s.key), t, s.short ? Math.min(0.14, len * 0.4) : len * 0.95, s.vol || 0.22);
      t += len;
    }
  }

  function effect(kind) {
    if (!enabled) return;
    const ac = audio();
    const t = ac.currentTime + 0.02;
    if (kind === 'right') {
      tone(76, t, 0.12, 0.12, 'sine');
      tone(83, t + 0.1, 0.22, 0.12, 'sine');
    } else if (kind === 'wrong') {
      tone(52, t, 0.25, 0.1, 'sine');
    } else if (kind === 'win') {
      [72, 76, 79, 84].forEach((m, i) => tone(m, t + i * 0.11, 0.3, 0.12, 'sine'));
    }
  }

  return {
    play, stop, effect,
    setEnabled(on) { enabled = on; },
    isEnabled() { return enabled; },
  };
})();
