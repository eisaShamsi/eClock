import { gregorianCivilOrdinal } from "../calendar/gregorian.js";

// Adapted from Eisa Rashid ALSHAMSI's Hijri Calendar v5.1, revision supplied by the project owner.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/site/prayer-times.js
// Astronomical methods and fitted reference coordinates only. Prayer calculations remain on-device.
const RADIANS = Math.PI / 180;

export const PRAYER_EVENTS = Object.freeze(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]);

const EGYPTIAN_REFERENCES = { country: "EG", maxKm: 40, points: [
  [30.0444, 31.2357, 30.0789, 31.27509], [31.2001, 29.9187, 31.23489, 29.96574], [30.7865, 31.0004, 30.78779, 30.99483],
  [31.0409, 31.3785, 31.04992, 31.39641], [30.5877, 31.502, 30.58288, 31.50077], [27.1809, 31.1837, 27.18061, 31.17723],
  [26.5591, 31.6957, 26.55831, 31.69366], [29.0661, 31.0994, 29.11797, 31.08668], [28.0871, 30.7618, 28.09868, 30.75547],
  [26.1551, 32.716, 26.16513, 32.70963], [24.0889, 32.8998, 23.93688, 32.9164], [31.3543, 27.2373, 31.40031, 27.24917],
  [27.2579, 33.8116, 27.17155, 33.83882], [25.439, 30.5586, 25.43979, 30.26262], [30.5965, 32.2715, 30.59908, 32.25378],
  [31.4165, 31.8133, 31.42597, 31.81217], [31.5525, 25.155, 31.53541, 25.16801], [28.977, 34.653, 29.08129, 34.65599],
  [22.221, 36.64, 22.21822, 36.65114], [27.9158, 34.33, 27.86982, 34.2956], [29.3084, 30.8428, 29.30462, 30.83452],
  [29.9381, 30.9136, 29.94596, 30.93077], [31.1107, 30.9388, 31.11302, 30.93524], [31.311, 31.15, 31.31358, 31.15309],
  [31.5547, 31.0889, 31.37084, 31.08747], [29.4925, 34.8969, 29.49045, 34.39013], [29.5917, 32.7083, 29.60705, 32.66703],
  [28.2417, 33.6222, 28.22639, 33.62524], [28.5096, 34.5136, 28.50086, 34.50691], [29.045, 33.1075, 29.06175, 33.07944],
  [28.3597, 33.0786, 28.41191, 33.33627], [26.1043, 34.2779, 26.03987, 34.28719], [23.946, 35.475, 23.75256, 35.50033],
  [26.7337, 33.9369, 26.73483, 33.94152], [25.0676, 34.879, 25.06553, 34.88403], [23.13, 35.59, 23.13513, 35.59996],
  [31.61, 25.9256, 31.76646, 25.92819], [31.0336, 28.4389, 31.03413, 28.45137], [30.8306, 28.955, 30.83003, 28.95089],
  [29.2032, 25.5195, 29.2101, 25.52848], [25.495, 28.98, 25.50863, 28.91008], [27.0581, 27.9697, 27.10359, 28.00106],
  [28.35, 28.8667, 28.3547, 28.95043], [24.6667, 30.6, 24.40459, 30.49928], [30.9697, 31.1669, 30.98215, 30.94977],
  [30.8333, 29.3833, 30.84536, 29.39458], [26.049, 32.2414, 26.05199, 32.23266], [31.2653, 32.3019, 31.26552, 32.30336],
  [29.9668, 32.5498, 29.97196, 32.54163], [31.1316, 33.7984, 31.12429, 33.79788], [31.0341, 30.4682, 31.04026, 30.46709],
  [24.9781, 32.8758, 24.98532, 32.83319], [25.2934, 32.554, 25.29723, 32.55457], [25.6872, 32.6396, 25.70493, 32.65056],
  [30.03, 31.47, 30.04707, 31.40528], [22.81, 31.43, 22.7823, 31.41797], [30.827, 30.533, 30.82924, 30.53234],
  [28.556, 33.976, 28.56785, 33.94911], [30.3667, 30.5167, 30.43615, 30.515], [29.85, 31.3833, 29.83501, 31.37414],
  [30.63, 31.95, 30.62223, 31.93173], [30.2967, 31.7428, 30.31229, 31.7401], [30.02, 31.76, 29.96543, 31.84596],
  [30.2283, 31.4783, 30.24855, 31.57153], [28.81, 30.67, 28.81746, 30.66037], [31.48, 31.4, 31.49106, 31.40946],
  [30.67, 30.07, 30.66489, 30.06639], [30.135, 31.715, 30.14235, 31.74442], [28.53, 30.96, 28.53272, 30.9508],
  [31.02, 32.62, 31.03619, 32.61255], [31.02, 33.01, 31.03942, 32.98663], [22.9, 31.58, 22.87949, 31.58374],
  [30.15, 31.9, 30.12867, 31.89579], [31.42, 30.36, 31.3951, 30.36382], [31.19, 34.17, 31.2143, 34.18033],
  [30.07, 30.74, 30.10666, 30.75005], [22.7, 28.72, 22.7134, 28.71832], [30.72, 29.66, 30.68372, 29.66232],
] };
const KUWAIT_REFERENCES = { country: "KW", maxKm: 150, points: [
  [29.333333333333332, 48, 29.333333333333332, 48],
] };
const ALGERIA_REFERENCES = { country: "DZ", maxKm: 40, points: [
  [27.86, -0.2765, 27.86, -0.2765], [36.26, 1.97, 36.23, 1.9675], [34.85, 4.16, 34.85, 4.165],
  [35.45, 2.91, 35.45, 2.91], [35.3, -1.14, 35.3, -1.14], [36.764, 3.052, 36.764, 3.052],
  [36.9, 7.76, 36.86, 7.77], [35.556, 6.174, 35.536, 6.174], [31.617, -2.217, 31.582, -2.212],
  [36.75, 5.08, 36.645, 5.1425], [30.13, -2.17, 30.115, -2.1675], [32.05, -1.25, 32.03, -1.2425],
  [34.745, 8.06, 34.715, 8.04], [34.85, 5.73, 34.7, 5.7525], [36.47, 2.83, 36.45, 2.835],
  [21.33, 0.95, 21.3, 0.9525], [36.07, 4.76, 36.04, 4.765], [35.21, 4.18, 35.21, 4.1875],
  [36.375, 3.9, 36.365, 3.9025], [36.766, 3.477, 36.676, 3.432], [36.165, 1.33, 36.135, 1.335],
  [36.365, 6.61, 36.345, 6.605], [36.91, 3.91, 36.535, 3.8925], [24.55, 9.48, 24.545, 9.4925],
  [34.67, 3.2555, 34.67, 3.2555], [33.68, 1.02, 33.665, 1.04], [30.58, 2.88, 30.565, 2.9],
  [33.368, 6.867, 33.373, 6.8695], [36.767, 8.313, 36.677, 8.4305], [32.49, 3.67, 32.485, 3.6875],
  [36.46, 7.43, 36.43, 7.43], [32.93, 3.27, 32.92, 3.285], [34.95, -0.95, 34.945, -0.91],
  [26.483, 8.467, 26.503, 8.477], [28.05, 9.55, 28.045, 9.5675], [19.57, 5.77, 19.555, 5.775],
  [27.2, 2.47, 27.175, 2.48], [36.82, 5.77, 36.8, 5.7825], [35.435, 7.143, 35.435, 7.1505],
  [33.8, 2.865, 33.775, 2.9025], [35.705, 4.54, 35.7, 4.545], [34.85, -1.73, 34.85, -1.71],
  [35.4, 0.14, 35.4, 0.145], [36.264, 2.75, 36.244, 2.755], [36.45, 6.26, 36.46, 6.2575],
  [35.93, 0.09, 35.92, 0.085], [33.267, -0.313, 33.262, -0.308], [35.7, -0.63, 35.695, -0.6325],
  [31.95, 5.33, 31.94, 5.3475], [35.877, 7.113, 35.877, 7.1155], [26.72, 0.17, 26.715, 0.175],
  [35.74, 0.56, 35.745, 0.5525], [34.83, 0.15, 34.845, 0.15], [34.64, -1.33, 34.58, -1.375],
  [36.19, 5.41, 36.17, 5.4325], [35.19, -0.63, 35.2, -0.6275], [36.88, 6.91, 36.82, 6.87],
  [36.286, 7.95, 36.271, 7.96], [22.785, 5.52, 22.745, 5.535], [35.4, 8.12, 35.395, 8.1325],
  [35.37, 1.32, 35.38, 1.3325], [29.26, 0.23, 29.25, 0.25], [27.67, -8.15, 27.645, -8.15],
  [36.59, 2.45, 36.58, 2.445], [35.61, 1.81, 35.605, 1.8175], [36.71, 4.05, 36.6, 4.0575],
  [34.88, -1.32, 34.88, -1.31], [33.1, 6.06, 33.085, 6.0775], [33.95, 5.92, 33.95, 5.92],
  [34.43, 5.07, 34.43, 5.07],
] };
const TUNISIA_REFERENCES = { country: "TN", maxKm: 100, points: [
  [36.891, 10.182, null, null, 6], [36.726, 9.192, null, null, 242], [36.738, 10.281, null, null, 5],
  [37.276, 9.873, null, null, 27], [33.893, 10.103, null, null, 9], [34.421, 8.787, null, null, 314],
  [36.5, 8.783, null, null, 144], [35.677, 10.097, null, null, 66, 0], [35.168, 8.836, null, null, 673],
  [33.687, 8.97, null, null, 36], [36.184, 8.715, null, null, 748], [35.508, 11.075, null, null, 4],
  [36.824, 10.069, null, null, 40], [33.345, 10.494, null, null, 97], [35.775, 10.831, null, null, 3],
  [36.451, 10.735, null, null, 14], [34.733, 10.75, null, null, 23], [35.036, 9.485, null, null, 335, 0],
  [36.085, 9.371, null, null, 419], [35.833, 10.639, null, null, 14], [32.933, 10.45, null, null, 236],
  [33.924, 8.131, null, null, 45], [36.8, 10.183, null, null, 9], [36.399, 10.147, null, null, 192],
  [36.876, 10.325, null, null, 14], [35.814, 9.365, null, null, 1004], [35.861, 9.206, null, null, 887],
  [33.866, 10.85, null, null, 6], [36.952, 8.758, null, null, 20], [36.776, 8.686, null, null, 688],
  [35.572, 8.67, null, null, 969], [35.23, 9.129, null, null, 524], [34.943, 8.555, null, null, 730],
  [35.892, 8.553, null, null, 670],
] };

