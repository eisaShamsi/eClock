import { arabic } from "../../locales/ar.js";
import { english } from "../../locales/en.js";
import { spanish } from "../../locales/es.js";
import { french } from "../../locales/fr.js";
import { russian } from "../../locales/ru.js";
import { chinese } from "../../locales/zh.js";
import amharic from "../../locales/am.js";
import azerbaijani from "../../locales/az.js";
import bengali from "../../locales/bn.js";
import czech from "../../locales/cs.js";
import german from "../../locales/de.js";
import greek from "../../locales/el.js";
import persian from "../../locales/fa.js";
import filipino from "../../locales/fil.js";
import hebrew from "../../locales/he.js";
import hindi from "../../locales/hi.js";
import hungarian from "../../locales/hu.js";
import indonesian from "../../locales/id.js";
import italian from "../../locales/it.js";
import japanese from "../../locales/ja.js";
import korean from "../../locales/ko.js";
import malay from "../../locales/ms.js";
import burmese from "../../locales/my.js";
import dutch from "../../locales/nl.js";
import punjabi from "../../locales/pa.js";
import polish from "../../locales/pl.js";
import portuguese from "../../locales/pt.js";
import romanian from "../../locales/ro.js";
import swedish from "../../locales/sv.js";
import swahili from "../../locales/sw.js";
import tamil from "../../locales/ta.js";
import thai from "../../locales/th.js";
import turkish from "../../locales/tr.js";
import ukrainian from "../../locales/uk.js";
import urdu from "../../locales/ur.js";
import vietnamese from "../../locales/vi.js";

export const LOCALES = Object.freeze([
  arabic, english, spanish, french, russian, chinese,
  amharic, azerbaijani, bengali, czech, german, greek, persian, filipino, hebrew, hindi, hungarian,
  indonesian, italian, japanese, korean, malay, burmese, dutch, punjabi, polish, portuguese, romanian,
  swedish, swahili, tamil, thai, turkish, ukrainian, urdu, vietnamese,
]);

const localeByTag = new Map(LOCALES.map((pack) => [pack.locale, pack]));

export function getLocale(tag) {
  const pack = localeByTag.get(tag) ?? arabic;
  return pack.load ? pack.load() : pack;
}

export function resolveNumberingSystem(numberingSystem, messages) {
  return numberingSystem === "auto" ? messages.defaultNumberingSystem : numberingSystem;
}
