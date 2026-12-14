export type Channel = "left" | "right" | "both";
export type Wave = "sine" | "square" | "sawtooth" | "triangle";
export type Signal = "tone" | "white" | "pink" | "brown";

export interface Handle {
  stop: () => void;
  setFrequency?: (hz: number) => void;
  setWave?: (wave: Wave) => void;
}

type SinkContext = AudioContext & { setSinkId?: (id: string) => Promise<void> };

const pans: Record<Channel, number> = { left: -1, right: 1, both: 0 };
const buffers = new Map<Signal, AudioBuffer>();

let context: SinkContext | undefined;
let master: GainNode | undefined;
let volume = 0.16;
let sink = "";

const engine = () => {
  if (!context || !master) {
    context = new AudioContext({ latencyHint: "interactive" });
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    if (sink) void context.setSinkId?.(sink);
  }
  if (context.state !== "running") void context.resume();
  return { c: context, master };
};

export const getContext = () => engine().c;

export const setVolume = (percent: number) => {
  volume = (percent / 100) ** 2;
  if (context && master) master.gain.setTargetAtTime(volume, context.currentTime, 0.02);
};

export const canSelectOutput = () =>
  typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;

export const setOutput = async (id: string) => {
  sink = id === "default" ? "" : id;
  if (context?.setSinkId) await context.setSinkId(sink);
};

const open = (pan: number, level = 0.8) => {
  const { c, master } = engine();
  const gain = c.createGain();
  const panner = c.createStereoPanner();
  panner.pan.value = pan;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(level, c.currentTime + 0.03);
  gain.connect(panner);
  panner.connect(master);

  const close = (sources: AudioScheduledSourceNode[]) => {
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.04);
    sources.forEach((source) => source.stop(t + 0.05));
    window.setTimeout(() => {
      gain.disconnect();
      panner.disconnect();
    }, 120);
  };

  return { c, gain, panner, close };
};

const noiseBuffer = (c: AudioContext, kind: Exclude<Signal, "tone">) => {
  const cached = buffers.get(kind);
  if (cached) return cached;

  const length = c.sampleRate * 4;
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let last = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") {
      data[i] = white * 0.5;
    } else if (kind === "pink") {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  }

  buffers.set(kind, buffer);
  return buffer;
};

const source = (c: AudioContext, kind: Signal): AudioScheduledSourceNode => {
  if (kind === "tone") {
    const osc = c.createOscillator();
    osc.frequency.value = 1000;
    return osc;
  }
  const node = c.createBufferSource();
  node.buffer = noiseBuffer(c, kind);
  node.loop = true;
  return node;
};

export const signal = (kind: Signal, channel: Channel): Handle => {
  const { c, gain, close } = open(pans[channel]);
  const node = source(c, kind);
  node.connect(gain);
  node.start();
  return { stop: () => close([node]) };
};

export const autoPan = (kind: Signal, shape: "sine" | "square", rate: number): Handle => {
  const { c, gain, panner, close } = open(0);
  const node = source(c, kind);
  const lfo = c.createOscillator();
  lfo.type = shape;
  lfo.frequency.value = rate;
  lfo.connect(panner.pan);
  node.connect(gain);
  node.start();
  lfo.start();
  return { stop: () => close([node, lfo]) };
};

export const phase = (kind: Signal, inPhase: boolean): Handle => {
  const { c, gain, close } = open(0);
  const node = source(c, kind);
  const merger = c.createChannelMerger(2);
  const left = c.createGain();
  const right = c.createGain();
  right.gain.value = inPhase ? 1 : -1;
  node.connect(left);
  node.connect(right);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(gain);
  node.start();
  return { stop: () => close([node]) };
};

export const tone = (hz: number, wave: Wave): Handle => {
  const { c, gain, close } = open(0, 0.7);
  const osc = c.createOscillator();
  osc.type = wave;
  osc.frequency.value = hz;
  osc.connect(gain);
  osc.start();
  return {
    stop: () => close([osc]),
    setFrequency: (next) => osc.frequency.setTargetAtTime(next, c.currentTime, 0.015),
    setWave: (next) => {
      osc.type = next;
    },
  };
};

export const sweep = (from: number, to: number, seconds: number, done: () => void): Handle => {
  const level = 0.7;
  const { c, gain, close } = open(0, level);
  const osc = c.createOscillator();
  const t = c.currentTime;
  let stopped = false;

  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  gain.gain.setValueAtTime(level, t + seconds - 0.05);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  osc.connect(gain);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
  osc.onended = () => {
    if (stopped) return;
    close([]);
    done();
  };

  return {
    stop: () => {
      stopped = true;
      close([osc]);
    },
  };
};
