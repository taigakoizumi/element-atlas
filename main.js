'use strict';

const {
  ItemView,
  MarkdownView,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  getLanguage,
  normalizePath,
  setIcon,
} = require('obsidian');

const VIEW_TYPE_ELEMENT_ATLAS = 'element-atlas-view';
const SVG_NS = 'http://www.w3.org/2000/svg';
const SUPPORTED_LOCALES = ['en', 'zh', 'de', 'ru', 'ja'];
const COLOR_MODES = ['category', 'phase', 'electronegativity', 'block'];
const QUIZ_SCOPES = ['top20', 'all118'];
const QUIZ_DEFAULT_COUNT = 5;
const QUIZ_CHOICE_COUNT = 4;
const TEMP_UNITS = ['C', 'K', 'F'];
const BLOCK_KEYS = ['s', 'p', 'd', 'f'];
const CATEGORY_KEYS = [
  'alkali',
  'alkaline',
  'transition',
  'post-transition',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble',
  'lanthanide',
  'actinide',
];
const TEMP_PRESETS = [
  { k: 0, label: '0 K' },
  { k: 77, label: '77 K' },
  { k: 298.15, label: '298 K' },
  { k: 1000, label: '1000 K' },
  { k: 3000, label: '3000 K' },
  { k: 5778, label: '5778 K' },
];

const DEFAULT_SETTINGS = {
  language: 'auto',
  tempUnit: 'C', // 'C' | 'K' | 'F'
  defaultMode: 'category', // 'category' | 'phase' | 'electronegativity' | 'block'
  notesFolder: 'Elements',
};

const SUPERSCRIPTS = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
};
const SUBSCRIPTS = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
};

const AUFBAU_SUBSHELLS = [
  [1, 's', 2],
  [2, 's', 2], [2, 'p', 6],
  [3, 's', 2], [3, 'p', 6],
  [4, 's', 2], [3, 'd', 10], [4, 'p', 6],
  [5, 's', 2], [4, 'd', 10], [5, 'p', 6],
  [6, 's', 2], [4, 'f', 14], [5, 'd', 10], [6, 'p', 6],
  [7, 's', 2], [5, 'f', 14], [6, 'd', 10], [7, 'p', 6],
];

const NOBLE_CORES = [
  { z: 86, label: '[Rn]' },
  { z: 54, label: '[Xe]' },
  { z: 36, label: '[Kr]' },
  { z: 18, label: '[Ar]' },
  { z: 10, label: '[Ne]' },
  { z: 2, label: '[He]' },
];

// Ground-state electron configuration adjustments from strict Madelung filling (label -> delta)
const CONFIG_EXCEPTIONS = {
  24: { '4s': -1, '3d': 1 },   // Cr
  29: { '4s': -1, '3d': 1 },   // Cu
  41: { '5s': -1, '4d': 1 },   // Nb
  42: { '5s': -1, '4d': 1 },   // Mo
  44: { '5s': -1, '4d': 1 },   // Ru
  45: { '5s': -1, '4d': 1 },   // Rh
  46: { '5s': -2, '4d': 2 },   // Pd
  47: { '5s': -1, '4d': 1 },   // Ag
  57: { '4f': -1, '5d': 1 },   // La
  58: { '4f': -1, '5d': 1 },   // Ce
  64: { '4f': -1, '5d': 1 },   // Gd
  78: { '6s': -1, '5d': 1 },   // Pt
  79: { '6s': -1, '5d': 1 },   // Au
  89: { '5f': -1, '6d': 1 },   // Ac
  90: { '5f': -2, '6d': 2 },   // Th
  91: { '5f': -1, '6d': 1 },   // Pa
  92: { '5f': -1, '6d': 1 },   // U
  93: { '5f': -1, '6d': 1 },   // Np
  96: { '5f': -1, '6d': 1 },   // Cm
  103: { '6d': -1, '7p': 1 },  // Lr
};

const L_ORDER = { s: 0, p: 1, d: 2, f: 3 };

// Tuple format:
// [z, symbol, en, zh, de, ru, ja, mass, category, period, group, block, meltK, boilK, eneg, year]
const RAW_ELEMENTS = [
  [1, 'H', 'Hydrogen', '氢', 'Wasserstoff', 'Водород', '水素', 1.008, 'nonmetal', 1, 1, 's', 14.01, 20.28, 2.20, 1766],
  [2, 'He', 'Helium', '氦', 'Helium', 'Гелий', 'ヘリウム', 4.0026, 'noble', 1, 18, 's', null, 4.22, null, 1868],
  [3, 'Li', 'Lithium', '锂', 'Lithium', 'Литий', 'リチウム', 6.94, 'alkali', 2, 1, 's', 453.65, 1603, 0.98, 1817],
  [4, 'Be', 'Beryllium', '铍', 'Beryllium', 'Бериллий', 'ベリリウム', 9.0122, 'alkaline', 2, 2, 's', 1560, 2742, 1.57, 1798],
  [5, 'B', 'Boron', '硼', 'Bor', 'Бор', 'ホウ素', 10.81, 'metalloid', 2, 13, 'p', 2349, 4200, 2.04, 1808],
  [6, 'C', 'Carbon', '碳', 'Kohlenstoff', 'Углерод', '炭素', 12.011, 'nonmetal', 2, 14, 'p', 3823, 4098, 2.55, null],
  [7, 'N', 'Nitrogen', '氮', 'Stickstoff', 'Азот', '窒素', 14.007, 'nonmetal', 2, 15, 'p', 63.15, 77.36, 3.04, 1772],
  [8, 'O', 'Oxygen', '氧', 'Sauerstoff', 'Кислород', '酸素', 15.999, 'nonmetal', 2, 16, 'p', 54.36, 90.20, 3.44, 1774],
  [9, 'F', 'Fluorine', '氟', 'Fluor', 'Фтор', 'フッ素', 18.998, 'halogen', 2, 17, 'p', 53.53, 85.03, 3.98, 1886],
  [10, 'Ne', 'Neon', '氖', 'Neon', 'Неон', 'ネオン', 20.180, 'noble', 2, 18, 'p', 24.56, 27.07, null, 1898],
  [11, 'Na', 'Sodium', '钠', 'Natrium', 'Натрий', 'ナトリウム', 22.990, 'alkali', 3, 1, 's', 370.87, 1156, 0.93, 1807],
  [12, 'Mg', 'Magnesium', '镁', 'Magnesium', 'Магний', 'マグネシウム', 24.305, 'alkaline', 3, 2, 's', 923, 1363, 1.31, 1755],
  [13, 'Al', 'Aluminum', '铝', 'Aluminium', 'Алюминий', 'アルミニウム', 26.982, 'post-transition', 3, 13, 'p', 933.47, 2743, 1.61, 1825],
  [14, 'Si', 'Silicon', '硅', 'Silicium', 'Кремний', 'ケイ素', 28.085, 'metalloid', 3, 14, 'p', 1687, 3538, 1.90, 1824],
  [15, 'P', 'Phosphorus', '磷', 'Phosphor', 'Фосфор', 'リン', 30.974, 'nonmetal', 3, 15, 'p', 317.30, 553.7, 2.19, 1669],
  [16, 'S', 'Sulfur', '硫', 'Schwefel', 'Сера', '硫黄', 32.06, 'nonmetal', 3, 16, 'p', 388.36, 717.8, 2.58, null],
  [17, 'Cl', 'Chlorine', '氯', 'Chlor', 'Хлор', '塩素', 35.45, 'halogen', 3, 17, 'p', 171.6, 239.11, 3.16, 1774],
  [18, 'Ar', 'Argon', '氩', 'Argon', 'Аргон', 'アルゴン', 39.948, 'noble', 3, 18, 'p', 83.80, 87.30, null, 1894],
  [19, 'K', 'Potassium', '钾', 'Kalium', 'Калий', 'カリウム', 39.098, 'alkali', 4, 1, 's', 336.7, 1032, 0.82, 1807],
  [20, 'Ca', 'Calcium', '钙', 'Calcium', 'Кальций', 'カルシウム', 40.078, 'alkaline', 4, 2, 's', 1115, 1757, 1.00, 1808],
  [21, 'Sc', 'Scandium', '钪', 'Scandium', 'Скандий', 'スカンジウム', 44.956, 'transition', 4, 3, 'd', 1814, 3109, 1.36, 1879],
  [22, 'Ti', 'Titanium', '钛', 'Titan', 'Титан', 'チタン', 47.867, 'transition', 4, 4, 'd', 1941, 3560, 1.54, 1791],
  [23, 'V', 'Vanadium', '钒', 'Vanadium', 'Ванадий', 'バナジウム', 50.942, 'transition', 4, 5, 'd', 2183, 3680, 1.63, 1801],
  [24, 'Cr', 'Chromium', '铬', 'Chrom', 'Хром', 'クロム', 51.996, 'transition', 4, 6, 'd', 2180, 2944, 1.66, 1797],
  [25, 'Mn', 'Manganese', '锰', 'Mangan', 'Марганец', 'マンガン', 54.938, 'transition', 4, 7, 'd', 1519, 2334, 1.55, 1774],
  [26, 'Fe', 'Iron', '铁', 'Eisen', 'Железо', '鉄', 55.845, 'transition', 4, 8, 'd', 1811, 3134, 1.83, null],
  [27, 'Co', 'Cobalt', '钴', 'Cobalt', 'Кобальт', 'コバルト', 58.933, 'transition', 4, 9, 'd', 1768, 3200, 1.88, 1735],
  [28, 'Ni', 'Nickel', '镍', 'Nickel', 'Никель', 'ニッケル', 58.693, 'transition', 4, 10, 'd', 1728, 3003, 1.91, 1751],
  [29, 'Cu', 'Copper', '铜', 'Kupfer', 'Медь', '銅', 63.546, 'transition', 4, 11, 'd', 1357.77, 2835, 1.90, null],
  [30, 'Zn', 'Zinc', '锌', 'Zink', 'Цинк', '亜鉛', 65.38, 'transition', 4, 12, 'd', 692.68, 1180, 1.65, null],
  [31, 'Ga', 'Gallium', '镓', 'Gallium', 'Галлий', 'ガリウム', 69.723, 'post-transition', 4, 13, 'p', 302.91, 2673, 1.81, 1875],
  [32, 'Ge', 'Germanium', '锗', 'Germanium', 'Германий', 'ゲルマニウム', 72.630, 'metalloid', 4, 14, 'p', 1211.40, 3106, 2.01, 1886],
  [33, 'As', 'Arsenic', '砷', 'Arsen', 'Мышьяк', 'ヒ素', 74.922, 'metalloid', 4, 15, 'p', 887, 887, 2.18, 1250],
  [34, 'Se', 'Selenium', '硒', 'Selen', 'Селен', 'セレン', 78.971, 'nonmetal', 4, 16, 'p', 494, 958, 2.55, 1817],
  [35, 'Br', 'Bromine', '溴', 'Brom', 'Бром', '臭素', 79.904, 'halogen', 4, 17, 'p', 265.8, 332.0, 2.96, 1826],
  [36, 'Kr', 'Krypton', '氪', 'Krypton', 'Криптон', 'クリプトン', 83.798, 'noble', 4, 18, 'p', 115.79, 119.93, 3.00, 1898],
  [37, 'Rb', 'Rubidium', '铷', 'Rubidium', 'Рубидий', 'ルビジウム', 85.468, 'alkali', 5, 1, 's', 312.46, 961, 0.82, 1861],
  [38, 'Sr', 'Strontium', '锶', 'Strontium', 'Стронций', 'ストロンチウム', 87.62, 'alkaline', 5, 2, 's', 1050, 1650, 0.95, 1790],
  [39, 'Y', 'Yttrium', '钇', 'Yttrium', 'Иттрий', 'イットリウム', 88.906, 'transition', 5, 3, 'd', 1799, 3203, 1.22, 1794],
  [40, 'Zr', 'Zirconium', '锆', 'Zirconium', 'Цирконий', 'ジルコニウム', 91.224, 'transition', 5, 4, 'd', 2128, 4650, 1.33, 1789],
  [41, 'Nb', 'Niobium', '铌', 'Niob', 'Ниобий', 'ニオブ', 92.906, 'transition', 5, 5, 'd', 2750, 5017, 1.60, 1801],
  [42, 'Mo', 'Molybdenum', '钼', 'Molybdän', 'Молибден', 'モリブデン', 95.95, 'transition', 5, 6, 'd', 2896, 4912, 2.16, 1781],
  [43, 'Tc', 'Technetium', '锝', 'Technetium', 'Технеций', 'テクネチウム', 98, 'transition', 5, 7, 'd', 2430, 4538, 1.90, 1937],
  [44, 'Ru', 'Ruthenium', '钌', 'Ruthenium', 'Рутений', 'ルテニウム', 101.07, 'transition', 5, 8, 'd', 2607, 4423, 2.20, 1844],
  [45, 'Rh', 'Rhodium', '铑', 'Rhodium', 'Родий', 'ロジウム', 102.91, 'transition', 5, 9, 'd', 2237, 3968, 2.28, 1803],
  [46, 'Pd', 'Palladium', '钯', 'Palladium', 'Палладий', 'パラジウム', 106.42, 'transition', 5, 10, 'd', 1828.05, 3236, 2.20, 1803],
  [47, 'Ag', 'Silver', '银', 'Silber', 'Серебро', '銀', 107.87, 'transition', 5, 11, 'd', 1234.93, 2435, 1.93, null],
  [48, 'Cd', 'Cadmium', '镉', 'Cadmium', 'Кадмий', 'カドミウム', 112.41, 'transition', 5, 12, 'd', 594.22, 1040, 1.69, 1817],
  [49, 'In', 'Indium', '铟', 'Indium', 'Индий', 'インジウム', 114.82, 'post-transition', 5, 13, 'p', 429.75, 2345, 1.78, 1863],
  [50, 'Sn', 'Tin', '锡', 'Zinn', 'Олово', 'スズ', 118.71, 'post-transition', 5, 14, 'p', 505.08, 2875, 1.96, null],
  [51, 'Sb', 'Antimony', '锑', 'Antimon', 'Сурьма', 'アンチモン', 121.76, 'metalloid', 5, 15, 'p', 903.78, 1908, 2.05, null],
  [52, 'Te', 'Tellurium', '碲', 'Tellur', 'Теллур', 'テルル', 127.60, 'metalloid', 5, 16, 'p', 722.66, 1261, 2.10, 1782],
  [53, 'I', 'Iodine', '碘', 'Iod', 'Иод', 'ヨウ素', 126.90, 'halogen', 5, 17, 'p', 386.85, 457.4, 2.66, 1811],
  [54, 'Xe', 'Xenon', '氙', 'Xenon', 'Ксенон', 'キセノン', 131.29, 'noble', 5, 18, 'p', 161.40, 165.05, 2.60, 1898],
  [55, 'Cs', 'Cesium', '铯', 'Caesium', 'Цезий', 'セシウム', 132.91, 'alkali', 6, 1, 's', 301.7, 944, 0.79, 1860],
  [56, 'Ba', 'Barium', '钡', 'Barium', 'Барий', 'バリウム', 137.33, 'alkaline', 6, 2, 's', 1000, 2118, 0.89, 1808],
  [57, 'La', 'Lanthanum', '镧', 'Lanthan', 'Лантан', 'ランタン', 138.91, 'lanthanide', 6, 3, 'f', 1193, 3737, 1.10, 1839],
  [58, 'Ce', 'Cerium', '铈', 'Cer', 'Церий', 'セリウム', 140.12, 'lanthanide', 6, 3, 'f', 1068, 3716, 1.12, 1803],
  [59, 'Pr', 'Praseodymium', '镨', 'Praseodym', 'Празеодим', 'プラセオジム', 140.91, 'lanthanide', 6, 3, 'f', 1208, 3403, 1.13, 1885],
  [60, 'Nd', 'Neodymium', '钕', 'Neodym', 'Неодим', 'ネオジム', 144.24, 'lanthanide', 6, 3, 'f', 1297, 3347, 1.14, 1885],
  [61, 'Pm', 'Promethium', '钷', 'Promethium', 'Прометий', 'プロメチウム', 145, 'lanthanide', 6, 3, 'f', 1315, 3273, 1.13, 1945],
  [62, 'Sm', 'Samarium', '钐', 'Samarium', 'Самарий', 'サマリウム', 150.36, 'lanthanide', 6, 3, 'f', 1345, 2173, 1.17, 1879],
  [63, 'Eu', 'Europium', '铕', 'Europium', 'Европий', 'ユウロピウム', 151.96, 'lanthanide', 6, 3, 'f', 1099, 1802, 1.20, 1901],
  [64, 'Gd', 'Gadolinium', '钆', 'Gadolinium', 'Гадолиний', 'ガドリニウム', 157.25, 'lanthanide', 6, 3, 'f', 1585, 3546, 1.20, 1880],
  [65, 'Tb', 'Terbium', '铽', 'Terbium', 'Тербий', 'テルビウム', 158.93, 'lanthanide', 6, 3, 'f', 1629, 3396, 1.20, 1843],
  [66, 'Dy', 'Dysprosium', '镝', 'Dysprosium', 'Диспрозий', 'ジスプロシウム', 162.50, 'lanthanide', 6, 3, 'f', 1680, 2840, 1.22, 1886],
  [67, 'Ho', 'Holmium', '钬', 'Holmium', 'Гольмий', 'ホルミウム', 164.93, 'lanthanide', 6, 3, 'f', 1734, 2873, 1.23, 1878],
  [68, 'Er', 'Erbium', '铒', 'Erbium', 'Эрбий', 'エルビウム', 167.26, 'lanthanide', 6, 3, 'f', 1802, 3141, 1.24, 1843],
  [69, 'Tm', 'Thulium', '铥', 'Thulium', 'Тулий', 'ツリウム', 168.93, 'lanthanide', 6, 3, 'f', 1818, 2223, 1.25, 1879],
  [70, 'Yb', 'Ytterbium', '镱', 'Ytterbium', 'Иттербий', 'イッテルビウム', 173.05, 'lanthanide', 6, 3, 'f', 1097, 1469, 1.10, 1878],
  [71, 'Lu', 'Lutetium', '镥', 'Lutetium', 'Лютеций', 'ルテチウム', 174.97, 'lanthanide', 6, 3, 'd', 1925, 3675, 1.27, 1907],
  [72, 'Hf', 'Hafnium', '铪', 'Hafnium', 'Гафний', 'ハフニウム', 178.49, 'transition', 6, 4, 'd', 2506, 4876, 1.30, 1923],
  [73, 'Ta', 'Tantalum', '钽', 'Tantal', 'Тантал', 'タンタル', 180.95, 'transition', 6, 5, 'd', 3290, 5731, 1.50, 1802],
  [74, 'W', 'Tungsten', '钨', 'Wolfram', 'Вольфрам', 'タングステン', 183.84, 'transition', 6, 6, 'd', 3695, 5828, 2.36, 1783],
  [75, 'Re', 'Rhenium', '铼', 'Rhenium', 'Рений', 'レニウム', 186.21, 'transition', 6, 7, 'd', 3459, 5869, 1.90, 1925],
  [76, 'Os', 'Osmium', '锇', 'Osmium', 'Осмий', 'オスミウム', 190.23, 'transition', 6, 8, 'd', 3306, 5285, 2.20, 1803],
  [77, 'Ir', 'Iridium', '铱', 'Iridium', 'Иридий', 'イリジウム', 192.22, 'transition', 6, 9, 'd', 2719, 4403, 2.20, 1803],
  [78, 'Pt', 'Platinum', '铂', 'Platin', 'Платина', '白金', 195.08, 'transition', 6, 10, 'd', 2041.4, 4098, 2.28, 1735],
  [79, 'Au', 'Gold', '金', 'Gold', 'Золото', '金', 196.97, 'transition', 6, 11, 'd', 1337.33, 3243, 2.54, null],
  [80, 'Hg', 'Mercury', '汞', 'Quecksilber', 'Ртуть', '水銀', 200.59, 'transition', 6, 12, 'd', 234.32, 629.88, 2.00, null],
  [81, 'Tl', 'Thallium', '铊', 'Thallium', 'Таллий', 'タリウム', 204.38, 'post-transition', 6, 13, 'p', 577, 1746, 1.62, 1861],
  [82, 'Pb', 'Lead', '铅', 'Blei', 'Свинец', '鉛', 207.2, 'post-transition', 6, 14, 'p', 600.61, 2022, 2.33, null],
  [83, 'Bi', 'Bismuth', '铋', 'Bismut', 'Висмут', 'ビスマス', 208.98, 'post-transition', 6, 15, 'p', 544.7, 1837, 2.02, 1753],
  [84, 'Po', 'Polonium', '钋', 'Polonium', 'Полоний', 'ポロニウム', 209, 'post-transition', 6, 16, 'p', 527, 1235, 2.00, 1898],
  [85, 'At', 'Astatine', '砹', 'Astat', 'Астат', 'アスタチン', 210, 'halogen', 6, 17, 'p', 575, 610, 2.20, 1940],
  [86, 'Rn', 'Radon', '氡', 'Radon', 'Радон', 'ラドン', 222, 'noble', 6, 18, 'p', 202, 211.5, 2.20, 1900],
  [87, 'Fr', 'Francium', '钫', 'Francium', 'Франций', 'フランシウム', 223, 'alkali', 7, 1, 's', 300, 950, 0.70, 1939],
  [88, 'Ra', 'Radium', '镭', 'Radium', 'Радий', 'ラジウム', 226, 'alkaline', 7, 2, 's', 973, 2010, 0.90, 1898],
  [89, 'Ac', 'Actinium', '锕', 'Actinium', 'Актиний', 'アクチニウム', 227, 'actinide', 7, 3, 'f', 1323, 3471, 1.10, 1899],
  [90, 'Th', 'Thorium', '钍', 'Thorium', 'Торий', 'トリウム', 232.04, 'actinide', 7, 3, 'f', 2023, 5061, 1.30, 1829],
  [91, 'Pa', 'Protactinium', '镤', 'Protactinium', 'Протактиний', 'プロトアクチニウム', 231.04, 'actinide', 7, 3, 'f', 1841, 4300, 1.50, 1913],
  [92, 'U', 'Uranium', '铀', 'Uran', 'Уран', 'ウラン', 238.03, 'actinide', 7, 3, 'f', 1405.3, 4404, 1.38, 1789],
  [93, 'Np', 'Neptunium', '镎', 'Neptunium', 'Нептуний', 'ネプツニウム', 237, 'actinide', 7, 3, 'f', 917, 4273, 1.36, 1940],
  [94, 'Pu', 'Plutonium', '钚', 'Plutonium', 'Плутоний', 'プルトニウム', 244, 'actinide', 7, 3, 'f', 912.5, 3505, 1.28, 1940],
  [95, 'Am', 'Americium', '镅', 'Americium', 'Америций', 'アメリシウム', 243, 'actinide', 7, 3, 'f', 1449, 2880, 1.30, 1944],
  [96, 'Cm', 'Curium', '锔', 'Curium', 'Кюрий', 'キュリウム', 247, 'actinide', 7, 3, 'f', 1613, 3383, 1.30, 1944],
  [97, 'Bk', 'Berkelium', '锫', 'Berkelium', 'Берклий', 'バークリウム', 247, 'actinide', 7, 3, 'f', 1259, 2900, 1.30, 1949],
  [98, 'Cf', 'Californium', '锎', 'Californium', 'Калифорний', 'カリホルニウム', 251, 'actinide', 7, 3, 'f', 1173, 1743, 1.30, 1950],
  [99, 'Es', 'Einsteinium', '锿', 'Einsteinium', 'Эйнштейний', 'アインスタイニウム', 252, 'actinide', 7, 3, 'f', 1133, 1269, 1.30, 1952],
  [100, 'Fm', 'Fermium', '镄', 'Fermium', 'Фермий', 'フェルミウム', 257, 'actinide', 7, 3, 'f', 1800, null, 1.30, 1952],
  [101, 'Md', 'Mendelevium', '钔', 'Mendelevium', 'Менделевий', 'メンデレビウム', 258, 'actinide', 7, 3, 'f', 1100, null, 1.30, 1955],
  [102, 'No', 'Nobelium', '锘', 'Nobelium', 'Нобелий', 'ノーベリウム', 259, 'actinide', 7, 3, 'f', 1100, null, 1.30, 1958],
  [103, 'Lr', 'Lawrencium', '铹', 'Lawrencium', 'Лоуренсий', 'ローレンシウム', 266, 'actinide', 7, 3, 'd', 1900, null, 1.30, 1961],
  [104, 'Rf', 'Rutherfordium', '𬬻', 'Rutherfordium', 'Резерфордий', 'ラザホージウム', 267, 'transition', 7, 4, 'd', 2400, 5800, null, 1964],
  [105, 'Db', 'Dubnium', '𬭊', 'Dubnium', 'Дубний', 'ドブニウム', 268, 'transition', 7, 5, 'd', null, null, null, 1967],
  [106, 'Sg', 'Seaborgium', '𬭳', 'Seaborgium', 'Сиборгий', 'シーボーギウム', 269, 'transition', 7, 6, 'd', null, null, null, 1974],
  [107, 'Bh', 'Bohrium', '𬭛', 'Bohrium', 'Борий', 'ボーリウム', 270, 'transition', 7, 7, 'd', null, null, null, 1981],
  [108, 'Hs', 'Hassium', '𬭶', 'Hassium', 'Хассий', 'ハッシウム', 277, 'transition', 7, 8, 'd', null, null, null, 1984],
  [109, 'Mt', 'Meitnerium', '鿏', 'Meitnerium', 'Мейтнерий', 'マイトネリウム', 278, 'transition', 7, 9, 'd', null, null, null, 1982],
  [110, 'Ds', 'Darmstadtium', '𫟼', 'Darmstadtium', 'Дармштадтий', 'ダームスタチウム', 281, 'transition', 7, 10, 'd', null, null, null, 1994],
  [111, 'Rg', 'Roentgenium', '𬬭', 'Roentgenium', 'Рентгений', 'レントゲニウム', 282, 'transition', 7, 11, 'd', null, null, null, 1994],
  [112, 'Cn', 'Copernicium', '鿔', 'Copernicium', 'Коперниций', 'コペルニシウム', 285, 'transition', 7, 12, 'd', 283, 340, null, 1996],
  [113, 'Nh', 'Nihonium', '鿭', 'Nihonium', 'Нихоний', 'ニホニウム', 286, 'post-transition', 7, 13, 'p', 700, 1400, null, 2004],
  [114, 'Fl', 'Flerovium', '𫓧', 'Flerovium', 'Флеровий', 'フレロビウム', 289, 'post-transition', 7, 14, 'p', 200, 380, null, 1998],
  [115, 'Mc', 'Moscovium', '镆', 'Moscovium', 'Московий', 'モスコビウム', 290, 'post-transition', 7, 15, 'p', 670, 1400, null, 2003],
  [116, 'Lv', 'Livermorium', '𫟷', 'Livermorium', 'Ливерморий', 'リバモリウム', 293, 'post-transition', 7, 16, 'p', 709, 1085, null, 2000],
  [117, 'Ts', 'Tennessine', '鿬', 'Tenness', 'Теннессин', 'テネシン', 294, 'halogen', 7, 17, 'p', 723, 883, null, 2010],
  [118, 'Og', 'Oganesson', '鿫', 'Oganesson', 'Оганесон', 'オガネソン', 294, 'noble', 7, 18, 'p', 325, 450, null, 2002],
];

