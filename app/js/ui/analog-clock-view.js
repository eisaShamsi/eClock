import { convertDigits } from "../i18n/numerals.js";

function makeFace(document, dial) {
  const face = document.createElement("div");
  face.className = "analog-dial-surface";
  const labels = [];

  for (let minute = 0; minute < 60; minute += 1) {
    const mark = document.createElement("span");
    const hourMark = minute % 5 === 0;
    const cardinal = minute % 15 === 0;
    mark.className = hourMark ? "analog-mark analog-mark-hour" : "analog-mark";
    if (cardinal) mark.classList.add("analog-mark-cardinal");
    mark.style.setProperty("--analog-angle", `${minute * 6}deg`);
    face.append(mark);

    if (hourMark) {
      const label = document.createElement("span");
      const radians = minute * Math.PI / 30;
      label.className = cardinal ? "analog-number analog-number-cardinal" : "analog-number";
      label.style.left = `${50 + Math.sin(radians) * 34}%`;
      label.style.top = `${50 - Math.cos(radians) * 34}%`;
      labels.push({ label, number: String(minute / 5 || 12) });
    }
  }

  const numbers = document.createElement("span");
  numbers.className = "analog-numbers";
  numbers.append(...labels.map(({ label }) => label));
  face.append(numbers);
  const hands = ["hour", "minute", "second"].map((unit) => {
    const hand = document.createElement("span");
    hand.className = `analog-hand analog-hand-${unit}`;
    face.append(hand);
    return hand;
  });
  const pivot = document.createElement("span");
  pivot.className = "analog-pivot";
  face.append(pivot);
  dial.append(face);
  return { labels, hands };
}

function labelFace(labels, numberingSystem) {
  for (const { label, number } of labels) {
    label.textContent = convertDigits(number, numberingSystem);
  }
}

export function createAnalogClockView(document, numberingSystem) {
  const dial = document.getElementById("analog-dial");
  let face;
  let currentDigits = numberingSystem;
  let previousAngles = [];

  function setNumberingSystem(nextNumberingSystem) {
    if (currentDigits === nextNumberingSystem) return;
    currentDigits = nextNumberingSystem;
    if (face) labelFace(face.labels, currentDigits);
  }

  function render({ localHour, localMinute, localSecond }, showSeconds) {
    if (!face) {
      face = makeFace(document, dial);
      labelFace(face.labels, currentDigits);
    }

    const angles = [
      (localHour % 12) * 30 + localMinute / 2 + localSecond / 120,
      localMinute * 6 + localSecond / 10,
      showSeconds ? localSecond * 6 : null,
    ];
    face.hands.forEach((hand, index) => {
      const angle = angles[index];
      if (previousAngles[index] === angle) return;
      if (angle === null) {
        hand.hidden = true;
      } else {
        hand.style.setProperty("--analog-angle", `${angle}deg`);
        hand.hidden = false;
      }
    });
    previousAngles = angles;
  }

  return { render, setNumberingSystem };
}
