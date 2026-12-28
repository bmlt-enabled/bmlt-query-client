/**
 * Response types for BMLT API endpoints
 */

import { Coordinates } from './base';

export interface Meeting {
  /** Meeting ID */
  id_bigint: string;

  /** Weekday (1=Sunday, 7=Saturday) */
  weekday_tinyint: number;

  /** Venue type (1=In-person, 2=Virtual, 3=Hybrid) */
  venue_type: number;

  /** Start time (24-hour format HH:MM:SS) */
  start_time: string;

  /** Duration time (HH:MM:SS) */
  duration_time: string;

  /** Time zone */
  time_zone?: string;

  /** Meeting name */
  meeting_name: string;

  /** Location text */
  location_text: string;

  /** Location info */
  location_info?: string;

  /** Location street address */
  location_street?: string;

  /** Location neighborhood */
  location_neighborhood?: string;

  /** Location borough */
  location_municipality?: string;

  /** Location city/town */
  location_city_subsection?: string;

  /** Location postal code */
  location_postal_code_1?: string;

  /** Location province/state */
  location_province?: string;

  /** Location sub province/county */
  location_sub_province?: string;

  /** Location nation */
  location_nation?: string;

  /** Latitude */
  latitude: number;

  /** Longitude */
  longitude: number;

  /** Published status (0=unpublished, 1=published) */
  published: number;

  /** Email contact */
  email_contact?: string;

  /** World Committee Code */
  worldid_mixed?: string;

  /** Service body ID */
  service_body_bigint: string;

  /** Service body Name */
  service_body_name?: string;

  /** Shared group ID */
  shared_group_id_bigint?: string;

  /** Meeting formats (comma-separated format key strings, e.g. "O,D,NS,FD") */
  formats: string;

  /** Meeting formats (comma-separated format IDs) */
  format_shared_id_list?: string;

  /** Language enum (e.g. "en") */
  lang_enum?: string;

  /** Meeting comments */
  comments?: string;

  /** Virtual meeting URL */
  virtual_meeting_link?: string;

  /** Virtual meeting additional info */
  virtual_meeting_additional_info?: string;

  /** Phone meeting number (may be empty string) */
  phone_meeting_number: string;

  /** Bus lines serving the meeting location (may be empty string) */
  bus_lines: string;

  /** Train lines serving the meeting location (may be empty string) */
  train_lines: string;

  /** Primary contact name (only returned to authenticated admins) */
  contact_name_1?: string;

  /** Secondary contact name (only returned to authenticated admins) */
  contact_name_2?: string;

  /** Primary contact phone (only returned to authenticated admins) */
  contact_phone_1?: string;

  /** Secondary contact phone (only returned to authenticated admins) */
  contact_phone_2?: string;

  /** Primary contact email (only returned to authenticated admins) */
  contact_email_1?: string;

  /** Secondary contact email (only returned to authenticated admins) */
  contact_email_2?: string;

  /** Admin notes (only returned to authenticated admins) */
  admin_notes?: string;

  /** Root server URI (for aggregator mode) */
  root_server_uri?: string;

  /** Root server ID (aggregator mode only) */
  root_server_id?: number;

  /**
   * The meeting's ID on its own root server (aggregator mode only, BMLT Server 4.2.9+).
   * `id_bigint` is the aggregator's ID; use this when linking back to the source server.
   */
  source_id?: number;

  /** Distance from search point in km (undefined when not a geographic search) */
  distance_in_km?: number;

  /** Distance from search point in miles (undefined when not a geographic search) */
  distance_in_miles?: number;
}

/** A meeting in the TSML format (12 Step Meeting List), from a search with `format: 'tsml'` */
export interface TsmlMeeting {
  /** Weekday (0=Sunday, 6=Saturday), unlike the 1-7 used by Meeting */
  day: number | null;
  /** Start time (HH:MM) */
  time: string | null;
  /** End time (HH:MM) */
  end_time: string | null;
  name: string;
  location: string;
  formatted_address: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  /** TSML meeting type codes */
  types: string[];
  location_notes: string;
  notes: string;
  /** "latitude,longitude", or null for virtual meetings */
  coordinates: string | null;
  slug: string;
  updated: string | null;
  /** Service body name */
  region: string;
  regions: string[];
  conference_url: string | null;
  conference_url_notes: string | null;
  conference_phone: string | null;
  conference_phone_notes: string | null;
}

export interface Format {
  /** Format ID */
  id: string;

  /** Format key string */
  key_string: string;

  /** Format name */
  name_string: string;

  /** Format description */
  description_string: string;

  /** Language */
  lang: string;

  /** World format ID (may be empty string) */
  world_id: string;

  /** Format type enum (may be empty string) */
  format_type_enum: string;

  /** Root server URI (for aggregator mode) */
  root_server_uri?: string;

  /** Root server ID (aggregator mode only) */
  root_server_id?: number;
}

export interface ServiceBody {
  /** Service body ID */
  id: string;

  /** Service body name */
  name: string;

  /** Service body description (may be empty string) */
  description: string;

  /** Service body type */
  type: string;

