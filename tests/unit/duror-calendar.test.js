import assert from "node:assert/strict";
import test from "node:test";
import { createDurorYear, getDurorCivilDate, getDurorReading } from "../../app/js/duror/calendar.js";

const ids = [
  "season", "zodiac", "anwa", "duror", "winds", "marine", "seasons", "palms", "birds",
  "astronomy", "gregorian", "hijri",
];

function layer(model, id) {
  return model.layers.find(item => item.id === id).segments;
}

function activeSegments(segments, day) {
  return segments.filter(({ startDay, endDay }) => startDay <= day && day < endDay);
}

test("uses the civil Gregorian year and June 20 at the top", () => {
  for (const [year, expectedDays, topDay] of [[1900, 365, 170], [2000, 366, 171], [2024, 366, 171], [2026, 365, 170]]) {
    const wheel = createDurorYear(year);
    assert.deepEqual([wheel.year, wheel.dayCount, wheel.topDay], [year, expectedDays, topDay]);
    assert.deepEqual(wheel.layers.map(({ id }) => id), ids);
    assert.deepEqual(getDurorCivilDate(year, wheel.topDay), { year, month: 6, day: 20 });
    assert.deepEqual(getDurorCivilDate(year, wheel.dayCount - 1), { year, month: 12, day: 31 });
    assert.equal(getDurorCivilDate(year, wheel.dayCount), null);
  }

  assert.deepEqual(getDurorCivilDate(2024, 59), { year: 2024, month: 2, day: 29 });
  assert.deepEqual(getDurorCivilDate(2026, 59), { year: 2026, month: 3, day: 1 });
  assert.equal(getDurorCivilDate(2026, -1), null);
  assert.equal(createDurorYear(0), null);
  assert.equal(createDurorYear(10000), null);
  assert.equal(getDurorReading({ year: 1900, month: 2, day: 29 }), null);
});

test("follows the 15 August Suhail reference across 100-day boundaries", () => {
  const wheel = createDurorYear(2026);
  const band = layer(wheel, "duror");
  for (const [month, day, cycleDay, expectedId] of [
    [8, 15, 1, "duror-2026-1"],
    [8, 24, 10, "duror-2026-1"],
    [8, 25, 11, "duror-2026-2"],
    [11, 22, 100, "duror-2026-10"],
    [11, 23, 101, "duror-2026-11"],
  ]) {
    const reading = getDurorReading({ year: 2026, month, day });
    assert.equal(reading.cycleDay, cycleDay);
    assert.equal(reading.cycleLength, 365);
    assert.deepEqual(reading.cycleStart, { year: 2026, month: 8, day: 15 });
    assert.deepEqual(activeSegments(band, reading.selectedDay).map(({ id }) => id), [expectedId]);
  }
});

test("Masariq is the 37th Durr and closes common and leap cycles", () => {
  for (const [year, start, duration] of [[2026, 10, 5], [2024, 9, 6]]) {
    const band = layer(createDurorYear(year), "duror");
    const opening = getDurorReading({ year, month: 8, day: start });
    const closing = getDurorReading({ year, month: 8, day: 14 });
    const segment = activeSegments(band, opening.selectedDay)[0];
    assert.equal(segment.id, `duror-${year - 1}-37`);
    assert.equal(segment.sequence, 37);
    assert.equal(segment.ar, "المساريق");
    assert.equal(segment.endDay - segment.startDay, duration);
    assert.equal(opening.cycleDay, 361);
    assert.equal(closing.cycleDay, closing.cycleLength);
    assert.equal(activeSegments(band, closing.selectedDay)[0], segment);
    assert.equal(getDurorReading({ year, month: 8, day: 15 }).cycleDay, 1);
  }
});

test("keeps recurring events on source dates when clipping December–January arcs", () => {
  const wheel = createDurorYear(2026);
  assert.deepEqual(activeSegments(layer(wheel, "anwa"), 0).map(({ ar }) => ar), ["القلب"]);
  assert.deepEqual(activeSegments(layer(wheel, "anwa"), 1).map(({ ar }) => ar), ["الشولة"]);
  const septemberSix = getDurorReading({ year: 2026, month: 9, day: 6 }).selectedDay;
  assert.deepEqual(activeSegments(layer(wheel, "anwa"), septemberSix).map(({ ar }) => ar), ["الجبهة"]);
  const meteorEvents = layer(wheel, "astronomy");
  assert.equal(meteorEvents.length, 12);
  assert.ok(meteorEvents.every(({ startDay, endDay }) => endDay === startDay + 1));
  assert.equal(layer(wheel, "season").filter(s => s.startDay <= wheel.topDay && wheel.topDay < s.endDay)[0].en, "Spring (Sayf)");
});

