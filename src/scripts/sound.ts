import { $, $$, relabel, toast } from "./dom";
import {
  autoPan,
  canSelectOutput,
  phase,
  setOutput,
  setVolume,
  signal,
  sweep,
  tone,
  type Channel,
  type Handle,
  type Signal,
  type Wave,
} from "./audio";
import { active, stop, subscribe, toggle } from "./playback";

interface SweepRun {
  t0: number;
  from: number;
  to: number;
  seconds: number;
}

const format = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${Math.round(hz)} Hz`);
const fromSlider = (value: number) => 20 * 1000 ** (value / 1000);
const toSlider = (hz: number) => Math.round((1000 * Math.log(hz / 20)) / Math.log(1000));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const keyOf = (el: HTMLElement) => [el.dataset.play, el.dataset.arg].filter(Boolean).join(":");

export const initSound = () => {
  const kind = $<HTMLSelectElement>("#signal");
  const freqSlider = $<HTMLInputElement>("#freq");
  const freqText = $("#freqText");
  const sweepText = $("#sweepText");
  const sweepBar = $<HTMLProgressElement>("#sweepBar");

  let frequency = 1000;
  let wave: Wave = "sine";
  let run: SweepRun | undefined;
  let raf = 0;

  const factories: Record<string, (arg: string | undefined, done: () => void) => Handle> = {
    channel: (arg) => signal(kind.value as Signal, arg as Channel),
    pan: () => autoPan(kind.value as Signal, "sine", 0.25),
    alternate: () => autoPan(kind.value as Signal, "square", 0.5),
    phase: (arg) => phase(kind.value as Signal, arg === "in"),
    tone: () => tone(frequency, wave),
    bass: (arg) => tone(Number(arg), "sine"),
    sweep: (_, done) => {
      const from = clamp(Number($<HTMLInputElement>("#sweepFrom").value) || 20, 20, 20000);
      const rawTo = clamp(Number($<HTMLInputElement>("#sweepTo").value) || 20000, 20, 20000);
      const to = rawTo === from ? from + 1 : rawTo;
      const seconds = Number($<HTMLSelectElement>("#sweepTime").value);
      run = { t0: performance.now(), from, to, seconds };
      return sweep(from, to, seconds, done);
    },
  };

  const loop = () => {
    if (!run) return;
    const progress = Math.min(1, (performance.now() - run.t0) / 1000 / run.seconds);
    sweepText.textContent = format(run.from * (run.to / run.from) ** progress);
    sweepBar.value = progress;
    raf = requestAnimationFrame(loop);
  };

  document.addEventListener("click", (event) => {
    const el = (event.target as Element).closest<HTMLElement>("[data-play]");
    if (!el) return;
    const { play, arg } = el.dataset;
    const factory = factories[play!];
    if (!factory) return;
    toggle(keyOf(el), (done) => factory(arg, done));
  });

  subscribe((id) => {
    $$("[data-play]").forEach((el) => {
      const on = keyOf(el) === id;
      el.classList.toggle("active", on);
      relabel(el, on ? "stop" : el.dataset.icon!);
    });

    cancelAnimationFrame(raf);
    if (id === "sweep") {
      raf = requestAnimationFrame(loop);
    } else {
      run = undefined;
      sweepBar.value = 0;
      sweepText.textContent = "0 Hz";
    }
  });

  const setFrequency = (hz: number) => {
    frequency = hz;
    freqText.textContent = format(hz);
    const current = active();
    if (current?.id === "tone") current.handle.setFrequency?.(hz);
  };

  freqSlider.addEventListener("input", () => setFrequency(fromSlider(Number(freqSlider.value))));

  $$("[data-preset]").forEach((button) =>
    button.addEventListener("click", () => {
      const hz = Number(button.dataset.preset);
      freqSlider.value = String(toSlider(hz));
      setFrequency(hz);
    }),
  );

  const waves = $$("[data-wave]");
  waves.forEach((button) =>
    button.addEventListener("click", () => {
      wave = button.dataset.wave as Wave;
      waves.forEach((other) => other.classList.toggle("active", other === button));
      const current = active();
      if (current?.id === "tone") current.handle.setWave?.(wave);
    }),
  );

  const volume = $<HTMLInputElement>("#volume");
  volume.addEventListener("input", () => {
    setVolume(Number(volume.value));
    $("#volumeText").textContent = `${volume.value}%`;
  });

  kind.addEventListener("change", stop);

  if (!canSelectOutput()) return;

  const output = $<HTMLSelectElement>("#outputSelect");
  const fill = async () => {
    const previous = output.value;
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (device) => device.kind === "audiooutput",
    );
    output.replaceChildren(
      ...devices.map((device, index) => new Option(device.label || `Output ${index + 1}`, device.deviceId)),
    );
    if (devices.some((device) => device.deviceId === previous)) output.value = previous;
    $("#outputDevice").hidden = devices.length === 0;
  };

  output.addEventListener("change", () => {
    setOutput(output.value).catch(() => toast("Could not switch the output device"));
  });
  navigator.mediaDevices.addEventListener("devicechange", () => void fill());
  void fill();
};
