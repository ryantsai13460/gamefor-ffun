export const audioDefaults = Object.freeze({
  master: .65,
  music: .25,
  ambient: .28,
  effects: .55,
  hatch: .54,
  rare: .62,
  ui: .28,
  enableMusic: true,
  enableAmbient: true,
  enableEffects: true,
  enableCrystalHits: true,
  enableCrystalBreaks: true,
  enableHatch: true,
  enableRare: true,
  enableTitanium: true,
  enableUI: true,
  muteBackground: true
});

const channels = {
  music: "enableMusic",
  ambient: "enableAmbient",
  effects: "enableEffects",
  hatch: "enableHatch",
  rare: "enableRare",
  ui: "enableUI"
};

// Each measure pairs a low arpeggio with a small, spacious melody.
const meadowScore = [
  [[50, 57, 62, 66], [[0, 74], [1.5, 78], [2.75, 76]]],
  [[47, 54, 62, 69], [[.5, 74], [2, 71]]],
  [[43, 55, 62, 66], [[0, 69], [1, 71], [2.5, 74]]],
  [[45, 57, 64, 71], [[1.25, 76], [2.75, 69]]],
  [[50, 57, 64, 69], [[0, 74], [1.5, 76], [2.5, 81]]],
  [[47, 54, 62, 66], [[.5, 78], [2, 74], [3, 71]]],
  [[43, 55, 62, 66], [[0, 69], [1.25, 74], [2.5, 76]]],
  [[45, 57, 64, 69], [[0, 78], [1.5, 76], [2.75, 74]]]
];

const blossomScore = [
  [[53, 60, 65], [[0, 77], [1, 79], [1.5, 81], [2.5, 84]]],
  [[57, 64, 69], [[0, 84], [1.5, 81], [2, 79]]],
  [[58, 65, 69], [[0, 77], [.5, 74], [1.5, 77], [2, 81]]],
  [[55, 62, 69], [[0, 79], [1, 74], [2.5, 76]]],
  [[53, 60, 69], [[0, 77], [1, 81], [1.5, 84], [2.5, 88]]],
  [[57, 64, 72], [[0, 86], [1, 84], [2, 81]]],
  [[58, 65, 72], [[0, 79], [1, 81], [2, 77]]],
  [[60, 67, 74], [[.5, 76], [1.5, 79], [2.5, 77]]]
];
const jungleScore = [
  [[45, 57, 60, 64], [[.75, 69], [1.5, 72], [2.75, 74], [3.5, 72]]],
  [[43, 55, 62, 65], [[.5, 67], [1.75, 69], [3, 65]]],
  [[41, 53, 60, 64], [[0, 64], [1.25, 69], [1.75, 72], [3.25, 76]]],
  [[40, 52, 59, 62], [[.75, 74], [2, 71], [3.5, 67]]],
  [[45, 57, 60, 64], [[.5, 69], [1.25, 74], [2, 76], [3.5, 79]]],
  [[47, 59, 62, 65], [[0, 77], [1.25, 74], [2.75, 71]]],
  [[43, 55, 62, 69], [[.75, 74], [1.5, 72], [2.75, 69]]],
  [[40, 52, 59, 64], [[.5, 67], [1.75, 64], [3, 69]]]
];
const desertScore = [
  [[45, 52, 57, 64, 67], [[0, 69], [1, 70], [1.5, 69], [3.5, 64]]],
  [[46, 53, 58, 65, 69], [[.5, 65], [2, 70], [4, 72]]],
  [[43, 50, 55, 62, 65], [[0, 74], [2.5, 72], [3.5, 70]]],
  [[40, 52, 56, 62, 65], [[.5, 68], [2.5, 65], [4, 64]]],
  [[45, 52, 57, 60, 64], [[0, 69], [1.5, 72], [2, 74], [3.5, 76]]],
  [[46, 53, 58, 65, 69], [[0, 77], [1.5, 76], [3.5, 72]]],
  [[47, 53, 59, 62, 65], [[.5, 74], [2, 70], [4, 68]]],
  [[40, 52, 56, 62, 67], [[0, 64], [2, 68], [3.5, 69]]]
];
const frostveilScore = [
  [[47, 54, 61, 66], [[.5, 78], [2.5, 85]]],
  [[43, 55, 62, 69], [[0, 83], [2, 78]]],
  [[50, 57, 64, 69], [[1, 76], [3, 81]]],
  [[45, 52, 59, 64], [[.5, 76], [2.25, 73]]],
  [[47, 54, 61, 66], [[0, 78], [2, 86], [3.5, 85]]],
  [[43, 55, 62, 66], [[.5, 83], [2.5, 78]]],
  [[40, 52, 59, 66], [[0, 76], [2, 81]]],
  [[42, 54, 61, 66], [[1, 78], [3, 73]]]
];

