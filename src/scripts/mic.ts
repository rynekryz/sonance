import { $, relabel, toast } from "./dom";
import { getContext } from "./audio";

const el = {
  device: $<HTMLSelectElement>("#micDevice"),
  toggle: $<HTMLButtonElement>("#micToggle"),
  echo: $<HTMLInputElement>("#echo"),
  noise: $<HTMLInputElement>("#noise"),
  agc: $<HTMLInputElement>("#agc"),
  monitor: $<HTMLInputElement>("#monitor"),
  db: $("#db"),
  peak: $("#peak"),
  bar: $("#meterBar"),
  mark: $("#meterPeak"),
  status: $("#micStatus"),
  info: $("#micInfo"),
  record: $<HTMLButtonElement>("#record"),
  player: $<HTMLAudioElement>("#player"),
  wave: $<HTMLCanvasElement>("#wave"),
  spectrum: $<HTMLCanvasElement>("#spectrum"),
};

const toDb = (value: number) => 20 * Math.log10(Math.max(value, 1e-5));
const format = (db: number) => (db <= -90 ? "-∞ dB" : `${db.toFixed(1)} dB`);
const percent = (db: number) => Math.min(100, Math.max(0, ((db + 60) / 60) * 100));
const css = (name: string) => getComputedStyle(document.body).getPropertyValue(name).trim();

const surface = (canvas: HTMLCanvasElement) => {
  const g = canvas.getContext("2d")!;
  const size = { w: 0, h: 0 };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    size.w = canvas.clientWidth;
    size.h = canvas.clientHeight;
    canvas.width = size.w * ratio;
    canvas.height = size.h * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return { g, size };
};

const scope = surface(el.wave);
const bars = surface(el.spectrum);

let stream: MediaStream | undefined;
let source: MediaStreamAudioSourceNode | undefined;
let analyser: AnalyserNode | undefined;
let loopback: GainNode | undefined;
let recorder: MediaRecorder | undefined;
let time = new Float32Array(0);
let spectrum = new Uint8Array(0);
let raf = 0;
let hold = -100;
let state = "";
let timer = 0;

const setStatus = (text: string) => {
  if (text === state) return;
  state = text;
  el.status.textContent = text;
};

const drawWave = (color: string) => {
  const { g, size } = scope;
  g.clearRect(0, 0, size.w, size.h);
  g.lineWidth = 2.5;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = color;
  g.beginPath();
  const step = time.length / size.w;
  for (let x = 0; x < size.w; x++) {
    const y = size.h / 2 - (time[Math.floor(x * step)] ?? 0) * size.h * 0.45;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
};

const drawSpectrum = (color: string) => {
  const { g, size } = bars;
  g.clearRect(0, 0, size.w, size.h);
  g.fillStyle = color;
  const count = Math.max(8, Math.floor(size.w / 10));
  const gap = 3;
  const width = size.w / count - gap;
  for (let i = 0; i < count; i++) {
    const bin = Math.min(spectrum.length - 1, Math.floor(spectrum.length ** (i / count)));
    const height = Math.max(4, ((spectrum[bin] ?? 0) / 255) * size.h);
    g.beginPath();
    g.roundRect(i * (width + gap), size.h - height, width, height, Math.min(width / 2, 4));
    g.fill();
  }
};

const frame = () => {
  if (!analyser) return;
  analyser.getFloatTimeDomainData(time);
  analyser.getByteFrequencyData(spectrum);

  let sum = 0;
  let max = 0;
  for (let i = 0; i < time.length; i++) {
    const value = time[i] ?? 0;
    sum += value * value;
    max = Math.max(max, Math.abs(value));
  }

  const rms = toDb(Math.sqrt(sum / time.length));
  const peak = toDb(max);
  const clip = peak > -1;
  hold = Math.max(peak, hold - 0.3);

  el.db.textContent = format(rms);
  el.peak.textContent = format(hold);
  el.bar.style.inlineSize = `${percent(rms)}%`;
  el.mark.style.insetInlineStart = `${percent(hold)}%`;
  el.bar.classList.toggle("clip", clip);
  setStatus(clip ? "Clipping" : rms > -50 ? "Signal detected" : "Very quiet");

  const color = css("--primary");
  drawWave(color);
  drawSpectrum(color);
  raf = requestAnimationFrame(frame);
};

const chip = (text: string) => {
  const node = document.createElement("div");
  node.className = "chip";
  node.textContent = text;
  return node;
};

const describe = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "Microphone permission was denied";
  if (name === "NotFoundError") return "No microphone found";
  if (name === "NotReadableError") return "The microphone is used by another app";
  return "Could not access the microphone";
};

