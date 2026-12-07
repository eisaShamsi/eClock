import { arabic } from "../../locales/ar.js";
import { english } from "../../locales/en.js";
import { gregorianCivilOrdinal, gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { hijriDateOnCivilDay, isHijriAdjustment } from "../calendar/modes.js";
import { DUROR_LAYERS } from "./layers.js";
import { SUHAIL_REFERENCE } from "./suhail.js";

// The traditional Aug 15 reference and wheel specification are from Eisa Rashid ALSHAMSI's Hijri Calendar v5.0.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/DIRAT_DUROR_SPEC.md
const LAYER_ORDER = [
  "season", "zodiac", "anwa", "duror", "winds", "marine", "seasons",
  "palms", "birds", "astronomy", "gregorian", "hijri",
];
const SUHAIL_SHIFTED_LAYERS = new Set(["winds", "marine", "seasons"]);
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

function normalizeSuhailStart(start) {
  if (!start) return SUHAIL_REFERENCE;
  const { month, day } = start;
  return dayOrdinal(2025, month, day) === null ? SUHAIL_REFERENCE : { month, day };
}

function suhailOrdinal(year, start) {
  if (year === 0) {
    // Year zero is a leap year and can anchor the opening months of Gregorian year one.
    const leapYearOffset = dayOrdinal(2000, start.month, start.day) - yearStart(2000);
    return yearStart(1) - daysInYear(0) + leapYearOffset;
  }
  return gregorianCivilOrdinal({ year, ...start });
}

function splitAnnualSegment(id, startDay, endDay, dayCount, { ar, en, lane }) {
  const labels = lane === undefined ? { ar, en } : { ar, en, lane };
  const segments = [{ id, startDay, endDay: Math.min(endDay, dayCount), ...labels }];
  if (endDay > dayCount) {
    segments.push({ id: `${id}-early`, startDay: 0, endDay: endDay - dayCount, ...labels });
  }
  return segments;
}

function fixedSegments({ id, entries }, year, firstOrdinal, dayCount, offset) {
  return entries.flatMap((entry, index) => {
    const startDay = dayOrdinal(year, ...entry.start) - firstOrdinal;
    let endDay = dayOrdinal(year, ...entry.end) - firstOrdinal + 1;
    if (endDay <= startDay) endDay += dayCount;
    const shiftedStart = ((startDay + offset) % dayCount + dayCount) % dayCount;
    const shiftedEnd = shiftedStart + (endDay - startDay);
    return splitAnnualSegment(`${id}-${index + 1}`, shiftedStart, shiftedEnd, dayCount, entry);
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

function durorSegments(year, firstOrdinal, dayCount, suhailStart) {
  const lastOrdinal = firstOrdinal + dayCount;
  const segments = [];
  for (const cycleYear of [year - 1, year]) {
    const cycleStart = suhailOrdinal(cycleYear, suhailStart);
    const cycleEnd = suhailOrdinal(cycleYear + 1, suhailStart);
    for (let index = 0; index <= MASARIQ_INDEX; index++) {
      const isMasariq = index === MASARIQ_INDEX;
      const startOrdinal = Math.max(cycleStart + index * 10, firstOrdinal);
      const endOrdinal = Math.min(isMasariq ? cycleEnd : cycleStart + (index + 1) * 10, lastOrdinal);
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

export function createDurorYear(year, hijriAdjustment = 0, suhailStart) {
  const firstOrdinal = yearStart(year);
  if (firstOrdinal === null) return null;

  const dayCount = daysInYear(year);
  const topDay = dayOrdinal(year, 6, 20) - firstOrdinal;
  const adjustment = isHijriAdjustment(hijriAdjustment) ? hijriAdjustment : 0;
  const start = normalizeSuhailStart(suhailStart);
  const anchor = suhailOrdinal(year, start);
  const suhailStartDay = anchor - firstOrdinal;
  const suhailOffset = anchor - suhailOrdinal(year, SUHAIL_REFERENCE);
  const layers = Object.fromEntries(DUROR_LAYERS.map((layer) => [
    layer.id, fixedSegments(layer, year, firstOrdinal, dayCount, SUHAIL_SHIFTED_LAYERS.has(layer.id) ? suhailOffset : 0),
  ]));
  layers.season = seasonSegments(topDay, dayCount);
  layers.duror = durorSegments(year, firstOrdinal, dayCount, start);
  layers.gregorian = gregorianSegments(year, firstOrdinal, dayCount);
  layers.hijri = hijriSegments(firstOrdinal, dayCount, adjustment);
  return {
    year, dayCount, topDay, suhailStartDay,
    layers: LAYER_ORDER.map((id) => ({ id, segments: layers[id] })),
  };
}

export function getDurorReading(date, suhailStart) {
  const ordinal = date ? gregorianToOrdinal(date) : null;
  if (ordinal === null) return null;

  const startDate = normalizeSuhailStart(suhailStart);
  const anchor = suhailOrdinal(date.year, startDate);
  const cycleYear = ordinal < anchor ? date.year - 1 : date.year;
  const start = cycleYear === date.year ? anchor : suhailOrdinal(cycleYear, startDate);
  const cycleLength = suhailOrdinal(cycleYear + 1, startDate) - start;
  return {
    selectedDay: ordinal - yearStart(date.year),
    cycleDay: ordinal - start + 1,
    cycleStart: { year: cycleYear, ...startDate },
    cycleLength,
  };
}

export function getDurorCivilDate(year, dayIndex) {
  const start = yearStart(year);
  if (start === null || !Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= daysInYear(year)) return null;
  return ordinalToGregorian(start + dayIndex);
}
