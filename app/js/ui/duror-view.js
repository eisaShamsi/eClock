import { convertDigits } from "../i18n/numerals.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const SIZE = 760;
const CENTER = SIZE / 2;
const OUTER = 373;
const TURN = 2 * Math.PI;

const BANDS = {
  season: { inner: 0, outer: 65, labelSize: 15 },
  zodiac: { inner: 68, outer: 101, labelSize: 13 },
  anwa: { inner: 104, outer: 134, labelSize: 11 },
  duror: { inner: 137, outer: 174, labelSize: 12 },
  winds: { inner: 177, outer: 234, lanes: 5 },
  marine: { inner: 237, outer: 257, lanes: 2 },
  seasons: { inner: 260, outer: 282, lanes: 2 },
  palms: { inner: 285, outer: 295 },
  birds: { inner: 298, outer: 326, lanes: 3 },
  astronomy: { inner: 329, outer: 338 },
  gregorian: { inner: 345, outer: 356, labelSize: 11 },
  hijri: { inner: 359, outer: 370, labelSize: 11 },
};

const KEY_DAY_STEPS = new Map([
  ["ArrowLeft", -1], ["ArrowDown", -1], ["ArrowRight", 1], ["ArrowUp", 1],
  ["PageDown", -7], ["PageUp", 7],
]);