function toSuperscript(value) {
  return String(value).split('').map(ch => SUPERSCRIPTS[ch] || ch).join('');
}

function toSubscript(value) {
  return String(value).split('').map(ch => SUBSCRIPTS[ch] || ch).join('');
}

function computeElectronData(z) {
  const occ = new Map();
  let remaining = z;
  for (const [n, l, cap] of AUFBAU_SUBSHELLS) {
    if (remaining <= 0) break;
    const take = Math.min(cap, remaining);
    occ.set(`${n}${l}`, { n, l, count: take });
    remaining -= take;
  }
  const adj = CONFIG_EXCEPTIONS[z];
  if (adj) {
    for (const [key, delta] of Object.entries(adj)) {
      const n = Number(key[0]);
      const l = key[1];
      const existing = occ.get(key) || { n, l, count: 0 };
      existing.count += delta;
      if (existing.count <= 0) occ.delete(key);
      else occ.set(key, existing);
    }
  }

  const maxN = Math.max(...Array.from(occ.values()).map(o => o.n));
  const shells = new Array(maxN).fill(0);
  for (const entry of occ.values()) {
    shells[entry.n - 1] += entry.count;
  }

  const core = NOBLE_CORES.find(c => z > c.z) || null;
  let coreOcc = new Map();
  if (core) {
    let rem = core.z;
    for (const [n, l, cap] of AUFBAU_SUBSHELLS) {
      if (rem <= 0) break;
      const take = Math.min(cap, rem);
      coreOcc.set(`${n}${l}`, take);
      rem -= take;
    }
  }

  const valence = [];
  for (const [key, entry] of occ.entries()) {
    const base = coreOcc.get(key) || 0;
    const diff = entry.count - base;
    if (diff > 0) {
      valence.push({ n: entry.n, l: entry.l, count: diff });
    }
  }
  valence.sort((a, b) => a.n - b.n || L_ORDER[a.l] - L_ORDER[b.l]);
  const valenceStr = valence.map(v => `${v.n}${v.l}${toSuperscript(v.count)}`).join(' ');
  const configShort = core ? `${core.label} ${valenceStr}` : valenceStr;

  return { shells, configShort };
}

const ELEMENTS = RAW_ELEMENTS.map(row => {
  const [z, symbol, en, zh, de, ru, ja, mass, category, period, group, block, meltK, boilK, eneg, year] = row;
  const gridRow = category === 'lanthanide' ? 9 : (category === 'actinide' ? 10 : period);
  const gridCol = category === 'lanthanide' ? (z - 57 + 3) : (category === 'actinide' ? (z - 89 + 3) : group);
  const { shells, configShort } = computeElectronData(z);
  return {
    z,
    symbol,
    names: { en, zh, de, ru, ja },
    mass,
    category,
    period,
    group,
    gridRow,
    gridCol,
    block,
    meltK,
    boilK,
    eneg,
    year,
    shells,
    configShort,
  };
});

const ELEMENT_BY_SYMBOL = new Map(ELEMENTS.map(el => [el.symbol, el]));
const ELEMENT_BY_Z = new Map(ELEMENTS.map(el => [el.z, el]));

