const DIGIT_SETS = {
  latn: "0123456789",
  arab: "٠١٢٣٤٥٦٧٨٩",
  arabext: "۰۱۲۳۴۵۶۷۸۹",
  beng: "০১২৩৪৫৬৭৮৯",
  deva: "०१२३४५६७८९",
  mymr: "၀၁၂၃၄၅၆၇၈၉",
  thai: "๐๑๒๓๔๕๖๗๘๙",
  guru: "੦੧੨੩੪੫੬੭੮੯",
  tamldec: "௦௧௨௩௪௫௬௭௮௯",
};
const digitValues = new Map();
for (const digits of Object.values(DIGIT_SETS)) {
  Array.from(digits).forEach((digit, value) => digitValues.set(digit, value));
}
const decimalDigit = new RegExp(`[${Array.from(digitValues.keys()).join("")}]`, "gu");

export function convertDigits(text, numberingSystem) {
  const digits = DIGIT_SETS[numberingSystem] ?? DIGIT_SETS.latn;
  return text.replace(decimalDigit, (digit) => digits[digitValues.get(digit)]);
}
