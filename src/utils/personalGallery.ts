export type GalleryCategory = 'all' | 'desert' | 'neon' | 'portraits' | 'cosmos' | 'relics';

export type PhotoMotif =
  | 'horizon'
  | 'monument'
  | 'portal'
  | 'prism'
  | 'astronaut'
  | 'falcon'
  | 'oasis'
  | 'crown'
  | 'cybermask'
  | 'nebula';

export interface PersonalPhotoItem {
  id: string;
  index: number;
  category: Exclude<GalleryCategory, 'all'>;
  titleEn: string;
  titleAr: string;
  defaultPromptEn: string;
  defaultPromptAr: string;
  palette: [string, string, string, string];
  motif: PhotoMotif;
  seed: number;
}

export interface PhotoDescriptionEntry {
  photoId: string;
  title: string;
  description: string;
  isCustom?: boolean;
  customDataUrl?: string;
  updatedAt: string;
}

export interface PersonalGalleryState {
  avatarPhotoId: string | null;
  descriptions: Record<string, PhotoDescriptionEntry>;
  updatedAt: string;
}

export const MAX_GALLERY_PHOTOS = 100;
export const MAX_PHOTO_DESC_LENGTH = 500;
export const MAX_PHOTO_TITLE_LENGTH = 80;
export const MAX_CUSTOM_GALLERY_PHOTOS = 12;

const CATEGORY_CYCLE: Array<Exclude<GalleryCategory, 'all'>> = [
  'desert',
  'neon',
  'portraits',
  'cosmos',
  'relics',
];

const MOTIF_BY_CATEGORY: Record<Exclude<GalleryCategory, 'all'>, [PhotoMotif, PhotoMotif]> = {
  desert: ['oasis', 'horizon'],
  neon: ['portal', 'prism'],
  portraits: ['astronaut', 'cybermask'],
  cosmos: ['nebula', 'falcon'],
  relics: ['monument', 'crown'],
};

const PALETTES_BY_CATEGORY: Record<Exclude<GalleryCategory, 'all'>, Array<[string, string, string, string]>> = {
  desert: [
    ['#1e1b4b', '#b45309', '#f59e0b', '#fde047'],
    ['#0f172a', '#9a3412', '#fb923c', '#38bdf8'],
    ['#172554', '#a16207', '#facc15', '#34d399'],
    ['#3b0764', '#c2410c', '#fbbf24', '#f472b6'],
  ],
  neon: [
    ['#020617', '#0e7490', '#22d3ee', '#f43f5e'],
    ['#090d16', '#3730a3', '#38bdf8', '#a855f7'],
    ['#0f172a', '#065f46', '#10b981', '#facc15'],
    ['#1e1b4b', '#831843', '#ec4899', '#22d3ee'],
  ],
  portraits: [
    ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'],
    ['#1e1b4b', '#312e81', '#c084fc', '#22d3ee'],
    ['#042f2e', '#115e59', '#2dd4bf', '#fbbf24'],
    ['#1f2937', '#4c1d95', '#f472b6', '#67e8f9'],
  ],
  cosmos: [
    ['#020617', '#1e1b4b', '#818cf8', '#38bdf8'],
    ['#09090b', '#581c87', '#e879f9', '#facc15'],
    ['#042f2e', '#0c4a6e', '#22d3ee', '#34d399'],
    ['#17153b', '#4338ca', '#fb7185', '#fef08a'],
  ],
  relics: [
    ['#1c1917', '#78350f', '#fbbf24', '#fef08a'],
    ['#0f172a', '#0f766e', '#2dd4bf', '#f59e0b'],
    ['#18181b', '#7f1d1d', '#f87171', '#facc15'],
    ['#0c0a09', '#3f6212', '#a3e635', '#38bdf8'],
  ],
};