const winterScore = [
  [[48, 55, 64], [[.25, 84], [1.25, 79], [2.15, 76]]],
  [[45, 52, 60], [[0, 81], [.65, 76], [2, 79]]],
  [[41, 48, 57], [[0, 77], [.94, 81], [1.9, 84]]],
  [[43, 50, 62], [[.4, 86], [1.2, 83], [2.1, 79]]],
  [[47, 55, 62], [[0, 83], [.68, 79], [1.52, 74]]],
  [[45, 52, 60], [[.2, 81], [1.4, 84], [2.35, 88]]],
  [[41, 53, 60], [[.4, 86], [1.4, 81], [2.14, 77]]],
  [[43, 55, 62], [[0, 79], [.9, 74], [2.5, 83]]]
];

const beat = 60 / 86;
const habitatSounds = {
  meadow: { wind: 540, swell: .16, transpose: 0, pace: 1, calls: [88, 91, 86, 89], interval: 1 },
  glasswater: { wind: 320, swell: .35, transpose: 2, pace: 1.12, calls: [79, 85, 81, 83], interval: 1.05 },
  frostpine: { wind: 940, swell: .12, transpose: 5, pace: 1.27, calls: [91, 95, 90, 93], interval: 1.45 },
  cinderbloom: { wind: 180, swell: .21, transpose: -7, pace: 1.18, calls: [60, 67, 63, 68], interval: 1.38 },
  'blossom-gardens': { score: blossomScore, beats: 3, pace: .91, pluck: .58, lead: .68, harmonic: 12,
    wind: 675, swell: .24, width: .62, calls: [91, 88, 93, 89], interval: .82, call: [.14, .17, 5, 2] },
  'emerald-jungle': { score: jungleScore, beats: 4, pace: .84, pluck: .49, bass: 'triangle', lead: .77, harmonic: 7,
    wind: 285, swell: .37, width: .33, calls: [73, 81, 77, 85], interval: .63, call: [.25, .28, 7, -4] },
  'amber-desert': { score: desertScore, beats: 5, pace: 1.06, pluck: .64, bass: 'triangle', lead: 1.26, harmonic: 19,
    wind: 790, swell: .11, width: .38, calls: [57, 60, 62, 55], interval: 1.45, call: [.42, .46, -2, -4] },
  'frostveil-mountains': { score: frostveilScore, beats: 4, pace: 1.19, pluck: 1.36, lead: 1.68, harmonic: 12,
    wind: 1260, swell: .085, width: .81, calls: [86, 88, 90, 83], interval: 1.64, call: [.29, .33, 2, -5] },
  'cybernetic-empire': { wind: 260, swell: .29, width: .34, transpose: -3, pace: .96, calls: [58, 66, 62, 70], interval: .86, call: [.21, .25, 6, -2] },
  'chromatic-paradise': { wind: 746, swell: .22, width: .63, transpose: 3, pace: .88, calls: [81, 92, 87, 94], interval: 1.17, call: [.19, .32, 5, -3] },
  'galaxy-universe': { wind: 196, swell: .072, width: .47, transpose: -5, pace: 1.2, calls: [50, 65, 57, 61], interval: 1.46, call: [.34, .44, 7, -3] },
  'elemental-kingdom': { wind: 382, swell: .32, width: .57, transpose: -2, pace: .92, calls: [69, 76, 56, 83], interval: .91, call: [.16, .34, 4, -7] },
  'ancient-titan-sanctuary': { wind: 243, swell: .06, width: .35, transpose: -7, pace: 1.32, calls: [48, 61, 55, 66], interval: 1.69, call: [.35, .49, -3, 2] },
  'chrome-kingdom': { wind: 522, swell: .19, width: .38, transpose: 2, pace: .97, calls: [68, 77, 72, 80], interval: 1.28, call: [.28, .31, 5, -5] },
  'golden-empire': { wind: 452, swell: .21, width: .39, transpose: 4, pace: 1.02, calls: [64, 69, 83, 73], interval: 1.22, call: [.22, .29, 3, -2] },
  'diamond-sanctuary': { wind: 1050, swell: .16, width: .71, transpose: 6, pace: 1.23, calls: [78, 91, 84, 96], interval: 1.59, call: [.32, .40, 7, -3] },
  'titanium-universe': { wind: 163, swell: .13, width: .28, transpose: -8, pace: 1.41, calls: [43, 57, 48, 53], interval: 1.42, call: [.31, .45, 6, -7] },
  'eternal-crystal-kingdom': { wind: 565, swell: .09, width: .52, transpose: 1, pace: 1.34, calls: [65, 72, 77, 84], interval: 1.58, call: [.35, .43, 7, -5] },
  'aetherwatch-outpost': { wind: 870, swell: .097, width: .62, transpose: 5, pace: 1.14, calls: [73, 80, 85, 89], interval: 1.29, call: [.31, .39, 5, -3] },
  'luminous-grove': { score: blossomScore, beats: 3, pace: 1.24, pluck: .73, lead: .58, harmonic: 7,
    wind: 340, swell: .13, width: .56, calls: [82, 88, 85, 91], interval: 1.27, call: [.21, .27, 3, -2] },
  'cloudstep-village': { score: frostveilScore, beats: 4, pace: 1.1, pluck: 1.64, lead: 1.38, harmonic: 12,
    wind: 1180, swell: .10, width: .89, calls: [74, 81, 86, 81], interval: 1.76, call: [.31, .45, 2, -5] },
  'giant-crystal-mine': { score: desertScore, beats: 5, pace: 1.3, pluck: .40, lead: .44, harmonic: 7,
    wind: 182, swell: .28, width: .34, calls: [48, 50, 43, 47], interval: 1.24, call: [.29, .34, -2, -4] },
  'winter-wonderland': { score: winterScore, beats: 3, pace: .93, pluck: 1.1, lead: .62, harmonic: 19,
    wind: 980, swell: .105, width: .67, calls: [84, 91, 88, 95], interval: 1.85, call: [.21, .27, 3, -4] }
};
const cueNotes = {
  ui: { channel: "ui", gap: .05, notes: [74], length: .10, gain: .12 },
  gather: { channel: "effects", gap: .065, notes: [69, 74], length: .21, gain: .135 },
  gold: { channel: "effects", gap: .039, notes: [82, 89, 94], length: .18, gain: .066, interval: .18 },
  crystalHit: { channel: "effects", setting: "enableCrystalHits", gap: .034, notes: [71, 66], length: .095,
    gain: .035, oscillator: "triangle", interval: .36 },
  crystalBreak: { channel: "effects", setting: "enableCrystalBreaks", gap: .032, notes: [49, 64, 78], length: .22,
    gain: .075, oscillator: "triangle", interval: .28 },
  portal: { channel: "effects", gap: .085, notes: [55, 62, 71, 79], length: .37, gain: .075 },
  fusion: { channel: "hatch", gap: .055, notes: [62, 69, 77, 74, 81], length: .31, gain: .084 },
  upgrade: { channel: "effects", gap: .068, notes: [60, 67, 72], length: .19, gain: .085 },
  hatch: { channel: "hatch", gap: .095, notes: [62, 69, 74, 78], length: .38, gain: .14 },
  crank: { channel: "effects", gap: .09, notes: [33, 31], length: .13, gain: .065, oscillator: "triangle" },
  rare: { channel: "rare", gap: .085, notes: [66, 73, 78, 81, 86], length: .49, gain: .16, octave: .028 },
  shiny: { channel: "rare", gap: .098, notes: [79, 83, 88, 95, 91], length: .39, gain: .094,
    octave: .016, interval: .55 },
  chromatic: { channel: "rare", gap: .087, notes: [69, 76, 81, 84, 88, 93], length: .53, gain: .11,
    octave: .017, interval: .62 },
  titanium: { channel: "rare", setting: "enableTitanium", gap: .115, notes: [43, 55, 62, 78, 86], length: .72,
    gain: .135, octave: .031, interval: .63 },
  giantDiscovery: { channel: "rare", gap: .12, notes: [46, 53, 65], length: .65, gain: .077,
    oscillator: "triangle", interval: 1.3 },
  giantAmbient: { channel: "ambient", gap: .30, notes: [42, 54, 61], length: 1.05, gain: .037,
    oscillator: "sine", interval: 4 },
  giantCritical: { channel: "effects", setting: "enableCrystalHits", gap: .18, notes: [43, 50], length: .52,
    gain: .068, oscillator: "triangle", interval: 1.20 },
  giantReveal: { channel: "rare", gap: .115, notes: [43, 50, 62, 67, 79, 83], length: .66, gain: .12,
    octave: .020, interval: .67 }
};

