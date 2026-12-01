export interface PixelArtLevel {
  level: number;
  titleEn: string;
  titleAr: string;
  tier: 'starter' | 'classic' | 'master';
  size: number;
  palette: string[]; // index 0 is always transparent/background
  target: number[][];
}

function parsePattern(rows: string[], legend: Record<string, number>): number[][] {
  return rows.map((row) =>
    row.split('').map((ch) => (ch in legend ? legend[ch] : 0))
  );
}

export const PIXEL_ART_LEVELS: PixelArtLevel[] = [
  {
    level: 1,
    titleEn: 'Neon Heart',
    titleAr: 'قلب النيون',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#f43f5e', '#fb7185'],
    target: parsePattern(
      [
        '.RR.RR',
        'RLRRLR',
        'RRRRRR',
        '.RRRR.',
        '..RR..',
        '......',
      ],
      { '.': 0, R: 1, L: 2 }
    ),
  },
  {
    level: 2,
    titleEn: 'Desert Star',
    titleAr: 'نجمة الصحراء',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#f59e0b', '#fde047'],
    target: parsePattern(
      [
        '..YY..',
        '..AA..',
        'YYAAYY',
        '.AAAA.',
        '.A..A.',
        'Y....Y',
      ],
      { '.': 0, A: 1, Y: 2 }
    ),
  },
  {
    level: 3,
    titleEn: 'Oasis Droplet',
    titleAr: 'قطرة الواحة',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#06b6d4', '#67e8f9'],
    target: parsePattern(
      [
        '..CC..',
        '.CLCC.',
        'CLCCCC',
        'CCCCCC',
        '.CCCC.',
        '..CC..',
      ],
      { '.': 0, C: 1, L: 2 }
    ),
  },
  {
    level: 4,
    titleEn: 'Crescent Moon',
    titleAr: 'هلال الواحة',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#fbbf24', '#fef08a'],
    target: parsePattern(
      [
        '..GGG.',
        '.GG...',
        'GG....',
        'GG..Y.',
        '.GG...',
        '..GGG.',
      ],
      { '.': 0, G: 1, Y: 2 }
    ),
  },
  {
    level: 5,
    titleEn: 'Emerald Gem',
    titleAr: 'جوهرة الزمرد',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#10b981', '#6ee7b7'],
    target: parsePattern(
      [
        '.EEEE.',
        'ELLLEE',
        'EEEEEE',
        '.EEEE.',
        '..EE..',
        '......',
      ],
      { '.': 0, E: 1, L: 2 }
    ),
  },
  {
    level: 6,
    titleEn: 'Palm Oasis',
    titleAr: 'نخلة الواحة',
    tier: 'starter',
    size: 6,
    palette: ['transparent', '#10b981', '#d97706', '#fbbf24'],
    target: parsePattern(
      [
        'GGGGGG',
        '.G..G.',
        '..BB..',
        '..BB..',
        '.BBBB.',
        'SSSSSS',
      ],
      { '.': 0, G: 1, B: 2, S: 3 }
    ),
  },
  {
    level: 7,
    titleEn: 'Arcade Bolt',
    titleAr: 'صاعقة الأركيد',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#06b6d4', '#facc15'],
    target: parsePattern(
      [
        '....CC..',
        '...CC...',
        '..CCY...',
        '.YYYYYY.',
        '..YYYY..',
        '...CY...',
        '..CC....',
        '.CC.....',
      ],
      { '.': 0, C: 1, Y: 2 }
    ),
  },
  {
    level: 8,
    titleEn: 'Space Invader',
    titleAr: 'غزاة الفضاء',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#8b5cf6', '#22d3ee'],
    target: parsePattern(
      [
        '..V..V..',
        '...VV...',
        '..VVVV..',
        '.VCVVCV.',
        'VVVVVVVV',
        'V.VVVV.V',
        'V.V..V.V',
        '...VV...',
      ],
      { '.': 0, V: 1, C: 2 }
    ),
  },
  {
    level: 9,
    titleEn: 'Golden Crown',
    titleAr: 'التاج الذهبي',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#f59e0b', '#ef4444', '#06b6d4'],
    target: parsePattern(
      [
        '........',
        'G..GG..G',
        'G.GGGG.G',
        'GGGGGGGG',
        'GGRGGCGG',
        'GGGGGGGG',
        '.GGGGGG.',
        '........',
      ],
      { '.': 0, G: 1, R: 2, C: 3 }
    ),
  },
  {
    level: 10,
    titleEn: 'Cyber Potion',
    titleAr: 'جرعة الطاقة',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#94a3b8', '#06b6d4', '#a855f7'],
    target: parsePattern(
      [
        '...SS...',
        '...SS...',
        '..SSSS..',
        '..CCCC..',
        '.CCPPCC.',
        '.CPPPPC.',
        '.PPPPPP.',
        '..PPPP..',
      ],
      { '.': 0, S: 1, C: 2, P: 3 }
    ),
  },
  {
    level: 11,
    titleEn: 'Neon Lantern',
    titleAr: 'فانوس النيون',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#f59e0b', '#fef08a', '#10b981'],
    target: parsePattern(
      [
        '...AA...',
        '..AAAA..',
        '.AYYYYA.',
        '.AYGGYA.',
        '.AYGGYA.',
        '.AYYYYA.',
        '..AAAA..',
        '...AA...',
      ],
      { '.': 0, A: 1, Y: 2, G: 3 }
    ),
  },
  {
    level: 12,
    titleEn: 'Pixel Rocket',
    titleAr: 'صاروخ البكسل',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#e2e8f0', '#ef4444', '#38bdf8', '#f97316'],
    target: parsePattern(
      [
        '...RR...',
        '..RWW...',
        '..WBWR..',
        '.WWWWWW.',
        '.RWWWWR.',
        'RRWWWWWR',
        '..O..O..',
        '.O....O.',
      ],
      { '.': 0, W: 1, R: 2, B: 3, O: 4 }
    ),
  },
  {
    level: 13,
    titleEn: 'Arcade Sword',
    titleAr: 'سيف الأبطال',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#38bdf8', '#e2e8f0', '#f59e0b'],
    target: parsePattern(
      [
        '......CC',
        '.....CWC',
        '....CWC.',
        '...CWC..',
        '.G.WC...',
        '..GG....',
        '.G..G...',
        'G.......',
      ],
      { '.': 0, C: 1, W: 2, G: 3 }
    ),
  },
  {
    level: 14,
    titleEn: 'Cyber Visor',
    titleAr: 'نظارة السايبر',
    tier: 'classic',
    size: 8,
    palette: ['transparent', '#1e293b', '#22d3ee', '#f43f5e'],
    target: parsePattern(
      [
        '........',
        '.DDDDDD.',
        'DCCCCCC.',
        'DCCRRCCD',
        'DDDDDDDD',
        '.DD..DD.',
        '........',
        '........',
      ],
      { '.': 0, D: 1, C: 2, R: 3 }
    ),
  },
  {
    level: 15,
    titleEn: 'Oasis Shield',
    titleAr: 'درع الواحة',
    tier: 'master',
    size: 10,
    palette: ['transparent', '#f59e0b', '#10b981', '#0f172a'],
    target: parsePattern(
      [
        '.GGGGGGGG.',
        'GGGGGGGGGG',
        'GGEEEEEEGG',
        'GGEDDDDEGG',
        'GGEDGGDEGG',
        'GGEDDDDEGG',
        '.GEEEEEEGG',
        '..GGGGGG..',
        '...GGGG...',
        '....GG....',
      ],
      { '.': 0, G: 1, E: 2, D: 3 }
    ),
  },
  {
    level: 16,
    titleEn: 'Desert Castle',
    titleAr: 'قلعة الصحراء',
    tier: 'master',
    size: 10,
    palette: ['transparent', '#d97706', '#fbbf24', '#06b6d4'],
    target: parsePattern(
      [
        'AA..AA..AA',
        'AA..AA..AA',
        'YYYYYYYYYY',
        'YYCCYYCCYY',
        'YYYYYYYYYY',
        'YYAAAAAEYY'.replace('E', 'Y'),
        'YYA.CC.AYY',
        'YYA.CC.AYY',
        'YYYYYYYYYY',
        'AAAAAAAAAA',
      ],
      { '.': 0, A: 1, Y: 2, C: 3 }
    ),
  },
  {
    level: 17,
    titleEn: 'Neon Trophy',
    titleAr: 'كأس البطولة',
    tier: 'master',
    size: 10,
    palette: ['transparent', '#f59e0b', '#fef08a', '#06b6d4'],
    target: parsePattern(
      [
        '.GGGGGGGG.',
        'GGYYYYYYGG',
        'G.GYYYYG.G',
        'G.GGCCGG.G',
        '.GGGGGGGG.',
        '..GGGGGG..',
        '....GG....',
        '....GG....',
        '..GGGGGG..',
        '.GGGGGGGG.',
      ],
      { '.': 0, G: 1, Y: 2, C: 3 }
    ),
  },
  {
    level: 18,
    titleEn: 'Cosmic Portal',
    titleAr: 'البوابة الكونية',
    tier: 'master',
    size: 10,
    palette: ['transparent', '#8b5cf6', '#06b6d4', '#f472b6'],
    target: parsePattern(
      [
        '..VVVVVV..',
        '.VVCCCCVV.',
        'VVCPPPPCVV',
        'VCP....PCV',
        'VCP.CC.PCV',
        'VCP.CC.PCV',
        'VCP....PCV',
        'VVCPPPPCVV',
        '.VVCCCCVV.',
        '..VVVVVV..',
      ],
      { '.': 0, V: 1, C: 2, P: 3 }
    ),
  },
  {
    level: 19,
    titleEn: 'Atlas Falcon',
    titleAr: 'صقر الأطلس',
    tier: 'master',
    size: 12,
    palette: ['transparent', '#f59e0b', '#78350f', '#fef08a', '#06b6d4'],
    target: parsePattern(
      [
        '....BBBB....',
        '...BGGGG....',
        '..BGYYYYB...',
        '.BGYYCCYYB..',
        'BBGGGGGGGGBB',
        'BGGGGGGGGGGB',
        '.BGGGGGGGGB.',
        '..BGGGGGB...',
        '...BGGGB....',
        '...G...G....',
        '..YY...YY...',
        '............',
      ],
      { '.': 0, G: 1, B: 2, Y: 3, C: 4 }
    ),
  },
  {
    level: 20,
    titleEn: 'Sovereign Dragon',
    titleAr: 'تنين النيون الملكي',
    tier: 'classic',
    size: 12,
    palette: ['transparent', '#10b981', '#f59e0b', '#f43f5e', '#22d3ee'],
    target: parsePattern(
      [
        '..GG....GG..',
        '.GGGG..GGGG.',
        'GGGGGGGGGGGG',
        'GGRGCCCCGRGG',
        'GGGGGGGGGGGG',
        '.GGAAAAAAAG.',
        '.GGAARRAAGG.',
        '..GGGGGGGG..',
        '..G.GGGG.G..',
        '.GG.G..G.GG.',
        'AA........AA',
        '............',
      ],
      { '.': 0, G: 1, A: 2, R: 3, C: 4 }
    ),
  },
];

