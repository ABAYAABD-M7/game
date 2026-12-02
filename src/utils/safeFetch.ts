export interface SafeFetchResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  isNonJsonResponse?: boolean;
}

export function isWebKitPatternError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('did not match the expected pattern') ||
    lower.includes('expected pattern') ||
    lower.includes('unrecognized token')
  );
}

export function isStaticHostResponse(result: Pick<SafeFetchResult<unknown>, 'status' | 'isNonJsonResponse'>): boolean {
  return Boolean(
    result.isNonJsonResponse ||
      result.status === 0 ||
      result.status === 404 ||
      result.status === 405 ||
      result.status === 502 ||
      result.status === 503
  );
}

/**
 * Safely fetches JSON endpoints without crashing on HTML 404/502 pages
 * (fixes WebKit/iOS Safari "The string did not match the expected pattern." errors).
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  input: string,
  init: RequestInit = {}
): Promise<SafeFetchResult<T>> {
  const headers = new Headers();
  if (init.headers) {
    try {
      const incoming = new Headers(init.headers);
      incoming.forEach((value, key) => {
        try {
          headers.set(key, value);
        } catch {
          // ignore non-ISO-8859-1 header values in Safari
        }
      });
    } catch {
      // ignore invalid headers
    }
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }

  let res: Response;
  try {
    res = await fetch(input, {
      ...init,
      headers,
      credentials: init.credentials ?? 'include',
    });
  } catch (networkErr) {
    const rawMsg =
      networkErr instanceof Error && networkErr.message
        ? networkErr.message
        : 'Network request failed.';
    const patternErr = isWebKitPatternError(rawMsg);
    return {
      ok: false,
      status: 0,
      data: null,
      isNonJsonResponse: patternErr,
      error: patternErr
        ? 'Unable to parse server response format on this browser.'
        : rawMsg,
    };
  }

  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return {
      ok: false,
      status: res.status,
      data: null,
      error: `Failed to read server response (HTTP ${res.status}).`,
    };
  }

  const trimmed = rawText.trim();
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const looksLikeJson =
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (!trimmed) {
    return {
      ok: res.ok,
      status: res.status,
      data: null,
      error: res.ok ? undefined : `Empty response from server (HTTP ${res.status}).`,
    };
  }

  if (!looksLikeJson) {
    const isHtml =
      trimmed.startsWith('<!') ||
      trimmed.toLowerCase().startsWith('<html') ||
      contentType.includes('text/html');
    return {
      ok: false,
      status: res.status,
      data: null,
      isNonJsonResponse: true,
      error: isHtml
        ? `Server API is unavailable on this host (HTTP ${res.status}). Use Google Sign-In or open the live server URL.`
        : `Unexpected server response format (HTTP ${res.status}).`,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: parsed,
        error: parsed?.error || `Request failed with HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      status: res.status,
      data: null,
      isNonJsonResponse: true,
      error: `Invalid JSON response from server (HTTP ${res.status}).`,
    };
  }
}
