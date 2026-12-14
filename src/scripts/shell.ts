import { $, $$, store, ui } from "./dom";
import { stop } from "./playback";

const names = ["sound", "mic"];

const select = (name: string) => {
  const target = names.includes(name) ? name : names[0];
  $$("[data-tab]").forEach((el) => el.classList.toggle("active", el.dataset.tab === target));
  $$("[data-panel]").forEach((el) => {
    el.hidden = el.dataset.panel !== target;
  });
  $("#output").hidden = target === "mic";
  stop();
  ui();
};

const setMode = (mode: string) => {
  ui("mode", mode);
  $("#modeIcon").textContent = mode === "dark" ? "light_mode" : "dark_mode";
};

export const initShell = () => {
  window.addEventListener("hashchange", () => select(location.hash.slice(1)));
  select(location.hash.slice(1));

  setMode(document.body.classList.contains("dark") ? "dark" : "light");
  $("#modeToggle").addEventListener("click", () => {
    const next = document.body.classList.contains("dark") ? "light" : "dark";
    setMode(next);
    store.set("mode", next);
  });
};