function svgNode(document, name, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function polar(radius, angle) {
  return [CENTER - radius * Math.sin(angle), CENTER - radius * Math.cos(angle)];
}

function ringPath(inner, outer, start, end) {
  const large = end - start > Math.PI ? 1 : 0;
  const outerArc = `M ${polar(outer, start)} A ${outer},${outer} 0 ${large} 0 ${polar(outer, end)}`;
  if (inner === 0) return `${outerArc} L ${CENTER},${CENTER} Z`;
  return `${outerArc} L ${polar(inner, end)} A ${inner},${inner} 0 ${large} 1 ${polar(inner, start)} Z`;
}

function ringLane(band, lane) {
  const { inner, outer, lanes } = band;
  if (lane === undefined || !lanes) return { inner, outer };
  const width = (outer - inner) / lanes;
  return { inner: inner + lane * width + 0.5, outer: inner + (lane + 1) * width - 0.5 };
}

function midRadius(band) {
  return (band.inner + band.outer) / 2;
}

function segmentText(layerId, segment, { locale, numberingSystem, calendarMessages }) {
  const calendarMonths = layerId === "hijri" ? calendarMessages.hijriMonths : calendarMessages.months;
  if (segment.month && calendarMonths?.[segment.month - 1]) {
    return { text: convertDigits(calendarMonths[segment.month - 1], numberingSystem), lang: locale };
  }

  const lang = locale.split("-")[0] === "ar" ? "ar" : "en";
  return { text: convertDigits(segment[lang], numberingSystem), lang };
}

function appendLabel(document, group, segment, label, band, angleAtDay, text) {
  const { labelSize, inner } = band;
  const midAngle = angleAtDay((segment.startDay + segment.endDay) / 2);
  const radius = inner === 0 ? band.outer * 0.64 : midRadius(band);
  const arcWidth = radius * (angleAtDay(segment.endDay) - angleAtDay(segment.startDay));
  const estimatedWidthPerEm = Array.from(text).length * 0.55;
  const fontSize = inner ? Math.min(labelSize, (arcWidth - 3) / estimatedWidthPerEm) : labelSize;
  if (fontSize < 8) return;

  const [x, y] = polar(radius, midAngle);
  const degrees = (midAngle * 180 / Math.PI + 360) % 360;
  const rotation = degrees > 90 && degrees < 270 ? 180 - degrees : 360 - degrees;
  const element = svgNode(document, "text", {
    class: `duror-wheel-label${inner ? " duror-wheel-label--dense" : ""}`,
    x, y,
    dy: "0.3em",
    "font-size": fontSize,
    "text-anchor": "middle",
    lang: label.lang,
    direction: label.lang === "ar" ? "rtl" : "ltr",
  });
  if (inner) element.setAttribute("transform", `rotate(${rotation} ${x} ${y})`);
  element.textContent = text;
  group.append(element);
}

function compactLabel(segment, label, numberingSystem) {
  if (!segment.sequence) return label.text.split(" (")[0];
  if (segment.sequence === 37) return label.lang === "ar" ? "م" : "M";
  return convertDigits(String(((segment.sequence - 1) % 10 + 1) * 10), numberingSystem);
}

function seasonalTone(layerId, segment) {
  if (layerId === "season") return segment.id.split("-")[1];
  return ["autumn", "winter", "spring", "summer"][Math.floor((segment.sequence - 1) / 10)];
}

function drawBand(document, layer, frame, angleAtDay) {
  const band = BANDS[layer.id];
  const group = svgNode(document, "g", { "data-layer-id": layer.id });
  const labels = svgNode(document, "g");
  group.append(svgNode(document, "circle", {
    class: "duror-band-background",
    cx: CENTER, cy: CENTER, r: midRadius(band), "stroke-width": band.outer - band.inner,
  }));

  // Merge label arcs for periods that cross January 1, while retaining the
  // two separate ranges used to mark the selected day.
  const wraps = new Map(layer.segments.filter(({ id }) => id.endsWith("-early"))
    .map((segment) => [segment.id.slice(0, -6), segment.endDay]));
  const segments = layer.segments.map((segment, index) => {
    const { inner, outer } = ringLane(band, segment.lane);
    const label = segmentText(layer.id, segment, frame);
    const attributes = {
      class: "duror-sector",
      "data-layer-id": layer.id,
      "data-segment-id": segment.id,
      "data-start-day": segment.startDay,
      "data-end-day": segment.endDay,
      "data-shade": index % 2,
    };
    const tone = seasonalTone(layer.id, segment);
    if (tone) attributes["data-season-tone"] = tone;
    let shape;
    if (layer.id === "astronomy") {
      const [cx, cy] = polar(midRadius(band), angleAtDay(segment.startDay + 0.5));
      shape = svgNode(document, "circle", { ...attributes, cx, cy, r: 3.2 });
    } else {
      const d = ringPath(inner, outer, angleAtDay(segment.startDay), angleAtDay(segment.endDay));
      shape = svgNode(document, "path", { ...attributes, d });
    }
    const title = svgNode(document, "title", { lang: label.lang });
    title.textContent = label.text;
    shape.append(title);
    group.append(shape);
    if (band.labelSize && !segment.id.endsWith("-early")) {
      const labelRange = { startDay: segment.startDay, endDay: segment.endDay + (wraps.get(segment.id) ?? 0) };
      appendLabel(document, labels, labelRange, label, band, angleAtDay, compactLabel(segment, label, frame.numberingSystem));
    }
    return { segment, shape, label };
  });

  group.append(labels);
  return { id: layer.id, group, segments };
}

function drawTicks(document, gregorianSegments, angleAtDay, { suhailStartDay, messages }) {
  const group = svgNode(document, "g", { class: "duror-wheel-ticks" });
  for (const { startDay, endDay } of gregorianSegments) {
    for (let day = startDay; day < endDay; day += 1) {
      const dayOfMonth = day - startDay + 1;
      const angle = angleAtDay(day);
      if (day === suhailStartDay) {
        const marker = svgNode(document, "path", {
          class: "duror-suhail-tick",
          "data-suhail-start-day": day,
          d: `M ${polar(336, angle)} L ${polar(354, angle)}`,
          stroke: "var(--duror-suhail, var(--duror-highlight))",
          "stroke-width": 3.5,
        });
        const title = svgNode(document, "title");
        title.textContent = messages.suhailStart;
        marker.append(title);
        group.append(marker);
        continue;
      }
      const inner = dayOfMonth === 1 || dayOfMonth % 5 === 0 ? 339 : 342;
      group.append(svgNode(document, "path", { d: `M ${polar(inner, angle)} L ${polar(344, angle)}` }));
    }
  }
  return group;
}

function drawNeedle(document) {
  const needle = svgNode(document, "g", { class: "duror-needle" });
  const top = CENTER - OUTER;
  const tail = CENTER + 17;
  const d = `M ${CENTER},${tail} L ${CENTER},${top + 7} M ${CENTER - 5},${top + 12} L ${CENTER},${top + 3} L ${CENTER + 5},${top + 12}`;
  needle.append(
    svgNode(document, "path", { class: "duror-needle-outline", d }),
    svgNode(document, "path", { class: "duror-needle-line", d }),
    svgNode(document, "circle", { class: "duror-needle-pivot", cx: CENTER, cy: CENTER, r: 5 }),
  );
  return needle;
}

function showDetails(document, list, bands, selectedDay, messages) {
  const rows = document.createDocumentFragment();
  for (const band of bands) {
    const active = band.segments.filter(({ segment }) => selectedDay >= segment.startDay && selectedDay < segment.endDay);
    if (!active.length) continue;

    const row = document.createElement("div");
    row.className = "duror-detail";
    row.dataset.layerId = band.id;
    const title = document.createElement("dt");
    title.textContent = messages[band.id];
    const detail = document.createElement("dd");
    const values = document.createElement("ul");
    for (const { label } of active) {
      const item = document.createElement("li");
      const name = document.createElement("bdi");
      name.lang = label.lang;
      name.textContent = label.text;
      item.append(name);
      values.append(item);
    }
    detail.append(values);
    row.append(title, detail);
    rows.append(row);
  }
  list.replaceChildren(rows);
}

export function createDurorView(document, { onDateChange }) {
  const wheelSlot = document.getElementById("duror-wheel");
  const details = document.getElementById("duror-details");
  const overview = document.createElement("h3");
  const list = document.createElement("dl");
  details.append(overview, list);

  const wheel = svgNode(document, "svg", {
    class: "duror-wheel",
    viewBox: `0 0 ${SIZE} ${SIZE}`,
    tabindex: 0,
    role: "slider",
    "aria-labelledby": "duror-heading",
    "aria-valuemin": 0,
  });
  const artwork = svgNode(document, "g", { "aria-hidden": "true" });
  wheel.append(artwork);
  wheelSlot.append(wheel);
  const needle = drawNeedle(document);
  let previous;
  let bands;

  wheel.addEventListener("click", (event) => {
    if (!previous) return;
    if (event.target.closest("[data-suhail-start-day]")) {
      wheel.focus({ preventScroll: true });
      onDateChange(previous.suhailStartDay);
      return;
    }
    const matrix = wheel.getScreenCTM();
    if (!matrix) return;
    const pointer = wheel.createSVGPoint();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const position = pointer.matrixTransform(matrix.inverse());
    const x = position.x - CENTER;
    const y = position.y - CENTER;
    const radius = Math.hypot(x, y);
    if (radius < 8 || radius > OUTER) return;

    const { topDay, dayCount } = previous;
    const offset = Math.floor(Math.atan2(-x, -y) * dayCount / TURN);
    const day = (topDay + offset + dayCount) % dayCount;
    wheel.focus({ preventScroll: true });
    onDateChange(day);
  });

  wheel.addEventListener("keydown", (event) => {
    if (!previous || event.altKey || event.ctrlKey || event.metaKey) return;
    const { selectedDay, dayCount } = previous;
    const step = KEY_DAY_STEPS.get(event.key);
    let day;
    if (event.key === "Home") day = 0;
    else if (event.key === "End") day = dayCount - 1;
    else if (step !== undefined) day = Math.min(dayCount - 1, Math.max(0, selectedDay + step));
    else return;

    event.preventDefault();
    if (day !== selectedDay) onDateChange(day);
  });

  return function renderDuror(frame) {
    const { dayCount, topDay, selectedDay, dateLabel, layers, locale, numberingSystem, messages, suhailStartDay } = frame;
    const redraw = !previous || layers !== previous.layers || dayCount !== previous.dayCount
      || topDay !== previous.topDay || locale !== previous.locale || numberingSystem !== previous.numberingSystem
      || suhailStartDay !== previous.suhailStartDay;
    if (redraw) {
      const angleAtDay = (day) => (day - topDay) * TURN / dayCount;
      bands = layers.map((layer) => drawBand(document, layer, frame, angleAtDay));
      const face = svgNode(document, "circle", { class: "duror-wheel-face", cx: CENTER, cy: CENTER, r: OUTER });
      const gregorian = layers.find((layer) => layer.id === "gregorian");
      const ticks = drawTicks(document, gregorian.segments, angleAtDay, frame);
      artwork.replaceChildren(face, ...bands.map(({ group }) => group), ticks, needle);
      wheel.setAttribute("aria-valuemax", dayCount - 1);
    }

    if (redraw || selectedDay !== previous.selectedDay || messages !== previous.messages) {
      overview.textContent = messages.overview;
      for (const { segments } of bands) {
        for (const { segment, shape } of segments) {
          const active = selectedDay >= segment.startDay && selectedDay < segment.endDay;
          if (active) shape.dataset.active = "true";
          else delete shape.dataset.active;
        }
      }
      const degrees = -(selectedDay + 0.5 - topDay) * 360 / dayCount;
      needle.setAttribute("transform", `rotate(${degrees} ${CENTER} ${CENTER})`);
      wheel.setAttribute("aria-valuenow", selectedDay);
      showDetails(document, list, bands, selectedDay, messages);
    }

    if (redraw || dateLabel !== previous.dateLabel) wheel.setAttribute("aria-valuetext", dateLabel);
    previous = frame;
  };
}
