import { ui } from "beercss/dist/cdn/beer.min.js";

export { ui };

export const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

export const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];

export const toast = (message: string) => {
  $("#snackbarText").textContent = message;
  ui("#snackbar", 4000);
};

export const relabel = (button: HTMLElement, icon: string, text?: string) => {
  button.querySelector("i")!.textContent = icon;
  if (text) button.querySelector("span")!.textContent = text;
};

export const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};