const PROFILES = {
  mwl: { fajr: 18, isha: 17 },
  egyptian: {
    fajr: 19.5, isha: 17.5, sun: "esa", eotSinM: 0.008, asrShadow: "noon", adj: {}, horizon: { alt: 0.8442 },
    references: EGYPTIAN_REFERENCES,
  },
  karachi: { fajr: 18, isha: 18 },
  ummAlQura: {
    fajr: 18.5, isha: 90, ishaType: "offset", ishaRamadan: 120, adj: { dhuhr: 0 },
    rounding: { fajr: "ceil", sunrise: "floor", dhuhr: "ceil", asr: "ceil", maghrib: "ceil", isha: "ceil" },
    official: "ummalqura",
  },
  isna: { fajr: 15, isha: 15 },
  tehran: { fajr: 17.7, isha: 14, maghribAngle: 4.5, adj: { dhuhr: 0 } },
  qom: { fajr: 16, isha: 14, maghribAngle: 4 },
  uae: {
    fajr: 18, isha: 18,
    adj: { fajr: -1.103, sunrise: -3.621, dhuhr: 2.274, asr: 0.427, maghrib: 2.818, isha: 0.297 }, awqaf: true,
  },
  sharjah: {
    fajr: 18, isha: 18,
    adj: { fajr: -1.103, sunrise: -3.621, dhuhr: 2.274, asr: 0.427, maghrib: 2.818, isha: 0.297 }, awqaf: true,
    zone: 91,
  },
  kuwait: {
    fajr: 18, isha: 17.5, asrShadow: "noonBennett", adj: {}, refYear: 1974, references: KUWAIT_REFERENCES,
  },
  qatar: { fajr: 18, isha: 90, ishaType: "offset", adj: { fajr: -1, maghrib: 2 } },
  turkey: {
    fajr: 18, isha: 17, sun: "meeus0h",
    adj: { fajr: 0.0208, sunrise: -6.9783, dhuhr: 5, asr: 4.04, maghrib: 7.0208, isha: 0.0183 },
  },
  algeria: {
    fajr: 18, isha: 17, asrSigned: true, eotNoon: true, adj: { maghrib: 3 }, rounding: "ceil",
    regional: { country: "DZ", bases: [{ lat: 36.764, lng: 3.052, from: 35.65 }, { lat: 34.67, lng: 3.2555, from: 32.7 }, { lat: 27.86, lng: -0.2765, from: -90, half: true }] },
    references: ALGERIA_REFERENCES,
  },
  tunisia: {
    fajr: 18, isha: 18, sun: "meeusTT0h", adj: { dhuhr: 7, maghrib: 2 },
    horizon: { alt: 0.83, dip: "geometric", elevOn: "maghrib" },
    before: { until: 20270101, horizon: { alt: 0.83, dip: "geometric", twilight: true } },
    references: TUNISIA_REFERENCES,
  },
  morocco: {
    fajr: 19, isha: 17, sun: "vsop", asrShadow: "noonApparent", adj: { sunrise: -1, dhuhr: 5 },
    rounding: { fajr: "floor", sunrise: "nearest", dhuhr: "nearest", asr: "nearest", maghrib: "nearest", isha: "nearest" },
    horizon: { alt: 0.8333, dip: [0.0347, 0], minElev: 110, maghribMin: [2, 0.00055, -0.0015] },
  },
  jordan: {
    fajr: 18, isha: 18, maghribAngle: 1.25, adj: { sunrise: -7, maghrib: 4 },
    rounding: { fajr: "nearest", sunrise: "ceil", dhuhr: "nearest", asr: "nearest", maghrib: "ceil", isha: "nearest" },
  },
  france: { fajr: 12, isha: 12 },
  singapore: { fajr: 20, isha: 18, rounding: "ceil" },
  malaysia: {
    fajr: 18, isha: 18, adj: { fajr: 1, sunrise: 0, dhuhr: 2, asr: 1, maghrib: 1, isha: 1 },
    rounding: { fajr: "nearest", sunrise: "nearest", dhuhr: "nearest", asr: "nearest", maghrib: "ceil", isha: "nearest" },
  },
  indonesia: {
    fajr: 20, isha: 18, maghribAngle: 1,
    adj: { fajr: 2, sunrise: -3.72, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 }, rounding: "ceil",
  },
  palestine: {
    fajr: 19.25, isha: 18.75, adj: { fajr: 6, sunrise: -3, dhuhr: -1, asr: -1, maghrib: 6, isha: -4 },
    rounding: { fajr: "nearest", sunrise: "nearest", dhuhr: "ceil", asr: "ceil", maghrib: "nearest", isha: "nearest" },
  },
  libya: { fajr: 18, isha: 18, adj: { fajr: -2, dhuhr: 4, maghrib: 4, isha: 2 }, rounding: "floor" },
  banuri: { fajr: 18, isha: 18, adj: {} },
  bahrain: {
    fajr: 18, isha: 17.5, adj: { fajr: -1, sunrise: -1, dhuhr: 1, isha: 1 },
    rounding: { fajr: "nearest", sunrise: "nearest", dhuhr: "nearest", asr: "nearest", maghrib: "ceil", isha: "ceil" },
  },
  oman: { fajr: 18, isha: 17.75, adj: { dhuhr: 5, asr: 5, maghrib: 5, isha: 1 } },
};

