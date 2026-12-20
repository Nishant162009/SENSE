// Decorative illustrations. All are hidden from assistive technology.
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" fill="none">
      <rect width="48" height="48" rx="15" fill="var(--accent)" />
      <path d="M9 26h6l3-9 5 17 5-22 4 14h7" stroke="var(--accent-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="38" cy="12" r="4" fill="#f6e7a8" />
    </svg>
  );
}
