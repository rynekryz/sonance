import { ui } from "./dom";
import { initMic } from "./mic";
import { initShell } from "./shell";
import { initSound } from "./sound";

initShell();
initSound();
initMic();

requestAnimationFrame(() => ui());
window.addEventListener("load", () => ui());
