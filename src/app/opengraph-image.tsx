import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'Insite: every PB attempt, lined up, from 1k to the marathon, with any two runs compared km by km';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const ROWS: readonly [string, string, string][] = [
  ['1', '27:00', 'Best'],
  ['2', '27:32', '+32s'],
  ['3', '27:56', '+56s'],
];

// Archivo Black (SIL OFL, licence in assets/). Satori needs TTF, not the woff2 next/font serves.
const archivoBlack = await readFile(join(process.cwd(), 'assets/ArchivoBlack-Regular.ttf'));

/** Link preview: the ranked-list idea in one picture, in the light Race Bib colours (Moeen wants it light). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#ececea', color: '#0d0d0d', padding: 64, fontFamily: 'Archivo Black' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 560 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 40, fontWeight: 800 }}>
            {/* The stick-runner mark, same paths as StretchMark in components/shell/Wordmark.tsx. */}
            <svg width="56" height="56" viewBox="66 69 400 400">
              <g transform="translate(6 0)" stroke="#0d0d0d" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <path d="M262 158 L256 286" />
                <path d="M256 286 L262 368 L266 448 L302 450" />
                <path d="M256 286 L220 364 L172 298 L164 278" />
                <path d="M260 188 L214 236 L180 290" />
                <path d="M260 188 L312 222 L356 194" />
              </g>
              <circle cx="274" cy="112" r="40" fill="#0d0d0d" />
            </svg>
            Insite
          </div>
          <div style={{ display: 'flex', fontSize: 72, lineHeight: 1.02 }}>Every PB attempt, lined up.</div>
          <div style={{ display: 'flex', fontSize: 28, color: '#3d3d3b', lineHeight: 1.3 }}>Bests from 1k to the marathon, ranked. Any two runs compared km by km.</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18, marginLeft: 'auto', width: 460 }}>
          {ROWS.map(([rank, time, gap]) => (
            <div key={rank} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '22px 28px', border: '3px solid #0d0d0d', borderRadius: 8, background: rank === '1' ? '#ffe600' : '#ffffff', color: '#0d0d0d' }}>
              <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, width: 40 }}>{rank}</div>
              <div style={{ display: 'flex', fontSize: 64, fontWeight: 800 }}>{time}</div>
              <div style={{ display: 'flex', fontSize: 28, fontWeight: 700, marginLeft: 'auto' }}>{gap}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Archivo Black', data: archivoBlack, style: 'normal', weight: 400 }] },
  );
}