// Fitted Awqaf points [zone, latitude, longitude, horizon altitude].
const AWQAF_POINTS = [
  [36, 24.46, 54.374, -0.834], [37, 24.3, 55.695, -1.045], [57, 23.6, 53.654, -0.74],
  [61, 24.26, 52.623, -0.717], [40, 24.68, 54.661, -0.591], [46, 24.4, 52.261, -0.59],
  [58, 24.12, 53.57, -0.657], [56, 22.82, 53.72, -0.805], [39, 23.18, 54.171, -0.603],
  [50, 24.04, 51.622, -0.557], [63, 24.6, 55.313, -0.805], [54, 24.24, 55.087, -0.946],
  [51, 23.36, 55.418, -0.785], [52, 23.92, 55.723, -1.372], [47, 24.6, 55.605, -0.902],
  [43, 23.96, 55.483, -0.85], [45, 25.02, 52.825, -0.486], [65, 24.74, 53.026, -0.651],
  [69, 25.18, 55.195, -0.893], [71, 24.7, 56.062, -0.958], [70, 24.64, 55.599, -0.947],
  [88, 25.36, 56.259, -0.684], [87, 25.2, 55.848, -0.75], [72, 25.36, 56.259, -0.684],
  [91, 25.3, 55.408, -0.816], [89, 24.92, 55.683, -0.806], [92, 25.12, 54.167, -0.532],
  [86, 25.76, 54.987, -0.532], [66, 25.36, 55.453, -0.771], [68, 24.68, 56.033, -0.999],
  [67, 25.2, 55.962, -0.707], [94, 25.5, 55.576, -0.804], [82, 25.72, 55.916, -0.81],
  [83, 25.9, 56.033, -0.781], [80, 25.78, 56.127, -1.793], [81, 24.8, 56.101, -0.817],
  [85, 26.16, 55.261, -0.582], [84, 25.12, 56.004, -0.977], [73, 25.08, 56.222, -0.775],
  [75, 25.12, 56.004, -0.977], [74, 25.72, 55.916, -0.81],
];