export function hatchRevealCue(variant) {
  if (variant === "titanium" || variant === "giant-titanium") return "titanium";
  if (variant === "chromatic" || variant === "giant-chromatic") return "chromatic";
  if (variant === "giant") return "giantReveal";
  if (variant === "shiny" || variant === "shiny-chrome" || variant === "shiny-giant") return "shiny";
  return !variant || variant === "normal" ? "hatch" : "rare";
}

export const isSpecialHatch = variant => hatchRevealCue(variant) !== "hatch";

const midiFrequency = pitch => 440 * 2 ** ((pitch - 69) / 12);

export function createSound() {
  let settings = { ...audioDefaults };
  let context;
  let output;
  let foreground;
  let buses;
  let timer;
  let wind;
  let windFilter;
  let windSwell;
  let habitat = habitatSounds.meadow;
  let nextMeasure;
  let nextBird;
  let measure = 0;
  let bird = 0;
  let disposed = false;
  const previousGains = new WeakMap();
  const lastCue = new Map();

  function smooth(parameter, level) {
    if (previousGains.get(parameter) === level) return;
    previousGains.set(parameter, level);
    const time = context.currentTime;
    parameter.cancelScheduledValues(time);
    parameter.setTargetAtTime(level, time, .025);
  }

  function mutedInBackground() {
    return settings.muteBackground && document.hidden;
  }

  function channelEnabled(channel) {
    return settings[channels[channel]] && settings[channel] > 0;
  }

  function tone(bus, pitch, time, duration, level, kind = "sine", endPitch = pitch) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = kind;
    oscillator.frequency.setValueAtTime(midiFrequency(pitch), time);
    if (endPitch !== pitch) {
      oscillator.frequency.exponentialRampToValueAtTime(midiFrequency(endPitch), time + duration * .75);
    }
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(level, time + Math.min(.045, duration * .23));
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    oscillator.connect(envelope).connect(bus);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
    oscillator.start(time);
    oscillator.stop(time + duration + .025);
  }

  function startWind() {
    const samples = Math.round(context.sampleRate * 2.6);
    const buffer = context.createBuffer(1, samples, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 218107;
    for (let index = 0; index < samples; index++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      data[index] = (seed >>> 0) / 2147483648 - 1;
    }
    wind = context.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    windFilter = context.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = habitat.wind;
    windFilter.Q.value = habitat.width ?? .47;
    const air = context.createGain();
    air.gain.value = .065;
    windSwell = context.createOscillator();
    windSwell.frequency.value = habitat.swell;
    const depth = context.createGain();
    depth.gain.value = .025;
    windSwell.connect(depth).connect(air.gain);
    wind.connect(windFilter).connect(air).connect(buses.ambient);
    wind.start();
    windSwell.start();
  }

  function setHabitat(id) {
    const next = Object.hasOwn(habitatSounds, id) ? habitatSounds[id] : habitatSounds.meadow;
    if (next === habitat || disposed) return;
    habitat = next;
    measure = 0;
    bird = 0;
    nextBird = undefined;
    if (windFilter) {
      windFilter.frequency.setTargetAtTime(habitat.wind, context.currentTime, .45);
      windFilter.Q.setTargetAtTime(habitat.width ?? .47, context.currentTime, .45);
      windSwell.frequency.setTargetAtTime(habitat.swell, context.currentTime, .45);
    }
  }

  function tick() {
    const now = context.currentTime;
    if (channelEnabled("music")) {
      if (nextMeasure === undefined || nextMeasure < now - .24) nextMeasure = now + .05;
      if (nextMeasure < now + .22) {
        const score = habitat.score ?? meadowScore;
        const [arpeggio, melody] = score[measure];
        const start = Math.max(nextMeasure, now + .008);
        const regionalBeat = beat * habitat.pace;
        const transpose = habitat.transpose ?? 0;
        arpeggio.forEach((pitch, step) => tone(buses.music, pitch + transpose, start + step * regionalBeat,
          habitat.pluck ?? 1.22, step ? .08 : .11, habitat.bass));
        melody.forEach(([step, pitch]) => {
          const at = start + step * regionalBeat;
          tone(buses.music, pitch + transpose, at, habitat.lead ?? 1.05, .085);
          tone(buses.music, pitch + transpose + (habitat.harmonic ?? 12), at, .22, .013);
        });
        measure = (measure + 1) % score.length;
        nextMeasure = start + (habitat.beats ?? 4) * regionalBeat;
      }
    } else nextMeasure = undefined;

    if (channelEnabled("ambient")) {
      if (nextBird === undefined) nextBird = now + 2.5;
      if (nextBird < now + .15) {
        const at = Math.max(nextBird, now + .025);
        const pitch = habitat.calls[bird];
        const [duration, gap, rise, fall] = habitat.call ?? [.19, .22, 4, -3];
        tone(buses.ambient, pitch, at, duration, .028, "sine", pitch + rise);
        tone(buses.ambient, pitch + 1, at + gap, duration - .02, .021, "sine", pitch + fall);
        nextBird = at + [8.4, 12.1, 7.6, 10.9][bird] * habitat.interval;
        bird = (bird + 1) % 4;
      }
    } else nextBird = undefined;
  }

  function synchronize() {
    if (!context || disposed) return;
    const muted = mutedInBackground();
    smooth(output.gain, settings.master);
    smooth(foreground.gain, muted ? 0 : 1);
    for (const [channel, bus] of Object.entries(buses)) {
      smooth(bus.gain, settings[channels[channel]] ? settings[channel] : 0);
    }
    const listening = context.state === "running" && !muted && settings.master > 0;
    if (listening && channelEnabled("ambient") && !wind) startWind();
    if (listening && (channelEnabled("music") || channelEnabled("ambient"))) {
      if (timer === undefined) {
        tick();
        timer = setInterval(tick, 95);
      }
    } else {
      clearInterval(timer);
      timer = undefined;
      nextMeasure = undefined;
      nextBird = undefined;
    }
  }

  function configure(value) {
    if (!value || disposed) return;
    for (const [key, fallback] of Object.entries(audioDefaults)) {
      if (typeof fallback === "boolean" && typeof value[key] === "boolean") {
        settings[key] = value[key];
      } else if (typeof fallback === "number" && Number.isFinite(value[key])) {
        settings[key] = Math.max(0, Math.min(1, value[key]));
      }
    }
    synchronize();
  }

  async function unlock() {
    if (disposed) return false;
    try {
      if (!context) {
        const AudioContextType = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextType) return false;
        context = new AudioContextType();
        output = context.createGain();
        foreground = context.createGain();
        output.gain.value = settings.master;
        foreground.gain.value = mutedInBackground() ? 0 : 1;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -20;
        compressor.knee.value = 18;
        compressor.ratio.value = 2.5;
        output.connect(foreground).connect(compressor).connect(context.destination);
        buses = Object.fromEntries(Object.entries(channels).map(([channel, enabled]) => {
          const bus = context.createGain();
          bus.gain.value = settings[enabled] ? settings[channel] : 0;
          bus.connect(output);
          return [channel, bus];
        }));
        context.addEventListener("statechange", synchronize);
        document.addEventListener("visibilitychange", synchronize);
      }
      // Calling resume before yielding preserves the caller's click activation.
      if (context.state !== "running") await context.resume();
      synchronize();
      return !disposed && context?.state === "running";
    } catch {
      return false;
    }
  }

  function play(cue) {
    const effect = Object.hasOwn(cueNotes, cue) && cueNotes[cue];
    if (!effect || (effect.setting && !settings[effect.setting]) ||
        disposed || context?.state !== "running" || mutedInBackground() ||
        settings.master === 0 || !channelEnabled(effect.channel)) return;
    const now = context.currentTime;
    if (now - (lastCue.get(cue) ?? -10) < (effect.interval ?? .10)) return;
    lastCue.set(cue, now);
    effect.notes.forEach((pitch, index) => {
      const time = now + .008 + index * effect.gap;
      tone(buses[effect.channel], pitch, time, effect.length, effect.gain, effect.oscillator);
      if (effect.octave) tone(buses.rare, pitch + 12, time + .018, .24, effect.octave);
    });
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    clearInterval(timer);
    if (!context) return;
    document.removeEventListener("visibilitychange", synchronize);
    context.removeEventListener("statechange", synchronize);
    if (context.state !== "closed") void context.close().catch(() => {});
    context = undefined;
    wind = undefined;
    windFilter = undefined;
    windSwell = undefined;
    buses = undefined;
    foreground = undefined;
    output = undefined;
  }

  return { configure, unlock, play, setHabitat, destroy };
}
