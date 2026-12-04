import { arabic } from "../../locales/ar.js";
import { english } from "../../locales/en.js";
import { spanish } from "../../locales/es.js";
import { french } from "../../locales/fr.js";
import { russian } from "../../locales/ru.js";
import { chinese } from "../../locales/zh.js";

export const LOCALES = Object.freeze([arabic, english, spanish, french, russian, chinese]);

const localeByTag = new Map(LOCALES.map((messages) => [messages.locale, messages]));

export function getLocale(tag) {
  return localeByTag.get(tag) ?? arabic;
}

export function resolveNumberingSystem(numberingSystem, messages) {
  return numberingSystem === "auto" ? messages.defaultNumberingSystem : numberingSystem;
}