const refreshDevices = async (selected = el.device.value) => {
  const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === "audioinput" && device.deviceId,
  );
  if (!inputs.length) return;
  el.device.replaceChildren(
    ...inputs.map((device, index) => new Option(device.label || `Microphone ${index + 1}`, device.deviceId)),
  );
  if (inputs.some((device) => device.deviceId === selected)) el.device.value = selected;
};

const finishRecording = () => {
  window.clearTimeout(timer);
  el.record.classList.add("fill");
  el.record.classList.remove("error");
  relabel(el.record, "fiber_manual_record", "Record");
};

const stopMic = () => {
  if (recorder?.state === "recording") recorder.stop();
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((track) => track.stop());
  source?.disconnect();
  loopback?.disconnect();
  analyser?.disconnect();
  stream = undefined;
  source = undefined;
  loopback = undefined;
  analyser = undefined;
  hold = -100;

  el.db.textContent = "-∞ dB";
  el.peak.textContent = "-∞ dB";
  el.bar.style.inlineSize = "0";
  el.mark.style.insetInlineStart = "0";
  el.bar.classList.remove("clip");
  el.info.replaceChildren();
  el.record.disabled = true;
  el.toggle.classList.remove("active");
  relabel(el.toggle, "mic", "Start microphone");
  setStatus("Idle");

  for (const { g, size } of [scope, bars]) g.clearRect(0, 0, size.w, size.h);
};

const startMic = async () => {
  if (stream) return;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: el.device.value ? { exact: el.device.value } : undefined,
        echoCancellation: el.echo.checked,
        noiseSuppression: el.noise.checked,
        autoGainControl: el.agc.checked,
      },
    });
  } catch (error) {
    toast(describe(error));
    return;
  }

  const ctx = getContext();
  const track = stream.getAudioTracks()[0]!;
  const settings = track.getSettings();

  source = ctx.createMediaStreamSource(stream);
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.75;
  loopback = ctx.createGain();
  loopback.gain.value = el.monitor.checked ? 1 : 0;
  source.connect(analyser);
  source.connect(loopback);
  loopback.connect(ctx.destination);
  time = new Float32Array(analyser.fftSize);
  spectrum = new Uint8Array(analyser.frequencyBinCount);

  track.addEventListener("ended", stopMic);

  await refreshDevices(settings.deviceId);
  navigator.mediaDevices.dispatchEvent(new Event("devicechange"));

  el.info.replaceChildren(
    chip(track.label || "Microphone"),
    chip(`${(ctx.sampleRate / 1000).toFixed(1)} kHz`),
    chip(`${settings.channelCount ?? 1} ch`),
  );
  el.toggle.classList.add("active");
  relabel(el.toggle, "mic_off", "Stop microphone");
  el.record.disabled = false;
  raf = requestAnimationFrame(frame);
};

const restart = async () => {
  if (!stream) return;
  stopMic();
  await startMic();
};

export const initMic = () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    el.toggle.disabled = true;
    toast("Microphone access needs a secure connection");
    return;
  }

  el.toggle.addEventListener("click", () => (stream ? stopMic() : void startMic()));
  [el.echo, el.noise, el.agc, el.device].forEach((input) => input.addEventListener("change", () => void restart()));
  navigator.mediaDevices.addEventListener("devicechange", () => void refreshDevices());

  el.monitor.addEventListener("change", () => {
    if (loopback) loopback.gain.value = el.monitor.checked ? 1 : 0;
  });

  el.record.addEventListener("click", () => {
    if (recorder?.state === "recording") {
      recorder.stop();
      return;
    }
    if (!stream) return;

    const chunks: Blob[] = [];
    const current = new MediaRecorder(stream);
    recorder = current;
    current.addEventListener("dataavailable", (event) => chunks.push(event.data));
    current.addEventListener("stop", () => {
      finishRecording();
      if (el.player.src.startsWith("blob:")) URL.revokeObjectURL(el.player.src);
      el.player.src = URL.createObjectURL(new Blob(chunks, { type: current.mimeType }));
      el.player.hidden = false;
    });
    current.start();
    timer = window.setTimeout(() => current.stop(), 15000);
    el.record.classList.remove("fill");
    el.record.classList.add("error");
    relabel(el.record, "stop", "Stop recording");
  });

  setStatus("Idle");
};