const MESSAGES = {
  en: {
    pluginTitle: 'Element Atlas',
    ribbonTitle: 'Open Element Atlas',
    cmdOpenTab: 'Open periodic table tab',
    cmdOpenModal: 'Open periodic table popup',
    cmdMolarMass: 'Calculate molar mass',
    cmdLookupSelection: 'Look up selected element or formula',
    cmdPractice: 'Practice element symbols',
    btnPractice: 'Practice',
    btnBackToTable: 'Back to table',
    btnReturnResults: 'Quiz results',
    quizTitle: 'Symbol practice',
    quizSetupLead: 'Test your recall of element symbols. Pick a range to start a 5-question quiz.',
    quizScopeLabel: 'Question range',
    quizScopeTop20: 'Atomic numbers 1–20',
    quizScopeTop20Desc: 'H to Ca · 5 questions',
    quizScopeAll: 'All 118 elements',
    quizScopeAllDesc: 'H to Og · 5 questions',
    quizSessionNote: 'Scores stay in this session only. No notes are created automatically.',
    quizStartBtn: 'Start 5-question quiz',
    quizProgress: (cur, total) => `Question ${cur} / ${total}`,
    quizRetryTag: n => `Retry #${n}`,
    quizPrompt: name => `What is the symbol for ${name}?`,
    quizChoicesAria: 'Answer choices',
    quizKeyHint: 'Keys 1–4 to answer · Enter for next · Esc to exit',
    quizCorrect: 'Correct',
    quizIncorrect: 'Incorrect',
    quizExplainCorrect: (sym, name, z) => `${sym} is ${name} (atomic number ${z}).`,
    quizExplainWrong: (cs, cn, cz, tn, ts, tz) => `${cs} is ${cn} (atomic number ${cz}). ${tn} is ${ts} (atomic number ${tz}).`,
    quizCardYourChoice: 'Your choice',
    quizCardCorrect: 'Correct answer',
    quizAtomicNumShort: z => `Atomic #${z}`,
    quizNextBtn: 'Next question',
    quizSeeResultsBtn: 'See results',
    quizEndBtn: 'End practice',
    quizDiscardMsg: 'End this quiz early? Your session progress will be discarded.',
    quizContinueBtn: 'Continue',
    quizDiscardConfirmBtn: 'Discard and exit',
    noticeQuizDiscarded: 'Practice ended. Session progress was discarded.',
    quizResultsTitle: 'Practice results',
    quizInitialScoreLabel: 'Initial round',
    quizRetryScoreLabel: n => `Retry #${n}`,
    quizScoreRatio: (c, total) => `${c} / ${total} correct`,
    quizPerfectMsg: 'All 5 correct! No retry needed.',
    quizRetryClearedMsg: 'You cleared all missed elements on retry!',
    quizMissedHeading: 'Elements to review',
    quizReviewedHeading: 'Elements in this quiz',
    quizYouAnswered: sym => `Answered ${sym}`,
    quizStatusCleared: 'Cleared on retry',
    quizStatusNeedsReview: 'Needs review',
    quizRetryMissedBtn: n => `Retry ${n} missed`,
    quizNewQuizBtn: 'New 5-question quiz',
    quizViewDetailsBtn: 'View details',
    searchPlaceholder: 'Search H, Au, 79, Gold…',
    formulaPlaceholder: 'Formula e.g. C8H10N4O2, CuSO4·5H2O',
    clearBtnTitle: 'Clear',
    settingsBtnTitle: 'Plugin settings',
    modeCategory: 'Category',
    modePhase: 'Phase',
    modeElectroneg: 'Electroneg.',
    modeBlock: 'Block',
    tempLabel: 'Temperature',
    legendAll: 'All',
    phaseSolid: 'Solid',
    phaseLiquid: 'Liquid',
    phaseGas: 'Gas',
    phaseUnknown: 'Unknown',
    blockLabel: b => `${b}-block`,
    enegLow: '0.7 Low',
    enegHigh: '4.0 High',
    enegNone: 'N/A',
    seriesLanthanides: 'Lanthanides',
    seriesActinides: 'Actinides',
    propCategory: 'Category',
    propPosition: 'Position',
    propPhase: 'State',
    propMelt: 'Melting pt.',
    propBoil: 'Boiling pt.',
    propEneg: 'Electronegativity',
    propYear: 'Discovered',
    propShells: 'Electron shells',
    propConfig: 'Configuration',
    positionValue: (p, g, b) => `P${p} · G${g} · ${b}-block`,
    ancientLabel: 'Ancient',
    unknownLabel: '—',
    btnCopyCard: 'Copy card',
    btnInsertCard: 'Insert',
    btnOpenNote: 'Element note',
    btnCopyFormula: 'Copy',
    molarMassTitle: 'Molar mass',
    formulaError: msg => `Invalid formula: ${msg}`,
    errEmpty: 'enter a formula',
    errUnexpected: ch => `unexpected “${ch}”`,
    errUnknownSymbol: sym => `unknown element “${sym}”`,
    errParen: 'unmatched parenthesis',
    errNumber: 'invalid count',
    noticeCopied: text => `Copied ${text} to clipboard.`,
    noticeInserted: name => `Inserted ${name} card into active note.`,
    noticeInsertedFallback: name => `No active Markdown editor — copied ${name} card to clipboard.`,
    noticeNoteCreated: path => `Created element note: ${path}`,
    noticeClipboardFail: 'Could not access clipboard.',
    noticeLookupMiss: q => `No matching element or formula found for “${q}”.`,
    matchCount: n => `${n} / 118 shown`,
    noteHeadingProps: 'Properties',
    noteHeadingNotes: 'Study notes',
    noteColProperty: 'Property',
    noteColValue: 'Value',
    propAtomicNumber: 'Atomic number',
    propSymbol: 'Symbol',
    propAtomicMass: 'Atomic mass',
    embedInvalid: 'Element Atlas: invalid code block configuration.',
    // Categories
    cat_alkali: 'Alkali metal',
    cat_alkaline: 'Alkaline earth',
    cat_transition: 'Transition metal',
    cat_post_transition: 'Post-transition',
    cat_metalloid: 'Metalloid',
    cat_nonmetal: 'Nonmetal',
    cat_halogen: 'Halogen',
    cat_noble: 'Noble gas',
    cat_lanthanide: 'Lanthanide',
    cat_actinide: 'Actinide',
    // Settings (Sentence case)
    settingsDisplayHeading: 'Display and storage',
    settingsLanguageName: 'Display language',
    settingsLanguageDesc: 'Choose the interface and element-name language, or follow the app language.',
    settingsLanguageAuto: 'Auto (follow app language)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文 (Simplified Chinese)',
    settingsLanguageDe: 'Deutsch (German)',
    settingsLanguageRu: 'Русский (Russian)',
    settingsLanguageJa: '日本語 (Japanese)',
    settingsTempUnitName: 'Temperature unit',
    settingsTempUnitDesc: 'Unit shown for the phase slider, melting points, and boiling points.',
    settingsTempC: 'Celsius (°C)',
    settingsTempK: 'Kelvin (K)',
    settingsTempF: 'Fahrenheit (°F)',
    settingsDefaultModeName: 'Default color mode',
    settingsDefaultModeDesc: 'Color encoding used when opening the periodic table.',
    settingsNotesFolderName: 'Element notes folder',
    settingsNotesFolderDesc: 'Folder where generated element study notes are saved.',
    settingsSupportHeading: 'Support development',
    settingsSupportName: 'Enjoying this plugin?',
    settingsSupportDesc: 'This plugin is free and open source. You can support ongoing maintenance via the funding link.',
    settingsSupportBtn: 'Support developer',
  },
  zh: {
    pluginTitle: 'Element Atlas',
    ribbonTitle: '打开元素周期表 (Element Atlas)',
    cmdOpenTab: '在新标签页打开元素周期表',
    cmdOpenModal: '以弹窗打开元素周期表',
    cmdMolarMass: '计算摩尔质量',
    cmdLookupSelection: '查询选中的元素或化学式',
    cmdPractice: '练习元素符号测验',
    btnPractice: '练习',
    btnBackToTable: '返回周期表',
    btnReturnResults: '测验结果',
    quizTitle: '元素符号练习',
    quizSetupLead: '测试你对元素符号的记忆。选择出题范围，开始 5 题测验。',
    quizScopeLabel: '出题范围',
    quizScopeTop20: '原子序数 1–20',
    quizScopeTop20Desc: '氢到钙 · 5 题',
    quizScopeAll: '全部 118 种元素',
    quizScopeAllDesc: '氢到鿫 · 5 题',
    quizSessionNote: '成绩仅保留在本次会话中，不会联网或自动创建笔记。',
    quizStartBtn: '开始 5 题测验',
    quizProgress: (cur, total) => `第 ${cur} / ${total} 题`,
    quizRetryTag: n => `错题重练 #${n}`,
    quizPrompt: name => `“${name}”的元素符号是？`,
    quizChoicesAria: '选项',
    quizKeyHint: '按 1–4 答题 · Enter 下一题 · Esc 退出',
    quizCorrect: '回答正确',
    quizIncorrect: '回答错误',
    quizExplainCorrect: (sym, name, z) => `${sym} 是${name}（原子序数 ${z}）。`,
    quizExplainWrong: (cs, cn, cz, tn, ts, tz) => `${cs} 是${cn}（原子序数 ${cz}）。${tn}是 ${ts}（原子序数 ${tz}）。`,
    quizCardYourChoice: '你的选择',
    quizCardCorrect: '正确答案',
    quizAtomicNumShort: z => `原子序数 ${z}`,
    quizNextBtn: '下一题',
    quizSeeResultsBtn: '查看结果',
    quizEndBtn: '结束练习',
    quizDiscardMsg: '确定中途结束吗？本次测验成绩不会被保存，将直接清除。',
    quizContinueBtn: '继续答题',
    quizDiscardConfirmBtn: '放弃并退出',
    noticeQuizDiscarded: '已结束练习，本次成绩已清除。',
    quizResultsTitle: '练习结果',
    quizInitialScoreLabel: '首次成绩',
    quizRetryScoreLabel: n => `第 ${n} 次重练`,
    quizScoreRatio: (c, total) => `答对 ${c} / ${total} 题`,
    quizPerfectMsg: '全部答对，无需重练。',
    quizRetryClearedMsg: '错题已全部答对！',
    quizMissedHeading: '需要复习的元素',
    quizReviewedHeading: '本次测验的元素',
    quizYouAnswered: sym => `曾选 ${sym}`,
    quizStatusCleared: '重练已掌握',
    quizStatusNeedsReview: '待复习',
    quizRetryMissedBtn: n => `重练 ${n} 道错题`,
    quizNewQuizBtn: '开始新测验',
    quizViewDetailsBtn: '查看详情',
    searchPlaceholder: '搜索 H、Au、79、金…',
    formulaPlaceholder: '化学式 如 C8H10N4O2、CuSO4·5H2O',
    clearBtnTitle: '清除',
    settingsBtnTitle: '插件设置',
    modeCategory: '分类',
    modePhase: '物态',
    modeElectroneg: '电负性',
    modeBlock: '分区',
    tempLabel: '温度',
    legendAll: '全部',
    phaseSolid: '固态',
    phaseLiquid: '液态',
    phaseGas: '气态',
    phaseUnknown: '未知',
    blockLabel: b => `${b} 区`,
    enegLow: '0.7 低',
    enegHigh: '4.0 高',
    enegNone: '无',
    seriesLanthanides: '镧系元素',
    seriesActinides: '锕系元素',
    propCategory: '类别',
    propPosition: '位置',
    propPhase: '状态',
    propMelt: '熔点',
    propBoil: '沸点',
    propEneg: '电负性',
    propYear: '发现年份',
    propShells: '电子层',
    propConfig: '电子排布',
    positionValue: (p, g, b) => `第${p}周期 · 第${g}族 · ${b}区`,
    ancientLabel: '古代',
    unknownLabel: '—',
    btnCopyCard: '复制卡片',
    btnInsertCard: '插入笔记',
    btnOpenNote: '元素笔记',
    btnCopyFormula: '复制',
    molarMassTitle: '摩尔质量',
    formulaError: msg => `化学式无效：${msg}`,
    errEmpty: '请输入化学式',
    errUnexpected: ch => `无法识别字符“${ch}”`,
    errUnknownSymbol: sym => `未知元素“${sym}”`,
    errParen: '括号未闭合',
    errNumber: '数量格式错误',
    noticeCopied: text => `已复制 ${text} 到剪贴板。`,
    noticeInserted: name => `已将 ${name} 卡片插入当前笔记。`,
    noticeInsertedFallback: name => `未打开 Markdown 编辑器，已将 ${name} 卡片复制到剪贴板。`,
    noticeNoteCreated: path => `已创建元素笔记：${path}`,
    noticeClipboardFail: '无法访问剪贴板。',
    noticeLookupMiss: q => `未找到匹配“${q}”的元素或化学式。`,
    matchCount: n => `显示 ${n} / 118`,
    noteHeadingProps: '基本性质',
    noteHeadingNotes: '学习笔记',
    noteColProperty: '属性',
    noteColValue: '数值',
    propAtomicNumber: '原子序数',
    propSymbol: '元素符号',
    propAtomicMass: '相对原子质量',
    embedInvalid: 'Element Atlas：代码块配置无效。',
    cat_alkali: '碱金属',
    cat_alkaline: '碱土金属',
    cat_transition: '过渡金属',
    cat_post_transition: '贫金属',
    cat_metalloid: '类金属',
    cat_nonmetal: '非金属',
    cat_halogen: '卤素',
    cat_noble: '稀有气体',
    cat_lanthanide: '镧系',
    cat_actinide: '锕系',
    settingsDisplayHeading: '显示与存储',
    settingsLanguageName: '显示语言',
    settingsLanguageDesc: '选择界面和元素名称语言，或跟随应用语言。',
    settingsLanguageAuto: '自动（跟随应用语言）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsTempUnitName: '温度单位',
    settingsTempUnitDesc: '物态滑块、熔点和沸点的显示单位。',
    settingsTempC: '摄氏度 (°C)',
    settingsTempK: '开尔文 (K)',
    settingsTempF: '华氏度 (°F)',
    settingsDefaultModeName: '默认着色模式',
    settingsDefaultModeDesc: '打开元素周期表时默认使用的着色方式。',
    settingsNotesFolderName: '元素笔记文件夹',
    settingsNotesFolderDesc: '保存自动生成的元素学习笔记的文件夹。',
    settingsSupportHeading: '支持开发',
    settingsSupportName: '喜欢这个插件吗？',
    settingsSupportDesc: '本插件免费且开源，您可以通过赞助链接支持后续维护。',
    settingsSupportBtn: '支持开发者',
  },
  de: {
    pluginTitle: 'Element Atlas',
    ribbonTitle: 'Element Atlas öffnen',
    cmdOpenTab: 'Periodensystem als Tab öffnen',
    cmdOpenModal: 'Periodensystem als Popup öffnen',
    cmdMolarMass: 'Molare Masse berechnen',
    cmdLookupSelection: 'Ausgewähltes Element oder Formel nachschlagen',
    cmdPractice: 'Elementsymbole üben',
    btnPractice: 'Üben',
    btnBackToTable: 'Zur Tabelle',
    btnReturnResults: 'Quiz-Ergebnis',
    quizTitle: 'Symbol-Übung',
    quizSetupLead: 'Teste dein Wissen zu Elementsymbolen. Wähle einen Bereich für 5 Fragen.',
    quizScopeLabel: 'Fragenbereich',
    quizScopeTop20: 'Ordnungszahl 1–20',
    quizScopeTop20Desc: 'H bis Ca · 5 Fragen',
    quizScopeAll: 'Alle 118 Elemente',
    quizScopeAllDesc: 'H bis Og · 5 Fragen',
    quizSessionNote: 'Ergebnisse bleiben nur in dieser Sitzung. Es werden keine Notizen automatisch erstellt.',
    quizStartBtn: '5 Fragen starten',
    quizProgress: (cur, total) => `Frage ${cur} / ${total}`,
    quizRetryTag: n => `Wiederholung #${n}`,
    quizPrompt: name => `Wie lautet das Symbol für ${name}?`,
    quizChoicesAria: 'Antwortmöglichkeiten',
    quizKeyHint: 'Tasten 1–4 zum Antworten · Enter für Weiter · Esc zum Beenden',
    quizCorrect: 'Richtig',
    quizIncorrect: 'Falsch',
    quizExplainCorrect: (sym, name, z) => `${sym} ist ${name} (Ordnungszahl ${z}).`,
    quizExplainWrong: (cs, cn, cz, tn, ts, tz) => `${cs} ist ${cn} (Ordnungszahl ${cz}). ${tn} ist ${ts} (Ordnungszahl ${tz}).`,
    quizCardYourChoice: 'Deine Wahl',
    quizCardCorrect: 'Richtige Antwort',
    quizAtomicNumShort: z => `Nr. ${z}`,
    quizNextBtn: 'Nächste Frage',
    quizSeeResultsBtn: 'Ergebnis anzeigen',
    quizEndBtn: 'Beenden',
    quizDiscardMsg: 'Übung vorzeitig beenden? Der aktuelle Fortschritt wird verworfen.',
    quizContinueBtn: 'Weiter',
    quizDiscardConfirmBtn: 'Verwerfen & beenden',
    noticeQuizDiscarded: 'Übung beendet. Fortschritt wurde verworfen.',
    quizResultsTitle: 'Übungsergebnis',
    quizInitialScoreLabel: 'Erster Durchgang',
    quizRetryScoreLabel: n => `Wiederholung #${n}`,
    quizScoreRatio: (c, total) => `${c} / ${total} richtig`,
    quizPerfectMsg: 'Alle 5 richtig! Keine Wiederholung nötig.',
    quizRetryClearedMsg: 'Alle verpassten Elemente wurden gemeistert!',
    quizMissedHeading: 'Elemente zum Wiederholen',
    quizReviewedHeading: 'Elemente dieser Runde',
    quizYouAnswered: sym => `Gewählt: ${sym}`,
    quizStatusCleared: 'In Wiederholung gelöst',
    quizStatusNeedsReview: 'Wiederholen',
    quizRetryMissedBtn: n => `${n} Fehler wiederholen`,
    quizNewQuizBtn: 'Neue 5 Fragen',
    quizViewDetailsBtn: 'Details',
    searchPlaceholder: 'Suche H, Au, 79, Gold…',
    formulaPlaceholder: 'Formel z. B. C8H10N4O2, CuSO4·5H2O',
    clearBtnTitle: 'Leeren',
    settingsBtnTitle: 'Plugin-Einstellungen',
    modeCategory: 'Gruppe',
    modePhase: 'Zustand',
    modeElectroneg: 'EN-Wert',
    modeBlock: 'Block',
    tempLabel: 'Temperatur',
    legendAll: 'Alle',
    phaseSolid: 'Fest',
    phaseLiquid: 'Flüssig',
    phaseGas: 'Gasförmig',
    phaseUnknown: 'Unbekannt',
    blockLabel: b => `${b}-Block`,
    enegLow: '0,7 Niedrig',
    enegHigh: '4,0 Hoch',
    enegNone: 'k. A.',
    seriesLanthanides: 'Lanthanoide',
    seriesActinides: 'Actinoide',
    propCategory: 'Kategorie',
    propPosition: 'Position',
    propPhase: 'Zustand',
    propMelt: 'Schmelzpunkt',
    propBoil: 'Siedepunkt',
    propEneg: 'Elektronegativität',
    propYear: 'Entdeckt',
    propShells: 'Elektronenschalen',
    propConfig: 'Konfiguration',
    positionValue: (p, g, b) => `P${p} · G${g} · ${b}-Block`,
    ancientLabel: 'Antike',
    unknownLabel: '—',
    btnCopyCard: 'Karte kopieren',
    btnInsertCard: 'Einfügen',
    btnOpenNote: 'Element-Notiz',
    btnCopyFormula: 'Kopieren',
    molarMassTitle: 'Molare Masse',
    formulaError: msg => `Ungültige Formel: ${msg}`,
    errEmpty: 'Formel eingeben',
    errUnexpected: ch => `unerwartetes Zeichen „${ch}“`,
    errUnknownSymbol: sym => `unbekanntes Element „${sym}“`,
    errParen: 'nicht geschlossene Klammer',
    errNumber: 'ungültige Anzahl',
    noticeCopied: text => `${text} in die Zwischenablage kopiert.`,
    noticeInserted: name => `Karte für ${name} in die aktive Notiz eingefügt.`,
    noticeInsertedFallback: name => `Kein aktiver Editor — Karte für ${name} kopiert.`,
    noticeNoteCreated: path => `Element-Notiz erstellt: ${path}`,
    noticeClipboardFail: 'Kein Zugriff auf die Zwischenablage.',
    noticeLookupMiss: q => `Kein passendes Element oder Formel für „${q}“ gefunden.`,
    matchCount: n => `${n} / 118 angezeigt`,
    noteHeadingProps: 'Eigenschaften',
    noteHeadingNotes: 'Notizen',
    noteColProperty: 'Eigenschaft',
    noteColValue: 'Wert',
    propAtomicNumber: 'Ordnungszahl',
    propSymbol: 'Symbol',
    propAtomicMass: 'Atommasse',
    embedInvalid: 'Element Atlas: ungültige Codeblock-Konfiguration.',
    cat_alkali: 'Alkalimetall',
    cat_alkaline: 'Erdalkalimetall',
    cat_transition: 'Übergangsmetall',
    cat_post_transition: 'Nachübergangsmetall',
    cat_metalloid: 'Halbmetall',
    cat_nonmetal: 'Nichtmetall',
    cat_halogen: 'Halogen',
    cat_noble: 'Edelgas',
    cat_lanthanide: 'Lanthanoid',
    cat_actinide: 'Actinoid',
    settingsDisplayHeading: 'Anzeige und Speicherort',
    settingsLanguageName: 'Anzeigesprache',
    settingsLanguageDesc: 'Sprache für Oberfläche und Elementnamen wählen oder App-Sprache nutzen.',
    settingsLanguageAuto: 'Automatisch (App-Sprache)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsTempUnitName: 'Temperatureinheit',
    settingsTempUnitDesc: 'Einheit für Temperaturregler, Schmelz- und Siedepunkte.',
    settingsTempC: 'Celsius (°C)',
    settingsTempK: 'Kelvin (K)',
    settingsTempF: 'Fahrenheit (°F)',
    settingsDefaultModeName: 'Standard-Farbmodus',
    settingsDefaultModeDesc: 'Standardmäßige Farbdarstellung beim Öffnen.',
    settingsNotesFolderName: 'Ordner für Element-Notizen',
    settingsNotesFolderDesc: 'Zielordner für erstellte Element-Lernnotizen.',
    settingsSupportHeading: 'Entwicklung unterstützen',
    settingsSupportName: 'Gefällt dir dieses Plugin?',
    settingsSupportDesc: 'Dieses Plugin ist kostenlos und Open Source. Du kannst die Weiterentwicklung unterstützen.',
    settingsSupportBtn: 'Entwicklung unterstützen',
  },
  ru: {
    pluginTitle: 'Element Atlas',
    ribbonTitle: 'Открыть Element Atlas',
    cmdOpenTab: 'Открыть таблицу во вкладке',
    cmdOpenModal: 'Открыть таблицу во всплывающем окне',
    cmdMolarMass: 'Рассчитать молярную массу',
    cmdLookupSelection: 'Найти выделенный элемент или формулу',
    cmdPractice: 'Тренировать символы элементов',
    btnPractice: 'Практика',
    btnBackToTable: 'К таблице',
    btnReturnResults: 'Результаты',
    quizTitle: 'Тренировка символов',
    quizSetupLead: 'Проверьте знание символов элементов. Выберите диапазон для теста из 5 вопросов.',
    quizScopeLabel: 'Диапазон вопросов',
    quizScopeTop20: 'Номера 1–20',
    quizScopeTop20Desc: 'От H до Ca · 5 вопросов',
    quizScopeAll: 'Все 118 элементов',
    quizScopeAllDesc: 'От H до Og · 5 вопросов',
    quizSessionNote: 'Результаты хранятся только в этой сессии. Заметки автоматически не создаются.',
    quizStartBtn: 'Начать 5 вопросов',
    quizProgress: (cur, total) => `Вопрос ${cur} / ${total}`,
    quizRetryTag: n => `Повтор #${n}`,
    quizPrompt: name => `Какой символ у элемента «${name}»?`,
    quizChoicesAria: 'Варианты ответа',
    quizKeyHint: 'Клавиши 1–4 для ответа · Enter далее · Esc для выхода',
    quizCorrect: 'Верно',
    quizIncorrect: 'Неверно',
    quizExplainCorrect: (sym, name, z) => `${sym} — это ${name} (атомный номер ${z}).`,
    quizExplainWrong: (cs, cn, cz, tn, ts, tz) => `${cs} — это ${cn} (атомный номер ${cz}). ${tn} — это ${ts} (атомный номер ${tz}).`,
    quizCardYourChoice: 'Ваш выбор',
    quizCardCorrect: 'Правильный ответ',
    quizAtomicNumShort: z => `№ ${z}`,
    quizNextBtn: 'Следующий вопрос',
    quizSeeResultsBtn: 'Показать результаты',
    quizEndBtn: 'Завершить',
    quizDiscardMsg: 'Завершить тренировку досрочно? Текущий прогресс будет сброшен.',
    quizContinueBtn: 'Продолжить',
    quizDiscardConfirmBtn: 'Сбросить и выйти',
    noticeQuizDiscarded: 'Тренировка завершена. Прогресс сброшен.',
    quizResultsTitle: 'Результаты тренировки',
    quizInitialScoreLabel: 'Первая попытка',
    quizRetryScoreLabel: n => `Повтор #${n}`,
    quizScoreRatio: (c, total) => `Верно: ${c} / ${total}`,
    quizPerfectMsg: 'Все 5 верно! Повтор не требуется.',
    quizRetryClearedMsg: 'Все пропущенные элементы успешно повторены!',
    quizMissedHeading: 'Элементы для повторения',
    quizReviewedHeading: 'Элементы этой сессии',
    quizYouAnswered: sym => `Ответ: ${sym}`,
    quizStatusCleared: 'Исправлено',
    quizStatusNeedsReview: 'Повторить',
    quizRetryMissedBtn: n => `Повторить ошибки (${n})`,
    quizNewQuizBtn: 'Новые 5 вопросов',
    quizViewDetailsBtn: 'Подробнее',
    searchPlaceholder: 'Поиск: H, Au, 79, Золото…',
    formulaPlaceholder: 'Формула: C8H10N4O2, CuSO4·5H2O',
    clearBtnTitle: 'Очистить',
    settingsBtnTitle: 'Настройки плагина',
    modeCategory: 'Группы',
    modePhase: 'Состояние',
    modeElectroneg: 'ЭО',
    modeBlock: 'Блок',
    tempLabel: 'Температура',
    legendAll: 'Все',
    phaseSolid: 'Твёрдое',
    phaseLiquid: 'Жидкое',
    phaseGas: 'Газ',
    phaseUnknown: 'Неизвестно',
    blockLabel: b => `${b}-блок`,
    enegLow: '0.7 Низкая',
    enegHigh: '4.0 Высокая',
    enegNone: 'н/д',
    seriesLanthanides: 'Лантаноиды',
    seriesActinides: 'Актиноиды',
    propCategory: 'Категория',
    propPosition: 'Позиция',
    propPhase: 'Состояние',
    propMelt: 'Плавление',
    propBoil: 'Кипение',
    propEneg: 'Электроотрицат.',
    propYear: 'Открыт',
    propShells: 'Оболочки',
    propConfig: 'Конфигурация',
    positionValue: (p, g, b) => `П${p} · Г${g} · ${b}-блок`,
    ancientLabel: 'Древность',
    unknownLabel: '—',
    btnCopyCard: 'Копировать',
    btnInsertCard: 'Вставить',
    btnOpenNote: 'Заметка',
    btnCopyFormula: 'Копировать',
    molarMassTitle: 'Молярная масса',
    formulaError: msg => `Ошибка формулы: ${msg}`,
    errEmpty: 'введите формулу',
    errUnexpected: ch => `неизвестный символ «${ch}»`,
    errUnknownSymbol: sym => `неизвестный элемент «${sym}»`,
    errParen: 'незакрытая скобка',
    errNumber: 'неверное число',
    noticeCopied: text => `Скопировано: ${text}.`,
    noticeInserted: name => `Карточка «${name}» вставлена в заметку.`,
    noticeInsertedFallback: name => `Нет активного редактора — карточка «${name}» скопирована.`,
    noticeNoteCreated: path => `Создана заметка элемента: ${path}`,
    noticeClipboardFail: 'Не удалось получить доступ к буферу обмена.',
    noticeLookupMiss: q => `Элемент или формула «${q}» не найдены.`,
    matchCount: n => `Показано ${n} / 118`,
    noteHeadingProps: 'Свойства',
    noteHeadingNotes: 'Заметки',
    noteColProperty: 'Свойство',
    noteColValue: 'Значение',
    propAtomicNumber: 'Атомный номер',
    propSymbol: 'Символ',
    propAtomicMass: 'Атомная масса',
    embedInvalid: 'Element Atlas: неверная конфигурация блока кода.',
    cat_alkali: 'Щелочной',
    cat_alkaline: 'Щёлочнозем.',
    cat_transition: 'Переходный',
    cat_post_transition: 'Постпереход.',
    cat_metalloid: 'Металлоид',
    cat_nonmetal: 'Неметалл',
    cat_halogen: 'Галоген',
    cat_noble: 'Инертный газ',
    cat_lanthanide: 'Лантаноид',
    cat_actinide: 'Актиноид',
    settingsDisplayHeading: 'Отображение и хранение',
    settingsLanguageName: 'Язык интерфейса',
    settingsLanguageDesc: 'Язык интерфейса и названий элементов или язык приложения.',
    settingsLanguageAuto: 'Авто (как в приложении)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsTempUnitName: 'Единица температуры',
    settingsTempUnitDesc: 'Единица для ползунка температуры, плавления и кипения.',
    settingsTempC: 'Цельсий (°C)',
    settingsTempK: 'Кельвин (K)',
    settingsTempF: 'Фаренгейт (°F)',
    settingsDefaultModeName: 'Цветовой режим по умолчанию',
    settingsDefaultModeDesc: 'Режим раскраски при открытии таблицы.',
    settingsNotesFolderName: 'Папка для заметок элементов',
    settingsNotesFolderDesc: 'Папка для сохранения созданных карточек элементов.',
    settingsSupportHeading: 'Поддержать разработку',
    settingsSupportName: 'Нравится плагин?',
    settingsSupportDesc: 'Плагин бесплатный и с открытым исходным кодом. Вы можете поддержать его развитие.',
    settingsSupportBtn: 'Поддержать разработчика',
  },
  ja: {
    pluginTitle: 'Element Atlas',
    ribbonTitle: '元素周期表 (Element Atlas) を開く',
    cmdOpenTab: '元素周期表タブを開く',
    cmdOpenModal: '元素周期表ポップアップを開く',
    cmdMolarMass: 'モル質量を計算する',
    cmdLookupSelection: '選択中の元素または化学式を調べる',
    cmdPractice: '元素記号クイズを練習する',
    btnPractice: '練習',
    btnBackToTable: '周期表に戻る',
    btnReturnResults: 'クイズ結果',
    quizTitle: '元素記号の練習',
    quizSetupLead: '元素名から記号を選ぶ4択クイズです。出題範囲を選んで5問に挑戦できます。',
    quizScopeLabel: '出題範囲',
    quizScopeTop20: '原子番号 1〜20',
    quizScopeTop20Desc: '水素〜カルシウム・5問',
    quizScopeAll: '全 118 元素',
    quizScopeAllDesc: '水素〜オガネソン・5問',
    quizSessionNote: '成績はこのセッション内だけで保持されます。外部通信や自動ノート作成は行いません。',
    quizStartBtn: '5問クイズを始める',
    quizProgress: (cur, total) => `第 ${cur} / ${total} 問`,
    quizRetryTag: n => `再挑戦 ${n}回目`,
    quizPrompt: name => `${name}の元素記号は？`,
    quizChoicesAria: '選択肢',
    quizKeyHint: '1〜4キーで回答 · Enterで次へ · Escで終了',
    quizCorrect: '正解',
    quizIncorrect: '不正解',
    quizExplainCorrect: (sym, name, z) => `${sym}は${name}（原子番号${z}）です。`,
    quizExplainWrong: (cs, cn, cz, tn, ts, tz) => `${cs}は${cn}（原子番号${cz}）。${tn}は${ts}（原子番号${tz}）です。`,
    quizCardYourChoice: '選んだ元素',
    quizCardCorrect: '正解',
    quizAtomicNumShort: z => `原子番号 ${z}`,
    quizNextBtn: '次の問題',
    quizSeeResultsBtn: '結果を見る',
    quizEndBtn: '終了',
    quizDiscardMsg: '練習を途中で終了しますか？この回の成績は保存されず破棄されます。',
    quizContinueBtn: '続ける',
    quizDiscardConfirmBtn: '破棄して終了',
    noticeQuizDiscarded: '練習を終了し、この回の成績を破棄しました。',
    quizResultsTitle: '練習の結果',
    quizInitialScoreLabel: '初回成績',
    quizRetryScoreLabel: n => `再挑戦 ${n}回目`,
    quizScoreRatio: (c, total) => `${c} / ${total} 問正解`,
    quizPerfectMsg: '全問正解です。再挑戦は不要です。',
    quizRetryClearedMsg: '間違えた元素をすべて正解しました！',
    quizMissedHeading: '間違えた元素・復習リスト',
    quizReviewedHeading: '出題された元素',
    quizYouAnswered: sym => `回答: ${sym}`,
    quizStatusCleared: '再挑戦で正解',
    quizStatusNeedsReview: '要復習',
    quizRetryMissedBtn: n => `間違えた ${n} 問を再挑戦`,
    quizNewQuizBtn: '新しい5問を始める',
    quizViewDetailsBtn: '詳細を見る',
    searchPlaceholder: '検索：H, Au, 79, 金, 水素…',
    formulaPlaceholder: '化学式 例：C8H10N4O2, CuSO4·5H2O',
    clearBtnTitle: 'クリア',
    settingsBtnTitle: 'プラグイン設定',
    modeCategory: '分類',
    modePhase: '状態',
    modeElectroneg: '電気陰性度',
    modeBlock: 'ブロック',
    tempLabel: '温度',
    legendAll: 'すべて',
    phaseSolid: '固体',
    phaseLiquid: '液体',
    phaseGas: '気体',
    phaseUnknown: '不明',
    blockLabel: b => `${b}ブロック`,
    enegLow: '0.7 低',
    enegHigh: '4.0 高',
    enegNone: 'なし',
    seriesLanthanides: 'ランタノイド',
    seriesActinides: 'アクチノイド',
    propCategory: '分類',
    propPosition: '位置',
    propPhase: '状態',
    propMelt: '融点',
    propBoil: '沸点',
    propEneg: '電気陰性度',
    propYear: '発見年',
    propShells: '電子殻',
    propConfig: '電子配置',
    positionValue: (p, g, b) => `第${p}周期 · ${g}族 · ${b}ブロック`,
    ancientLabel: '古代',
    unknownLabel: '—',
    btnCopyCard: 'カードをコピー',
    btnInsertCard: 'ノートに挿入',
    btnOpenNote: '元素ノート',
    btnCopyFormula: 'コピー',
    molarMassTitle: 'モル質量',
    formulaError: msg => `化学式エラー：${msg}`,
    errEmpty: '化学式を入力してください',
    errUnexpected: ch => `未対応の文字「${ch}」`,
    errUnknownSymbol: sym => `不明な元素「${sym}」`,
    errParen: '括弧が閉じていません',
    errNumber: '係数が不正です',
    noticeCopied: text => `${text} をクリップボードにコピーしました。`,
    noticeInserted: name => `${name} のカードをノートに挿入しました。`,
    noticeInsertedFallback: name => `Markdownエディタが未選択のため、${name} のカードをコピーしました。`,
    noticeNoteCreated: path => `元素ノートを作成しました：${path}`,
    noticeClipboardFail: 'クリップボードにコピーできませんでした。',
    noticeLookupMiss: q => `「${q}」に一致する元素または化学式が見つかりません。`,
    matchCount: n => `${n} / 118 表示`,
    noteHeadingProps: '基本データ',
    noteHeadingNotes: '学習メモ',
    noteColProperty: '項目',
    noteColValue: '値',
    propAtomicNumber: '原子番号',
    propSymbol: '元素記号',
    propAtomicMass: '原子量',
    embedInvalid: 'Element Atlas：コードブロックの指定が不正です。',
    cat_alkali: 'アルカリ金属',
    cat_alkaline: 'アルカリ土類金属',
    cat_transition: '遷移金属',
    cat_post_transition: '卑金属',
    cat_metalloid: '半金属',
    cat_nonmetal: '非金属',
    cat_halogen: 'ハロゲン',
    cat_noble: '希ガス',
    cat_lanthanide: 'ランタノイド',
    cat_actinide: 'アクチノイド',
    settingsDisplayHeading: '表示と保存先',
    settingsLanguageName: '表示言語',
    settingsLanguageDesc: 'UIと元素名の表示言語を選ぶか、アプリの言語設定に合わせます。',
    settingsLanguageAuto: '自動（アプリの言語に合わせる）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsTempUnitName: '温度単位',
    settingsTempUnitDesc: '状態スライダー・融点・沸点の表示単位です。',
    settingsTempC: '摂氏 (°C)',
    settingsTempK: 'ケルビン (K)',
    settingsTempF: '華氏 (°F)',
    settingsDefaultModeName: '既定の色分けモード',
    settingsDefaultModeDesc: '元素周期表を開いたときの初期色分けモードです。',
    settingsNotesFolderName: '元素ノートの保存フォルダ',
    settingsNotesFolderDesc: '生成した元素学習ノートを保存するフォルダです。',
    settingsSupportHeading: '開発を支援',
    settingsSupportName: 'このプラグインが役立ちましたか？',
    settingsSupportDesc: '本プラグインは無料で公開しています。開発・保守の支援リンクから応援いただけます。',
    settingsSupportBtn: '開発者を支援する',
  },
};