const EXTRA_PIXEL_SPECS: Array<{
  titleEn: string;
  titleAr: string;
  size: number;
  palette: [string, string, string, string];
  seed: number;
}> = [
  { titleEn: 'Desert Compass', titleAr: 'بوصلة الصحراء', size: 8, palette: ['transparent', '#06b6d4', '#f59e0b', '#f8fafc'], seed: 21 },
  { titleEn: 'Crystal Chalice', titleAr: 'كأس الكريستال', size: 8, palette: ['transparent', '#38bdf8', '#a855f7', '#fef08a'], seed: 22 },
  { titleEn: 'Falcon Wing', titleAr: 'جناح الصقر', size: 8, palette: ['transparent', '#f59e0b', '#ef4444', '#fde047'], seed: 23 },
  { titleEn: 'Sapphire Key', titleAr: 'مفتاح الياقوت', size: 8, palette: ['transparent', '#3b82f6', '#22d3ee', '#e2e8f0'], seed: 24 },
  { titleEn: 'Oasis Gate', titleAr: 'بوابة الواحة', size: 8, palette: ['transparent', '#10b981', '#f59e0b', '#67e8f9'], seed: 25 },
  { titleEn: 'Obsidian Scarab', titleAr: 'جعران السج', size: 10, palette: ['transparent', '#6366f1', '#22d3ee', '#fbbf24'], seed: 26 },
  { titleEn: 'Royal Diadem', titleAr: 'إكليل الملكية', size: 10, palette: ['transparent', '#f59e0b', '#f43f5e', '#fde047'], seed: 27 },
  { titleEn: 'Cyber Citadel', titleAr: 'قلعة النيون', size: 10, palette: ['transparent', '#06b6d4', '#8b5cf6', '#e2e8f0'], seed: 28 },
  { titleEn: 'Sunburst Medallion', titleAr: 'وسام الشمس', size: 10, palette: ['transparent', '#f97316', '#facc15', '#fef08a'], seed: 29 },
  { titleEn: 'Mirage Emblem', titleAr: 'شعار السراب', size: 10, palette: ['transparent', '#14b8a6', '#22d3ee', '#f472b6'], seed: 30 },
  { titleEn: 'Phoenix Crest', titleAr: 'شعار العنقاء', size: 10, palette: ['transparent', '#ef4444', '#f59e0b', '#fde047'], seed: 31 },
  { titleEn: 'Starlight Astrolabe', titleAr: 'أسطرلاب النجوم', size: 10, palette: ['transparent', '#eab308', '#38bdf8', '#f8fafc'], seed: 32 },
  { titleEn: 'Emerald Sanctuary', titleAr: 'محراب الزمرد', size: 10, palette: ['transparent', '#10b981', '#34d399', '#fbbf24'], seed: 33 },
  { titleEn: 'Nebula Mask', titleAr: 'قناع السديم', size: 10, palette: ['transparent', '#8b5cf6', '#f43f5e', '#22d3ee'], seed: 34 },
  { titleEn: 'Golden Hourglass', titleAr: 'الساعة الرملية', size: 10, palette: ['transparent', '#d97706', '#fef08a', '#38bdf8'], seed: 35 },
  { titleEn: 'Atlas Guardian', titleAr: 'حارس الأطلس', size: 10, palette: ['transparent', '#0ea5e9', '#10b981', '#facc15'], seed: 36 },
  { titleEn: 'Prism Lantern', titleAr: 'فانوس المنشور', size: 10, palette: ['transparent', '#ec4899', '#a855f7', '#67e8f9'], seed: 37 },
  { titleEn: 'Sandstorm Shield', titleAr: 'درع العاصفة', size: 10, palette: ['transparent', '#b45309', '#f59e0b', '#e2e8f0'], seed: 38 },
  { titleEn: 'Volt Sentinel', titleAr: 'حارس البرق', size: 10, palette: ['transparent', '#06b6d4', '#facc15', '#f43f5e'], seed: 39 },
  { titleEn: 'Amethyst Crown', titleAr: 'تاج الجمشت', size: 10, palette: ['transparent', '#9333ea', '#f472b6', '#fde047'], seed: 40 },
  { titleEn: 'Lunar Pavilion', titleAr: 'جناح القمر', size: 12, palette: ['transparent', '#38bdf8', '#818cf8', '#f8fafc'], seed: 41 },
  { titleEn: 'Celestial Phoenix', titleAr: 'العنقاء السماوية', size: 12, palette: ['transparent', '#f97316', '#f43f5e', '#fde047'], seed: 42 },
  { titleEn: 'Horizon Spire', titleAr: 'منارة الأفق', size: 12, palette: ['transparent', '#10b981', '#06b6d4', '#facc15'], seed: 43 },
  { titleEn: 'Quantum Mosaic', titleAr: 'فسيفساء الكم', size: 12, palette: ['transparent', '#8b5cf6', '#22d3ee', '#f43f5e'], seed: 44 },
  { titleEn: 'Sahara Fortress', titleAr: 'حصن الصحراء', size: 12, palette: ['transparent', '#d97706', '#fbbf24', '#38bdf8'], seed: 45 },
  { titleEn: 'Astral Leviathan', titleAr: 'تنين المجرة', size: 12, palette: ['transparent', '#0ea5e9', '#6366f1', '#34d399'], seed: 46 },
  { titleEn: 'Imperial Seal', titleAr: 'الختم الإمبراطوري', size: 12, palette: ['transparent', '#f59e0b', '#ef4444', '#fef08a'], seed: 47 },
  { titleEn: 'Infinity Nexus', titleAr: 'نواة اللانهاية', size: 12, palette: ['transparent', '#06b6d4', '#a855f7', '#10b981'], seed: 48 },
  { titleEn: 'Sovereign Monument', titleAr: 'نصب السيادة', size: 12, palette: ['transparent', '#eab308', '#10b981', '#f8fafc'], seed: 49 },
  { titleEn: 'Grand Oasis Finale', titleAr: 'تاج الواحة الأعظم', size: 12, palette: ['transparent', '#f59e0b', '#22d3ee', '#f43f5e'], seed: 50 },
  { titleEn: 'Dawn Caravan', titleAr: 'قافلة الفجر', size: 12, palette: ['transparent', '#f59e0b', '#fb7185', '#fef08a'], seed: 51 },
  { titleEn: 'Azure Mosque Arch', titleAr: 'قوس اللازورد', size: 12, palette: ['transparent', '#0284c7', '#22d3ee', '#f8fafc'], seed: 52 },
  { titleEn: 'Cyber Scarab II', titleAr: 'الجعران السيبراني', size: 12, palette: ['transparent', '#10b981', '#38bdf8', '#fbbf24'], seed: 53 },
  { titleEn: 'Crimson Falcon', titleAr: 'الصقر القرمزي', size: 12, palette: ['transparent', '#dc2626', '#f97316', '#fde047'], seed: 54 },
  { titleEn: 'Topaz Sanctuary', titleAr: 'محراب التوباز', size: 12, palette: ['transparent', '#d97706', '#facc15', '#34d399'], seed: 55 },
  { titleEn: 'Nebula Lantern', titleAr: 'فانوس السديم', size: 12, palette: ['transparent', '#7c3aed', '#f472b6', '#67e8f9'], seed: 56 },
  { titleEn: 'Desert Starburst', titleAr: 'وهج الصحراء', size: 12, palette: ['transparent', '#ea580c', '#fbbf24', '#f8fafc'], seed: 57 },
  { titleEn: 'Sapphire Oasis', titleAr: 'واحة الياقوت', size: 12, palette: ['transparent', '#2563eb', '#06b6d4', '#a7f3d0'], seed: 58 },
  { titleEn: 'Emerald Astrolabe', titleAr: 'أسطرلاب الزمرد', size: 12, palette: ['transparent', '#059669', '#10b981', '#fde047'], seed: 59 },
  { titleEn: 'Neon Crest', titleAr: 'شعار النيون', size: 12, palette: ['transparent', '#ec4899', '#8b5cf6', '#22d3ee'], seed: 60 },
  { titleEn: 'Amber Citadel', titleAr: 'قلعة العنبر', size: 12, palette: ['transparent', '#b45309', '#f59e0b', '#fef08a'], seed: 61 },
  { titleEn: 'Solar Compass', titleAr: 'بوصلة الشمس', size: 12, palette: ['transparent', '#f59e0b', '#06b6d4', '#f8fafc'], seed: 62 },
  { titleEn: 'Phantom Shield', titleAr: 'درع الشبح', size: 12, palette: ['transparent', '#4f46e5', '#22d3ee', '#f43f5e'], seed: 63 },
  { titleEn: 'Pearl Pavilion', titleAr: 'جناح اللؤلؤ', size: 12, palette: ['transparent', '#0ea5e9', '#e2e8f0', '#fbbf24'], seed: 64 },
  { titleEn: 'Ruby Chalice', titleAr: 'كأس الياقوت الأحمر', size: 12, palette: ['transparent', '#e11d48', '#f59e0b', '#fef08a'], seed: 65 },
  { titleEn: 'Glacier Spire', titleAr: 'برج الجليد', size: 12, palette: ['transparent', '#0284c7', '#67e8f9', '#f8fafc'], seed: 66 },
  { titleEn: 'Golden Sphinx', titleAr: 'أبو الهول الذهبي', size: 12, palette: ['transparent', '#d97706', '#facc15', '#38bdf8'], seed: 67 },
  { titleEn: 'Starlight Gate', titleAr: 'بوابة النجوم', size: 12, palette: ['transparent', '#6366f1', '#ec4899', '#fde047'], seed: 68 },
  { titleEn: 'Jade Crescent', titleAr: 'هلال اليشم', size: 12, palette: ['transparent', '#10b981', '#22d3ee', '#fef08a'], seed: 69 },
  { titleEn: 'Voltaic Phoenix', titleAr: 'عنقاء البرق', size: 12, palette: ['transparent', '#f97316', '#eab308', '#38bdf8'], seed: 70 },
  { titleEn: 'Oasis Constellation', titleAr: 'كوكبة الواحة', size: 12, palette: ['transparent', '#3b82f6', '#a855f7', '#f8fafc'], seed: 71 },
  { titleEn: 'Imperial Mosaic', titleAr: 'فسيفساء الإمبراطور', size: 12, palette: ['transparent', '#14b8a6', '#f59e0b', '#f43f5e'], seed: 72 },
  { titleEn: 'Mirage Citadel', titleAr: 'قلعة السراب', size: 12, palette: ['transparent', '#8b5cf6', '#06b6d4', '#fef08a'], seed: 73 },
  { titleEn: 'Atlas Horizon', titleAr: 'أفق الأطلس', size: 12, palette: ['transparent', '#0ea5e9', '#10b981', '#f59e0b'], seed: 74 },
  { titleEn: 'Cobalt Emblem', titleAr: 'شعار الكوبالت', size: 12, palette: ['transparent', '#2563eb', '#22d3ee', '#f8fafc'], seed: 75 },
  { titleEn: 'Sultan Seal', titleAr: 'ختم السلطان', size: 12, palette: ['transparent', '#b45309', '#fbbf24', '#ef4444'], seed: 76 },
  { titleEn: 'Aurora Prism', titleAr: 'منشور الشفق', size: 12, palette: ['transparent', '#10b981', '#8b5cf6', '#67e8f9'], seed: 77 },
  { titleEn: 'Dusk Sentinel', titleAr: 'حارس الغسق', size: 12, palette: ['transparent', '#f43f5e', '#6366f1', '#fde047'], seed: 78 },
  { titleEn: 'Oasis Crown II', titleAr: 'تاج الواحة الثاني', size: 12, palette: ['transparent', '#eab308', '#06b6d4', '#f8fafc'], seed: 79 },
  { titleEn: 'Astral Minaret', titleAr: 'مئذنة النجوم', size: 12, palette: ['transparent', '#0284c7', '#fbbf24', '#34d399'], seed: 80 },
  { titleEn: 'Royal Pavilion', titleAr: 'القصر الملكي', size: 14, palette: ['transparent', '#d97706', '#facc15', '#38bdf8'], seed: 81 },
  { titleEn: 'Quantum Sphinx', titleAr: 'تمثال الكم', size: 14, palette: ['transparent', '#8b5cf6', '#22d3ee', '#f59e0b'], seed: 82 },
  { titleEn: 'Desert Sovereign', titleAr: 'سيادة الصحراء', size: 14, palette: ['transparent', '#ea580c', '#fbbf24', '#f8fafc'], seed: 83 },
  { titleEn: 'Emerald Nexus', titleAr: 'محور الزمرد', size: 14, palette: ['transparent', '#059669', '#34d399', '#22d3ee'], seed: 84 },
  { titleEn: 'Starforge Shield', titleAr: 'درع النجوم', size: 14, palette: ['transparent', '#3b82f6', '#f43f5e', '#fde047'], seed: 85 },
  { titleEn: 'Celestial Dome', titleAr: 'القبة السماوية', size: 14, palette: ['transparent', '#0ea5e9', '#a855f7', '#fef08a'], seed: 86 },
  { titleEn: 'Obsidian Crown', titleAr: 'التاج الأسود', size: 14, palette: ['transparent', '#6366f1', '#ec4899', '#fbbf24'], seed: 87 },
  { titleEn: 'Phoenician Gale', titleAr: 'نسيم الفينيق', size: 14, palette: ['transparent', '#e11d48', '#f97316', '#fde047'], seed: 88 },
  { titleEn: 'Horizon Palace', titleAr: 'قصر الأفق', size: 14, palette: ['transparent', '#14b8a6', '#f59e0b', '#f8fafc'], seed: 89 },
  { titleEn: 'Cyber Mandala', titleAr: 'ماندالا النيون', size: 14, palette: ['transparent', '#06b6d4', '#8b5cf6', '#f472b6'], seed: 90 },
  { titleEn: 'Golden Astrolabe', titleAr: 'الأسطرلاب الذهبي', size: 14, palette: ['transparent', '#b45309', '#facc15', '#22d3ee'], seed: 91 },
  { titleEn: 'Supernova Falcon', titleAr: 'صقر السوبرنوفا', size: 14, palette: ['transparent', '#dc2626', '#f59e0b', '#67e8f9'], seed: 92 },
  { titleEn: 'Oasis Sanctum', titleAr: 'حرم الواحة', size: 14, palette: ['transparent', '#10b981', '#0ea5e9', '#fde047'], seed: 93 },
  { titleEn: 'Imperial Astrolabe', titleAr: 'الأسطرلاب الإمبراطوري', size: 14, palette: ['transparent', '#7c3aed', '#f59e0b', '#f8fafc'], seed: 94 },
  { titleEn: 'Mirage Leviathan', titleAr: 'تنين السراب', size: 14, palette: ['transparent', '#2563eb', '#10b981', '#f43f5e'], seed: 95 },
  { titleEn: 'Prism Fortress', titleAr: 'حصن المنشور', size: 14, palette: ['transparent', '#ec4899', '#22d3ee', '#fef08a'], seed: 96 },
  { titleEn: 'Astral Guardian', titleAr: 'الحارس النجمي', size: 14, palette: ['transparent', '#4f46e5', '#34d399', '#fbbf24'], seed: 97 },
  { titleEn: 'Crown of Ilyas', titleAr: 'تاج إلياس', size: 14, palette: ['transparent', '#f59e0b', '#ef4444', '#f8fafc'], seed: 98 },
  { titleEn: 'Eternal Oasis Gate', titleAr: 'بوابة الواحة الأبدية', size: 14, palette: ['transparent', '#06b6d4', '#10b981', '#fde047'], seed: 99 },
  { titleEn: 'Centennial Oasis Legend', titleAr: 'أسطورة المئة الأعظم', size: 14, palette: ['transparent', '#f59e0b', '#22d3ee', '#f43f5e'], seed: 100 },
];

