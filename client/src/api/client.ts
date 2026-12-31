import { BASE } from '@/config';
import type { TranslationKeys } from '@/i18n/locales/ko';
import { pageFor, showStatus } from '@/lib/status';

const ERROR_TEXT: Record<string, TranslationKeys> = {
  'email-taken': 'err_email_taken',
  'username-taken': 'err_username_taken',
  'no-account': 'err_no_account',
  'wrong-code': 'err_wrong_code',
  expired: 'err_expired',
  'mail-failed': 'err_mail_failed',
  'too-many': 'err_too_many',
  'invalid-url': 'err_invalid_url',
  'website-exists': 'err_website_exists',
  'too-many-websites': 'err_too_many_websites',
  invalid: 'err_invalid',
};

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
    this.name = 'ApiError';
  }
}

export const errorKey = (e: unknown): TranslationKeys =>
  (e instanceof ApiError && ERROR_TEXT[e.code]) || 'err_other';

export function forgetAccount() {
  localStorage.removeItem('user');
  localStorage.removeItem('web');
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  }).catch(() => null);
  if (res?.status === 401 && !path.startsWith('auth/verify')) {
    forgetAccount();
    location.assign('/auth/signin');
  } else if (method === 'GET') {
    const code = pageFor(res?.status);
    if (code) showStatus(code);
  }
  if (!res) throw new ApiError(0, 'network');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error);
  return data as T;
}

export const apiGet = <T>(path: string) => request<T>(path);
export const apiPost = <T>(path: string, body: unknown) => request<T>(path, 'POST', body);
export const apiPut = <T>(path: string, body: unknown) => request<T>(path, 'PUT', body);
export const apiDelete = <T>(path: string, body?: unknown) => request<T>(path, 'DELETE', body);