function renderIcon(el, name) {
  if (typeof setIcon === 'function') setIcon(el, name);
}

function detectObsidianLocale() {
  try {
    if (typeof getLanguage === 'function') {
      const lang = String(getLanguage() || '').trim().toLowerCase();
      if (lang) {
        const prefix = lang.split(/[-_]/)[0];
        if (SUPPORTED_LOCALES.includes(prefix)) return prefix;
      }
    }
  } catch {
    // fallback below
  }
  return 'en';
}

function resolveLocale(settingLang) {
  if (settingLang && settingLang !== 'auto' && SUPPORTED_LOCALES.includes(settingLang)) {
    return settingLang;
  }
  return detectObsidianLocale();
}

function getCategoryLabel(category, t) {
  const key = `cat_${category.replace(/-/g, '_')}`;
  return t[key] || category;
}

function getPhaseAtTemp(el, tempK) {
  const tVal = Number(tempK);
  if (!Number.isFinite(tVal)) return 'unknown';
  if (el.meltK == null && el.boilK == null) return 'unknown';
  if (el.meltK == null && el.boilK != null) {
    return tVal >= el.boilK ? 'gas' : 'liquid';
  }
  if (tVal < el.meltK) return 'solid';
  if (el.boilK == null) return 'liquid';
  if (tVal >= el.boilK) return 'gas';
  return 'liquid';
}

function getPhaseLabel(phase, t) {
  if (phase === 'solid') return t.phaseSolid;
  if (phase === 'liquid') return t.phaseLiquid;
  if (phase === 'gas') return t.phaseGas;
  return t.phaseUnknown;
}

function formatTemp(kelvin, unit, unknownLabel = '—') {
  if (kelvin == null || !Number.isFinite(kelvin)) return unknownLabel;
  if (unit === 'K') return `${Math.round(kelvin * 10) / 10} K`;
  if (unit === 'F') {
    const f = (kelvin - 273.15) * 9 / 5 + 32;
    return `${Math.round(f * 10) / 10} °F`;
  }
  const c = kelvin - 273.15;
  return `${Math.round(c * 10) / 10} °C`;
}

function formatTempDual(kelvin, unit) {
  const primary = formatTemp(kelvin, unit);
  if (unit === 'K') return `${primary} · ${formatTemp(kelvin, 'C')}`;
  return `${primary} · ${Math.round(kelvin)} K`;
}

function formatMass(mass) {
  return Number.isInteger(mass) ? `(${mass})` : String(mass);
}

function formatFormulaDisplay(raw) {
  const s = String(raw || '').trim().replace(/[*]/g, '·');
  return s.replace(/([A-Za-z)\]}])(\d+)/g, (_, prev, digits) => `${prev}${toSubscript(digits)}`);
}

// Parse chemical formulas supporting (), [], hydrate dots (· . • *), and leading coefficients
function parseChemicalFormula(raw, t = MESSAGES.en) {
  const input = String(raw || '').trim().replace(/\s+/g, '');
  if (!input) return { ok: false, error: t.errEmpty };

  const segments = input.split(/[·.•*]/);
  const totalCounts = new Map();
  const order = [];

  const addCount = (sym, qty) => {
    if (!totalCounts.has(sym)) {
      totalCounts.set(sym, 0);
      order.push(sym);
    }
    totalCounts.set(sym, totalCounts.get(sym) + qty);
  };

  for (const seg of segments) {
    if (!seg) return { ok: false, error: t.errUnexpected('·') };
    let i = 0;
    let leadingMult = 1;
    const leadMatch = seg.match(/^(\d+)/);
    if (leadMatch) {
      leadingMult = Number.parseInt(leadMatch[1], 10);
      if (!Number.isFinite(leadingMult) || leadingMult <= 0 || leadingMult > 10000) {
        return { ok: false, error: t.errNumber };
      }
      i = leadMatch[1].length;
      if (i >= seg.length) return { ok: false, error: t.errUnexpected(leadMatch[1]) };
    }

    const stack = [{ open: null, map: new Map() }];
    const readNumber = () => {
      const start = i;
      while (i < seg.length && seg[i] >= '0' && seg[i] <= '9') i += 1;
      if (i === start) return 1;
      const num = Number.parseInt(seg.slice(start, i), 10);
      if (!Number.isFinite(num) || num <= 0 || num > 10000) return -1;
      return num;
    };

    while (i < seg.length) {
      const ch = seg[i];
      if (ch === '(' || ch === '[') {
        stack.push({ open: ch, map: new Map() });
        i += 1;
      } else if (ch === ')' || ch === ']') {
        const expected = ch === ')' ? '(' : '[';
        if (stack.length <= 1 || stack[stack.length - 1].open !== expected) {
          return { ok: false, error: t.errParen };
        }
        const frame = stack.pop();
        i += 1;
        const mult = readNumber();
        if (mult < 0) return { ok: false, error: t.errNumber };
        const parent = stack[stack.length - 1].map;
        for (const [sym, cnt] of frame.map.entries()) {
          parent.set(sym, (parent.get(sym) || 0) + cnt * mult);
        }
      } else if (ch >= 'A' && ch <= 'Z') {
        let sym = ch;
        i += 1;
        while (i < seg.length && seg[i] >= 'a' && seg[i] <= 'z') {
          sym += seg[i];
          i += 1;
        }
        if (!ELEMENT_BY_SYMBOL.has(sym)) {
          return { ok: false, error: t.errUnknownSymbol(sym) };
        }
        const mult = readNumber();
        if (mult < 0) return { ok: false, error: t.errNumber };
        const top = stack[stack.length - 1].map;
        top.set(sym, (top.get(sym) || 0) + mult);
      } else {
        return { ok: false, error: t.errUnexpected(ch) };
      }
    }

    if (stack.length !== 1) return { ok: false, error: t.errParen };
    for (const [sym, cnt] of stack[0].map.entries()) {
      addCount(sym, cnt * leadingMult);
    }
  }

  let totalMass = 0;
  const parts = order.map(sym => {
    const el = ELEMENT_BY_SYMBOL.get(sym);
    const count = totalCounts.get(sym);
    const subtotal = el.mass * count;
    totalMass += subtotal;
    return { element: el, symbol: sym, count, subtotal, percent: 0 };
  });
  for (const part of parts) {
    part.percent = totalMass > 0 ? (part.subtotal / totalMass) * 100 : 0;
  }

  return {
    ok: true,
    raw: input,
    display: formatFormulaDisplay(input),
    counts: totalCounts,
    parts,
    totalMass,
  };
}

