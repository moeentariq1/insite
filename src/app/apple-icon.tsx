import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Same figure as icon.svg (a runner's quad stretch), black on white: iOS ignores SVG icons and needs a solid background. */
const LIMBS = [
  'M262 158 L256 286',
  'M256 286 L262 368 L266 448 L302 450',
  'M256 286 L220 364 L172 298 L164 278',
  'M260 188 L214 236 L180 290',
  'M260 188 L312 222 L356 194',
];

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <svg width="150" height="150" viewBox="66 69 400 400">
          <g transform="translate(6 0)" stroke="#000" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {LIMBS.map(d => <path key={d} d={d} />)}
          </g>
          <circle cx="274" cy="112" r="38" fill="#000" />
        </svg>
      </div>
    ),
    size,
  );
}