function buildSymmetricPixelTarget(size: number, seed: number): number[][] {
  const half = Math.ceil(size / 2);
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < half; c++) {
      const distCenter = Math.abs(r - (size - 1) / 2) + Math.abs(c - (size - 1) / 2);
      const isOuterRing = distCenter <= size * 0.72 && distCenter >= size * 0.25;
      const hash = ((r * 31 + c * 17 + seed * 13) % 11);
      let val = 0;
      if (r === 1 || r === size - 2) {
        if (c >= 1 && hash > 3) val = 1;
      } else if (isOuterRing && hash >= 3) {
        val = hash >= 8 ? 3 : hash >= 5 ? 2 : 1;
      } else if (distCenter < size * 0.25 && hash >= 2) {
        val = (r + c + seed) % 2 === 0 ? 3 : 2;
      }
      grid[r][c] = val;
      grid[r][size - 1 - c] = val;
    }
  }
  return grid;
}

for (const spec of EXTRA_PIXEL_SPECS) {
  PIXEL_ART_LEVELS.push({
    level: spec.seed,
    titleEn: spec.titleEn,
    titleAr: spec.titleAr,
    tier: spec.seed <= 25 ? 'classic' : 'master',
    size: spec.size,
    palette: spec.palette,
    target: buildSymmetricPixelTarget(spec.size, spec.seed),
  });
}