function matchesSearch(el, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  if (String(el.z) === q) return true;
  if (el.symbol.toLowerCase() === q || el.symbol.toLowerCase().startsWith(q)) return true;
  for (const loc of SUPPORTED_LOCALES) {
    if (el.names[loc].toLowerCase().includes(q)) return true;
  }
  return false;
}

function findDirectElement(rawText) {
  const q = String(rawText || '').trim();
  if (!q) return null;
  if (/^\d{1,3}$/.test(q)) {
    return ELEMENT_BY_Z.get(Number.parseInt(q, 10)) || null;
  }
  const lower = q.toLowerCase();
  const bySym = ELEMENTS.find(el => el.symbol.toLowerCase() === lower);
  if (bySym) return bySym;
  return ELEMENTS.find(el => SUPPORTED_LOCALES.some(loc => el.names[loc].toLowerCase() === lower)) || null;
}

function parseEmbedConfig(source) {
  const cfg = {
    mode: null,
    temp: 298,
    selected: null,
    formula: '',
    highlight: [],
  };
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sep = trimmed.indexOf(':');
    if (sep < 0) continue;
    const key = trimmed.slice(0, sep).trim().toLowerCase();
    const val = trimmed.slice(sep + 1).trim();
    if (key === 'mode' && COLOR_MODES.includes(val.toLowerCase())) {
      cfg.mode = val.toLowerCase();
    } else if (key === 'temp' || key === 'temperature') {
      const m = val.match(/^(-?\d+(?:\.\d+)?)\s*([kcf])?$/i);
      if (m) {
        const num = Number.parseFloat(m[1]);
        const unit = (m[2] || 'K').toUpperCase();
        let k = num;
        if (unit === 'C') k = num + 273.15;
        else if (unit === 'F') k = (num - 32) * 5 / 9 + 273.15;
        cfg.temp = Math.min(6000, Math.max(0, Math.round(k)));
      }
    } else if (key === 'selected' || key === 'element') {
      const found = findDirectElement(val);
      if (found) cfg.selected = found.z;
    } else if (key === 'formula') {
      cfg.formula = val;
    } else if (key === 'highlight') {
      const tokens = val.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
      const syms = [];
      for (const tok of tokens) {
        const found = findDirectElement(tok);
        if (found) syms.push(found.symbol);
      }
      cfg.highlight = syms;
    }
  }
  return cfg;
}

function buildElementMarkdownCard(el, locale, tempUnit, tempK, t) {
  const localName = el.names[locale] || el.names.en;
  const headingName = locale === 'en' ? localName : `${localName} (${el.names.en})`;
  const phase = getPhaseLabel(getPhaseAtTemp(el, tempK), t);
  const yearStr = el.year == null ? t.ancientLabel : String(el.year);
  return [
    `> [!info] ${el.z}. ${el.symbol} — ${headingName}`,
    `> | ${t.noteColProperty} | ${t.noteColValue} |`,
    `> | :--- | :--- |`,
    `> | ${t.propAtomicMass} | ${el.mass} u |`,
    `> | ${t.propCategory} | ${getCategoryLabel(el.category, t)} |`,
    `> | ${t.propPosition} | ${t.positionValue(el.period, el.group, el.block)} |`,
    `> | ${t.propPhase} (${Math.round(tempK)} K) | ${phase} |`,
    `> | ${t.propMelt} | ${formatTemp(el.meltK, tempUnit, t.unknownLabel)} |`,
    `> | ${t.propBoil} | ${formatTemp(el.boilK, tempUnit, t.unknownLabel)} |`,
    `> | ${t.propEneg} | ${el.eneg == null ? t.unknownLabel : el.eneg} |`,
    `> | ${t.propShells} | ${el.shells.join(' - ')} |`,
    `> | ${t.propConfig} | \`${el.configShort}\` |`,
    `> | ${t.propYear} | ${yearStr} |`,
    '',
  ].join('\n');
}

function buildElementNoteContent(el, locale, tempUnit, t) {
  const localName = el.names[locale] || el.names.en;
  const title = locale === 'en' ? `${el.symbol} — ${localName}` : `${el.symbol} — ${localName} (${el.names.en})`;
  const phase298 = getPhaseAtTemp(el, 298);
  const yearStr = el.year == null ? t.ancientLabel : String(el.year);
  return [
    '---',
    `atomic_number: ${el.z}`,
    `symbol: ${el.symbol}`,
    `name: "${el.names.en}"`,
    `atomic_mass: ${el.mass}`,
    `category: ${el.category}`,
    `period: ${el.period}`,
    `group: ${el.group}`,
    `block: ${el.block}`,
    `phase_298k: ${phase298}`,
    `melting_point_k: ${el.meltK == null ? '' : el.meltK}`,
    `boiling_point_k: ${el.boilK == null ? '' : el.boilK}`,
    `electronegativity: ${el.eneg == null ? '' : el.eneg}`,
    `electron_configuration: "${el.configShort}"`,
    `shells: [${el.shells.join(', ')}]`,
    '---',
    '',
    `# ${el.z}. ${title}`,
    '',
    `## ${t.noteHeadingProps}`,
    '',
    `| ${t.noteColProperty} | ${t.noteColValue} |`,
    `| :--- | :--- |`,
    `| ${t.propAtomicNumber} | ${el.z} |`,
    `| ${t.propSymbol} | **${el.symbol}** |`,
    `| ${t.propAtomicMass} | ${el.mass} u |`,
    `| ${t.propCategory} | ${getCategoryLabel(el.category, t)} |`,
    `| ${t.propPosition} | ${t.positionValue(el.period, el.group, el.block)} |`,
    `| ${t.propPhase} (298 K) | ${getPhaseLabel(phase298, t)} |`,
    `| ${t.propMelt} | ${formatTemp(el.meltK, tempUnit, t.unknownLabel)} |`,
    `| ${t.propBoil} | ${formatTemp(el.boilK, tempUnit, t.unknownLabel)} |`,
    `| ${t.propEneg} | ${el.eneg == null ? t.unknownLabel : el.eneg} |`,
    `| ${t.propShells} | ${el.shells.join(' - ')} |`,
    `| ${t.propConfig} | \`${el.configShort}\` |`,
    `| ${t.propYear} | ${yearStr} |`,
    '',
    `## ${t.noteHeadingNotes}`,
    '',
    '- ',
    '',
  ].join('\n');
}

function getElementNotePath(folder, el) {
  const cleanFolder = String(folder || DEFAULT_SETTINGS.notesFolder).trim().replace(/^\/+|\/+$/g, '');
  const padded = String(el.z).padStart(2, '0');
  const fileName = `${padded} - ${el.symbol} (${el.names.en}).md`;
  return normalizePath(cleanFolder ? `${cleanFolder}/${fileName}` : fileName);
}

function buildBohrSvg(container, el) {
  const doc = container.ownerDocument;
  if (!doc || typeof doc.createElementNS !== 'function') return;
  const size = 126;
  const cx = size / 2;
  const cy = size / 2;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', `ea-bohr-svg ea-cat-${el.category}`);
  svg.setAttribute('aria-label', `${el.symbol} shells ${el.shells.join('-')}`);

  const shellCount = el.shells.length;
  const minR = 17;
  const maxR = 57;
  const step = shellCount > 1 ? (maxR - minR) / (shellCount - 1) : 0;

  for (let s = 0; s < shellCount; s += 1) {
    const r = shellCount === 1 ? 34 : minR + s * step;
    const ring = doc.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('cx', String(cx));
    ring.setAttribute('cy', String(cy));
    ring.setAttribute('r', r.toFixed(2));
    ring.setAttribute('class', 'ea-bohr-ring');
    svg.appendChild(ring);

    const electrons = el.shells[s];
    const dotR = electrons > 20 ? 1.75 : (electrons > 10 ? 2.15 : 2.65);
    for (let e = 0; e < electrons; e += 1) {
      const angle = (2 * Math.PI * e) / electrons - Math.PI / 2;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      const dot = doc.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', x.toFixed(2));
      dot.setAttribute('cy', y.toFixed(2));
      dot.setAttribute('r', String(dotR));
      dot.setAttribute('class', s === shellCount - 1 ? 'ea-bohr-electron is-valence' : 'ea-bohr-electron');
      svg.appendChild(dot);
    }
  }

  const nucleus = doc.createElementNS(SVG_NS, 'circle');
  nucleus.setAttribute('cx', String(cx));
  nucleus.setAttribute('cy', String(cy));
  nucleus.setAttribute('r', '10.5');
  nucleus.setAttribute('class', 'ea-bohr-nucleus');
  svg.appendChild(nucleus);

  const label = doc.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', String(cx));
  label.setAttribute('y', String(cy + 3.2));
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('class', 'ea-bohr-label');
  label.textContent = el.symbol;
  svg.appendChild(label);

  container.appendChild(svg);
}

function getElectronegLevel(eneg) {
  if (eneg == null) return null;
  const norm = Math.max(0, Math.min(1, (eneg - 0.7) / (3.98 - 0.7)));
  return Math.round(norm * 100);
}