const TITLE_ADJECTIVES: Array<{ en: string; ar: string }> = [
  { en: 'Golden', ar: 'الذهبية' },
  { en: 'Neon', ar: 'النيونية' },
  { en: 'Sacred', ar: 'المقدسة' },
  { en: 'Cosmic', ar: 'الكونية' },
  { en: 'Mirage', ar: 'السراب' },
  { en: 'Royal', ar: 'الملكية' },
  { en: 'Cyber', ar: 'السيبرانية' },
  { en: 'Crystal', ar: 'الكريستالية' },
  { en: 'Atlas', ar: 'الأطلسية' },
  { en: 'Starlit', ar: 'المتألقة' },
  { en: 'Emerald', ar: 'الزمردية' },
  { en: 'Midnight', ar: 'منتصف الليل' },
  { en: 'Aurora', ar: 'الشفقية' },
  { en: 'Solar', ar: 'الشمسية' },
  { en: 'Astral', ar: 'النجمية' },
  { en: 'Sapphire', ar: 'الياقوتية' },
  { en: 'Horizon', ar: 'الأفق' },
  { en: 'Eternal', ar: 'الأبدية' },
  { en: 'Phantom', ar: 'الطيفية' },
  { en: 'Sovereign', ar: 'السيادية' },
];

const NOUNS_BY_CATEGORY: Record<Exclude<GalleryCategory, 'all'>, Array<{ en: string; ar: string }>> = {
  desert: [
    { en: 'Oasis Sanctuary', ar: 'واحة السلام' },
    { en: 'Dunes', ar: 'الكثبان' },
    { en: 'Palm Courtyard', ar: 'ساحة النخيل' },
    { en: 'Caravan Dusk', ar: 'غسق القافلة' },
  ],
  neon: [
    { en: 'Grid Portal', ar: 'بوابة الشبكة' },
    { en: 'Pulse Arcade', ar: 'نبض الأركيد' },
    { en: 'Prism Gate', ar: 'بوابة المنشور' },
    { en: 'Synth Wave', ar: 'موجة النيون' },
  ],
  portraits: [
    { en: 'Explorer Avatar', ar: 'شخصية المستكشف' },
    { en: 'Cyber Guardian', ar: 'الحارس الرقمي' },
    { en: 'Visor Knight', ar: 'فارس القناع' },
    { en: 'Voyager', ar: 'الرحّالة' },
  ],
  cosmos: [
    { en: 'Nebula Sky', ar: 'سماء السديم' },
    { en: 'Orbit', ar: 'المدار' },
    { en: 'Falcon Constellation', ar: 'كوكبة الصقر' },
    { en: 'Eclipse', ar: 'الكسوف' },
  ],
  relics: [
    { en: 'Astrolabe', ar: 'الأسطرلاب' },
    { en: 'Monument', ar: 'النصب التذكاري' },
    { en: 'Diadem Crown', ar: 'التاج الإمبراطوري' },
    { en: 'Lantern Seal', ar: 'ختم الفانوس' },
  ],
};

export const PERSONAL_PHOTOS: PersonalPhotoItem[] = Array.from(
  { length: MAX_GALLERY_PHOTOS },
  (_, i) => {
    const idx = i + 1;
    const catIdx = i % CATEGORY_CYCLE.length;
    const category = CATEGORY_CYCLE[catIdx];
    const adj = TITLE_ADJECTIVES[i % TITLE_ADJECTIVES.length];
    const nouns = NOUNS_BY_CATEGORY[category];
    const noun = nouns[Math.floor(i / CATEGORY_CYCLE.length) % nouns.length];
    const palettes = PALETTES_BY_CATEGORY[category];
    const palette = palettes[(i + Math.floor(i / 5)) % palettes.length];
    const motifs = MOTIF_BY_CATEGORY[category];
    const motif = motifs[Math.floor(i / CATEGORY_CYCLE.length) % motifs.length];
    const id = `photo_${String(idx).padStart(3, '0')}`;

    return {
      id,
      index: idx,
      category,
      titleEn: `${adj.en} ${noun.en} #${idx}`,
      titleAr: `${noun.ar} ${adj.ar} #${idx}`,
      defaultPromptEn: `A personal memory frame capturing ${adj.en.toLowerCase()} ${noun.en.toLowerCase()}.`,
      defaultPromptAr: `لقطة شخصية توثق مشهد ${noun.ar} ${adj.ar}.`,
      palette,
      motif,
      seed: idx,
    };
  }
);

const svgCache = new Map<string, string>();

