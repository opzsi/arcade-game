// Tiny WebAudio synth only, no audio files. Every sound is a short oscillator envelope built
// in code: a catch blip that rises with the combo, a low thunk for a hit, a chime when a wave
// turns, a rising run when Fever starts, a descending tone on game over.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Resume (and create) the context from a user gesture; browsers block sound before one. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock,
    /** Catch blip: higher with the combo, so a long streak sounds like climbing. */
    catch(combo) {
      const base = 520 * Math.pow(1.045, Math.min(combo, 24));
      tone(base, 0.11, 'sine', 0.16, 0, base * 1.6);
    },
    riskCatch(combo) {
      const base = 660 * Math.pow(1.045, Math.min(combo, 24));
      tone(base, 0.13, 'triangle', 0.18, 0, base * 1.8);
      tone(base * 2, 0.09, 'sine', 0.08, 0.02);
    },
    hit() {
      tone(160, 0.28, 'sawtooth', 0.22, 0, 55);
      tone(90, 0.3, 'square', 0.12, 0, 40);
    },
    wave() {
      tone(660, 0.12, 'sine', 0.14);
      tone(880, 0.16, 'sine', 0.14, 0.09);
    },
    storm() {
      tone(523, 0.1, 'triangle', 0.14);
      tone(659, 0.1, 'triangle', 0.14, 0.08);
      tone(784, 0.18, 'triangle', 0.14, 0.16);
    },
    fever() {
      tone(440, 0.1, 'square', 0.09);
      tone(554, 0.1, 'square', 0.09, 0.07);
      tone(659, 0.1, 'square', 0.09, 0.14);
      tone(880, 0.22, 'square', 0.1, 0.21);
    },
    over() {
      tone(392, 0.22, 'triangle', 0.16, 0, 370);
      tone(311, 0.22, 'triangle', 0.16, 0.2, 294);
      tone(233, 0.5, 'triangle', 0.16, 0.4, 196);
    },
  };
}
