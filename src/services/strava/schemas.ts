// Shapes of the Strava responses we use, validated at the boundary. Unknown fields are dropped.
import { z } from 'zod';

export const tokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_at: z.number().int(),
  athlete: z.object({ id: z.number().int(), firstname: z.string().nullish() }).optional(),
});
export type TokenResponse = z.infer<typeof tokenResponseSchema>;

export const RUN_SPORT_TYPES = ['Run', 'TrailRun', 'VirtualRun'] as const;

export const summaryActivitySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  type: z.string(),
  sport_type: z.string().optional(),
  start_date: z.string(),
  distance: z.number(),
  moving_time: z.number(),
  elapsed_time: z.number(),
  workout_type: z.number().nullish(),
  start_latlng: z.array(z.number()).nullish(),
  average_temp: z.number().nullish(),
  manual: z.boolean().optional(),
});
export type SummaryActivity = z.infer<typeof summaryActivitySchema>;

export const streamsSchema = z.object({
  distance: z.object({ data: z.array(z.number()) }).optional(),
  time: z.object({ data: z.array(z.number()) }).optional(),
});

/** The part of a detailed activity we read: its two clocks and Strava's own best efforts (elapsed seconds). */
export const activityDetailSchema = z.object({
  elapsed_time: z.number().min(0),
  moving_time: z.number().min(0),
  best_efforts: z.array(z.object({
    name: z.string(),
    elapsed_time: z.number().positive(),
    start_index: z.number().int().min(0),
  })).nullish(),
});

/** Strava's best-effort names for the distances Insite ranks, in metres (matching DISTANCES). */
export const STRAVA_BEST_EFFORT_M: Readonly<Record<string, number>> = {
  '1K': 1000, '1 mile': 1609, '5K': 5000, '10K': 10000, '15K': 15000, 'Half-Marathon': 21097, 'Marathon': 42195,
};

/** Strava marks a run as a race with workout_type 1. */
export const STRAVA_RACE_WORKOUT = 1;

/** What the browser receives for each run: only the fields the app shows or computes with. */
export const clientActivitySchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  distM: z.number(),
  moving: z.number(),
  elapsed: z.number(),
  race: z.boolean(),
  start: z.tuple([z.number(), z.number()]).nullable(),
  tempC: z.number().nullable(),
  manual: z.boolean(),
});
export type ClientActivity = z.infer<typeof clientActivitySchema>;

export const activitiesPageSchema = z.object({
  activities: z.array(clientActivitySchema),
  /** Raw page length from Strava, so the client knows whether another page exists. */
  pageSize: z.number().int(),
});
export type ActivitiesPage = z.infer<typeof activitiesPageSchema>;

export const trackResponseSchema = z.object({
  track: z.array(z.number()).nullable(),
  moving: z.array(z.number()).nullable(),
  bests: z.array(z.object({ m: z.number().positive(), time: z.number().positive(), startM: z.number().min(0) })),
});
export type TrackResponse = z.infer<typeof trackResponseSchema>;

export function toClientActivity(a: SummaryActivity): ClientActivity {
  const ll = a.start_latlng;
  return {
    id: String(a.id),
    name: a.name,
    startDate: a.start_date,
    distM: a.distance,
    moving: a.moving_time,
    elapsed: a.elapsed_time,
    race: a.workout_type === STRAVA_RACE_WORKOUT,
    start: ll && ll.length === 2 ? [ll[0], ll[1]] : null,
    tempC: a.average_temp ?? null,
    manual: a.manual ?? false,
  };
}

export function isRun(a: SummaryActivity): boolean {
  const t = a.sport_type ?? a.type;
  return (RUN_SPORT_TYPES as readonly string[]).includes(t);
}