// KACST reference coordinates, used by the local Umm al-Qura calculation.
const UMM_AL_QURA_POINTS = [
  [24.67, 46.69], [23.99649, 47.138344], [24.74, 46.58], [23.91, 42.92], [22.22, 46.656],
  [24.5, 44.38], [26.03, 44.95], [23.62, 46.52], [24.404568, 46.839516], [24.15, 47.32],
  [25.9, 45.34], [24.48, 46.29], [24.05, 45.25], [24.9018, 46.3865], [23.542, 45.5159],
  [20.47, 45.57], [26.3, 44.82], [24.6, 46.13], [25.5947, 45.6184], [23.49, 46.86],
  [25.11, 46.1], [25.6834, 45.4592], [22.2899, 46.7188], [25.1625, 46.3337], [25.0699, 45.4639],
  [25.6187, 45.5543], [25.56, 47.17], [25.26, 45.26], [24.993744, 46.207878], [25.28, 45.86],
  [25.7134, 45.8707], [20.4722, 44.783], [21.426666, 39.831666], [20.423, 40.8624], [19.416044, 41.745316],
  [21.63, 39.7], [22.26, 39.79], [21.91, 42.02], [20.15, 40.28], [22.4341, 41.7615],
  [19.13, 41.08], [21.4023, 39.4631], [21.9309, 39.116], [21.5, 39.17], [22.11, 39.31],
  [20.74756, 40.85032], [22.79, 39.03], [21.28, 42.82], [21.25, 40.4], [22.2758, 39.1132],
  [21.23, 41.65], [24.54, 39.63], [25.0598, 38.1167], [24.88, 40.52], [26.55, 37.96],
  [23.78, 38.8], [25.71, 39.28], [23.52, 40.89], [23.3127, 39.7776], [24.09, 38.07],
  [26.35, 43.96], [25.5057, 42.8464], [26, 43.73], [26.15, 43.67], [26.2888, 43.8612],
  [25.87, 44.21], [26.7716, 43.4742], [26.77, 44.22], [25.94, 42.95], [25.86, 43.48],
  [26.3189, 44.2574], [24.7225, 42.9327], [26.04, 43.55], [26.09, 43.97], [25.8311, 42.1879],
  [26.51, 43.62], [26.44, 50.1], [25.93, 49.66], [24.1389, 49.4277], [26.361417, 49.969591],
  [25.408, 49.6132], [27, 49.66], [26.26, 50.21], [25.405807, 49.548469], [26.56, 50],
  [24.147, 50.919], [26.239291, 50.040259], [28.4, 45.97], [28.42, 48.49], [27.47, 48.47],
  [27.56, 47.7], [26.7065, 50.0528], [26.71, 50.07], [26.5711, 50.0727], [18.22, 42.51],
  [18.17, 42.84], [18.7141, 43.6591], [18.2071, 41.5363], [17.7532, 43.1529], [17.9204, 43.3729],
  [19.14, 42.14], [19.13, 41.93], [18.9305, 41.9296], [19.57, 41.96], [20, 42.6],
  [17.69, 43.51], [18.31, 42.73], [18.54, 42.05], [18.23, 42.28], [18.08, 43.14],
  [18.929, 42.177], [18.566761, 43.206904], [19.55, 43.52], [28.4, 36.58], [28.473, 35.0278],
  [26.23, 36.47], [27.35, 35.69], [29.3, 34.95], [28.63, 38.55], [25.03, 37.26],
  [27.52, 41.7], [26.79, 41.32], [25.9933, 40.4669], [26.2896, 41.3661], [26.858595, 40.328537],
  [27.17, 42.44], [27.9, 42.4], [27.378545, 41.179762], [26.49941, 42.12939], [30.99, 41.02],
  [30.361771, 42.250924], [29.63, 43.5], [31.68, 38.66], [16.89, 42.54], [16.97, 42.83],
  [17.34, 43.14], [16.7, 42.95], [17.04, 43.09], [17.24, 42.95], [17.6, 42.86],
  [17.71, 42.09], [16.78, 43.22], [16.528, 42.9685], [17.378, 42.538], [17.1, 42.78],
  [16.71, 42.12], [17.2473, 43.1069], [17.435, 42.8857], [17.15, 42.62], [16.59, 42.94],
  [17.52, 44.2], [18.85, 51.819], [17.88, 43.72], [17.85, 43.02], [17.6, 45.066],
  [17.49, 47.11], [17.97, 44.11], [18.53, 44.21], [20.01, 41.47], [20.27, 41.66],
  [20.1954, 41.0722], [19.78, 41.43], [20.16, 41.29], [20.25, 41.36], [19.86, 41.57],
  [20.051578, 41.37405], [19.6033, 41.4813], [19.95, 41.24], [29.97, 40.2], [31.33, 37.34],
  [29.81, 39.87], [30.1147, 40.3803], [30.50098, 38.22184],
];

