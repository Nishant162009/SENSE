// Public base URL of the SENSE server. Contains no secrets.
// Forgiving about how it is typed in a hosting dashboard: surrounding spaces, trailing slashes and a missing https:// are fixed.
const raw = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim().replace(/\/+$/, '');
export const API_BASE: string = (raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw) || 'http://localhost:8787';
