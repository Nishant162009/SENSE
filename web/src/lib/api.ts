// Public base URL of the SENSE server. Contains no secrets.
export const API_BASE: string =
  ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '') ||
  'http://localhost:8787';
