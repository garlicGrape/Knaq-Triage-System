export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
export const API_TOKEN = process.env.NEXT_PUBLIC_API_TOKEN ?? 'token-alice';

export function authHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${API_TOKEN}` };
}
