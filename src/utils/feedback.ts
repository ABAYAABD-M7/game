export type FeedbackCategory =
  | 'gameplay'
  | 'bug'
  | 'suggestion'
  | 'audio_visual'
  | 'compliment'
  | 'other';

export type FeedbackStatus = 'new' | 'reviewed' | 'starred';

export interface FeedbackItem {
  id: string;
  authorName: string;
  email?: string;
  rating: number; // 1 to 5
  category: FeedbackCategory;
  message: string;
  status?: FeedbackStatus;
  createdAt: string;
}

export interface FeedbackSummary {
  totalCount: number;
  averageRating: number;
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  categoryDistribution: Record<FeedbackCategory, number>;
  statusDistribution: Record<FeedbackStatus, number>;
}

export interface FeedbackFilterOptions {
  category?: 'all' | FeedbackCategory;
  rating?: 'all' | number;
  status?: 'all' | FeedbackStatus;
  searchQuery?: string;
}

export const OWNER_EMAILS = ['aza12ghmi8@gmail.com', 'aza12ghmi80@gmail.com', 'aza12gi80@gmail.com'];
export const OWNER_PASSCODES = ['ilyas4440'];

/**
 * Validates feedback input before submission.
 */
export function validateFeedbackPayload(input: {
  authorName?: unknown;
  rating?: unknown;
  category?: unknown;
  message?: unknown;
  email?: unknown;
}): { valid: boolean; error?: string } {
  const authorName = typeof input.authorName === 'string' ? input.authorName.trim() : '';
  const rating = Number(input.rating);
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';

  if (!authorName || authorName.length < 1 || authorName.length > 80) {
    return { valid: false, error: 'Name must be between 1 and 80 characters.' };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: 'Rating must be an integer between 1 and 5 stars.' };
  }
  const validCategories: FeedbackCategory[] = [
    'gameplay',
    'bug',
    'suggestion',
    'audio_visual',
    'compliment',
    'other',
  ];
  if (!validCategories.includes(category as FeedbackCategory)) {
    return { valid: false, error: 'Please choose a valid feedback category.' };
  }
  if (!message || message.length < 3 || message.length > 1000) {
    return { valid: false, error: 'Feedback message must be between 3 and 1000 characters.' };
  }
  if (email && email.length > 254) {
    return { valid: false, error: 'Email address is too long (maximum 254 characters).' };
  }

  return { valid: true };
}

/**
 * Checks whether user/input credentials match the owner of Bawabat Al-A'ab Ilyas.
 */
export function isOwnerAuthorized(input: {
  email?: string | null;
  passcode?: string | null;
  username?: string | null;
}): boolean {
  const emailNorm = (input.email || '').trim().toLowerCase();
  const passcodeNorm = (input.passcode || '').trim();
  const usernameNorm = (input.username || '').trim().toLowerCase();

  if (emailNorm && OWNER_EMAILS.some((e) => e.toLowerCase() === emailNorm)) {
    return true;
  }
  if (passcodeNorm && OWNER_PASSCODES.includes(passcodeNorm)) {
    return true;
  }
  if (usernameNorm === 'aza12ghmi80' || usernameNorm === 'aza12ghmi80@gmail.com') {
    return true;
  }
  return false;
}

/**
 * Calculates aggregate summary metrics from a collection of feedback items.
 */
export function calculateFeedbackSummary(feedbacks: FeedbackItem[]): FeedbackSummary {
  const ratingDist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const catDist: Record<FeedbackCategory, number> = {
    gameplay: 0,
    bug: 0,
    suggestion: 0,
    audio_visual: 0,
    compliment: 0,
    other: 0,
  };
  const statusDist: Record<FeedbackStatus, number> = {
    new: 0,
    reviewed: 0,
    starred: 0,
  };

  let ratingSum = 0;

  for (const item of feedbacks) {
    const star = Math.max(1, Math.min(5, Math.round(item.rating))) as 1 | 2 | 3 | 4 | 5;
    ratingDist[star] = (ratingDist[star] || 0) + 1;
    ratingSum += star;

    if (item.category && item.category in catDist) {
      catDist[item.category] += 1;
    } else {
      catDist.other += 1;
    }

    const st: FeedbackStatus = item.status && item.status in statusDist ? item.status : 'new';
    statusDist[st] += 1;
  }

  const totalCount = feedbacks.length;
  const averageRating = totalCount > 0 ? Number((ratingSum / totalCount).toFixed(1)) : 0;

  return {
    totalCount,
    averageRating,
    ratingDistribution: ratingDist,
    categoryDistribution: catDist,
    statusDistribution: statusDist,
  };
}

/**
 * Filters and searches feedback items.
 */
export function filterFeedbacks(
  feedbacks: FeedbackItem[],
  options: FeedbackFilterOptions = {}
): FeedbackItem[] {
  const { category = 'all', rating = 'all', status = 'all', searchQuery = '' } = options;
  const query = searchQuery.trim().toLowerCase();

  return feedbacks.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (rating !== 'all' && item.rating !== Number(rating)) {
      return false;
    }
    if (status !== 'all') {
      const currentStatus = item.status || 'new';
      if (currentStatus !== status) return false;
    }
    if (query) {
      const matchName = item.authorName.toLowerCase().includes(query);
      const matchMsg = item.message.toLowerCase().includes(query);
      const matchEmail = item.email ? item.email.toLowerCase().includes(query) : false;
      const matchCat = item.category.toLowerCase().includes(query);
      if (!matchName && !matchMsg && !matchEmail && !matchCat) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Exports feedback items as CSV string for reporting.
 */
export function exportFeedbacksToCsv(feedbacks: FeedbackItem[]): string {
  const headers = ['ID', 'Date', 'Author', 'Rating', 'Category', 'Status', 'Message'];
  const rows = feedbacks.map((f) => [
    `"${f.id}"`,
    `"${f.createdAt}"`,
    `"${f.authorName.replace(/"/g, '""')}"`,
    f.rating,
    `"${f.category}"`,
    `"${f.status || 'new'}"`,
    `"${f.message.replace(/"/g, '""')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Seed initial feedbacks so owner dashboard has rich sample data out of the box.
 */
export const INITIAL_SEED_FEEDBACKS: FeedbackItem[] = [
  {
    id: 'fb_seed_001',
    authorName: 'Sami Al-Mansoor',
    email: 'sami.gamer@example.com',
    rating: 5,
    category: 'audio_visual',
    message: 'The Moroccan trap beat with Gnawa rhythm in the background is amazing! Brings the whole gaming experience to life.',
    status: 'starred',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
  {
    id: 'fb_seed_002',
    authorName: 'Layla K.',
    rating: 5,
    category: 'gameplay',
    message: 'Neon Reflex Dash and Memory Matrix are super addictive. The tactile audio feedback feels so crisp!',
    status: 'reviewed',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'fb_seed_003',
    authorName: 'Karim_Dev',
    rating: 4,
    category: 'suggestion',
    message: 'Can you add custom multiplayer rooms for Tic-Tac-Toe so we can challenge specific friends with a code?',
    status: 'new',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];
