// Sound, synthesized live with WebAudio: no audio files, no network, nothing to
// load. Every effect is a short oscillator phrase; silence when muted or when
// the browser has not had a user gesture yet.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function tone(freq, seconds, type = 'sine', gain = 0.08, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(g).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch {
      // Sound is garnish: a browser that refuses it still plays the game.
    }
  }
  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    scanTick() {
      tone(880, 0.05, 'square', 0.03);
    },
    surveyed() {
      tone(523.25, 0.12, 'sine', 0.07);
      tone(659.25, 0.12, 'sine', 0.07, 0.1);
      tone(783.99, 0.22, 'sine', 0.08, 0.2);
    },
    pickup() {
      tone(1046.5, 0.09, 'sine', 0.06);
      tone(1318.5, 0.14, 'sine', 0.05, 0.07);
    },
    hit() {
      tone(110, 0.25, 'sawtooth', 0.12);
      tone(55, 0.3, 'square', 0.08, 0.02);
    },
    flareWarn() {
      tone(440, 0.15, 'square', 0.05);
      tone(440, 0.15, 'square', 0.05, 0.25);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.3, 'sine', 0.08, i * 0.14));
    },
    over() {
      tone(392, 0.4, 'triangle', 0.09);
      tone(311.13, 0.6, 'triangle', 0.09, 0.3);
    },
  };
}
