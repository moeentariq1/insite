// Shared types for the pure calculation layer. No I/O lives in src/core.

export type Units = 'km' | 'mi';

/** Seconds since the start of the run, sampled every TRACK_STEP_M metres of distance. */
export type Track = readonly number[];

export interface Run {
  id: string;
  /** Start time, as a real instant. Shown in the device time zone. */
  date: Date;
  name: string;
  distM: number;
  /** Seconds from start to finish, pauses included (in a moving-time dataset, the moving seconds). */
  elapsed: number;
  /** Seconds actually moving. */
  moving: number;
  /** Apparent temperature in °C when the source has it, else null. */
  tempC: number | null;
  /** Marked as a race at the source (Strava workout type, or sample data). */
  markedRace: boolean;
  /** Start point, used to group runs into routes and to name the nearest town on the device. Never shown as coordinates. */
  start: readonly [number, number] | null;
  /** Null for runs without distance-over-time data (manual entries). */
  track: Track | null;
  /** Moving seconds at every 10 m (stops left out). Null when the source had no moving data. */
  movingTrack: Track | null;
  /** Strava's own best efforts by distance in metres (elapsed time). Null when not fetched. */
  stravaBests: Readonly<Record<number, Effort>> | null;
  /** Named route for sample data; real runs are grouped by start point instead. */
  routeName: string | null;
}

/** Choices the runner made about their own runs. Kept apart from fetched data. */
export interface Edits {
  hidden: string[];
  /** true marks a race, false un-marks one Strava marked. */
  raceMarks: Record<string, boolean>;
  /** Runs whose fast stretch the runner confirmed is real, not a GPS error. */
  confirmed: string[];
  shownDistances: DistanceKey[];
  units: Units;
  /** The runner's own names for places, by place key. */
  placeNames: Record<string, string>;
  /** Which clock times and bests use. */
  timing: Timing;
}

/** Elapsed counts every second from start to finish (Strava's best efforts and races); moving leaves out stops. */
export type Timing = 'elapsed' | 'moving';

export const DISTANCE_KEYS = ['1k', 'mile', '3k', '5k', '10k', '15k', 'half', 'marathon'] as const;
export type DistanceKey = typeof DISTANCE_KEYS[number];

export interface Distance {
  /** 'custom' for a distance the runner typed in (its metres are in the URL). */
  key: DistanceKey | 'custom';
  label: string;
  m: number;
  /** Whole runs of about this length, for the "Only ~5k runs" filter. */
  onlyRange: readonly [number, number];
  /** Just short of the distance: shown greyed with an estimate, never a best. */
  near: readonly [number, number];
}

/** One of the built-in distances (never 'custom'). */
export type StandardDistance = Distance & { key: DistanceKey };

export interface Route {
  key: string;
  name: string;
  runCount: number;
}

export interface Dataset {
  runs: readonly Run[];
  now: Date;
  hidden: ReadonlySet<string>;
  races: ReadonlySet<string>;
  confirmed: ReadonlySet<string>;
  routeOf: ReadonlyMap<string, string>;
  routes: readonly Route[];
  /** Runs at least this long count as long runs. Infinity until there is enough history. */
  longThresholdM: number;
  timing: Timing;
}

export type Period = '4w' | '3m' | 'year' | 'all' | 'custom';
export type RunType = 'all' | 'race' | 'long';

export interface Filters {
  period: Period;
  /** Custom range, months as YYYY-MM, inclusive. */
  from: string | null;
  to: string | null;
  only: boolean;
  route: string | null;
  hot: boolean;
  type: RunType;
  showHidden: boolean;
}

export interface Effort {
  time: number;
  startM: number;
}