test("matches the Hijri Calendar v5.0 boundaries for the traditional rings", () => {
  const year = 2026;
  const wheel = createDurorYear(year);
  // Direct date fixtures from site/hijri.js in a35b13f, with the Liwa Suhail reference.
  const fixtures = [
    ["zodiac", "الحمل", [3, 21], [4, 19]],
    ["anwa", "الدبران", [6, 20], [7, 2]],
    ["winds", "هبايب سهيل", [8, 15], [9, 22]],
    ["marine", "ضربة الكوي", [12, 10], [12, 20]],
    ["seasons", "كنة الثريا", [4, 28], [6, 6]],
    ["palms", "الخرائف (الجني)", [8, 1], [8, 31]],
    ["birds", "السمان والقميري", [9, 4], [9, 30]],
    ["astronomy", "غروب الثريا (كنة الثريا)", [4, 28], [4, 28]],
  ];
  for (const [id, name, [startMonth, startDate], [endMonth, endDate]] of fixtures) {
    const start = getDurorReading({ year, month: startMonth, day: startDate }).selectedDay;
    const end = getDurorReading({ year, month: endMonth, day: endDate }).selectedDay;
    const segments = layer(wheel, id);
    const containsName = (index) => activeSegments(segments, index).some(({ ar }) => ar === name);
    assert.equal(containsName(start - 1), false, id);
    assert.equal(containsName(start), true, id);
    assert.equal(containsName(end), true, id);
    assert.equal(containsName(end + 1), false, id);
  }
});

test("covers the civil year once in each continuous band", () => {
  for (const year of [1, 622, 2024, 2026, 9999]) {
    const model = createDurorYear(year);
    const ids = model.layers.flatMap(({ segments }) => segments.map(({ id }) => id));
    assert.equal(new Set(ids).size, ids.length);
    for (const { segments } of model.layers) {
      for (const { startDay, endDay } of segments) {
        assert.ok(Number.isInteger(startDay) && Number.isInteger(endDay));
        assert.ok(0 <= startDay && startDay < endDay && endDay <= model.dayCount);
      }
    }
    for (const continuous of ["season", "zodiac", "anwa", "duror", "palms", "gregorian"]) {
      const segments = layer(model, continuous);
      for (let day = 0; day < model.dayCount; day++) {
        assert.equal(activeSegments(segments, day).length, 1, `${year}, ${continuous}, day ${day}`);
      }
    }
  }
});

test("aligns the Hijri band with the local calendar epoch and display adjustment", () => {
  assert.deepEqual(layer(createDurorYear(621), "hijri"), []);
  for (const [adjustment, physicalDay] of [[-1, 20], [0, 19], [1, 18]]) {
    const wheel = createDurorYear(622, adjustment);
    const firstMonth = layer(wheel, "hijri")[0];
    assert.deepEqual([firstMonth.year, firstMonth.month], [1, 1]);
    assert.deepEqual(getDurorCivilDate(622, firstMonth.startDay), { year: 622, month: 7, day: physicalDay });
    assert.equal(activeSegments(layer(wheel, "hijri"), firstMonth.startDay - 1).length, 0);
  }
});

test("uses the local Suhail date for the same year's marker, reading and Durr intervals", () => {
  const abuDhabi = { month: 8, day: 17 };
  const wheel = createDurorYear(2026, 0, abuDhabi);
  const date = { year: 2026, month: 8, day: 17 };
  assert.deepEqual(getDurorCivilDate(2026, wheel.suhailStartDay), date);

  const before = getDurorReading({ ...date, day: 16 }, abuDhabi);
  const onSuhail = getDurorReading(date, abuDhabi);
  assert.equal(before.cycleDay, 365);
  assert.equal(onSuhail.cycleDay, 1);
  assert.deepEqual(onSuhail.cycleStart, date);
  const band = layer(wheel, "duror");
  assert.equal(activeSegments(band, before.selectedDay)[0].ar, "المساريق");
  assert.equal(activeSegments(band, onSuhail.selectedDay)[0].id, "duror-2026-1");
  assert.equal(getDurorReading({ year: 2024, month: 8, day: 16 }, abuDhabi).cycleDay, 366);
});

test("shifts the weather bands while preserving their durations, wrap and fixed bands", () => {
  const reference = createDurorYear(2026);
  const abuDhabi = createDurorYear(2026, 0, { month: 8, day: 17 });
  assert.equal(abuDhabi.suhailStartDay - reference.suhailStartDay, 2);

  for (const id of ["winds", "marine", "seasons"]) {
    const original = layer(reference, id);
    const shifted = layer(abuDhabi, id);
    const totalDays = (segments) => segments.reduce((total, { startDay, endDay }) => total + endDay - startDay, 0);
    assert.equal(totalDays(shifted), totalDays(original), id);
    assert.equal(shifted[0].startDay, original[0].startDay + 2, id);
  }
  for (const id of ["season", "zodiac", "anwa", "palms", "birds", "astronomy", "gregorian", "hijri"]) {
    assert.deepEqual(layer(abuDhabi, id), layer(reference, id), id);
  }

  const winterStrike = "ثمانين الشتاء";
  const february27 = getDurorReading({ year: 2026, month: 2, day: 27 }).selectedDay;
  const february28 = getDurorReading({ year: 2026, month: 2, day: 28 }).selectedDay;
  assert.ok(activeSegments(layer(abuDhabi, "marine"), february27).some(segment => segment.ar === winterStrike));
  assert.ok(!activeSegments(layer(abuDhabi, "marine"), february28).some(segment => segment.ar === winterStrike));
});

test("uses the traditional reference for invalid recurring Suhail starts", () => {
  const expected = createDurorYear(2026).suhailStartDay;
  assert.equal(createDurorYear(2026, 0, { month: 2, day: 29 }).suhailStartDay, expected);
  assert.equal(createDurorYear(2026, 0, { month: 9, day: 31 }).suhailStartDay, expected);
  assert.equal(createDurorYear(2026, 0, null).suhailStartDay, expected);
});