export function createEmptyPixelGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function calculatePixelArtAccuracy(
  grid: number[][],
  target: number[][]
): {
  matchPct: number;
  matchedPaintCells: number;
  totalPaintCells: number;
  extraWrongCells: number;
  isComplete: boolean;
} {
  let totalPaintCells = 0;
  let matchedPaintCells = 0;
  let extraWrongCells = 0;

  for (let r = 0; r < target.length; r++) {
    for (let c = 0; c < target[r].length; c++) {
      const expected = target[r][c];
      const actual = grid[r]?.[c] ?? 0;
      if (expected !== 0) {
        totalPaintCells++;
        if (actual === expected) {
          matchedPaintCells++;
        }
      } else if (actual !== 0) {
        extraWrongCells++;
      }
    }
  }

  if (totalPaintCells === 0) {
    return {
      matchPct: 100,
      matchedPaintCells: 0,
      totalPaintCells: 0,
      extraWrongCells,
      isComplete: extraWrongCells === 0,
    };
  }

  const rawPct = Math.round(((matchedPaintCells - extraWrongCells * 0.5) / totalPaintCells) * 100);
  const matchPct = Math.max(0, Math.min(100, rawPct));
  const isComplete = matchedPaintCells === totalPaintCells && extraWrongCells === 0;

  return {
    matchPct,
    matchedPaintCells,
    totalPaintCells,
    extraWrongCells,
    isComplete,
  };
}

export function floodFillPixelGrid(
  grid: number[][],
  startRow: number,
  startCol: number,
  replacementColor: number
): number[][] {
  const height = grid.length;
  const width = grid[0]?.length || 0;
  if (startRow < 0 || startRow >= height || startCol < 0 || startCol >= width) {
    return grid;
  }

  const targetColor = grid[startRow][startCol];
  if (targetColor === replacementColor) return grid;

  const next = grid.map((row) => [...row]);
  const stack: [number, number][] = [[startRow, startCol]];

  while (stack.length > 0) {
    const [r, c] = stack.pop()!;
    if (r < 0 || r >= height || c < 0 || c >= width) continue;
    if (next[r][c] !== targetColor) continue;
    next[r][c] = replacementColor;
    stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
  }

  return next;
}
