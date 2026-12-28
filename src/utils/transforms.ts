/**
 * Response transforms — BMLT serializes numeric fields as quoted strings.
 * These converters give consumers idiomatic typed numbers.
 */

import type { Meeting, ServerInfo, CoverageArea } from '../types/responses';

const num = (v: unknown): number => (typeof v === 'number' ? v : parseFloat(v as string));

const optNum = (v: unknown): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  return num(v);
};

const NUMBER_FIELDS = [
  'weekday_tinyint',
  'venue_type',
  'published',
  'latitude',
  'longitude',
] as const;
const DISTANCE_FIELDS = ['distance_in_km', 'distance_in_miles'] as const;

/** Convert only the fields the server sent, as data_field_key can leave any of them out */
export function transformMeeting(raw: unknown): Meeting {
  const meeting = { ...(raw as Record<string, unknown>) };
  for (const field of NUMBER_FIELDS) {
    if (field in meeting) meeting[field] = num(meeting[field]);
  }
  for (const field of DISTANCE_FIELDS) {
    if (field in meeting) meeting[field] = optNum(meeting[field]);
  }
  return meeting as unknown as Meeting;
}

export function transformServerInfo(raw: unknown): ServerInfo {
  const r = raw as Record<string, unknown>;
  return {
    ...(r as unknown as ServerInfo),
    versionInt: num(r.versionInt),
    centerLongitude: num(r.centerLongitude),
    centerLatitude: num(r.centerLatitude),
    centerZoom: num(r.centerZoom),
    semanticAdmin: num(r.semanticAdmin),
    changesPerMeeting: num(r.changesPerMeeting),
  };
}

export function transformCoverageArea(raw: unknown): CoverageArea {
  const r = raw as Record<string, unknown>;
  return {
    nw_corner_longitude: num(r.nw_corner_longitude),
    nw_corner_latitude: num(r.nw_corner_latitude),
    se_corner_longitude: num(r.se_corner_longitude),
    se_corner_latitude: num(r.se_corner_latitude),
  };
}