export function buildPersonalPhotoDataUrl(photo: PersonalPhotoItem): string {
  const cached = svgCache.get(photo.id);
  if (cached) return cached;

  const [bg1, bg2, acc1, acc2] = photo.palette;
  const s = photo.seed;
  const sunX = 48 + ((s * 29) % 144);
  const sunY = 42 + ((s * 17) % 58);
  const sunR = 16 + (s % 12);

  // Build subtle deterministic stars
  const stars = Array.from({ length: 7 }, (_, k) => {
    const sx = 18 + ((s * (k + 3) * 37) % 204);
    const sy = 14 + ((s * (k + 5) * 23) % 92);
    const sr = 1 + ((s + k) % 2);
    return `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#ffffff" opacity="0.65"/>`;
  }).join('');

  let foreground = '';
  switch (photo.motif) {
    case 'oasis':
      foreground = `
        <path d="M0 165 Q65 ${132 + (s % 18)} 130 162 T240 155 L240 240 L0 240 Z" fill="${bg2}" opacity="0.88"/>
        <path d="M0 185 Q95 ${160 - (s % 12)} 180 185 T240 180 L240 240 L0 240 Z" fill="${acc1}" opacity="0.35"/>
        <rect x="114" y="128" width="10" height="58" rx="3" fill="#451a03"/>
        <path d="M119 130 Q84 114 70 132 Q96 128 119 134 Z" fill="${acc2}"/>
        <path d="M119 130 Q154 114 168 132 Q142 128 119 134 Z" fill="${acc2}"/>
        <ellipse cx="120" cy="202" rx="68" ry="12" fill="${acc2}" opacity="0.55"/>
      `;
      break;
    case 'horizon':
      foreground = `
        <polygon points="0,180 ${60 + (s % 30)},120 135,176 190,130 240,178 240,240 0,240" fill="${bg2}" opacity="0.9"/>
        <polygon points="20,210 120,${145 + (s % 15)} 225,210 240,240 0,240" fill="${acc1}" opacity="0.35"/>
        <line x1="20" y1="195" x2="220" y2="195" stroke="${acc2}" stroke-width="2" opacity="0.6"/>
      `;
      break;
    case 'portal':
      foreground = `
        <circle cx="120" cy="128" r="64" fill="none" stroke="${acc1}" stroke-width="4" opacity="0.85"/>
        <circle cx="120" cy="128" r="46" fill="none" stroke="${acc2}" stroke-width="3" stroke-dasharray="10 6"/>
        <circle cx="120" cy="128" r="24" fill="${acc1}" opacity="0.3"/>
        <path d="M35 208 L205 208 L185 186 L55 186 Z" fill="${bg2}" opacity="0.85"/>
      `;
      break;
    case 'prism':
      foreground = `
        <polygon points="120,54 184,174 56,174" fill="none" stroke="${acc1}" stroke-width="4"/>
        <polygon points="120,76 164,162 76,162" fill="${acc2}" opacity="0.28"/>
        <line x1="18" y1="138" x2="94" y2="118" stroke="#ffffff" stroke-width="2.5" opacity="0.85"/>
        <line x1="146" y1="118" x2="226" y2="104" stroke="${acc1}" stroke-width="3"/>
        <line x1="150" y1="126" x2="226" y2="146" stroke="${acc2}" stroke-width="3"/>
      `;
      break;
    case 'astronaut':
      foreground = `
        <circle cx="120" cy="112" r="42" fill="${bg2}" stroke="${acc1}" stroke-width="4"/>
        <rect x="92" y="96" width="56" height="32" rx="14" fill="${acc1}" opacity="0.85"/>
        <circle cx="107" cy="110" r="5" fill="#ffffff" opacity="0.85"/>
        <path d="M74 220 C74 168 166 168 166 220 Z" fill="${bg2}" stroke="${acc2}" stroke-width="3"/>
      `;
      break;
    case 'cybermask':
      foreground = `
        <polygon points="120,56 172,96 158,176 120,198 82,176 68,96" fill="${bg2}" stroke="${acc1}" stroke-width="3.5"/>
        <polygon points="84,112 114,122 104,132 82,126" fill="${acc2}"/>
        <polygon points="156,112 126,122 136,132 158,126" fill="${acc2}"/>
        <line x1="100" y1="158" x2="140" y2="158" stroke="${acc1}" stroke-width="3"/>
      `;
      break;
    case 'nebula':
      foreground = `
        <ellipse cx="120" cy="126" rx="78" ry="26" transform="rotate(-18 120 126)" fill="none" stroke="${acc1}" stroke-width="4" opacity="0.8"/>
        <ellipse cx="120" cy="126" rx="58" ry="18" transform="rotate(22 120 126)" fill="none" stroke="${acc2}" stroke-width="3" opacity="0.75"/>
        <circle cx="120" cy="126" r="26" fill="${acc1}" opacity="0.7"/>
      `;
      break;
    case 'falcon':
      foreground = `
        <path d="M40 132 Q88 88 120 116 Q152 88 200 132 Q156 130 120 162 Q84 130 40 132 Z" fill="${acc1}" opacity="0.88"/>
        <polygon points="120,94 132,126 120,148 108,126" fill="${acc2}"/>
        <line x1="56" y1="194" x2="184" y2="194" stroke="${acc2}" stroke-width="2" opacity="0.6"/>
      `;
      break;
    case 'crown':
      foreground = `
        <polygon points="62,162 72,96 100,130 120,82 140,130 168,96 178,162" fill="${acc1}" stroke="${acc2}" stroke-width="3"/>
        <rect x="60" y="164" width="120" height="16" rx="5" fill="${acc2}"/>
        <circle cx="120" cy="140" r="8" fill="${bg1}"/>
      `;
      break;
    case 'monument':
    default:
      foreground = `
        <rect x="82" y="102" width="76" height="94" rx="8" fill="${bg2}" stroke="${acc1}" stroke-width="3"/>
        <path d="M98 196 L98 134 A22 22 0 0 1 142 134 L142 196 Z" fill="${acc1}" opacity="0.45"/>
        <polygon points="120,66 154,102 86,102" fill="${acc2}"/>
        <rect x="64" y="196" width="112" height="14" rx="4" fill="${acc1}"/>
      `;
      break;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g${s}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="240" height="240" rx="20" fill="url(#g${s})"/>${stars}<circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="${acc2}" opacity="0.88"/>${foreground}<rect x="8" y="8" width="224" height="224" rx="16" fill="none" stroke="${acc1}" stroke-opacity="0.28" stroke-width="1.5"/></svg>`;

  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  svgCache.set(photo.id, uri);
  return uri;
}

export function createDefaultGalleryState(): PersonalGalleryState {
  return {
    avatarPhotoId: null,
    descriptions: {},
    updatedAt: new Date(0).toISOString(),
  };
}

export function sanitizePhotoDescription(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PHOTO_DESC_LENGTH);
}

export function sanitizePhotoTitle(raw: string, fallback: string = 'Personal Photo'): string {
  const clean = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PHOTO_TITLE_LENGTH);
  return clean || fallback.slice(0, MAX_PHOTO_TITLE_LENGTH);
}

export function savePhotoDescriptionToState(
  state: PersonalGalleryState,
  photoId: string,
  title: string,
  description: string,
  options?: { isCustom?: boolean; customDataUrl?: string }
): PersonalGalleryState {
  const safeId = photoId.trim().slice(0, 64);
  if (!safeId) return state;

  const prevEntry = state.descriptions[safeId];
  const cleanDesc = sanitizePhotoDescription(description);
  const cleanTitle = sanitizePhotoTitle(title, prevEntry?.title || safeId);
  const nowIso = new Date().toISOString();

  return {
    ...state,
    descriptions: {
      ...state.descriptions,
      [safeId]: {
        photoId: safeId,
        title: cleanTitle,
        description: cleanDesc,
        isCustom: options?.isCustom ?? prevEntry?.isCustom ?? false,
        customDataUrl: options?.customDataUrl ?? prevEntry?.customDataUrl,
        updatedAt: nowIso,
      },
    },
    updatedAt: nowIso,
  };
}

export function setAvatarPhotoInState(
  state: PersonalGalleryState,
  photoId: string | null
): PersonalGalleryState {
  const clean = photoId ? photoId.trim().slice(0, 64) : null;
  return {
    ...state,
    avatarPhotoId: clean,
    updatedAt: new Date().toISOString(),
  };
}

export function countDescribedPhotos(state: PersonalGalleryState): number {
  return Object.values(state.descriptions).filter((d) => d.description.trim().length > 0).length;
}

export function getCustomPhotosFromState(state: PersonalGalleryState): PhotoDescriptionEntry[] {
  return Object.values(state.descriptions).filter(
    (entry) => entry.isCustom && Boolean(entry.customDataUrl)
  );
}

export function getAvatarPreviewUrl(
  state: PersonalGalleryState
): string | null {
  if (!state.avatarPhotoId) return null;
  const customEntry = state.descriptions[state.avatarPhotoId];
  if (customEntry?.customDataUrl) return customEntry.customDataUrl;
  const preset = PERSONAL_PHOTOS.find((p) => p.id === state.avatarPhotoId);
  return preset ? buildPersonalPhotoDataUrl(preset) : null;
}

export function mergeCloudGalleryRecords(
  localState: PersonalGalleryState,
  cloudRecords: PhotoDescriptionEntry[],
  cloudAvatarPhotoId?: string | null
): PersonalGalleryState {
  const merged = { ...localState.descriptions };
  for (const rec of cloudRecords) {
    if (!rec.photoId) continue;
    const local = merged[rec.photoId];
    if (!local || (rec.updatedAt && rec.updatedAt > local.updatedAt)) {
      merged[rec.photoId] = {
        ...local,
        ...rec,
        customDataUrl: local?.customDataUrl || rec.customDataUrl,
      };
    }
  }
  return {
    avatarPhotoId: cloudAvatarPhotoId ?? localState.avatarPhotoId,
    descriptions: merged,
    updatedAt: new Date().toISOString(),
  };
}

function getGalleryStorageKey(user: string | null): string {
  const sanitized = (user || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ilyas_personal_gallery_${sanitized}`;
}

export function loadPersonalGallery(user: string | null): PersonalGalleryState {
  if (typeof window === 'undefined') return createDefaultGalleryState();
  try {
    const raw = localStorage.getItem(getGalleryStorageKey(user));
    if (!raw) return createDefaultGalleryState();
    const parsed = JSON.parse(raw) as Partial<PersonalGalleryState>;
    return {
      avatarPhotoId: typeof parsed.avatarPhotoId === 'string' ? parsed.avatarPhotoId : null,
      descriptions:
        parsed.descriptions && typeof parsed.descriptions === 'object' ? parsed.descriptions : {},
      updatedAt: parsed.updatedAt || new Date(0).toISOString(),
    };
  } catch {
    return createDefaultGalleryState();
  }
}

export function savePersonalGallery(user: string | null, state: PersonalGalleryState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getGalleryStorageKey(user), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function savePhotoDescription(
  user: string | null,
  photoId: string,
  title: string,
  description: string,
  options?: { isCustom?: boolean; customDataUrl?: string }
): PersonalGalleryState {
  const current = loadPersonalGallery(user);
  const next = savePhotoDescriptionToState(current, photoId, title, description, options);
  savePersonalGallery(user, next);
  return next;
}

export function setUserAvatarPhoto(user: string | null, photoId: string | null): PersonalGalleryState {
  const current = loadPersonalGallery(user);
  const next = setAvatarPhotoInState(current, photoId);
  savePersonalGallery(user, next);
  return next;
}

/**
 * Checks whether an uploaded or selected image data URL is already in the gallery to prevent duplicates.
 */
export function isDuplicateImage(
  dataUrl: string,
  existingEntries: PhotoDescriptionEntry[],
  ignorePhotoId?: string
): boolean {
  if (!dataUrl) return false;
  const cleanCandidate = dataUrl.trim();
  for (const entry of existingEntries) {
    if (ignorePhotoId && entry.photoId === ignorePhotoId) continue;
    if (entry.customDataUrl && entry.customDataUrl.trim() === cleanCandidate) {
      return true;
    }
  }
  return false;
}

/**
 * Resets personal gallery back to the curated default state and persists to storage.
 */
export function resetPersonalGallery(user: string | null): PersonalGalleryState {
  const fresh = createDefaultGalleryState();
  savePersonalGallery(user, fresh);
  return fresh;
}