const VSOP_LONGITUDE = [
  [
    [175347045.673, 0, 0], [3341656.456, 4.66925680417, 6283.0758499914], [34894.275, 4.62610241759, 12566.1516999828],
    [3417.571, 2.82886579606, 3.523118349], [3497.056, 2.74411800971, 5753.3848848968], [3135.896, 3.62767041758, 77713.7714681205],
    [2676.218, 4.41808351397, 7860.4193924392], [2342.687, 6.13516237631, 3930.2096962196], [1273.166, 2.03709655772, 529.6909650946],
    [1324.292, 0.74246356352, 11506.7697697936], [901.855, 2.04505443513, 26.2983197998], [1199.167, 1.10962944315, 1577.3435424478],
    [857.223, 3.50849156957, 398.1490034082], [779.786, 1.17882652114, 5223.6939198022], [990.25, 5.23268129594, 5884.9268465832],
    [753.141, 2.53339053818, 5507.5532386674], [505.264, 4.58292563052, 18849.2275499742], [492.379, 4.20506639861, 775.522611324],
    [356.655, 2.91954116867, 0.0673103028], [284.125, 1.89869034186, 796.2980068164], [242.81, 0.34481140906, 5486.777843175],
    [317.087, 5.84901952218, 11790.6290886588], [271.039, 0.31488607649, 10977.078804699], [206.16, 4.80646606059, 2544.3144198834],
    [205.385, 1.86947813692, 5573.1428014331], [202.261, 2.45767795458, 6069.7767545534], [126.184, 1.0830263021, 20.7753954924],
    [155.516, 0.83306073807, 213.299095438], [115.132, 0.64544911683, 0.9803210682], [102.851, 0.63599846727, 4694.0029547076],
    [101.724, 4.26679821365, 7.1135470008], [132.212, 3.41118275555, 2942.4634232916], [101.895, 0.97569221824, 15720.8387848784],
  ],
  [
    [628331966747.491, 0, 0], [206058.863, 2.67823455584, 6283.0758499914], [4303.43, 2.63512650414, 12566.1516999828],
  ],
  [
    [52918.87, 0, 0],
  ],
];
const VSOP_RADIUS = [
  [
    [100013988.799, 0, 0], [1670699.626, 3.09846350771, 6283.0758499914], [13956.023, 3.0552460962, 12566.1516999828],
    [3083.72, 5.19846674381, 77713.7714681205], [1628.461, 1.17387749012, 5753.3848848968], [1575.568, 2.84685245825, 7860.4193924392],
    [924.799, 5.45292234084, 11506.7697697936], [542.444, 4.56409149777, 3930.2096962196], [472.11, 3.66100022149, 5884.9268465832],
    [328.78, 5.89983646482, 5223.6939198022], [345.983, 0.96368617687, 5507.5532386674], [306.784, 0.29867139512, 5573.1428014331],
    [174.844, 3.01193636534, 18849.2275499742], [243.189, 4.27349536153, 11790.6290886588], [211.829, 5.84714540314, 1577.3435424478],
    [185.752, 5.02194447178, 10977.078804699], [109.835, 5.05510636285, 5486.777843175],
  ],
  [
    [103018.608, 1.10748969588, 6283.0758499914], [1721.238, 1.06442301418, 12566.1516999828],
  ],
];

export const PRAYER_METHODS = Object.freeze(Object.keys(PROFILES));

const DEFAULT_ADJUSTMENTS = { dhuhr: 1 };
const ORDINAL_AT_UNIX_EPOCH = 2440588;
const MILLISECONDS_PER_DAY = 86_400_000;
const UAE_BORDER = [
  [51.56, 24.4], [51.58, 24.1], [52.58, 22.94], [55.14, 22.63], [55.22, 23.11], [55.53, 23.75],
  [55.78, 24.05], [55.95, 24.25], [55.95, 24.6], [56.05, 24.75], [56.2, 24.85], [56.38, 24.97],
  [56.6, 24.97], [56.6, 25.62], [56.27, 25.62], [56.15, 25.8], [56.08, 26.05], [55.9, 26.15],
  [55.4, 26.4], [55.1, 26.4], [54.9, 25.95], [54.1, 25.3], [52.8, 25.3], [52, 24.95],
];

function wrap(value, turn) {
  return value - Math.floor(value / turn) * turn;
}

function signedDegrees(value) {
  return wrap(value + 180, 360) - 180;
}

function longitudeTerms(century) {
  const meanLongitude = wrap(280.46646 + century * (36000.76983 + 0.0003032 * century), 360);
  const anomaly = (357.52911 + century * (35999.05029 - 0.0001537 * century)) * RADIANS;
  const center = Math.sin(anomaly) * (1.914602 - century * (0.004817 + 0.000014 * century))
    + Math.sin(2 * anomaly) * (0.019993 - 0.000101 * century) + 0.000289 * Math.sin(3 * anomaly);
  return { meanLongitude, anomaly, center };
}

function meanObliquity(century) {
  return 23 + (26 + (21.448 - century * (46.815 + century * (0.00059 - century * 0.001813))) / 60) / 60;
}

function apparentCoordinates(longitude, obliquity) {
  const latitude = Math.asin(Math.sin(obliquity) * Math.sin(longitude));
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(longitude), Math.cos(longitude));
  return { declination: latitude / RADIANS, ascension: rightAscension / RADIANS };
}

function noaaSolarPosition(julianDay, profile) {
  const century = (julianDay - 2451545) / 36525;
  const { meanLongitude, anomaly, center } = longitudeTerms(century);
  const omega = (125.04 - 1934.136 * century) * RADIANS;
  const apparentLongitude = (meanLongitude + center - 0.00569 - 0.00478 * Math.sin(omega)) * RADIANS;
  const egyptian = profile.sun === "esa";
  const obliquity = (meanObliquity(century) + (egyptian ? 0 : 0.00256 * Math.cos(omega))) * RADIANS;
  const { declination, ascension } = apparentCoordinates(apparentLongitude, obliquity);
  if (egyptian) {
    const equation = meanLongitude - 0.0057183 - ascension - 0.00478 * Math.sin(omega) * Math.cos(obliquity);
    return { declination, equationOfTime: 4 * signedDegrees(equation) + profile.eotSinM * Math.sin(anomaly) };
  }
  const longitude = meanLongitude * RADIANS;
  const eccentricity = 0.016708634 - century * (0.000042037 + 0.0000001267 * century);
  const tangent = Math.tan(obliquity / 2) ** 2;
  const equation = tangent * Math.sin(2 * longitude) - 2 * eccentricity * Math.sin(anomaly)
    + 4 * eccentricity * tangent * Math.sin(anomaly) * Math.cos(2 * longitude)
    - 0.5 * tangent ** 2 * Math.sin(4 * longitude) - 1.25 * eccentricity ** 2 * Math.sin(2 * anomaly);
  return { declination, equationOfTime: 4 * equation / RADIANS };
}

function meeusSolarPosition(julianDay, profile) {
  const dynamicalTime = profile.sun === "meeusTT0h";
  const century = (julianDay + (dynamicalTime ? 69 / 86_400 : 0) - 2451545) / 36525;
  const { meanLongitude, center } = longitudeTerms(century);
  const omega = (125.04 - 1934.136 * century) * RADIANS;
  const meanLongitudeRadians = meanLongitude * RADIANS;
  const nutation = dynamicalTime ? (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * meanLongitudeRadians)) / 3600 : 0;
  const obliquity = (dynamicalTime
    ? meanObliquity(century) + (9.20 * Math.cos(omega) + 0.57 * Math.cos(2 * meanLongitudeRadians)) / 3600
    : 23 + (26 + (21.448 - century * 46.815) / 60) / 60 + 0.00256 * Math.cos(omega)) * RADIANS;
  const { declination, ascension } = apparentCoordinates((meanLongitude + center + nutation) * RADIANS, obliquity);
  const equation = meanLongitude - ascension + (dynamicalTime ? nutation * Math.cos(obliquity) - 0.0057183 : 0);
  return { declination, equationOfTime: 4 * signedDegrees(equation) };
}

