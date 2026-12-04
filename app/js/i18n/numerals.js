const WESTERN = "0123456789";
const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";

export function convertDigits(text, numberingSystem) {
  if (numberingSystem === "arab") {
    return text.replace(/[0-9]/g, (digit) => ARABIC_INDIC[Number(digit)]);
  }
  return text.replace(/[٠-٩]/g, (digit) => WESTERN[ARABIC_INDIC.indexOf(digit)]);
}
