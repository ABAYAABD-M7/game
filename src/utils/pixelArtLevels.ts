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
    tier: 'master',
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