function evaluateVsop(series, tau) {
  return series.reduceRight((total, terms) => total * tau + terms.reduce((sum, [amplitude, phase, frequency]) =>
    sum + amplitude * Math.cos(phase + frequency * tau), 0), 0) * 1e-8;
}

function vsopSolarPosition(julianDay) {
  const tau = (julianDay + 69 / 86_400 - 2451545) / 365250;
  const century = tau * 10;
  const radius = evaluateVsop(VSOP_RADIUS, tau);
  const longitude = wrap(evaluateVsop(VSOP_LONGITUDE, tau) / RADIANS + 180, 360) - 0.09033 / 3600;
  const omega = (125.04452 - 1934.136261 * century) * RADIANS;
  const sun = (280.4665 + 36000.7698 * century) * RADIANS;
  const moon = (218.3165 + 481267.8813 * century) * RADIANS;
  const nutation = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * sun) - 0.23 * Math.sin(2 * moon)
    + 0.21 * Math.sin(2 * omega)) / 3600;
  const obliquityCorrection = (9.20 * Math.cos(omega) + 0.57 * Math.cos(2 * sun) + 0.10 * Math.cos(2 * moon)
    - 0.09 * Math.cos(2 * omega)) / 3600;
  const obliquity = (meanObliquity(century) + obliquityCorrection) * RADIANS;
  const { declination, ascension } = apparentCoordinates((longitude + nutation - 20.4898 / 3600 / radius) * RADIANS, obliquity);
  const days = julianDay - 2451545;
  const universalCentury = days / 36525;
  const siderealTime = 280.46061837 + 360.98564736629 * days + 0.000387933 * universalCentury ** 2
    - universalCentury ** 3 / 38710000 + nutation * Math.cos(obliquity);
  const universalHours = wrap(julianDay + 0.5, 1) * 24;
  const equationOfTime = (wrap((siderealTime - ascension) / 15 - universalHours + 24, 24) - 12) * 60;
  return { declination, equationOfTime };
}

function inUae(latitude, longitude) {
  let inside = false;
  for (let index = 0, previous = UAE_BORDER.length - 1; index < UAE_BORDER.length; previous = index++) {
    const [x, y] = UAE_BORDER[index];
    const [priorX, priorY] = UAE_BORDER[previous];
    if ((y > latitude) !== (priorY > latitude) && longitude < x + (priorX - x) * (latitude - y) / (priorY - y)) {
      inside = !inside;
    }
  }
  return inside;
}

function nearestPoint(points, latitude, longitude, limitKm = Infinity) {
  let best;
  let nearest = limitKm;
  for (const point of points) {
    const [lat, lon] = point;
    const haversine = Math.sin((lat - latitude) * RADIANS / 2) ** 2
      + Math.cos(latitude * RADIANS) * Math.cos(lat * RADIANS) * Math.sin((lon - longitude) * RADIANS / 2) ** 2;
    const distance = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
    if (distance < nearest || (!best && distance === nearest)) {
      nearest = distance;
      best = point;
    }
  }
  return best;
}

const AWQAF_LOCATIONS = AWQAF_POINTS.map(([id, latitude, longitude, horizon]) => [latitude, longitude, horizon, id]);

function calculationPoint(profile, latitude, longitude, elevation, country) {
  if (profile.awqaf && (profile.zone || inUae(latitude, longitude))) {
    const [lat, lon, horizon] = profile.zone
      ? AWQAF_LOCATIONS.find(([, , , id]) => id === profile.zone)
      : nearestPoint(AWQAF_LOCATIONS, latitude, longitude);
    return { latitude: lat, longitude: lon, elevation: 0, horizon };
  }
  if (profile.official === "ummalqura" && (!country || country === "SA")) {
    const point = nearestPoint(UMM_AL_QURA_POINTS, latitude, longitude, 50);
    if (point) return { latitude: point[0], longitude: point[1], elevation: 0, horizon: -0.8333 };
  }
  const references = profile.references;
  const match = references && (!country || country === references.country)
    ? nearestPoint(references.points, latitude, longitude, references.maxKm) : null;
  if (!match) return { latitude, longitude, elevation };
  const [, , lat, lon, referenceElevation, twilightElevation] = match;
  return { latitude: lat ?? latitude, longitude: lon ?? longitude, elevation: elevation ?? referenceElevation,
    twilightElevation: elevation == null ? twilightElevation : undefined, referenceYear: profile.refYear };
}

const zoneOffsets = new Map();

