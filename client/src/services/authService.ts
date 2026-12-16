import { CLOUD_AWS_URL, LOCAL_API_URL } from '../config.js';

export interface FarmerProfile {
  email: string;
  username: string;
}

export interface AuthResponse {
  token: string;
  farmer: FarmerProfile;
}

export interface RequestOtpResponse {
  otpRequired: boolean;
  email: string;
  expiresInMinutes: number;
  message: string;
}

export interface BounceCheckResponse {
  bounced: boolean;
  error?: string;
}

export interface TokenPayloadPreview {
  email: string;
  username: string;
  exp: number;
}

export interface AuthFieldErrors {
  username?: string;
  email?: string;
  password?: string;
}

const TOKEN_STORAGE_KEY = 'holdfast_auth_token';
const FARMER_STORAGE_KEY = 'holdfast_auth_farmer';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateSignupInput(input: {
  username: string;
  email: string;
  password: string;
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const username = input.username.trim();
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (username.length < 2) {
    errors.username = 'Username must be at least 2 characters long.';
  }
  if (!email.includes('@') || !email.includes('.') || email.length < 5) {
    errors.email = 'Please enter a valid email address.';
  }
  if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters long.';
  }
  return errors;
}

export function validateLoginInput(input: {
  email: string;
  password: string;
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const email = normalizeEmail(input.email);

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!email.includes('@') || !email.includes('.')) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.password) {
    errors.password = 'Password is required.';
  }
  return errors;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredFarmer(): FarmerProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(FARMER_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FarmerProfile;
    if (parsed && typeof parsed.email === 'string' && typeof parsed.username === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthSession(auth: AuthResponse): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
  localStorage.setItem(FARMER_STORAGE_KEY, JSON.stringify(auth.farmer));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(FARMER_STORAGE_KEY);
}

/**
 * Decodes the JWT payload client-side for UI display (expiry timestamp).
 * Cryptographic verification is always performed by the backend via GET /auth/me.
 */
export function decodeTokenPayload(token: string): TokenPayloadPreview | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    const parsed = JSON.parse(json) as TokenPayloadPreview;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function getCandidateBaseUrls(primaryApiUrl: string): string[] {
  const candidates = [primaryApiUrl, CLOUD_AWS_URL, LOCAL_API_URL].map((u) =>
    u.replace(/\/+$/, '')
  );
  return Array.from(new Set(candidates));
}

async function postJsonWithFallback<T>(
  primaryApiUrl: string,
  routePath: '/auth/request-otp' | '/auth/check-bounce' | '/auth/verify-signup' | '/auth/signup' | '/auth/login',
  actionName: 'auth-request-otp' | 'auth-check-bounce' | 'auth-verify-signup' | 'auth-signup' | 'auth-login',
  payload: Record<string, unknown>
): Promise<T> {
  const bases = getCandidateBaseUrls(primaryApiUrl);
  let lastNetworkError: Error | null = null;

  for (const base of bases) {
    try {
      let res = await fetch(`${base}${routePath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      // Fallback to root dispatcher if API Gateway only exposes POST /
      if (res.status === 404) {
        res = await fetch(base, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: actionName, ...payload }),
        });
      }

      const data = (await res.json().catch(() => ({}))) as T & {
        error?: string;
      };

      if (!res.ok) {
        // If this backend responded with a domain auth error (400 / 401), surface it directly
        if (res.status >= 400 && res.status < 500 && res.status !== 404) {
          throw new Error(data.error || `Authentication failed (HTTP ${res.status})`);
        }
        lastNetworkError = new Error(data.error || `Server error (HTTP ${res.status})`);
        continue;
      }

      return data;
    } catch (err) {
      const error = err as Error;
      // Do not retry other backends on explicit validation/credential errors
      if (
        error.message &&
        !error.message.includes('Failed to fetch') &&
        !error.message.includes('NetworkError') &&
        !error.message.includes('Load failed') &&
        !error.message.includes('Server error')
      ) {
        throw error;
      }
      lastNetworkError = error;
    }
  }

  throw new Error(
    lastNetworkError?.message ||
      'Unable to reach Holdfast authentication server. Ensure backend or AWS Lambda is online.'
  );
}

async function postAuthWithFallback(
  primaryApiUrl: string,
  routePath: '/auth/verify-signup' | '/auth/signup' | '/auth/login',
  actionName: 'auth-verify-signup' | 'auth-signup' | 'auth-login',
  payload: Record<string, unknown>
): Promise<AuthResponse> {
  const data = await postJsonWithFallback<Partial<AuthResponse>>(
    primaryApiUrl,
    routePath,
    actionName,
    payload
  );

  if (!data.token || !data.farmer) {
    throw new Error('Malformed authentication response from server.');
  }

  const authData: AuthResponse = {
    token: data.token,
    farmer: data.farmer,
  };
  saveAuthSession(authData);
  return authData;
}

export async function requestSignupOtp(
  apiUrl: string,
  input: { username: string; email: string; password: string }
): Promise<RequestOtpResponse> {
  return postJsonWithFallback<RequestOtpResponse>(
    apiUrl,
    '/auth/request-otp',
    'auth-request-otp',
    {
      username: input.username.trim(),
      email: normalizeEmail(input.email),
      password: input.password,
    }
  );
}

export async function verifySignupOtp(
  apiUrl: string,
  input: { username: string; email: string; password: string; otp: string }
): Promise<AuthResponse> {
  return postAuthWithFallback(apiUrl, '/auth/verify-signup', 'auth-verify-signup', {
    username: input.username.trim(),
    email: normalizeEmail(input.email),
    password: input.password,
    otp: input.otp.trim(),
  });
}

export async function checkEmailBounce(
  apiUrl: string,
  email: string
): Promise<BounceCheckResponse> {
  try {
    return await postJsonWithFallback<BounceCheckResponse>(
      apiUrl,
      '/auth/check-bounce',
      'auth-check-bounce',
      { email: normalizeEmail(email) }
    );
  } catch {
    return { bounced: false };
  }
}

export async function registerFarmerAccount(
  apiUrl: string,
  input: { username: string; email: string; password: string; otp?: string }
): Promise<AuthResponse> {
  return postAuthWithFallback(apiUrl, '/auth/signup', 'auth-signup', {
    username: input.username.trim(),
    email: normalizeEmail(input.email),
    password: input.password,
    otp: input.otp?.trim(),
  });
}

export async function loginFarmerAccount(
  apiUrl: string,
  input: { email: string; password: string }
): Promise<AuthResponse> {
  return postAuthWithFallback(apiUrl, '/auth/login', 'auth-login', {
    email: normalizeEmail(input.email),
    password: input.password,
  });
}

export type SessionCheckResult =
  | { status: 'authenticated'; farmer: FarmerProfile }
  | { status: 'unauthorized' }
  | { status: 'offline' };

export async function verifyFarmerSession(
  apiUrl: string,
  token: string
): Promise<SessionCheckResult> {
  const bases = getCandidateBaseUrls(apiUrl);

  for (const base of bases) {
    try {
      const res = await fetch(`${base}/auth/me`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        clearAuthSession();
        return { status: 'unauthorized' };
      }

      if (res.ok) {
        const data = (await res.json()) as { farmer?: FarmerProfile };
        if (data.farmer) {
          saveAuthSession({ token, farmer: data.farmer });
          return { status: 'authenticated', farmer: data.farmer };
        }
      }
    } catch {
      // Try next candidate base URL
    }
  }

  return { status: 'offline' };
}