function shuffleArray(items, rng = Math.random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getQuizPool(scope) {
  return scope === 'all118' ? ELEMENTS.slice() : ELEMENTS.filter(el => el.z <= 20);
}

function buildQuizChoices(target, pool, rng = Math.random) {
  const candidates = pool.filter(el => el.z !== target.z);
  const firstLetter = target.symbol[0].toLowerCase();
  const sameInitial = shuffleArray(
    candidates.filter(el => el.symbol[0].toLowerCase() === firstLetter),
    rng,
  );
  const nearOrRelated = shuffleArray(
    candidates.filter(
      el => el.symbol[0].toLowerCase() !== firstLetter && (
        Math.abs(el.z - target.z) <= 2 || el.group === target.group || el.period === target.period
      ),
    ),
    rng,
  );
  const rest = shuffleArray(
    candidates.filter(
      el => el.symbol[0].toLowerCase() !== firstLetter
        && Math.abs(el.z - target.z) > 2
        && el.group !== target.group
        && el.period !== target.period,
    ),
    rng,
  );

  const picked = [target];
  const seen = new Set([target.z]);
  const addFrom = list => {
    for (const el of list) {
      if (picked.length >= QUIZ_CHOICE_COUNT) break;
      if (seen.has(el.z)) continue;
      seen.add(el.z);
      picked.push(el);
    }
  };

  // Blend plausible look-alikes (same initial symbol letter) with nearby/general distractors
  addFrom(sameInitial.slice(0, 2));
  addFrom(nearOrRelated);
  addFrom(sameInitial.slice(2));
  addFrom(rest);

  return shuffleArray(picked, rng).map(el => el.z);
}

class QuizSession {
  constructor(scope = 'top20', count = QUIZ_DEFAULT_COUNT, rng = Math.random) {
    this.scope = QUIZ_SCOPES.includes(scope) ? scope : 'top20';
    this.count = Math.max(1, Math.min(118, Number.parseInt(count, 10) || QUIZ_DEFAULT_COUNT));
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.phase = 'setup'; // 'setup' | 'question' | 'feedback' | 'summary'
    this.roundType = 'initial'; // 'initial' | 'retry'
    this.retryAttempt = 0;
    this.questions = [];
    this.index = 0;
    this.roundAnswers = [];
    this.lastAnswer = null;
    this.initialResult = null;
    this.retryResults = [];
    this.pendingMissedZs = [];
    this.confirmDiscard = false;
  }

  setScope(scope) {
    if (this.phase !== 'setup') return false;
    if (!QUIZ_SCOPES.includes(scope)) return false;
    this.scope = scope;
    return true;
  }

  startInitial(customTargetZs = null) {
    const pool = getQuizPool(this.scope);
    let targets;
    if (Array.isArray(customTargetZs) && customTargetZs.length > 0) {
      const seen = new Set();
      targets = [];
      for (const z of customTargetZs) {
        const el = ELEMENT_BY_Z.get(z);
        if (el && !seen.has(el.z)) {
          seen.add(el.z);
          targets.push(el);
        }
      }
    } else {
      const qCount = Math.min(this.count, pool.length);
      targets = shuffleArray(pool, this.rng).slice(0, qCount);
    }

    this.questions = targets.map(target => ({
      targetZ: target.z,
      choiceZs: buildQuizChoices(target, pool, this.rng),
    }));
    this.roundType = 'initial';
    this.retryAttempt = 0;
    this.index = 0;
    this.roundAnswers = [];
    this.lastAnswer = null;
    this.initialResult = null;
    this.retryResults = [];
    this.pendingMissedZs = [];
    this.confirmDiscard = false;
    this.phase = 'question';
    return true;
  }

  startRetry() {
    if (!this.canRetry()) return false;
    const pool = getQuizPool(this.scope);
    const targets = shuffleArray(
      this.pendingMissedZs.map(z => ELEMENT_BY_Z.get(z)).filter(Boolean),
      this.rng,
    );
    if (!targets.length) return false;

    this.questions = targets.map(target => ({
      targetZ: target.z,
      choiceZs: buildQuizChoices(target, pool, this.rng),
    }));
    this.roundType = 'retry';
    this.retryAttempt += 1;
    this.index = 0;
    this.roundAnswers = [];
    this.lastAnswer = null;
    this.confirmDiscard = false;
    this.phase = 'question';
    return true;
  }

  getCurrentQuestion() {
    if (this.phase !== 'question' && this.phase !== 'feedback') return null;
    return this.questions[this.index] || null;
  }

  submitAnswer(chosenZ) {
    if (this.phase !== 'question') return null;
    const q = this.questions[this.index];
    if (!q || !q.choiceZs.includes(chosenZ)) return null;
    const record = {
      targetZ: q.targetZ,
      chosenZ,
      correct: chosenZ === q.targetZ,
    };
    this.roundAnswers.push(record);
    this.lastAnswer = record;
    this.confirmDiscard = false;
    this.phase = 'feedback';
    return record;
  }

  nextQuestion() {
    if (this.phase !== 'feedback') return false;
    this.confirmDiscard = false;
    if (this.index + 1 < this.questions.length) {
      this.index += 1;
      this.lastAnswer = null;
      this.phase = 'question';
      return true;
    }

    const answers = this.roundAnswers.slice();
    const correct = answers.filter(a => a.correct).length;
    const missedZs = answers.filter(a => !a.correct).map(a => a.targetZ);
    if (this.roundType === 'initial') {
      this.initialResult = {
        total: this.questions.length,
        correct,
        answers,
        missedZs,
      };
    } else {
      this.retryResults.push({
        attempt: this.retryAttempt,
        total: this.questions.length,
        correct,
        answers,
        missedZs,
      });
    }
    this.pendingMissedZs = missedZs;
    this.lastAnswer = null;
    this.phase = 'summary';
    return true;
  }

  isInProgress() {
    return this.phase === 'question' || this.phase === 'feedback';
  }

  canRetry() {
    return this.phase === 'summary' && this.pendingMissedZs.length > 0;
  }

  getLatestRetryResult() {
    return this.retryResults.length ? this.retryResults[this.retryResults.length - 1] : null;
  }
}

class PeriodicTableBoard {
  constructor(containerEl, plugin, options = {}) {
    this.containerEl = containerEl;
    this.plugin = plugin;
    this.compact = Boolean(options.compact);
    this.onCloseRequest = options.onCloseRequest || null;
    this.keyHandler = null;
    this.state = {
      selectedZ: options.selectedZ || 29, // Copper default — crisp d-block exception & rich data
      mode: options.mode || plugin.settings.defaultMode || 'category',
      tempK: options.tempK != null ? options.tempK : 298.15,
      search: options.search || '',
      formula: options.formula || '',
      filterCategory: '',
      filterPhase: '',
      filterBlock: '',
      staticHighlight: new Set(options.highlight || []),
      focusFormula: Boolean(options.focusFormula),
      practiceOpen: !options.compact && Boolean(options.startPractice),
      quiz: !options.compact && options.startPractice ? new QuizSession('top20') : null,
    };
  }

  destroy() {
    this.unbindPracticeKeys();
  }

  bindPracticeKeys() {
    this.unbindPracticeKeys();
    const doc = this.containerEl?.ownerDocument;
    if (!doc || typeof doc.addEventListener !== 'function') return;
    this.keyHandler = event => {
      if (!this.state.practiceOpen || !this.state.quiz) return;
      if (!this.containerEl.isConnected) {
        this.unbindPracticeKeys();
        return;
      }
      // Avoid intercepting keys if another modal overlays a tab view
      const insideModal = Boolean(this.containerEl.closest?.('.modal'));
      if (!insideModal && doc.querySelector?.('.modal')) return;
      const activeTag = doc.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const quiz = this.state.quiz;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (quiz.confirmDiscard) {
          quiz.confirmDiscard = false;
          this.render();
        } else {
          this.requestExitPractice();
        }
        return;
      }
      if (quiz.confirmDiscard) return;

      if (quiz.phase === 'question' && /^[1-4]$/.test(event.key)) {
        const q = quiz.getCurrentQuestion();
        const choiceZ = q?.choiceZs?.[Number(event.key) - 1];
        if (choiceZ != null) {
          event.preventDefault();
          event.stopPropagation();
          quiz.submitAnswer(choiceZ);
          this.render();
        }
        return;
      }

      if (quiz.phase === 'feedback' && (event.key === 'Enter' || event.key === ' ')) {
        // Avoid double-triggering when the Next button itself has focus and handles Enter/Space
        if (doc.activeElement?.classList?.contains('ea-quiz-next-btn')) return;
        event.preventDefault();
        event.stopPropagation();
        quiz.nextQuestion();
        this.render();
      }
    };
    doc.addEventListener('keydown', this.keyHandler);
  }

  unbindPracticeKeys() {
    if (!this.keyHandler) return;
    const doc = this.containerEl?.ownerDocument;
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('keydown', this.keyHandler);
    }
    this.keyHandler = null;
  }

  openPractice(reset = false) {
    if (this.compact) return;
    if (reset || !this.state.quiz) {
      this.state.quiz = new QuizSession(this.state.quiz?.scope || 'top20');
    }
    this.state.practiceOpen = true;
    this.render();
  }

  requestExitPractice() {
    const quiz = this.state.quiz;
    if (!quiz || !quiz.isInProgress()) {
      this.state.practiceOpen = false;
      if (quiz && quiz.phase === 'setup') this.state.quiz = null;
      this.render();
      return;
    }
    quiz.confirmDiscard = true;
    this.render();
  }

  discardAndExitPractice() {
    const { t } = this.plugin.getLocaleBundle();
    this.state.quiz = null;
    this.state.practiceOpen = false;
    new Notice(t.noticeQuizDiscarded);
    this.render();
  }

  inspectElementFromQuiz(z) {
    this.state.selectedZ = z;
    this.state.search = '';
    this.state.filterCategory = '';
    this.state.filterPhase = '';
    this.state.filterBlock = '';
    this.state.practiceOpen = false;
    this.render();
  }

  render() {
    const { locale, t } = this.plugin.getLocaleBundle();
    const { tempUnit } = this.plugin.settings;
    const selected = ELEMENT_BY_Z.get(this.state.selectedZ) || ELEMENTS[0];
    const formulaResult = this.state.formula.trim()
      ? parseChemicalFormula(this.state.formula, t)
      : null;

    this.containerEl.empty();
    const root = this.containerEl.createDiv({
      cls: `ea-root ${this.compact ? 'is-compact' : ''}`,
    });

    if (!this.compact && this.state.practiceOpen && this.state.quiz) {
      this.bindPracticeKeys();
      this.renderPractice(root, locale, t);
      return;
    }
    this.unbindPracticeKeys();

    // ── Toolbar ──
    if (!this.compact) {
      const toolbar = root.createDiv({ cls: 'ea-toolbar' });

      const inputsWrap = toolbar.createDiv({ cls: 'ea-inputs' });

      // Search input
      const searchBox = inputsWrap.createDiv({ cls: 'ea-input-wrap ea-search-wrap' });
      const sIcon = searchBox.createSpan({ cls: 'ea-input-icon' });
      renderIcon(sIcon, 'search');
      const searchInput = searchBox.createEl('input', {
        type: 'text',
        cls: 'ea-input',
        value: this.state.search,
        attr: { placeholder: t.searchPlaceholder, 'aria-label': t.searchPlaceholder },
      });
      searchInput.addEventListener('input', () => {
        this.state.search = searchInput.value;
        const direct = findDirectElement(this.state.search);
        if (direct) this.state.selectedZ = direct.z;
        this.updateDynamicSections();
      });
      if (this.state.search) {
        const clearS = searchBox.createEl('button', {
          type: 'button',
          cls: 'ea-input-clear',
          attr: { 'aria-label': t.clearBtnTitle, title: t.clearBtnTitle },
        });
        renderIcon(clearS, 'x');
        clearS.addEventListener('click', () => {
          this.state.search = '';
          this.render();
        });
      }

      // Formula molar mass input
      const formulaBox = inputsWrap.createDiv({ cls: 'ea-input-wrap ea-formula-wrap' });
      const fIcon = formulaBox.createSpan({ cls: 'ea-input-icon' });
      renderIcon(fIcon, 'flask-conical');
      const formulaInput = formulaBox.createEl('input', {
        type: 'text',
        cls: 'ea-input ea-formula-input',
        value: this.state.formula,
        attr: { placeholder: t.formulaPlaceholder, 'aria-label': t.formulaPlaceholder },
      });
      formulaInput.addEventListener('input', () => {
        this.state.formula = formulaInput.value;
        this.updateDynamicSections();
      });
      if (this.state.formula) {
        const clearF = formulaBox.createEl('button', {
          type: 'button',
          cls: 'ea-input-clear',
          attr: { 'aria-label': t.clearBtnTitle, title: t.clearBtnTitle },
        });
        renderIcon(clearF, 'x');
        clearF.addEventListener('click', () => {
          this.state.formula = '';
          this.render();
        });
      }

      if (this.state.focusFormula) {
        this.state.focusFormula = false;
        window.setTimeout(() => formulaInput.focus(), 0);
      }

      // Color mode switcher + settings button
      const controlsWrap = toolbar.createDiv({ cls: 'ea-controls' });
      const modeSeg = controlsWrap.createDiv({ cls: 'ea-segment' });
      const modeLabels = {
        category: t.modeCategory,
        phase: t.modePhase,
        electronegativity: t.modeElectroneg,
        block: t.modeBlock,
      };
      for (const modeKey of COLOR_MODES) {
        const btn = modeSeg.createEl('button', {
          type: 'button',
          cls: `ea-seg-btn ${this.state.mode === modeKey ? 'is-active' : ''}`,
          text: modeLabels[modeKey],
        });
        btn.addEventListener('click', () => {
          this.state.mode = modeKey;
          this.state.filterCategory = '';
          this.state.filterPhase = '';
          this.state.filterBlock = '';
          this.render();
        });
      }

      const practiceBtn = controlsWrap.createEl('button', {
        type: 'button',
        cls: 'ea-practice-btn',
        attr: { title: t.quizTitle },
      });
      const pIcon = practiceBtn.createSpan({ cls: 'ea-btn-icon' });
      renderIcon(pIcon, 'graduation-cap');
      practiceBtn.createSpan({ text: t.btnPractice });
      practiceBtn.addEventListener('click', () => this.openPractice(true));

      if (this.state.quiz && this.state.quiz.phase === 'summary') {
        const resBtn = controlsWrap.createEl('button', {
          type: 'button',
          cls: 'ea-practice-results-btn',
          text: t.btnReturnResults,
        });
        resBtn.addEventListener('click', () => this.openPractice(false));
      }

      const settingsBtn = controlsWrap.createEl('button', {
        type: 'button',
        cls: 'ea-icon-btn',
        attr: { 'aria-label': t.settingsBtnTitle, title: t.settingsBtnTitle },
      });
      renderIcon(settingsBtn, 'settings');
      settingsBtn.addEventListener('click', () => {
        if (this.onCloseRequest) this.onCloseRequest();
        if (this.plugin.app.setting && typeof this.plugin.app.setting.open === 'function') {
          this.plugin.app.setting.open();
          this.plugin.app.setting.openTabById(this.plugin.manifest.id);
        }
      });
    }

    // ── Temperature Slider Bar (Phase Mode) ──
    if (this.state.mode === 'phase') {
      const tempBar = root.createDiv({ cls: 'ea-temp-bar' });
      const tempHead = tempBar.createDiv({ cls: 'ea-temp-head' });
      tempHead.createSpan({ cls: 'ea-temp-label', text: t.tempLabel });
      const tempReadout = tempHead.createSpan({
        cls: 'ea-temp-readout',
        text: formatTempDual(this.state.tempK, tempUnit),
      });
      this.tempReadoutEl = tempReadout;

      const slider = tempBar.createEl('input', {
        type: 'range',
        cls: 'ea-temp-slider',
        value: String(this.state.tempK),
        attr: { min: '0', max: '6000', step: '1', 'aria-label': t.tempLabel },
      });
      slider.addEventListener('input', () => {
        this.state.tempK = Number.parseInt(slider.value, 10) || 0;
        tempReadout.textContent = formatTempDual(this.state.tempK, tempUnit);
        this.updateDynamicSections();
      });

      const presets = tempBar.createDiv({ cls: 'ea-temp-presets' });
      for (const preset of TEMP_PRESETS) {
        const pBtn = presets.createEl('button', {
          type: 'button',
          cls: `ea-preset-btn ${Math.round(this.state.tempK) === Math.round(preset.k) ? 'is-active' : ''}`,
          text: preset.label,
        });
        pBtn.addEventListener('click', () => {
          this.state.tempK = preset.k;
          slider.value = String(preset.k);
          tempReadout.textContent = formatTempDual(this.state.tempK, tempUnit);
          presets.querySelectorAll('.ea-preset-btn').forEach(b => b.classList.remove('is-active'));
          pBtn.addClass('is-active');
          this.updateDynamicSections();
        });
      }
    }

    // ── Dynamic slots so typing/sliding never drops input focus ──
    this.formulaSlot = root.createDiv({ cls: 'ea-slot-formula' });
    this.inspectorSlot = root.createDiv({ cls: 'ea-slot-inspector' });
    this.legendSlot = root.createDiv({ cls: 'ea-slot-legend' });
    this.gridSlot = root.createDiv({ cls: 'ea-slot-grid' });

    this.renderFormulaBanner(formulaResult, locale, t);
    this.renderInspector(selected, locale, tempUnit, t);
    this.renderLegend(t);
    this.renderGrid(locale, formulaResult, t);
  }

  updateDynamicSections() {
    const { locale, t } = this.plugin.getLocaleBundle();
    const { tempUnit } = this.plugin.settings;
    const selected = ELEMENT_BY_Z.get(this.state.selectedZ) || ELEMENTS[0];
    const formulaResult = this.state.formula.trim()
      ? parseChemicalFormula(this.state.formula, t)
      : null;
    this.renderFormulaBanner(formulaResult, locale, t);
    this.renderInspector(selected, locale, tempUnit, t);
    this.renderLegend(t);
    this.renderGrid(locale, formulaResult, t);
  }

  renderFormulaBanner(result, locale, t) {
    this.formulaSlot.empty();
    if (!result) return;

    if (!result.ok) {
      this.formulaSlot.createDiv({
        cls: 'ea-formula-banner is-error',
        text: t.formulaError(result.error),
      });
      return;
    }

    const banner = this.formulaSlot.createDiv({ cls: 'ea-formula-banner is-ok' });
    const head = banner.createDiv({ cls: 'ea-formula-head' });
    const summary = head.createDiv({ cls: 'ea-formula-summary' });
    summary.createSpan({ cls: 'ea-formula-tag', text: t.molarMassTitle });
    summary.createSpan({ cls: 'ea-formula-expr', text: result.display });
    summary.createSpan({
      cls: 'ea-formula-total',
      text: `${result.totalMass.toFixed(3).replace(/\.?0+$/, '')} g/mol`,
    });

    const copyBtn = head.createEl('button', {
      type: 'button',
      cls: 'ea-mini-btn',
    });
    const cIcon = copyBtn.createSpan({ cls: 'ea-btn-icon' });
    renderIcon(cIcon, 'copy');
    copyBtn.createSpan({ text: t.btnCopyFormula });
    copyBtn.addEventListener('click', async () => {
      const breakdown = result.parts
        .map(p => `${p.symbol}×${p.count} (${p.percent.toFixed(2)}%)`)
        .join(', ');
      const line = `${result.raw} = ${result.totalMass.toFixed(2)} g/mol (${breakdown})`;
      const ok = await this.plugin.copyText(line);
      if (ok) new Notice(t.noticeCopied(`${result.raw} (${result.totalMass.toFixed(2)} g/mol)`));
    });

    // Stacked composition bar
    const bar = banner.createDiv({ cls: 'ea-comp-bar' });
    for (const part of result.parts) {
      const seg = bar.createDiv({
        cls: `ea-comp-seg ea-cat-${part.element.category}`,
        attr: { title: `${part.symbol}: ${part.percent.toFixed(2)}%` },
      });
      seg.style.setProperty('--ea-share', `${part.percent.toFixed(2)}%`);
    }

    // Breakdown pills
    const pills = banner.createDiv({ cls: 'ea-comp-pills' });
    for (const part of result.parts) {
      const pill = pills.createEl('button', {
        type: 'button',
        cls: `ea-comp-pill ea-cat-${part.element.category}`,
      });
      pill.createSpan({ cls: 'ea-comp-dot' });
      pill.createSpan({
        text: `${part.symbol} ×${part.count} · ${part.percent.toFixed(1)}%`,
      });
      pill.addEventListener('click', () => {
        this.state.selectedZ = part.element.z;
        this.updateDynamicSections();
      });
    }
  }

  renderInspector(el, locale, tempUnit, t) {
    this.inspectorSlot.empty();
    const phase = getPhaseAtTemp(el, this.state.tempK);
    const localName = el.names[locale] || el.names.en;
    const subName = locale === 'en' ? '' : el.names.en;

    if (this.compact) {
      const strip = this.inspectorSlot.createDiv({ cls: `ea-compact-bar ea-cat-${el.category}` });
      const left = strip.createDiv({ cls: 'ea-compact-left' });
      left.createSpan({ cls: 'ea-compact-sym', text: `${el.z} ${el.symbol}` });
      left.createSpan({
        cls: 'ea-compact-name',
        text: subName ? `${localName} (${subName})` : localName,
      });
      left.createSpan({ cls: 'ea-compact-meta', text: `${formatMass(el.mass)} u · ${getCategoryLabel(el.category, t)} · ${el.configShort}` });
      const phaseBadge = strip.createSpan({
        cls: `ea-phase-pill is-${phase}`,
        text: getPhaseLabel(phase, t),
      });
      phaseBadge.setAttr('title', formatTempDual(this.state.tempK, tempUnit));
      return;
    }

    const card = this.inspectorSlot.createDiv({ cls: `ea-inspector ea-cat-${el.category}` });

    // Hero tile
    const hero = card.createDiv({ cls: 'ea-hero-tile' });
    const heroTop = hero.createDiv({ cls: 'ea-hero-top' });
    heroTop.createSpan({ cls: 'ea-hero-z', text: String(el.z) });
    heroTop.createSpan({ cls: `ea-phase-dot is-${phase}`, attr: { title: getPhaseLabel(phase, t) } });
    hero.createDiv({ cls: 'ea-hero-symbol', text: el.symbol });
    hero.createDiv({ cls: 'ea-hero-name', text: localName });
    if (subName) hero.createDiv({ cls: 'ea-hero-subname', text: subName });
    hero.createDiv({ cls: 'ea-hero-mass', text: `${formatMass(el.mass)} u` });

    // Bohr electron shell diagram
    const bohrWrap = card.createDiv({ cls: 'ea-bohr-wrap' });
    buildBohrSvg(bohrWrap, el);

    // Properties grid + actions column
    const details = card.createDiv({ cls: 'ea-details' });
    const grid = details.createDiv({ cls: 'ea-props-grid' });
    const props = [
      [t.propCategory, getCategoryLabel(el.category, t)],
      [t.propPosition, t.positionValue(el.period, el.group, el.block)],
      [t.propPhase, `${getPhaseLabel(phase, t)} (${formatTemp(this.state.tempK, tempUnit)})`],
      [t.propEneg, el.eneg == null ? t.unknownLabel : String(el.eneg)],
      [t.propMelt, formatTemp(el.meltK, tempUnit, t.unknownLabel)],
      [t.propBoil, formatTemp(el.boilK, tempUnit, t.unknownLabel)],
      [t.propShells, el.shells.join(' · ')],
      [t.propConfig, el.configShort],
      [t.propYear, el.year == null ? t.ancientLabel : String(el.year)],
    ];
    for (const [label, val] of props) {
      const cell = grid.createDiv({ cls: 'ea-prop-cell' });
      cell.createSpan({ cls: 'ea-prop-label', text: label });
      cell.createSpan({ cls: 'ea-prop-val', text: val });
    }

    const actions = details.createDiv({ cls: 'ea-actions' });

    const copyBtn = actions.createEl('button', { type: 'button', cls: 'ea-action-btn is-accent' });
    const cIcon = copyBtn.createSpan({ cls: 'ea-btn-icon' });
    renderIcon(cIcon, 'copy');
    copyBtn.createSpan({ text: t.btnCopyCard });
    copyBtn.addEventListener('click', async () => {
      const md = buildElementMarkdownCard(el, locale, tempUnit, this.state.tempK, t);
      const ok = await this.plugin.copyText(md);
      if (ok) new Notice(t.noticeCopied(`${el.symbol} (${localName})`));
    });

    const insertBtn = actions.createEl('button', { type: 'button', cls: 'ea-action-btn' });
    const iIcon = insertBtn.createSpan({ cls: 'ea-btn-icon' });
    renderIcon(iIcon, 'corner-down-left');
    insertBtn.createSpan({ text: t.btnInsertCard });
    insertBtn.addEventListener('click', async () => {
      const md = buildElementMarkdownCard(el, locale, tempUnit, this.state.tempK, t);
      const inserted = this.plugin.insertIntoLastEditor(md);
      if (inserted) {
        new Notice(t.noticeInserted(`${el.symbol} (${localName})`));
        if (this.onCloseRequest) this.onCloseRequest();
      } else {
        const ok = await this.plugin.copyText(md);
        if (ok) new Notice(t.noticeInsertedFallback(`${el.symbol} (${localName})`));
      }
    });

    const noteBtn = actions.createEl('button', { type: 'button', cls: 'ea-action-btn is-note' });
    const nIcon = noteBtn.createSpan({ cls: 'ea-btn-icon' });
    renderIcon(nIcon, 'file-plus-2');
    noteBtn.createSpan({ text: t.btnOpenNote });
    noteBtn.addEventListener('click', async () => {
      await this.plugin.openOrCreateElementNote(el);
      if (this.onCloseRequest) this.onCloseRequest();
    });
  }

  renderLegend(t) {
    this.legendSlot.empty();
    const bar = this.legendSlot.createDiv({ cls: 'ea-legend' });

    if (this.state.mode === 'category') {
      for (const cat of CATEGORY_KEYS) {
        const active = this.state.filterCategory === cat;
        const chip = bar.createEl('button', {
          type: 'button',
          cls: `ea-legend-chip ea-cat-${cat} ${active ? 'is-active' : ''}`,
        });
        chip.createSpan({ cls: 'ea-legend-dot' });
        chip.createSpan({ text: getCategoryLabel(cat, t) });
        chip.addEventListener('click', () => {
          this.state.filterCategory = active ? '' : cat;
          this.updateDynamicSections();
        });
      }
    } else if (this.state.mode === 'phase') {
      const counts = { solid: 0, liquid: 0, gas: 0, unknown: 0 };
      for (const el of ELEMENTS) counts[getPhaseAtTemp(el, this.state.tempK)] += 1;
      for (const phase of ['solid', 'liquid', 'gas', 'unknown']) {
        const active = this.state.filterPhase === phase;
        const chip = bar.createEl('button', {
          type: 'button',
          cls: `ea-legend-chip ea-phase-${phase} ${active ? 'is-active' : ''}`,
        });
        chip.createSpan({ cls: 'ea-legend-dot' });
        chip.createSpan({ text: `${getPhaseLabel(phase, t)} (${counts[phase]})` });
        chip.addEventListener('click', () => {
          this.state.filterPhase = active ? '' : phase;
          this.updateDynamicSections();
        });
      }
    } else if (this.state.mode === 'electronegativity') {
      const scale = bar.createDiv({ cls: 'ea-eneg-scale' });
      scale.createSpan({ text: t.enegLow });
      scale.createDiv({ cls: 'ea-eneg-gradient' });
      scale.createSpan({ text: t.enegHigh });
      const naChip = bar.createSpan({ cls: 'ea-eneg-na' });
      naChip.createSpan({ cls: 'ea-legend-dot is-na' });
      naChip.createSpan({ text: t.enegNone });
    } else if (this.state.mode === 'block') {
      for (const b of BLOCK_KEYS) {
        const active = this.state.filterBlock === b;
        const chip = bar.createEl('button', {
          type: 'button',
          cls: `ea-legend-chip ea-block-${b} ${active ? 'is-active' : ''}`,
        });
        chip.createSpan({ cls: 'ea-legend-dot' });
        chip.createSpan({ text: t.blockLabel(b) });
        chip.addEventListener('click', () => {
          this.state.filterBlock = active ? '' : b;
          this.updateDynamicSections();
        });
      }
    }
  }

  renderGrid(locale, formulaResult, t) {
    this.gridSlot.empty();
    const scroller = this.gridSlot.createDiv({ cls: 'ea-grid-scroll' });
    const grid = scroller.createDiv({ cls: `ea-grid mode-${this.state.mode}` });

    const hasFormulaHighlight = Boolean(formulaResult && formulaResult.ok);
    const hasStaticHighlight = this.state.staticHighlight.size > 0;
    const hasSearch = Boolean(this.state.search.trim());
    const hasFilter = Boolean(
      this.state.filterCategory ||
      this.state.filterPhase ||
      this.state.filterBlock ||
      hasSearch ||
      hasFormulaHighlight ||
      hasStaticHighlight
    );

    // Group column numbers (1–18)
    for (let g = 1; g <= 18; g += 1) {
      const gh = grid.createDiv({ cls: 'ea-axis-group', text: String(g) });
      gh.style.gridRow = '1';
      gh.style.gridColumn = String(g + 1);
    }
    // Period row numbers (1–7)
    for (let p = 1; p <= 7; p += 1) {
      const ph = grid.createDiv({ cls: 'ea-axis-period', text: String(p) });
      ph.style.gridRow = String(p + 1);
      ph.style.gridColumn = '1';
    }

    // Lanthanide / Actinide gap placeholder markers in main table
    const markers = [
      { row: 7, col: 4, range: '57–71', cat: 'lanthanide', title: t.seriesLanthanides },
      { row: 8, col: 4, range: '89–103', cat: 'actinide', title: t.seriesActinides },
    ];
    for (const mk of markers) {
      const btn = grid.createEl('button', {
        type: 'button',
        cls: `ea-marker ea-cat-${mk.cat} ${this.state.filterCategory === mk.cat ? 'is-active' : ''}`,
        attr: { title: mk.title },
      });
      btn.style.gridRow = String(mk.row);
      btn.style.gridColumn = String(mk.col);
      btn.createSpan({ text: mk.range });
      btn.addEventListener('click', () => {
        if (this.state.mode !== 'category') this.state.mode = 'category';
        this.state.filterCategory = this.state.filterCategory === mk.cat ? '' : mk.cat;
        this.render();
      });
    }

    // Subtle visual spacer label for f-block rows
    const spacer = grid.createDiv({ cls: 'ea-fblock-spacer' });
    spacer.style.gridRow = '9';
    spacer.style.gridColumn = '1 / -1';

    const fLabels = [
      { row: 10, text: '57–71' },
      { row: 11, text: '89–103' },
    ];
    for (const fl of fLabels) {
      const lbl = grid.createDiv({ cls: 'ea-axis-series', text: fl.text });
      lbl.style.gridRow = String(fl.row);
      lbl.style.gridColumn = '2 / span 2';
    }

    for (const el of ELEMENTS) {
      const phase = getPhaseAtTemp(el, this.state.tempK);
      const inFormulaCount = hasFormulaHighlight ? (formulaResult.counts.get(el.symbol) || 0) : 0;

      let matched = true;
      if (this.state.filterCategory && el.category !== this.state.filterCategory) matched = false;
      if (this.state.filterPhase && phase !== this.state.filterPhase) matched = false;
      if (this.state.filterBlock && el.block !== this.state.filterBlock) matched = false;
      if (hasSearch && !matchesSearch(el, this.state.search)) matched = false;
      if (hasFormulaHighlight && !inFormulaCount) matched = false;
      if (hasStaticHighlight && !this.state.staticHighlight.has(el.symbol)) matched = false;

      const isSelected = el.z === this.state.selectedZ;
      const classes = [
        'ea-tile',
        `ea-cat-${el.category}`,
        `ea-phase-${phase}`,
        `ea-block-${el.block}`,
      ];
      if (isSelected) classes.push('is-selected');
      if (hasFilter && !matched) classes.push('is-dimmed');
      if (inFormulaCount > 0 || (hasStaticHighlight && this.state.staticHighlight.has(el.symbol))) {
        classes.push('is-highlighted');
      }
      if (this.state.mode === 'electronegativity' && el.eneg == null) {
        classes.push('is-eneg-na');
      }

      const localName = el.names[locale] || el.names.en;
      const tile = grid.createEl('button', {
        type: 'button',
        cls: classes.join(' '),
        attr: {
          'data-z': String(el.z),
          'data-symbol': el.symbol,
          title: `${el.z} ${el.symbol} — ${localName} (${el.mass} u)`,
        },
      });
      tile.style.gridRow = String(el.gridRow + 1);
      tile.style.gridColumn = String(el.gridCol + 1);

      if (this.state.mode === 'electronegativity' && el.eneg != null) {
        const pct = getElectronegLevel(el.eneg);
        tile.style.setProperty('--ea-eneg-pct', `${pct}%`);
      }

      const top = tile.createDiv({ cls: 'ea-tile-top' });
      top.createSpan({ cls: 'ea-tile-z', text: String(el.z) });
      if (inFormulaCount > 0) {
        top.createSpan({ cls: 'ea-tile-count', text: `×${inFormulaCount}` });
      } else {
        top.createSpan({ cls: `ea-tile-dot is-${phase}` });
      }

      tile.createDiv({ cls: 'ea-tile-sym', text: el.symbol });
      const subText = this.state.mode === 'electronegativity'
        ? (el.eneg == null ? '—' : el.eneg.toFixed(2))
        : localName;
      tile.createDiv({ cls: 'ea-tile-name', text: subText });

      tile.addEventListener('click', () => {
        this.state.selectedZ = el.z;
        this.updateDynamicSections();
      });
    }
  }

  renderPractice(root, locale, t) {
    const quiz = this.state.quiz;
    const panel = root.createDiv({ cls: 'ea-quiz' });

    // Top bar
    const head = panel.createDiv({ cls: 'ea-quiz-head' });
    const headLeft = head.createDiv({ cls: 'ea-quiz-head-left' });
    const titleIcon = headLeft.createSpan({ cls: 'ea-quiz-title-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(titleIcon, 'graduation-cap');
    headLeft.createEl('h2', {
      cls: 'ea-quiz-title',
      text: quiz.phase === 'summary' ? t.quizResultsTitle : t.quizTitle,
    });
    if (quiz.isInProgress() && quiz.roundType === 'retry') {
      headLeft.createSpan({ cls: 'ea-quiz-retry-badge', text: t.quizRetryTag(quiz.retryAttempt) });
    }

    const exitBtn = head.createEl('button', {
      type: 'button',
      cls: 'ea-quiz-exit-btn',
    });
    const exitIcon = exitBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(exitIcon, quiz.isInProgress() ? 'x' : 'arrow-left');
    exitBtn.createSpan({ text: quiz.isInProgress() ? t.quizEndBtn : t.btnBackToTable });
    exitBtn.addEventListener('click', () => this.requestExitPractice());

    // Inline discard confirmation when leaving mid-quiz
    if (quiz.confirmDiscard && quiz.isInProgress()) {
      const warn = panel.createDiv({ cls: 'ea-quiz-discard', attr: { role: 'alert' } });
      warn.createDiv({ cls: 'ea-quiz-discard-text', text: t.quizDiscardMsg });
      const warnBtns = warn.createDiv({ cls: 'ea-quiz-discard-actions' });
      const keepBtn = warnBtns.createEl('button', {
        type: 'button',
        cls: 'ea-quiz-btn',
        text: t.quizContinueBtn,
      });
      keepBtn.addEventListener('click', () => {
        quiz.confirmDiscard = false;
        this.render();
      });
      const dropBtn = warnBtns.createEl('button', {
        type: 'button',
        cls: 'ea-quiz-btn is-danger',
        text: t.quizDiscardConfirmBtn,
      });
      dropBtn.addEventListener('click', () => this.discardAndExitPractice());
    }

    if (quiz.phase === 'setup') {
      this.renderQuizSetup(panel, quiz, t);
    } else if (quiz.phase === 'question' || quiz.phase === 'feedback') {
      this.renderQuizQuestion(panel, quiz, locale, t);
    } else if (quiz.phase === 'summary') {
      this.renderQuizSummary(panel, quiz, locale, t);
    }
  }

  renderQuizSetup(panel, quiz, t) {
    const card = panel.createDiv({ cls: 'ea-quiz-card ea-quiz-setup' });
    card.createEl('p', { cls: 'ea-quiz-lead', text: t.quizSetupLead });

    const scopeLabel = card.createDiv({ cls: 'ea-quiz-section-label', text: t.quizScopeLabel });
    scopeLabel.setAttribute('id', 'ea-quiz-scope-label');

    const scopes = card.createDiv({
      cls: 'ea-quiz-scopes',
      attr: { role: 'radiogroup', 'aria-labelledby': 'ea-quiz-scope-label' },
    });
    const options = [
      { key: 'top20', title: t.quizScopeTop20, desc: t.quizScopeTop20Desc },
      { key: 'all118', title: t.quizScopeAll, desc: t.quizScopeAllDesc },
    ];
    for (const opt of options) {
      const selected = quiz.scope === opt.key;
      const btn = scopes.createEl('button', {
        type: 'button',
        cls: `ea-quiz-scope-btn ${selected ? 'is-selected' : ''}`,
        attr: { role: 'radio', 'aria-checked': String(selected) },
      });
      btn.createSpan({ cls: 'ea-quiz-scope-title', text: opt.title });
      btn.createSpan({ cls: 'ea-quiz-scope-desc', text: opt.desc });
      btn.addEventListener('click', () => {
        quiz.setScope(opt.key);
        this.render();
      });
    }

    const startRow = card.createDiv({ cls: 'ea-quiz-setup-actions' });
    const startBtn = startRow.createEl('button', {
      type: 'button',
      cls: 'ea-quiz-btn is-primary ea-quiz-start-btn',
    });
    const sIcon = startBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(sIcon, 'play');
    startBtn.createSpan({ text: t.quizStartBtn });
    startBtn.addEventListener('click', () => {
      quiz.startInitial();
      this.render();
    });

    card.createEl('p', { cls: 'ea-quiz-note', text: t.quizSessionNote });
  }

  renderQuizQuestion(panel, quiz, locale, t) {
    const q = quiz.getCurrentQuestion();
    if (!q) return;
    const target = ELEMENT_BY_Z.get(q.targetZ);
    if (!target) return;

    const total = quiz.questions.length;
    const current = quiz.index + 1;
    const answered = quiz.phase === 'feedback' && quiz.lastAnswer;
    const targetName = target.names[locale] || target.names.en;

    // Progress row
    const progRow = panel.createDiv({ cls: 'ea-quiz-progress-row' });
    progRow.createSpan({ cls: 'ea-quiz-progress-text', text: t.quizProgress(current, total) });
    const track = progRow.createDiv({ cls: 'ea-quiz-progress-track' });
    const fill = track.createDiv({ cls: 'ea-quiz-progress-fill' });
    const pct = Math.round(((answered ? current : current - 1) / total) * 100);
    fill.style.width = `${pct}%`;

    // Prompt + 4 choices card
    const card = panel.createDiv({ cls: 'ea-quiz-card' });
    card.createDiv({ cls: 'ea-quiz-prompt', text: t.quizPrompt(targetName) });

    const choicesEl = card.createDiv({
      cls: 'ea-quiz-choices',
      attr: { role: 'group', 'aria-label': t.quizChoicesAria },
    });
    q.choiceZs.forEach((choiceZ, idx) => {
      const choiceEl = ELEMENT_BY_Z.get(choiceZ);
      if (!choiceEl) return;
      const classes = ['ea-quiz-choice'];
      let stateIcon = null;
      if (answered) {
        if (choiceZ === q.targetZ) {
          classes.push('is-correct');
          stateIcon = 'check-circle-2';
        } else if (choiceZ === quiz.lastAnswer.chosenZ) {
          classes.push('is-wrong');
          stateIcon = 'x-circle';
        } else {
          classes.push('is-muted');
        }
      }

      const btn = choicesEl.createEl('button', {
        type: 'button',
        cls: classes.join(' '),
        attr: {
          'data-z': String(choiceZ),
          'aria-label': `${idx + 1}. ${choiceEl.symbol}`,
        },
      });
      if (answered) btn.disabled = true;

      btn.createSpan({ cls: 'ea-quiz-key', text: String(idx + 1), attr: { 'aria-hidden': 'true' } });
      btn.createSpan({ cls: 'ea-quiz-choice-sym', text: choiceEl.symbol });
      if (stateIcon) {
        const iconSpan = btn.createSpan({ cls: 'ea-quiz-choice-state', attr: { 'aria-hidden': 'true' } });
        renderIcon(iconSpan, stateIcon);
      }

      btn.addEventListener('click', () => {
        if (quiz.submitAnswer(choiceZ)) {
          this.render();
        }
      });
    });

    if (answered) {
      this.renderQuizFeedback(panel, quiz, target, locale, t);
    } else {
      panel.createDiv({ cls: 'ea-quiz-key-hint', text: t.quizKeyHint });
    }
  }

  renderQuizFeedback(panel, quiz, target, locale, t) {
    const ans = quiz.lastAnswer;
    const chosen = ELEMENT_BY_Z.get(ans.chosenZ);
    const targetName = target.names[locale] || target.names.en;
    const chosenName = chosen ? (chosen.names[locale] || chosen.names.en) : '';

    const box = panel.createDiv({
      cls: `ea-quiz-feedback ${ans.correct ? 'is-correct' : 'is-wrong'}`,
      attr: { role: 'status' },
    });

    const verdict = box.createDiv({ cls: 'ea-quiz-verdict' });
    const vIcon = verdict.createSpan({ cls: 'ea-quiz-verdict-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(vIcon, ans.correct ? 'check-circle-2' : 'x-circle');
    verdict.createSpan({
      cls: 'ea-quiz-verdict-label',
      text: ans.correct ? t.quizCorrect : t.quizIncorrect,
    });

    const explainText = ans.correct
      ? t.quizExplainCorrect(target.symbol, targetName, target.z)
      : t.quizExplainWrong(
        chosen ? chosen.symbol : '?',
        chosenName,
        chosen ? chosen.z : '?',
        targetName,
        target.symbol,
        target.z,
      );
    box.createEl('p', { cls: 'ea-quiz-explain', text: explainText });

    // Side-by-side Bohr shell diagram comparison (2 cards when wrong, 1 card when right)
    const compare = box.createDiv({
      cls: `ea-quiz-compare ${ans.correct ? 'is-single' : 'is-pair'}`,
    });
    const renderCompareCard = (el, roleLabel, roleCls) => {
      if (!el) return;
      const localName = el.names[locale] || el.names.en;
      const subName = locale === 'en' ? '' : el.names.en;
      const cCard = compare.createDiv({ cls: `ea-quiz-el-card ea-cat-${el.category} ${roleCls}` });
      const top = cCard.createDiv({ cls: 'ea-quiz-el-top' });
      top.createSpan({ cls: `ea-quiz-role-pill ${roleCls}`, text: roleLabel });
      top.createSpan({ cls: 'ea-quiz-el-z', text: t.quizAtomicNumShort(el.z) });

      const body = cCard.createDiv({ cls: 'ea-quiz-el-body' });
      const bohr = body.createDiv({ cls: 'ea-quiz-bohr' });
      buildBohrSvg(bohr, el);

      const meta = body.createDiv({ cls: 'ea-quiz-el-meta' });
      meta.createDiv({ cls: 'ea-quiz-el-sym', text: el.symbol });
      meta.createDiv({ cls: 'ea-quiz-el-name', text: localName });
      if (subName) meta.createDiv({ cls: 'ea-quiz-el-subname', text: subName });
      meta.createDiv({ cls: 'ea-quiz-el-shells', text: `${t.propShells}: ${el.shells.join(' · ')}` });
      meta.createDiv({ cls: 'ea-quiz-el-config', text: el.configShort });
    };

    if (ans.correct) {
      renderCompareCard(target, t.quizCardCorrect, 'is-correct');
    } else {
      renderCompareCard(chosen, t.quizCardYourChoice, 'is-wrong');
      renderCompareCard(target, t.quizCardCorrect, 'is-correct');
    }

    const nextRow = box.createDiv({ cls: 'ea-quiz-next-row' });
    const isLast = quiz.index + 1 >= quiz.questions.length;
    const nextBtn = nextRow.createEl('button', {
      type: 'button',
      cls: 'ea-quiz-btn is-primary ea-quiz-next-btn',
    });
    nextBtn.createSpan({ text: isLast ? t.quizSeeResultsBtn : t.quizNextBtn });
    const nIcon = nextBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(nIcon, 'arrow-right');
    nextBtn.addEventListener('click', () => {
      if (quiz.nextQuestion()) this.render();
    });
    window.setTimeout(() => {
      if (nextBtn.isConnected) nextBtn.focus();
    }, 0);
  }

  renderQuizSummary(panel, quiz, locale, t) {
    const initial = quiz.initialResult;
    if (!initial) return;
    const latestRetry = quiz.getLatestRetryResult();

    // Score cards — initial score strictly separated from retry score(s)
    const scores = panel.createDiv({ cls: 'ea-quiz-scores' });
    const initCard = scores.createDiv({ cls: 'ea-quiz-score-card is-initial' });
    initCard.createSpan({ cls: 'ea-quiz-score-label', text: t.quizInitialScoreLabel });
    initCard.createSpan({
      cls: 'ea-quiz-score-value',
      text: t.quizScoreRatio(initial.correct, initial.total),
    });

    for (const r of quiz.retryResults) {
      const rCard = scores.createDiv({ cls: 'ea-quiz-score-card is-retry' });
      rCard.createSpan({ cls: 'ea-quiz-score-label', text: t.quizRetryScoreLabel(r.attempt) });
      rCard.createSpan({
        cls: 'ea-quiz-score-value',
        text: t.quizScoreRatio(r.correct, r.total),
      });
    }

    // Status message & actions
    if (initial.missedZs.length === 0) {
      const perfect = panel.createDiv({ cls: 'ea-quiz-banner is-success' });
      const icon = perfect.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
      renderIcon(icon, 'check-circle-2');
      perfect.createSpan({ text: t.quizPerfectMsg });
    } else if (latestRetry && quiz.pendingMissedZs.length === 0) {
      const cleared = panel.createDiv({ cls: 'ea-quiz-banner is-success' });
      const icon = cleared.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
      renderIcon(icon, 'check-circle-2');
      cleared.createSpan({ text: t.quizRetryClearedMsg });
    }

    const actionBar = panel.createDiv({ cls: 'ea-quiz-summary-actions' });
    if (quiz.canRetry()) {
      const retryBtn = actionBar.createEl('button', {
        type: 'button',
        cls: 'ea-quiz-btn is-primary ea-quiz-retry-btn',
      });
      const rIcon = retryBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
      renderIcon(rIcon, 'rotate-ccw');
      retryBtn.createSpan({ text: t.quizRetryMissedBtn(quiz.pendingMissedZs.length) });
      retryBtn.addEventListener('click', () => {
        if (quiz.startRetry()) this.render();
      });
    }

    const newBtn = actionBar.createEl('button', {
      type: 'button',
      cls: `ea-quiz-btn ${quiz.canRetry() ? '' : 'is-primary'}`,
    });
    const nIcon = newBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(nIcon, 'play');
    newBtn.createSpan({ text: t.quizNewQuizBtn });
    newBtn.addEventListener('click', () => this.openPractice(true));

    const backBtn = actionBar.createEl('button', {
      type: 'button',
      cls: 'ea-quiz-btn',
      text: t.btnBackToTable,
    });
    backBtn.addEventListener('click', () => this.requestExitPractice());

    // Review list: missed elements (if any) or all elements from this quiz
    const hasInitialMistakes = initial.missedZs.length > 0;
    const reviewItems = hasInitialMistakes
      ? initial.answers.filter(a => !a.correct)
      : initial.answers;
    const stillMissedSet = new Set(quiz.pendingMissedZs);

    const listCard = panel.createDiv({ cls: 'ea-quiz-card ea-quiz-review-card' });
    listCard.createDiv({
      cls: 'ea-quiz-section-label',
      text: hasInitialMistakes ? t.quizMissedHeading : t.quizReviewedHeading,
    });

    const list = listCard.createDiv({ cls: 'ea-quiz-review-list' });
    for (const item of reviewItems) {
      const el = ELEMENT_BY_Z.get(item.targetZ);
      if (!el) continue;
      const chosenEl = ELEMENT_BY_Z.get(item.chosenZ);
      const localName = el.names[locale] || el.names.en;
      const subName = locale === 'en' ? '' : el.names.en;

      const row = list.createDiv({ cls: `ea-quiz-review-row ea-cat-${el.category}` });
      const badge = row.createDiv({ cls: 'ea-quiz-review-badge' });
      badge.createSpan({ cls: 'ea-quiz-review-z', text: String(el.z) });
      badge.createSpan({ cls: 'ea-quiz-review-sym', text: el.symbol });

      const info = row.createDiv({ cls: 'ea-quiz-review-info' });
      const nameRow = info.createDiv({ cls: 'ea-quiz-review-name-row' });
      nameRow.createSpan({ cls: 'ea-quiz-review-name', text: localName });
      if (subName) nameRow.createSpan({ cls: 'ea-quiz-review-subname', text: subName });

      const metaRow = info.createDiv({ cls: 'ea-quiz-review-meta' });
      if (hasInitialMistakes && chosenEl) {
        metaRow.createSpan({ cls: 'ea-quiz-review-chosen', text: t.quizYouAnswered(chosenEl.symbol) });
        if (quiz.retryResults.length > 0) {
          const cleared = !stillMissedSet.has(el.z);
          metaRow.createSpan({
            cls: `ea-quiz-review-status ${cleared ? 'is-cleared' : 'is-pending'}`,
            text: cleared ? t.quizStatusCleared : t.quizStatusNeedsReview,
          });
        }
      } else {
        metaRow.createSpan({ cls: 'ea-quiz-review-chosen', text: el.configShort });
      }

      const btns = row.createDiv({ cls: 'ea-quiz-review-actions' });
      const detailBtn = btns.createEl('button', {
        type: 'button',
        cls: 'ea-action-btn is-accent',
      });
      const dIcon = detailBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
      renderIcon(dIcon, 'search');
      detailBtn.createSpan({ text: t.quizViewDetailsBtn });
      detailBtn.addEventListener('click', () => this.inspectElementFromQuiz(el.z));

      const noteBtn = btns.createEl('button', {
        type: 'button',
        cls: 'ea-action-btn is-note',
      });
      const ntIcon = noteBtn.createSpan({ cls: 'ea-btn-icon', attr: { 'aria-hidden': 'true' } });
      renderIcon(ntIcon, 'file-plus-2');
      noteBtn.createSpan({ text: t.btnOpenNote });
      noteBtn.addEventListener('click', async () => {
        await this.plugin.openOrCreateElementNote(el);
        if (this.onCloseRequest) this.onCloseRequest();
      });
    }
  }
}

class ElementAtlasView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.board = null;
    this.pendingOptions = {};
  }

  getViewType() {
    return VIEW_TYPE_ELEMENT_ATLAS;
  }

  getDisplayText() {
    const { t } = this.plugin.getLocaleBundle();
    return t.pluginTitle;
  }

  getIcon() {
    return 'atom';
  }

  applyOptions(options = {}) {
    this.pendingOptions = Object.assign({}, options);
    if (this.board) {
      if (options.selectedZ) this.board.state.selectedZ = options.selectedZ;
      if (options.formula !== undefined) this.board.state.formula = options.formula;
      if (options.search !== undefined) this.board.state.search = options.search;
      if (options.mode) this.board.state.mode = options.mode;
      if (options.tempK != null) this.board.state.tempK = options.tempK;
      if (options.focusFormula) this.board.state.focusFormula = true;
      if (options.startPractice) {
        this.board.openPractice(true);
        return;
      }
      if (options.focusFormula || options.selectedZ || options.formula !== undefined) {
        this.board.state.practiceOpen = false;
      }
      this.board.render();
    }
  }

  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass('ea-view-content');
    this.board = new PeriodicTableBoard(this.contentEl, this.plugin, this.pendingOptions);
    this.board.render();
  }

  async onClose() {
    if (this.board) this.board.destroy();
    this.board = null;
    this.contentEl.empty();
  }
}

