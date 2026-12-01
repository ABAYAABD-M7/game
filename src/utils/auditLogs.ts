export type OwnerAuditAction =
  | 'OWNER_UNLOCKED'
  | 'GRANT_CURRENCY'
  | 'MAX_ALL_LEVELS'
  | 'GRANT_VIP'
  | 'ACTIVATE_ALL_SUPERPOWERS'
  | 'BAN_PLAYER'
  | 'UNBAN_PLAYER'
  | 'MUTE_PLAYER'
  | 'UNMUTE_PLAYER'
  | 'TIMEOUT_PLAYER'
  | 'KICK_PLAYER'
  | 'GRANT_PLAYER_CURRENCY'
  | 'GRANT_PLAYER_LEVEL'
  | 'ADD_PLAYER_FRIEND'
  | 'RESET_GALLERY'
  | 'UPDATE_GALLERY_PHOTO'
  | 'CLEAR_AUDIT_LOGS';

export interface OwnerAuditLog {
  id: string;
  timestamp: string;
  action: OwnerAuditAction;
  target: string;
  details: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  performedBy: string;
}

const STORAGE_KEY = 'ilyas_owner_audit_logs';

export const INITIAL_AUDIT_LOGS: OwnerAuditLog[] = [
  {
    id: 'log_boot_01',
    timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
    action: 'OWNER_UNLOCKED',
    target: 'aza12ghmi8@gmail.com',
    details: 'Owner logged in with verified PIN access.',
    severity: 'info',
    performedBy: 'System / Auth',
  },
  {
    id: 'log_boot_02',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    action: 'ACTIVATE_ALL_SUPERPOWERS',
    target: 'aza12ghmi80',
    details: 'Granted 999,999,999 Points, Max Level 100 on all games, and Shining Golden Crown VIP status.',
    severity: 'success',
    performedBy: 'Owner Dashboard',
  },
];

let inMemoryLogs: OwnerAuditLog[] = [...INITIAL_AUDIT_LOGS];

/**
 * Loads all audit logs from local storage or memory cache.
 */
export function loadAuditLogs(): OwnerAuditLog[] {
  if (typeof window === 'undefined') return [...inMemoryLogs];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveAuditLogs(INITIAL_AUDIT_LOGS);
      return [...INITIAL_AUDIT_LOGS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...INITIAL_AUDIT_LOGS];
  } catch {
    return [...INITIAL_AUDIT_LOGS];
  }
}

/**
 * Saves audit logs to local storage and in-memory cache.
 */
export function saveAuditLogs(logs: OwnerAuditLog[]): void {
  const capped = logs.slice(0, 200);
  inMemoryLogs = [...capped];
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // ignore quota errors
  }
}

/**
 * Records a new owner action in the audit logs.
 */
export function recordAuditLog(
  action: OwnerAuditAction,
  target: string,
  details: string,
  severity: 'info' | 'warning' | 'critical' | 'success' = 'info',
  performedBy: string = 'aza12ghmi8@gmail.com'
): OwnerAuditLog {
  const current = loadAuditLogs();
  const entry: OwnerAuditLog = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    action,
    target: target.slice(0, 80),
    details: details.slice(0, 500),
    severity,
    performedBy: performedBy.slice(0, 80),
  };

  const updated = [entry, ...current];
  saveAuditLogs(updated);

  // Sync to backend if accessible
  if (typeof window !== 'undefined') {
    fetch('/api/owner/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
  }

  return entry;
}

/**
 * Clears all audit logs.
 */
export function clearAuditLogs(): void {
  saveAuditLogs([]);
}

/**
 * Exports audit logs to CSV string.
 */
export function exportAuditLogsToCsv(logs: OwnerAuditLog[]): string {
  const headers = ['ID', 'Timestamp', 'Action', 'Target', 'Severity', 'Performed By', 'Details'];
  const rows = logs.map((l) => [
    `"${l.id}"`,
    `"${l.timestamp}"`,
    `"${l.action}"`,
    `"${l.target.replace(/"/g, '""')}"`,
    `"${l.severity}"`,
    `"${l.performedBy.replace(/"/g, '""')}"`,
    `"${l.details.replace(/"/g, '""')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Filters audit logs by query and action.
 */
export function filterAuditLogs(
  logs: OwnerAuditLog[],
  options: { query?: string; action?: 'all' | OwnerAuditAction; severity?: 'all' | string }
): OwnerAuditLog[] {
  const q = (options.query || '').trim().toLowerCase();
  const action = options.action || 'all';
  const severity = options.severity || 'all';

  return logs.filter((log) => {
    if (action !== 'all' && log.action !== action) return false;
    if (severity !== 'all' && log.severity !== severity) return false;
    if (q) {
      const matchTarget = log.target.toLowerCase().includes(q);
      const matchDetails = log.details.toLowerCase().includes(q);
      const matchAction = log.action.toLowerCase().includes(q);
      const matchBy = log.performedBy.toLowerCase().includes(q);
      if (!matchTarget && !matchDetails && !matchAction && !matchBy) return false;
    }
    return true;
  });
}