// An IANA wall clock across the date line can put local noon on the adjacent UTC day.
function solarDateShift(ordinal, longitude, timeZone) {
  if (!timeZone) return 0;
  try {
    if (!zoneOffsets.has(timeZone)) {
      zoneOffsets.set(timeZone, new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" }));
    }
    const sample = (ordinal - ORDINAL_AT_UNIX_EPOCH + 0.5) * MILLISECONDS_PER_DAY;
    const offset = zoneOffsets.get(timeZone).formatToParts(sample).find(({ type }) => type === "timeZoneName");
    const match = offset?.value.match(/^GMT([+-])(\d{2}):(\d{2})/);
    const hours = match ? (Number(match[2]) + Number(match[3]) / 60) * (match[1] === "-" ? -1 : 1) : 0;
    const difference = hours - longitude / 15;
    return difference > 12 ? -1 : difference < -12 ? 1 : 0;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return 0;
  }
}

function hourAngle(latitude, declination, altitude) {
  const lat = latitude * RADIANS;
  const dec = declination * RADIANS;
  const cosine = (Math.sin(altitude * RADIANS) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  return Math.abs(cosine) <= 1 ? Math.acos(cosine) / RADIANS / 15 : null;
}

function asrAltitude(latitude, declination, factor, profile) {
  const difference = profile.asrSigned ? latitude - declination : Math.abs(latitude - declination);
  const altitude = 90 - difference;
  const apparentRefraction = h => 1 / Math.tan((h + 7.31 / (h + 4.4)) * RADIANS) / 60;
  const trueRefraction = h => 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RADIANS) / 60;
  const refraction = profile.asrShadow === "noonBennett" ? apparentRefraction(altitude)
    : profile.asrShadow === "noonApparent" ? trueRefraction(altitude) : 0;
  const angle = Math.atan(1 / (factor + Math.tan((difference - refraction) * RADIANS))) / RADIANS;
  return refraction ? angle - apparentRefraction(angle) : angle;
}

function horizonAltitudes(point, profile) {
  const { elevation = 0, horizon, twilightElevation } = point;
  const rule = profile.horizon;
  if (!rule) {
    const altitude = horizon ?? -(0.8333 + 0.0347 * Math.sqrt(elevation));
    return { sunrise: altitude, sunset: altitude, maghrib: altitude, dipTwilight: 0 };
  }
  const height = Math.max(elevation, rule.minElev ?? 0);
  const twilightHeight = Math.max(twilightElevation ?? elevation, rule.minElev ?? 0);
  const dip = meters => rule.dip === "geometric" ? Math.acos(6371000 / (6371000 + meters)) / RADIANS
    : (rule.dip?.[0] ?? 0.0347) * Math.sqrt(meters) + (rule.dip?.[1] ?? 0) * meters;
  const onlyMaghrib = rule.elevOn === "maghrib";
  return { sunrise: -rule.alt - (onlyMaghrib ? 0 : dip(twilightHeight)),
    sunset: -rule.alt - (onlyMaghrib ? 0 : dip(elevation)), maghrib: -rule.alt - dip(height),
    dipTwilight: rule.twilight ? dip(twilightHeight) : 0 };
}

function applyTwilightLimits(times, sunset, profile, highLatitude) {
  if (times.sunrise === null || sunset === null || highLatitude === "none") return;
  const portion = highLatitude === "middleOfNight" ? 0.5 : highLatitude === "oneSeventhNight" ? 1 / 7 : null;
  const dawnPortion = portion ?? profile.fajr / 60;
  const nightPortion = portion ?? profile.isha / 60;
  const night = 24 - (sunset - times.sunrise);
  const earliestFajr = times.sunrise - dawnPortion * night;
  times.fajr = Math.max(times.fajr ?? -Infinity, earliestFajr);
  if (profile.ishaType !== "offset") {
    const latestIsha = sunset + nightPortion * night;
    times.isha = Math.min(times.isha ?? Infinity, latestIsha);
  }
}

function solarHours(ordinal, shift, point, profile, asrFactor, highLatitude, isRamadan) {
  const { latitude, longitude, elevation } = point;
  const origin = ordinal + shift - 0.5;
  const meanNoon = 12 - longitude / 15;
  const oncePerDay = profile.sun === "meeus0h" || profile.sun === "meeusTT0h";
  const sun = julianDay => oncePerDay ? meeusSolarPosition(julianDay, profile)
    : profile.sun === "vsop" ? vsopSolarPosition(julianDay) : noaaSolarPosition(julianDay, profile);
  const startOfDay = oncePerDay ? sun(origin) : null;
  let transit;

  function event(target, direction) {
    const asr = target === "asr";
    if (startOfDay) {
      const atNoon = meanNoon - startOfDay.equationOfTime / 60;
      if (target === null) return atNoon;
      const altitude = asr ? asrAltitude(latitude, startOfDay.declination, asrFactor, profile) : target;
      const angle = hourAngle(latitude, startOfDay.declination, altitude);
      if (angle === null) return null;
      if (profile.sun === "meeus0h" || asr) return atNoon + direction * angle;
      const refined = sun(origin + (12 + direction * angle) / 24);
      const refinedAngle = hourAngle(latitude, refined.declination, altitude);
      return refinedAngle === null ? null : meanNoon - refined.equationOfTime / 60 + direction * refinedAngle;
    }
    let time = meanNoon;
    const fixedAsr = asr && profile.asrShadow
      ? asrAltitude(latitude, sun(origin + transit / 24).declination, asrFactor, profile) : null;
    for (let iteration = 0; iteration < 4; iteration++) {
      const { declination, equationOfTime } = sun(origin + time / 24);
      const noon = profile.eotNoon && target !== null ? transit : meanNoon - equationOfTime / 60;
      if (target === null) {
        time = noon;
        continue;
      }
      const altitude = asr ? fixedAsr ?? asrAltitude(latitude, declination, asrFactor, profile) : target;
      const angle = hourAngle(latitude, declination, altitude);
      if (angle === null) return null;
      time = noon + direction * angle;
    }
    return time;
  }

  transit = event(null, 0);
  const horizon = horizonAltitudes(point, profile);
  const sunset = event(horizon.sunset, 1);
  const times = {
    fajr: event(-profile.fajr - horizon.dipTwilight, -1), sunrise: event(horizon.sunrise, -1),
    dhuhr: transit, asr: event("asr", 1), maghrib: profile.maghribAngle ? event(-profile.maghribAngle, 1)
      : horizon.maghrib === horizon.sunset ? sunset : event(horizon.maghrib, 1),
    isha: profile.ishaType === "offset" ? null : event(-profile.isha - horizon.dipTwilight, 1),
  };
  if (profile.horizon?.maghribMin && times.maghrib !== null) {
    const [constant, perMeter, perDegree] = profile.horizon.maghribMin;
    const { declination } = sun(origin + times.maghrib / 24);
    times.maghrib += (constant - perMeter * Math.max(elevation ?? 0, profile.horizon.minElev ?? 0) + perDegree * declination) / 60;
  }
  applyTwilightLimits(times, sunset, profile, highLatitude);
  const adjustments = profile.adj ?? DEFAULT_ADJUSTMENTS;
  for (const name of PRAYER_EVENTS) {
    if (times[name] !== null) times[name] += (adjustments[name] ?? 0) / 60;
  }
  if (profile.ishaType === "offset" && times.maghrib !== null) {
    times.isha = times.maghrib + ((isRamadan ? profile.ishaRamadan ?? profile.isha : profile.isha) + (adjustments.isha ?? 0)) / 60;
  }
  if (shift) {
    for (const name of PRAYER_EVENTS) {
      if (times[name] !== null) times[name] += shift * 24;
    }
  }
  return times;
}

function roundHours(value, mode) {
  if (value === null) return null;
  const minutes = value * 60;
  const rounded = mode === "ceil" ? Math.ceil(minutes - 1e-7) : mode === "floor" ? Math.floor(minutes + 1e-7) : Math.round(minutes);
  return rounded / 60;
}

function roundedTimes(times, profile) {
  return Object.fromEntries(PRAYER_EVENTS.map(name => [name, roundHours(times[name],
    typeof profile.rounding === "string" ? profile.rounding : profile.rounding?.[name])]));
}

const algerianPeriods = new Map();
const ALGERIAN_LEAP_YEARS = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);