class ElementAtlasModal extends Modal {
  constructor(app, plugin, options = {}) {
    super(app);
    this.plugin = plugin;
    this.options = options;
    this.board = null;
  }

  onOpen() {
    this.modalEl.addClass('ea-modal');
    const { t } = this.plugin.getLocaleBundle();
    this.setTitle(t.pluginTitle);
    this.board = new PeriodicTableBoard(this.contentEl, this.plugin, {
      ...this.options,
      onCloseRequest: () => this.close(),
    });
    this.board.render();
  }

  onClose() {
    if (this.board) this.board.destroy();
    this.board = null;
    this.contentEl.empty();
  }
}

class ElementAtlasSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const { t } = this.plugin.getLocaleBundle();
    containerEl.empty();

    new Setting(containerEl).setName(t.settingsDisplayHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsLanguageName)
      .setDesc(t.settingsLanguageDesc)
      .addDropdown(dd => dd
        .addOption('auto', t.settingsLanguageAuto)
        .addOption('en', t.settingsLanguageEn)
        .addOption('zh', t.settingsLanguageZh)
        .addOption('de', t.settingsLanguageDe)
        .addOption('ru', t.settingsLanguageRu)
        .addOption('ja', t.settingsLanguageJa)
        .setValue(this.plugin.settings.language)
        .onChange(async value => {
          this.plugin.settings.language = value;
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
          this.display();
        }));

    new Setting(containerEl)
      .setName(t.settingsTempUnitName)
      .setDesc(t.settingsTempUnitDesc)
      .addDropdown(dd => dd
        .addOption('C', t.settingsTempC)
        .addOption('K', t.settingsTempK)
        .addOption('F', t.settingsTempF)
        .setValue(this.plugin.settings.tempUnit)
        .onChange(async value => {
          this.plugin.settings.tempUnit = TEMP_UNITS.includes(value) ? value : 'C';
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
        }));

    new Setting(containerEl)
      .setName(t.settingsDefaultModeName)
      .setDesc(t.settingsDefaultModeDesc)
      .addDropdown(dd => dd
        .addOption('category', t.modeCategory)
        .addOption('phase', t.modePhase)
        .addOption('electronegativity', t.modeElectroneg)
        .addOption('block', t.modeBlock)
        .setValue(this.plugin.settings.defaultMode)
        .onChange(async value => {
          this.plugin.settings.defaultMode = COLOR_MODES.includes(value) ? value : 'category';
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsNotesFolderName)
      .setDesc(t.settingsNotesFolderDesc)
      .addText(text => text
        .setPlaceholder(DEFAULT_SETTINGS.notesFolder)
        .setValue(this.plugin.settings.notesFolder)
        .onChange(async value => {
          this.plugin.settings.notesFolder = value.trim() || DEFAULT_SETTINGS.notesFolder;
          await this.plugin.saveSettings();
        }));

    const fundingUrl = this.plugin.getPrimaryFundingUrl();
    if (fundingUrl) {
      new Setting(containerEl).setName(t.settingsSupportHeading).setHeading();
      new Setting(containerEl)
        .setName(t.settingsSupportName)
        .setDesc(t.settingsSupportDesc)
        .addButton(btn => btn
          .setButtonText(t.settingsSupportBtn)
          .onClick(() => {
            window.open(fundingUrl, '_blank', 'noopener,noreferrer');
          }));
    }
  }
}

class ElementAtlasPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    const { t } = this.getLocaleBundle();
    this.lastMarkdownEditor = null;

    this.registerView(VIEW_TYPE_ELEMENT_ATLAS, leaf => new ElementAtlasView(leaf, this));

    this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view && view.editor) {
        this.lastMarkdownEditor = view.editor;
      }
    }));

    this.addRibbonIcon('atom', t.ribbonTitle, () => {
      this.captureActiveEditor();
      this.activateView();
    });

    this.addCommand({
      id: 'open-atlas',
      name: t.cmdOpenTab,
      callback: () => {
        this.captureActiveEditor();
        this.activateView();
      },
    });

    this.addCommand({
      id: 'open-modal',
      name: t.cmdOpenModal,
      callback: () => {
        this.captureActiveEditor();
        this.openModal();
      },
    });

    this.addCommand({
      id: 'molar-mass',
      name: t.cmdMolarMass,
      callback: () => {
        this.captureActiveEditor();
        this.activateView({ focusFormula: true });
      },
    });

    this.addCommand({
      id: 'practice-quiz',
      name: t.cmdPractice,
      callback: () => {
        this.captureActiveEditor();
        this.activateView({ startPractice: true });
      },
    });

    this.addCommand({
      id: 'lookup-selection',
      name: t.cmdLookupSelection,
      editorCallback: editor => {
        this.lastMarkdownEditor = editor;
        const selected = String(editor.getSelection() || '').trim();
        const query = selected || this.getWordAtCursor(editor);
        const bundle = this.getLocaleBundle();
        if (!query) {
          this.openModal();
          return;
        }
        const el = findDirectElement(query);
        if (el) {
          this.openModal({ selectedZ: el.z });
          return;
        }
        const parsed = parseChemicalFormula(query, bundle.t);
        if (parsed.ok) {
          this.openModal({
            formula: query,
            selectedZ: parsed.parts[0].element.z,
          });
          return;
        }
        new Notice(bundle.t.noticeLookupMiss(query));
      },
    });

    this.registerMarkdownCodeBlockProcessor('element-atlas', (source, el) => {
      const cfg = parseEmbedConfig(source);
      const selectedZ = cfg.selected || (cfg.highlight.length ? ELEMENT_BY_SYMBOL.get(cfg.highlight[0]).z : 6);
      const board = new PeriodicTableBoard(el, this, {
        compact: true,
        selectedZ,
        mode: cfg.mode || this.settings.defaultMode,
        tempK: cfg.temp,
        formula: cfg.formula,
        highlight: cfg.highlight,
      });
      board.render();
    });

    this.addSettingTab(new ElementAtlasSettingTab(this.app, this));
  }

  captureActiveEditor() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view && view.editor) {
      this.lastMarkdownEditor = view.editor;
    }
  }

  getWordAtCursor(editor) {
    const cursor = editor.getCursor();
    const line = String(editor.getLine(cursor.line) || '');
    let start = cursor.ch;
    let end = cursor.ch;
    const isTokenChar = ch => /[A-Za-z0-9()[\]·.•\u4e00-\u9fff\u3040-\u30ff\u0400-\u04ffäöüÄÖÜß]/.test(ch);
    while (start > 0 && isTokenChar(line[start - 1])) start -= 1;
    while (end < line.length && isTokenChar(line[end])) end += 1;
    return line.slice(start, end).trim();
  }

  insertIntoLastEditor(markdownText) {
    const active = this.app.workspace.getActiveViewOfType(MarkdownView);
    const editor = (active && active.editor) ? active.editor : this.lastMarkdownEditor;
    if (!editor || typeof editor.replaceSelection !== 'function') return false;
    editor.replaceSelection(markdownText);
    return true;
  }

  async activateView(options = {}) {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_ELEMENT_ATLAS);
    let leaf = existing.length ? existing[0] : workspace.getLeaf('tab');
    await leaf.setViewState({ type: VIEW_TYPE_ELEMENT_ATLAS, active: true });
    if (leaf.view instanceof ElementAtlasView) {
      leaf.view.applyOptions(options);
    }
    workspace.revealLeaf(leaf);
  }

  openModal(options = {}) {
    new ElementAtlasModal(this.app, this, options).open();
  }

  refreshOpenViews() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_ELEMENT_ATLAS);
    for (const leaf of leaves) {
      if (leaf.view instanceof ElementAtlasView && leaf.view.board) {
        leaf.view.board.render();
      }
    }
  }

  getLocaleBundle() {
    const locale = resolveLocale(this.settings && this.settings.language);
    return { locale, t: MESSAGES[locale] || MESSAGES.en };
  }

  getPrimaryFundingUrl() {
    const raw = this.manifest && this.manifest.fundingUrl;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (raw && typeof raw === 'object') {
      const first = Object.values(raw).find(v => typeof v === 'string' && v.trim());
      if (first) return first.trim();
    }
    return '';
  }

  async loadSettings() {
    const loaded = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded || {});
    if (!TEMP_UNITS.includes(this.settings.tempUnit)) this.settings.tempUnit = DEFAULT_SETTINGS.tempUnit;
    if (!COLOR_MODES.includes(this.settings.defaultMode)) this.settings.defaultMode = DEFAULT_SETTINGS.defaultMode;
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  async copyText(text) {
    const { t } = this.getLocaleBundle();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through
    }
    new Notice(t.noticeClipboardFail);
    return false;
  }

  async ensureParentFolders(filePath) {
    const { vault } = this.app;
    const segments = normalizePath(filePath).split('/').slice(0, -1);
    let current = '';
    for (const seg of segments) {
      current = current ? `${current}/${seg}` : seg;
      const exists = vault.getFolderByPath
        ? vault.getFolderByPath(current)
        : vault.getAbstractFileByPath(current);
      if (exists) continue;
      try {
        await vault.createFolder(current);
      } catch (error) {
        const recheck = vault.getFolderByPath
          ? vault.getFolderByPath(current)
          : vault.getAbstractFileByPath(current);
        if (!recheck) throw error;
      }
    }
  }

  async openOrCreateElementNote(el) {
    const { locale, t } = this.getLocaleBundle();
    const filePath = getElementNotePath(this.settings.notesFolder, el);
    const existing = this.app.vault.getFileByPath
      ? this.app.vault.getFileByPath(filePath)
      : this.app.vault.getAbstractFileByPath(filePath);
    let file = existing instanceof TFile ? existing : null;
    if (!file) {
      await this.ensureParentFolders(filePath);
      const content = buildElementNoteContent(el, locale, this.settings.tempUnit, t);
      file = await this.app.vault.create(filePath, content);
      new Notice(t.noticeNoteCreated(filePath));
    }
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.openFile(file);
    return filePath;
  }
}

ElementAtlasPlugin._internal = {
  VIEW_TYPE_ELEMENT_ATLAS,
  DEFAULT_SETTINGS,
  MESSAGES,
  SUPPORTED_LOCALES,
  COLOR_MODES,
  QUIZ_SCOPES,
  QUIZ_DEFAULT_COUNT,
  QUIZ_CHOICE_COUNT,
  CATEGORY_KEYS,
  ELEMENTS,
  ELEMENT_BY_SYMBOL,
  ELEMENT_BY_Z,
  shuffleArray,
  getQuizPool,
  buildQuizChoices,
  QuizSession,
  computeElectronData,
  getPhaseAtTemp,
  formatTemp,
  parseChemicalFormula,
  matchesSearch,
  findDirectElement,
  parseEmbedConfig,
  buildElementMarkdownCard,
  buildElementNoteContent,
  getElementNotePath,
  resolveLocale,
  PeriodicTableBoard,
};

module.exports = ElementAtlasPlugin;
