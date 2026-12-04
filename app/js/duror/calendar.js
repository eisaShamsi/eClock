import { arabic } from "../../locales/ar.js";
import { english } from "../../locales/en.js";
import { gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { hijriDateOnCivilDay, isHijriAdjustment } from "../calendar/modes.js";
import { DUROR_LAYERS } from "./layers.js";

// The traditional Aug 15 reference and the Dirat wheel are from Eisa Rashid ALSHAMSI's Hijri Calendar.
// https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/DIRAT_DUROR_SPEC.md
const SUHAIL_MONTH = 8;
const SUHAIL_DAY = 15;
const LAYER_ORDER = [
  "season", "zodiac", "anwa", "duror", "winds", "marine", "seasons",
  "palms", "birds", "astronomy", "gregorian", "hijri",
];
const SOLAR_QUARTERS = [
  { id: "summer", ar: "الصيف (القيظ)", en: "Summer (Qayz)" },
  { id: "autumn", ar: "الخريف (الصفري)", en: "Autumn (Safari)" },
  { id: "winter", ar: "الشتاء", en: "Winter" },
  { id: "spring", ar: "الربيع (الصيف)", en: "Spring (Sayf)" },
];
const DURR_NAMES_AR = [
  "العشر", "العشرون", "الثلاثون", "الأربعون", "الخمسون",
  "الستون", "السبعون", "الثمانون", "التسعون", "المائة",
];
const MASARIQ_INDEX = 36;

function daysInYear(year) {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return leap ? 366 : 365;
}

function dayOrdinal(year, month, day) {
  return gregorianToOrdinal({ year, month, day });
}

function yearStart(year) {
  return dayOrdinal(year, 1, 1);
}

function suhailOrdinal(year) {
  return dayOrdinal(year, SUHAIL_MONTH, SUHAIL_DAY);
}

function splitAnnualSegment(id, startDay, endDay, dayCount, { ar, en, lane }) {
  const labels = lane === undefined ? { ar, en } : { ar, en, lane };
  const segments = [{ id, startDay, endDay: Math.min(endDay, dayCount), ...labels }];
  if (endDay > dayCount) {
    segments.push({ id: `${id}-early`, startDay: 0, endDay: endDay - dayCount, ...labels });
  }
  return segments;
}

function fixedSegments({ id, entries }, year, firstOrdinal, dayCount) {
  return entries.flatMap((entry, index) => {
    const startDay = dayOrdinal(year, ...entry.start) - firstOrdinal;
    let endDay = dayOrdinal(year, ...entry.end) - firstOrdinal + 1;
    if (endDay <= startDay) endDay += dayCount;
    return splitAnnualSegment(`${id}-${index + 1}`, startDay, endDay, dayCount, entry);
  });
}

function seasonSegments(topDay, dayCount) {
  // Match the reference's four angular quadrants. The top day closes spring.
  return SOLAR_QUARTERS.flatMap((season, index) => {
    const offset = Math.floor(index * dayCount / 4);
    const duration = Math.floor((index + 1) * dayCount / 4) - offset;
    const startDay = (topDay + 1 + offset) % dayCount;
    return splitAnnualSegment(`season-${season.id}`, startDay, startDay + duration, dayCount, season);
  });
}

function durorSegments(year, firstOrdinal, dayCount) {
  const anchor = suhailOrdinal(year);
  const lastOrdinal = firstOrdinal + dayCount;
  const segments = [];
  for (const cycleYear of [year - 1, year]) {
    const cycleStart = cycleYear === year ? anchor : anchor - dayCount;
    const cycleLength = daysInYear(cycleYear + 1);
    for (let index = 0; index <= MASARIQ_INDEX; index++) {
      const isMasariq = index === MASARIQ_INDEX;
      const startOrdinal = Math.max(cycleStart + index * 10, firstOrdinal);
      const endOrdinal = Math.min(cycleStart + (isMasariq ? cycleLength : (index + 1) * 10), lastOrdinal);
      if (startOrdinal >= endOrdinal) continue;
      segments.push({
        id: `duror-${cycleYear}-${index + 1}`,
        startDay: startOrdinal - firstOrdinal,
        endDay: endOrdinal - firstOrdinal,
        sequence: index + 1,
        ar: isMasariq ? "المساريق" : DURR_NAMES_AR[index % 10],
        en: isMasariq ? "Masariq" : String((index % 10 + 1) * 10),
      });
    }
  }
  return segments;
}

function gregorianSegments(year, firstOrdinal, dayCount) {
  return arabic.months.map((ar, index) => {
    const month = index + 1;
    return {
      id: `gregorian-${year}-${month}`,
      startDay: dayOrdinal(year, month, 1) - firstOrdinal,
      endDay: month === 12 ? dayCount : dayOrdinal(year, month + 1, 1) - firstOrdinal,
      ar,
      en: english.months[index],
      month,
      year,
    };
  });
}

function hijriSegments(firstOrdinal, dayCount, adjustment) {
  const segments = [];
  let current;
  for (let dayIndex = 0; dayIndex < dayCount; dayIndex++) {
    const date = hijriDateOnCivilDay(firstOrdinal + dayIndex, adjustment);
    if (!date) {
      current = undefined;
      continue;
    }
    const { year, month } = date;
    if (current?.month === month && current.year === year) {
      current.endDay = dayIndex + 1;
      continue;
    }
    current = {
      id: `hijri-${year}-${month}`,
      startDay: dayIndex,
      endDay: dayIndex + 1,
      ar: arabic.hijriMonths[month - 1],
      en: english.hijriMonths[month - 1],
      month,
      year,
    };
    segments.push(current);
  }
  return segments;
}

export function createDurorYear(year, hijriAdjustment = 0) {
  const firstOrdinal = yearStart(year);
  if (firstOrdinal === null) return null;

  const dayCount = daysInYear(year);
  const topDay = dayOrdinal(year, 6, 20) - firstOrdinal;
  const adjustment = isHijriAdjustment(hijriAdjustment) ? hijriAdjustment : 0;
  const layers = Object.fromEntries(DUROR_LAYERS.map((layer) => [
    layer.id, fixedSegments(layer, year, firstOrdinal, dayCount),
  ]));
  layers.season = seasonSegments(topDay, dayCount);
  layers.duror = durorSegments(year, firstOrdinal, dayCount);
  layers.gregorian = gregorianSegments(year, firstOrdinal, dayCount);
  layers.hijri = hijriSegments(firstOrdinal, dayCount, adjustment);
  return { year, dayCount, topDay, layers: LAYER_ORDER.map((id) => ({ id, segments: layers[id] })) };
}

export function getDurorReading(date) {
  const ordinal = date ? gregorianToOrdinal(date) : null;
  if (ordinal === null) return null;

  const anchor = suhailOrdinal(date.year);
  const cycleYear = ordinal < anchor ? date.year - 1 : date.year;
  const cycleLength = daysInYear(cycleYear + 1);
  const start = cycleYear === date.year ? anchor : anchor - cycleLength;
  return {
    selectedDay: ordinal - yearStart(date.year),
    cycleDay: ordinal - start + 1,
    cycleStart: { year: cycleYear, month: SUHAIL_MONTH, day: SUHAIL_DAY },
    cycleLength,
  };
}

export function getDurorCivilDate(year, dayIndex) {
  const start = yearStart(year);
  if (start === null || !Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= daysInYear(year)) return null;
  return ordinalToGregorian(start + dayIndex);
}