  /** Service body URL (may be empty string) */
  url: string;

  /** Help line (may be empty string) */
  helpline: string;

  /** World service committee code (may be empty string) */
  world_id: string;

  /** Parent service body ID ("0" for root service bodies) */
  parent_id: string;

  /** Meeting update form URL, e.g. a BMLT Workflow page (BMLT Server 4.2.9+; empty string when unset) */
  meeting_update_url?: string;

  /** Contact email (only when the server is set to include it) */
  contact_email?: string;

  /** Root server ID (aggregator mode only) */
  root_server_id?: number;
}

export interface Change {
  /** When the change was made, as a Unix timestamp in seconds */
  date_int: string;

  /** When the change was made, for display (e.g. "7:30 PM, 12/28/2026") */
  date_string: string;

  /** Change type (e.g. "comdef_change_type_new", "comdef_change_type_change", "comdef_change_type_delete") */
  change_type: string;

  /** Change ID */
  change_id: string;

  /** ID of the changed meeting */
  meeting_id: string;

  /** Meeting name, from before the change when available (may be empty string) */
  meeting_name: string;

  /** ID of the user who made the change */
  user_id: string;

  /** Name of the user who made the change (may be empty string) */
  user_name: string;

  /** Service body ID */
  service_body_id: string;

  /** Service body name (may be empty string) */
  service_body_name: string;

  /** "1" if the change left a meeting record, "0" if not (e.g. a deletion) */
  meeting_exists: string;

  /** Human-readable description of the change (may be empty string) */
  details: string;

  /** Meeting field values before and after the change; either can be missing */
  json_data: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
}

export interface ServerInfo {
  /** Server version (e.g. "4.2.0") */
  version: string;

  /** Server version as integer (e.g. 4002000) */
  versionInt: number;

  /** Supported languages, comma-separated (e.g. "da,de,el,en,es") */
  langs: string;

  /** Native language code (e.g. "en") */
  nativeLang: string;

  /** Map center longitude */
  centerLongitude: number;

  /** Map center latitude */
  centerLatitude: number;

  /** Default map zoom level */
  centerZoom: number;

  /** Default meeting duration (HH:MM:SS) */
  defaultDuration: string;

  /** Region bias for geocoding (e.g. "us") */
  regionBias: string;

  /** Character set (e.g. "UTF-8") */
  charSet: string;

  /** Distance units ("mi" or "km") */
  distanceUnits: string;

  /** Semantic admin enabled flag (0 or 1) */
  semanticAdmin: number;

  /** Number of changes tracked per meeting */
  changesPerMeeting: number;

  /** Comma-separated list of states/provinces with meetings */
  meeting_states_and_provinces: string;

  /** Comma-separated list of counties/sub-provinces with meetings */
  meeting_counties_and_sub_provinces: string;

  /** Comma-separated list of meeting fields available in search results */
  available_keys: string;

  /** Google Maps API key (null in aggregator mode) */
  google_api_key: string | null;

  /** Database migration version */
  dbVersion: string;

  /** Database table prefix */
  dbPrefix: string;

  /** PHP version running on the server */
  phpVersion: string;

  /** Whether automatic geocoding is enabled */
  auto_geocoding_enabled: boolean;

  /** Whether county auto-geocoding is enabled */
  county_auto_geocoding_enabled: boolean;

  /** Whether ZIP auto-geocoding is enabled */
  zip_auto_geocoding_enabled: boolean;

  /** Git commit hash of the server build */
  commit: string;

  /** Whether new meetings default to closed status */
  default_closed_status: boolean;

  /** Whether aggregator mode is enabled */
  aggregator_mode_enabled: boolean;
}

export interface CoverageArea {
  /** Northwest corner longitude */
  nw_corner_longitude: number;

  /** Northwest corner latitude */
  nw_corner_latitude: number;

  /** Southeast corner longitude */
  se_corner_longitude: number;

  /** Southeast corner latitude */
  se_corner_latitude: number;
}

export interface FieldKey {
  /** Field key */
  key: string;

  /** Field description */
  description: string;
}

/**
 * One distinct value of the requested field and the meetings that have it. The value is
 * under the name of the requested field, e.g. `{ location_province: 'NY', ids: '1,2,3' }`.
 */
export interface FieldValue {
  /** Comma-separated meeting IDs */
  ids: string;

  /** The value, under the requested `meeting_key`; an empty value is the string "NULL" */
  [meetingKey: string]: string;
}

/**
 * Combined response when get_used_formats=true is passed to GetSearchResults.
 * The BMLT API wraps the response in an object with separate meetings and formats arrays
 * instead of returning a bare meetings array.
 */
export interface MeetingsWithFormats {
  /** Meetings matching the search criteria */
  meetings: Meeting[];
  /** Only the formats actually referenced by the returned meetings */
  formats: Format[];
}

export interface GeocodeResult {
  /** Geocoded coordinates */
  coordinates: Coordinates;

  /** Display name of the geocoded address */
  display_name: string;

  /** Geocoding confidence (0-1) */
  confidence?: number;

  /** Address components */
  address?: {
    house_number?: string;
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}
