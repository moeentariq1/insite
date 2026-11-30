import Link from 'next/link';

/** The app icon: a runner's quad stretch (same figure as src/app/icon.svg), drawn in the text colour. */
export function StretchMark() {
  return (
    <svg className="mark" viewBox="66 69 400 400" aria-hidden="true">
      <g transform="translate(6 0)" stroke="currentColor" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M262 158 L256 286" />
        <path d="M256 286 L262 368 L266 448 L302 450" />
        <path d="M256 286 L220 364 L172 298 L164 278" />
        <path d="M260 188 L214 236 L180 290" />
        <path d="M260 188 L312 222 L356 194" />
      </g>
      <circle cx="274" cy="112" r="40" fill="currentColor" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link className="wordmark" href="/" aria-label="Insite, home">
      <StretchMark />
      Insite
    </Link>
  );
}