// The Algerian authority uses its own Type II tabular month boundaries for regional differences.
function algerianCalendarDay(ordinal) {
  let remaining = wrap(ordinal - 1948440, 10631);
  let year = 1;
  let length = 354;
  while (remaining >= length) {
    remaining -= length;
    year++;
    length = ALGERIAN_LEAP_YEARS.has(year) ? 355 : 354;
  }
  let month = 1;
  while (month < 12 && remaining >= Math.ceil(29.5 * month)) month++;
  return remaining - Math.ceil(29.5 * (month - 1)) + 1;
}

function algerianTimes(ordinal, point, profile, factor, fallback) {
  const base = profile.regional.bases.find(candidate => point.latitude >= candidate.from);
  if (Math.abs(point.latitude - base.lat) < 1e-6 && Math.abs(point.longitude - base.lng) < 1e-6) return fallback;
  const day = algerianCalendarDay(ordinal);
  const monthStart = ordinal - day + 1;
  const monthEnd = monthStart + (algerianCalendarDay(monthStart + 29) === 1 ? 28 : 29);
  const start = base.half && day > 15 ? monthStart + 15 : monthStart;
  const end = base.half && day <= 15 ? monthStart + 14 : monthEnd;
  const key = `${start}:${point.latitude}:${point.longitude}:${factor}`;
  let adjustments = algerianPeriods.get(key);
  const regional = { latitude: base.lat, longitude: base.lng, elevation: 0 };
  const local = { ...point, elevation: 0 };
  if (!adjustments) {
    adjustments = {};
    for (let sample = start; sample <= end; sample++) {
      const times = solarHours(sample, 0, local, profile, factor, "none", false);
      const baseTimes = solarHours(sample, 0, regional, profile, factor, "none", false);
      for (const name of PRAYER_EVENTS) {
        if (times[name] !== null && baseTimes[name] !== null) {
          const minutes = Math.ceil((times[name] - baseTimes[name]) * 60 - 1e-7);
          adjustments[name] = Math.max(adjustments[name] ?? -Infinity, minutes);
        }
      }
    }
    if (algerianPeriods.size >= 64) algerianPeriods.clear();
    algerianPeriods.set(key, adjustments);
  }
  const baseTimes = roundedTimes(solarHours(ordinal, 0, regional, profile, factor, "none", false), profile);
  for (const [name, minutes] of Object.entries(adjustments)) {
    fallback[name] = baseTimes[name] === null ? null : baseTimes[name] + minutes / 60;
  }
  return fallback;
}

// Return method-rounded UTC hours relative to the sampled civil date's UTC midnight.
// The caller resolves the displayed time zone at each resulting event instant.
export function calculatePrayerHours(date, { latitude, longitude, elevation, countryCode } = {}, {
  method = "mwl", asrFactor = 1, highLatitude = "none", isRamadan = false, timeZone, country = countryCode,
} = {}) {
  const ordinal = date ? gregorianCivilOrdinal(date) : null;
  if (ordinal === null || !Number.isFinite(latitude) || Math.abs(latitude) > 90
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180
      || (elevation != null && (!Number.isFinite(elevation) || elevation < 0))) {
    return Object.fromEntries(PRAYER_EVENTS.map(event => [event, null]));
  }

  let profile = Object.hasOwn(PROFILES, method) ? PROFILES[method] : PROFILES.mwl;
  const point = calculationPoint(profile, latitude, longitude, elevation, country);
  if (profile.before && date.year * 10000 + date.month * 100 + date.day < profile.before.until) {
    profile = { ...profile, ...profile.before };
  } else {
    point.twilightElevation = undefined;
  }
  const shift = solarDateShift(ordinal, point.longitude, timeZone);
  const referenceOrdinal = point.referenceYear ? gregorianCivilOrdinal({ ...date, year: point.referenceYear,
    day: date.month === 2 && date.day === 29 ? 28 : date.day }) : ordinal;
  const factor = asrFactor === 2 ? 2 : 1;
  const twilight = ["angleBased", "oneSeventhNight", "middleOfNight"].includes(highLatitude) ? highLatitude : "none";
  let times = solarHours(referenceOrdinal, shift, point, profile, factor, twilight, isRamadan);
  if (twilight !== "none" && Math.abs(latitude) >= 60 && (times.sunrise === null || times.maghrib === null)) {
    const direction = Math.sign(latitude);
    for (let nearest = Math.trunc(latitude); Math.abs(nearest) >= 48; nearest -= direction) {
      const calculated = solarHours(referenceOrdinal, shift, { ...point, latitude: nearest }, profile, factor, twilight, isRamadan);
      if (calculated.sunrise !== null && calculated.maghrib !== null) {
        times = calculated;
        break;
      }
    }
  }
  const rounded = roundedTimes(times, profile);
  return profile.regional && (country === profile.regional.country || (!country && timeZone === "Africa/Algiers"))
    ? algerianTimes(ordinal, point, profile, factor, rounded) : rounded;
}
