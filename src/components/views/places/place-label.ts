import type { Place } from '@/core/places';

const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en-GB'], { type: 'region' }) : null;

export function countryName(code: string): string {
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** The runner's own name if they gave one, else the town, else what kind of runs these are. */
export function placeLabel(place: Place, names: Record<string, string>): string {
  const own = names[place.key];
  if (own) return own;
  if (place.town) return place.town.name;
  return place.kind === 'away' ? 'Away from towns' : 'No GPS';
}
