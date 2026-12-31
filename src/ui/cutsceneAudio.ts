import type { Speaker } from '../core/cutscene/cutscene';

/**
 * Music and effects for the opening, made with Web Audio. No audio files are used.
 * The festival tune is original. It stops dead when the voices are stolen: the silence tells the story.
 */
const TUNE = [0, 2, 4, 7, 4, 2, 4, -1, 7, 9, 12, 9, 7, 4, 2, -1, 4, 4, 7, 9, 7, 4, 2, 0, 2, 4, 2, -3, 0, -1, 0, -1];
const BASS = [0, 7, -3, 4, 5, 0, 7, 0];
const hz = (step: number, base = 392) => base * 2 ** (step / 12);
const VOICE: Partial<Record<Speaker, [freq: number, type: OscillatorType]>> = { kai: [330, 'triangle'], hush: [70, 'sawtooth'], voice: [880, 'sine'] };

export function createCutsceneAudio(enabled: () => boolean) {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let music: GainNode | null = null;
  let timer = 0;
  let cut = 0;

  const ready = () => {
    if (!enabled()) return null;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null; // no audio device: the picture and the text are enough
    }
  };
  const tone = (freq: number, at: number, length: number, o: { type?: OscillatorType; volume?: number; to?: number; out?: AudioNode | null; attack?: number; low?: number } = {}) => {
    const a = ready();
    if (!a) return;
    const [osc, gain] = [a.createOscillator(), a.createGain()];
    osc.type = o.type ?? 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(o.volume ?? 0.1, at + (o.attack ?? 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    const filter = a.createBiquadFilter();
    filter.frequency.value = o.low ?? 6000;
    osc.connect(filter).connect(gain).connect(o.out ?? master!);
    osc.start(at);
    osc.stop(at + length + 0.05);
  };
  const hiss = (at: number, length: number, from: number, to: number, volume: number, out?: AudioNode | null) => {
    const a = ready();
    if (!a) return;
    const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const [source, filter, gain] = [a.createBufferSource(), a.createBiquadFilter(), a.createGain()];
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(out ?? master!);
    source.start(at);
  };
  const stopMusic = (fade: number) => {
    clearInterval(timer);
    timer = 0;
    if (!ctx || !music) return;
    music.gain.setTargetAtTime(0, ctx.currentTime, fade);
    music = null;
  };
  const festival = () => {
    const a = ready();
    if (!a || timer) return;
    music = a.createGain();
    music.connect(master!);
    const out = music;
    const beat = 0.19;
    let [step, at] = [0, a.currentTime + 0.05];
    const fill = () => {
      // After a pause (hidden tab) go on from now, not from the past.
      at = Math.max(at, a.currentTime);
      while (at < a.currentTime + 0.5) {
        const n = TUNE[step % TUNE.length]!;
        if (n !== -1) { tone(hz(n), at, beat * 1.7, { volume: 0.1, out }); tone(hz(n + 12), at, beat, { type: 'sine', volume: 0.03, out }); }
        if (step % 4 === 0) tone(hz(BASS[(step / 4) % 8]!, 98), at, beat * 3.4, { volume: 0.16, out });
        if (step % 4 === 0) tone(120, at, 0.16, { type: 'sine', to: 45, volume: 0.22, out });
        if (step % 2 === 1) hiss(at, 0.05, 6000, 5000, 0.03, out);
        step++;
        at += beat;
      }
    };
    fill();
    timer = window.setInterval(fill, 120);
  };
  /** A slow, low sound under the dark scenes. */
  const drone = (seconds: number, volume = 0.1) => {
    const a = ready();
    if (!a) return;
    stopMusic(0.05);
    music = a.createGain();
    music.connect(master!);
    for (const f of [49, 49.6, 73.4]) tone(f, a.currentTime, seconds, { type: 'sawtooth', volume, attack: 1.2, low: 220, out: music });
  };

  return {
    /** Called when a scene begins. */
    scene(name: string) {
      clearTimeout(cut);
      const a = ready();
      if (!a) return stopMusic(0.02);
      const now = a.currentTime;
      if (name === 'festival' || name === 'friends') festival();
      else if (name === 'silence') { cut = window.setTimeout(() => stopMusic(0.008), 850); for (let i = 0; i < 9; i++) tone(90, now + 1.5 + i * 0.235, 0.12, { type: 'sine', to: 40, volume: 0.16 }); }
      else if (name === 'sky') { drone(9); hiss(now + 1.5, 1.8, 3000, 160, 0.3); tone(70, now + 1.5, 1.8, { type: 'sine', to: 28, volume: 0.4 }); tone(185, now + 3.3, 1.2, { type: 'sine', to: 196, volume: 0.1, attack: 0.3 }); }
      else if (name === 'hush') { drone(40, 0.12); tone(55, now, 1.8, { type: 'sine', to: 32, volume: 0.4 }); }
      else if (name === 'steal') { drone(30); for (let i = 0; i < 15; i++) tone(500 + i * 60, now + 0.8 + i * 0.2, 0.5, { type: 'sine', to: 1500 + i * 70, volume: 0.06 }); }
      else if (name === 'push') { drone(12); hiss(now, 1.6, 200, 900, 0.16); }
      else if (name === 'taken') drone(30, 0.12);
      else if (name === 'alone') { stopMusic(0.5); hiss(now, 5, 500, 260, 0.03); }
      else if (name === 'title') { stopMusic(0.2); [0, 3, 7, 10, 12].forEach((n, i) => tone(hz(n, 196), now + i * 0.5, 4.5, { type: 'triangle', volume: 0.1, attack: 0.05 })); tone(98, now, 6, { volume: 0.12, attack: 0.5 }); }
    },
    /** Called when the last line of a scene ends and the picture goes on. */
    after(name: string) {
      const a = ready();
      if (!a) return;
      const now = a.currentTime;
      if (name === 'push') { tone(150, now + 0.45, 0.4, { type: 'sine', to: 38, volume: 0.5 }); hiss(now + 0.45, 0.25, 2500, 300, 0.3); hiss(now + 1.2, 0.5, 300, 1200, 0.2); }
      if (name === 'taken') { hiss(now, 1.1, 300, 4000, 0.28); tone(60, now + 1.6, 0.8, { type: 'sine', to: 26, volume: 0.5 }); for (const d of [1.02, 1.3]) for (const f of [1568, 3140]) tone(f, now + d, 1.4, { type: 'sine', volume: 0.07 }); stopMusic(0.6); }
    },
    letter(who: Speaker) {
      const voice = VOICE[who];
      const a = voice && ready();
      if (a) tone(voice[0] * (0.94 + Math.random() * 0.12), a.currentTime, who === 'hush' ? 0.16 : 0.07, { type: voice[1], volume: who === 'hush' ? 0.16 : 0.07 });
    },
    pause(hidden: boolean) {
      if (ctx) void (hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
    },
    close() {
      clearTimeout(cut);
      stopMusic(0.02);
      void ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
