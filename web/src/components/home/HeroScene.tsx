import { useEffect, useRef } from 'react';
import { useSettings } from '../../context/SettingsContext';

/**
 * Original hero illustration: tangled pages, charts and diagrams on the left pass through a glass lens
 * and come out the other side as clear text, a simple audio wave and a plain-language answer.
 * Built from SVG with layered depth. The layers drift slightly with the pointer unless motion is reduced.
 */
export default function HeroScene() {
  const ref = useRef<HTMLElement>(null);
  const { settings } = useSettings();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const device = window.matchMedia('(prefers-reduced-motion: reduce)');
    const still = settings.motion === 'reduce' || (settings.motion === 'system' && device.matches);
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
    if (still) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', String(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))));
      el.style.setProperty('--py', String(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))));
    };
    const leave = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
    };
    window.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, [settings.motion]);

  const layer = (d: number) => ({
    transform: `translate(calc(var(--px, 0) * ${d}px), calc(var(--py, 0) * ${d * 0.7}px))`,
    transition: 'transform 0.4s ease-out',
  });

  const squiggle = (x: number, y: number, n: number) => `M${x} ${y} ${Array.from({ length: n }, (_, i) => (i === 0 ? 'q6 -7 12 0' : 't12 0')).join(' ')}`;

  return (
    <figure
      ref={ref}
      role="img"
      aria-label="Illustration: tangled pages, charts and diagrams pass through a glass lens and come out as clear text, an audio wave and a simple answer."
      className="art relative m-0 w-full"
    >
      <svg viewBox="0 0 560 540" className="h-auto w-full overflow-visible" aria-hidden="true" focusable="false">
        <defs>
          <filter id="hs-shadow" x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#172b49" floodOpacity="0.2" />
          </filter>
        </defs>

        {/* ground shapes */}
        <g style={layer(4)}>
          <path d="M58 300C40 160 190 60 330 80c150 20 210 150 170 270-40 120-200 170-330 120C100 440 70 380 58 300Z" fill="var(--ill-soft)" />
          <circle cx="462" cy="96" r="46" fill="var(--ill-butter)" />
        </g>

        {/* the tangle: pages, a chart, a diagram */}
        <g style={layer(10)}>
          <g transform="translate(34 118) rotate(-14)" filter="url(#hs-shadow)">
            <rect width="160" height="200" rx="12" fill="var(--ill-page)" stroke="var(--ill-line)" strokeWidth="2" />
            <g fill="none" stroke="var(--ill-line)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 30h60" strokeWidth="6" />
              {[56, 78, 100, 122, 144, 166].map((y, i) => <path key={y} d={squiggle(18, y, 10 - (i % 3))} />)}
            </g>
          </g>
          <g transform="translate(130 262) rotate(9)" filter="url(#hs-shadow)">
            <rect width="156" height="128" rx="12" fill="var(--ill-page)" stroke="var(--ill-line)" strokeWidth="2" />
            <path d="M18 104h120M18 18v86" stroke="var(--ill-line)" strokeWidth="3" strokeLinecap="round" fill="none" />
            {[[30, 46], [52, 70], [74, 30], [96, 58], [118, 82]].map(([x, h], i) => (
              <rect key={x} x={x} y={104 - h} width="14" height={h} rx="3" fill={i % 2 ? 'var(--ill-sky)' : 'var(--ill-line)'} />
            ))}
          </g>
          <g transform="translate(14 318) rotate(-7)" filter="url(#hs-shadow)">
            <rect width="134" height="122" rx="12" fill="var(--ill-page)" stroke="var(--ill-line)" strokeWidth="2" />
            <g fill="none" stroke="var(--ill-line)" strokeWidth="3" strokeLinecap="round">
              <path d="M30 34L70 84M70 84L104 30M30 34L104 30M70 84L62 108" />
            </g>
            {[[30, 34], [70, 84], [104, 30], [62, 108]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="9" fill="var(--ill-sky)" stroke="var(--ill-line)" strokeWidth="2.5" />)}
          </g>
        </g>

        {/* dotted paths through the lens to the results */}
        <g style={layer(16)} fill="none" stroke="var(--ill-ink)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9">
          <path d="M372 256C404 232 392 170 372 150" />
          <path d="M376 276C408 276 410 278 420 280" />
          <path d="M372 300C404 330 396 380 372 396" />
        </g>

        {/* the lens */}
        <g style={layer(24)}>
          <g filter="url(#hs-shadow)">
            <path d="M338 336L412 410" stroke="var(--ill-ink)" strokeWidth="18" strokeLinecap="round" />
            <circle cx="286" cy="282" r="96" fill="var(--ill-sky)" fillOpacity="0.5" stroke="var(--ill-ink)" strokeWidth="4" />
          </g>
          <circle cx="286" cy="282" r="80" fill="var(--ill-page)" fillOpacity="0.55" />
          <path d="M224 236A80 80 0 0 1 292 202" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="6" strokeLinecap="round" />
          <rect x="236" y="262" width="104" height="22" rx="4" fill="var(--ill-butter)" />
          <g stroke="var(--ill-ink)" strokeWidth="5" strokeLinecap="round">
            <path d="M236 244h84" /><path d="M236 273h104" /><path d="M236 302h70" />
          </g>
        </g>

        {/* the results */}
        <g style={layer(34)}>
          <g transform="translate(372 64) rotate(4)" filter="url(#hs-shadow)">
            <rect width="156" height="112" rx="20" fill="var(--ill-butter)" stroke="var(--ill-ink)" strokeWidth="3" />
            <text x="20" y="72" fontFamily="Fraunces, Georgia, serif" fontSize="58" fill="#172b49">Aa</text>
            <g stroke="#172b49" strokeWidth="5" strokeLinecap="round"><path d="M92 40h44" /><path d="M92 58h34" /><path d="M92 76h40" /></g>
          </g>
          <g transform="translate(398 214)" filter="url(#hs-shadow)">
            <rect width="148" height="96" rx="20" fill="var(--ill-sky)" stroke="var(--ill-ink)" strokeWidth="3" />
            <circle cx="30" cy="48" r="16" fill="#172b49" />
            <path d="M25 40l14 8-14 8z" fill="#fafaf5" />
            <g stroke="#172b49" strokeWidth="6" strokeLinecap="round">
              {[[62, 14], [76, 30], [90, 20], [104, 38], [118, 16], [132, 26]].map(([x, h]) => <path key={x} d={`M${x} ${48 - h / 2}v${h}`} />)}
            </g>
          </g>
          <g transform="translate(364 346) rotate(-3)" filter="url(#hs-shadow)">
            <rect width="170" height="118" rx="20" fill="var(--ill-page)" stroke="var(--ill-ink)" strokeWidth="3" />
            <rect x="18" y="18" width="62" height="24" rx="12" fill="#172b49" />
            <circle cx="32" cy="30" r="5" fill="#f6e7a8" />
            <rect x="88" y="18" width="62" height="24" rx="12" fill="none" stroke="var(--ill-ink)" strokeWidth="2.5" />
            <g stroke="var(--ill-ink)" strokeWidth="5" strokeLinecap="round"><path d="M18 66h120" /><path d="M18 84h96" /><path d="M18 102h68" /></g>
          </g>
        </g>
      </svg>
    </figure>
  );
}
