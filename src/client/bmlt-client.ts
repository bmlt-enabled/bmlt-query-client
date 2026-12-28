/**
 * Main BMLT client class for querying BMLT servers
 */

import { GeocodingService } from '../services/geocoding';
import {
  BmltDataFormat,
  BmltEndpoint,
  BmltError,
  Meeting,
  TsmlMeeting,
  Format,
  MeetingsWithFormats,
  ServiceBody,
  Change,
  ServerInfo,
  CoverageArea,
  FieldKey,
  FieldValue,
  SearchResultsParams,
  GeographicSearchParams,
  FormatsParams,
  ServiceBodiesParams,
  ChangesParams,
  FieldValuesParams,
  NAWSDumpParams,
  GeocodeOptions,
  RateLimitOptions,
  Coordinates,
} from '../types';
import {
  buildBmltURL,
  validateEndpointFormat,
  validateServerURL,
  validateCoordinates,
  validateRadius,
} from '../utils/url-builder';
import { ErrorHandler } from '../utils/errors';
import { defaultUserAgent, userAgentHeaders } from '../utils/user-agent';
import { transformMeeting, transformServerInfo, transformCoverageArea } from '../utils/transforms';

export interface BmltClientOptions {
  /** Server URL */
  serverURL: string;

  /** Default data format */
  defaultFormat?: BmltDataFormat;

  /**
   * How long to wait for the server, in milliseconds. The clock restarts whenever data
   * arrives, so a slow download that keeps moving is not cut off, but a stalled one is.
   */
  timeout?: number;

  /** User agent string. Default: the browser's own, or this library's name and version elsewhere */
  userAgent?: string;

  /** Geocoding options */
  geocodingOptions?: GeocodeOptions & RateLimitOptions;

  /** Enable automatic geocoding for address searches */
  enableGeocoding?: boolean;
}

/** Read a response body, calling onData for every chunk that arrives */
async function readBody(response: Response, onData: () => void): Promise<string> {
  if (!response.body) return response.text();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    onData();
    text += decoder.decode(value, { stream: true });
  }
}

/** Meetings to look for when a coordinate search gives no radius (BMLT auto-radius) */
const DEFAULT_NEAREST_MEETINGS = 10;

/**
 * The server answers a coordinate search that has no radius with an empty list, so ask
 * for the nearest meetings instead. Requesting a distance field is the one case where
 * the server accepts a missing radius, so that is left alone.
 */
function withDefaultRadius(params: SearchResultsParams): SearchResultsParams {
  const { lat_val, long_val, geo_width, geo_width_km, data_field_key } = params;
  if (lat_val === undefined || long_val === undefined) return params;
  if (geo_width !== undefined || geo_width_km !== undefined) return params;

  const fields = data_field_key?.split(',') ?? [];
  if (fields.includes('distance_in_miles') || fields.includes('distance_in_km')) return params;

  return { ...params, geo_width: -DEFAULT_NEAREST_MEETINGS };
}

export class BmltClient {
  private timeout: number;
  private userAgent: string;
  private readonly geocodingService?: GeocodingService;
  private serverURL: string;
  private defaultFormat: BmltDataFormat;

  constructor(options: BmltClientOptions) {
    const {
      serverURL,
      defaultFormat = BmltDataFormat.JSON,
      timeout = 30000,
      userAgent = defaultUserAgent(),
      geocodingOptions = {},
      enableGeocoding = true,
    } = options;

    // Validate and normalize server URL
    this.serverURL = validateServerURL(serverURL);
    this.defaultFormat = defaultFormat;
    this.timeout = timeout;
    this.userAgent = userAgent;

    // Initialize geocoding service if enabled
    if (enableGeocoding) {
      this.geocodingService = new GeocodingService({ userAgent, ...geocodingOptions });
    }
  }

  /**
   * Fetch a URL and parse the response according to format
   */
  private async fetchAndParse<T>(
    url: string,
    format: BmltDataFormat,
    parameters: Record<string, unknown> = {}
  ): Promise<T> {
    let response: Response | undefined;

    try {
      const controller = new AbortController();
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const restartTimeout = () => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => controller.abort(), this.timeout);
      };
      let responseText: string;

      restartTimeout();
      try {
        response = await fetch(url, {
          method: 'GET',
          headers: userAgentHeaders(this.userAgent),
          signal: controller.signal,
        });
        restartTimeout();
        responseText = await readBody(response, restartTimeout);
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        throw ErrorHandler.handleErrorResponse(response, responseText);
      }

      if (format === BmltDataFormat.CSV) return responseText as T;

      if (format === BmltDataFormat.JSONP) {
        const callbackName = (parameters.callback as string) || 'callback';
        const jsonMatch = responseText.match(new RegExp(`${callbackName}\\((.+)\\);?$`));
        if (!jsonMatch) throw new Error('Invalid JSONP response format');
        return JSON.parse(jsonMatch[1]) as T;
      }

      if (format === BmltDataFormat.JSON || format === BmltDataFormat.TSML) {
        return JSON.parse(responseText) as T;
      }

      return responseText as T;
    } catch (error) {
      throw ErrorHandler.handleFetchError(error, response);
    }
  }

  /**
   * Make a request to the BMLT API
   */
  private async makeRequest<T>(
    endpoint: BmltEndpoint,
    parameters: Record<string, unknown> = {},
    format: BmltDataFormat = this.defaultFormat
  ): Promise<T> {
    validateEndpointFormat(endpoint, format);
    const url = buildBmltURL({ serverURL: this.serverURL, format, endpoint, parameters });
    return this.fetchAndParse<T>(url, format, parameters);
  }

  /**
   * Execute a raw BMLT query string against the server.
   *
   * Pass the query exactly as you'd append it to a BMLT URL.  The switcher
   * can be written with or without the key name:
   *
   *   // bare endpoint name — most common shorthand
   *   client.rawQuery('GetSearchResults&venue_types=2&meeting_key=location_nation&meeting_key_value[]=USA&meeting_key_value[]=US')
   *
   *   // explicit switcher= key also works
   *   client.rawQuery('switcher=GetSearchResults&venue_types=2')
   */
  async rawQuery<T = unknown>(
    queryString: string,
    format: BmltDataFormat = this.defaultFormat
  ): Promise<T> {
    const baseURL = this.serverURL.endsWith('/') ? this.serverURL : `${this.serverURL}/`;
    const endpointURL = `${baseURL}client_interface/${format}/`;

    // If the first token has no '=' it is a bare endpoint name; prepend switcher=
    const firstSegment = queryString.split('&')[0];
    const normalized = firstSegment.includes('=') ? queryString : `switcher=${queryString}`;

    return this.fetchAndParse<T>(`${endpointURL}?${normalized}`, format);
  }

  /**
   * Search for meetings.
   *
   * Always resolves to meetings only: `get_used_formats` is ignored here because it changes
   * the response shape. Use searchMeetingsWithFormats() for meetings and formats, or
   * searchFormats() for formats only.
   *
   * A search by `lat_val`/`long_val` without a radius returns roughly the nearest 10 meetings.
   *
   * With the TSML format the meetings are returned as TsmlMeeting, exactly as the server sent them.
   */
  async searchMeetings(
    params: SearchResultsParams & { format: BmltDataFormat.TSML }
  ): Promise<TsmlMeeting[]>;
  async searchMeetings(params?: SearchResultsParams): Promise<Meeting[]>;
  async searchMeetings(params: SearchResultsParams = {}): Promise<Meeting[] | TsmlMeeting[]> {
    const {
      format = this.defaultFormat,
      get_used_formats: _usedFormats,
      get_formats_only: formatsOnly,
      ...searchParams
    } = params;
    if (formatsOnly) {
      throw new Error('get_formats_only returns no meetings. Use searchFormats() instead');
    }
    const result = await this.makeRequest<unknown[]>(
      BmltEndpoint.GET_SEARCH_RESULTS,
      { ...withDefaultRadius(searchParams) },
      format
    );
    if (format === BmltDataFormat.TSML) return result as TsmlMeeting[];
    return result.map(transformMeeting);
  }

  /**
   * Search for meetings and return both meetings and the formats they reference in a
   * single request. Uses get_used_formats=true so the server wraps the response as
   * { meetings: Meeting[], formats: Format[] } instead of a bare Meeting[].
   *
   * This replaces the common pattern of Promise.all([getFormats(), searchMeetings()])
   * with a single round-trip, which matters for large servers where getFormats() can
   * return hundreds of unused format records.
   */
  async searchMeetingsWithFormats(
    params: Omit<SearchResultsParams, 'get_used_formats' | 'get_formats_only'> = {}
  ): Promise<MeetingsWithFormats> {
    const { format = this.defaultFormat, ...searchParams } = params;
    const result = await this.makeRequest<{ meetings: unknown[]; formats: Format[] } | []>(
      BmltEndpoint.GET_SEARCH_RESULTS,
      { ...withDefaultRadius(searchParams), get_used_formats: true },
      format
    );
    // The server sends a bare [] when a required filter is missing
    if (Array.isArray(result)) return { meetings: [], formats: [] };
    return {
      meetings: result.meetings.map(transformMeeting),
      formats: result.formats,
    };
  }

  /**
   * Get only the formats used by the meetings matching a search
   */
  async searchFormats(
    params: Omit<SearchResultsParams, 'get_used_formats' | 'get_formats_only'> = {}
  ): Promise<Format[]> {
    const { format = this.defaultFormat, ...searchParams } = params;
    const result = await this.makeRequest<{ formats: Format[] } | []>(
      BmltEndpoint.GET_SEARCH_RESULTS,
      { ...withDefaultRadius(searchParams), get_formats_only: true },
      format
    );
    return Array.isArray(result) ? [] : result.formats;
  }

  /**
   * Search for meetings by geographic location using geocoding.
   * A negative whole-number radius finds roughly that many of the nearest meetings
   * (BMLT auto-radius). Without a radius, roughly the nearest 10 are returned.
   */
  async searchMeetingsByAddress(params: GeographicSearchParams): Promise<Meeting[]> {
    if (!this.geocodingService) {
      throw new Error('Geocoding is not enabled. Initialize client with enableGeocoding: true');
    }

    const { address, radiusMiles, radiusKm, sortByDistance = true, searchParams = {} } = params;

    // Geocode the address
    const geocodeResult = await this.geocodingService.geocode(address);

    // Build search parameters with coordinates
    const geoSearchParams: SearchResultsParams = {
      ...searchParams,
      lat_val: geocodeResult.coordinates.latitude,
      long_val: geocodeResult.coordinates.longitude,
      sort_results_by_distance: sortByDistance,
    };

    // Add radius parameter
    if (radiusMiles !== undefined) {
      validateRadius(radiusMiles);
      geoSearchParams.geo_width = radiusMiles;
    } else if (radiusKm !== undefined) {
      validateRadius(radiusKm);
      geoSearchParams.geo_width_km = radiusKm;
    }

    return this.searchMeetings(geoSearchParams);
  }

  /**
   * Search for meetings by coordinates.
   * A negative whole-number radius finds roughly that many of the nearest meetings
   * (BMLT auto-radius). Without a radius, roughly the nearest 10 are returned.
   */
  async searchMeetingsByCoordinates(
    coordinates: Coordinates,
    radiusMiles?: number,
    radiusKm?: number,
    searchParams: Omit<
      SearchResultsParams,
      'lat_val' | 'long_val' | 'geo_width' | 'geo_width_km'
    > = {}
  ): Promise<Meeting[]> {
    validateCoordinates(coordinates.latitude, coordinates.longitude);

    const geoSearchParams: SearchResultsParams = {
      ...searchParams,
      lat_val: coordinates.latitude,
      long_val: coordinates.longitude,
      sort_results_by_distance: true,
    };

    if (radiusMiles !== undefined) {
      validateRadius(radiusMiles);
      geoSearchParams.geo_width = radiusMiles;
    } else if (radiusKm !== undefined) {
      validateRadius(radiusKm);
      geoSearchParams.geo_width_km = radiusKm;
    }

    return this.searchMeetings(geoSearchParams);
  }

  /**
   * Get available meeting formats
   */
  async getFormats(params: FormatsParams = {}): Promise<Format[]> {
    const { format = this.defaultFormat, ...formatParams } = params;
    return this.makeRequest<Format[]>(BmltEndpoint.GET_FORMATS, formatParams, format);
  }

  /**
   * Get service bodies
   */
  async getServiceBodies(params: ServiceBodiesParams = {}): Promise<ServiceBody[]> {
    const { format = this.defaultFormat, ...serviceParams } = params;
    return this.makeRequest<ServiceBody[]>(BmltEndpoint.GET_SERVICE_BODIES, serviceParams, format);
  }

  /**
   * Get meeting changes within a date range
   */
  async getChanges(params: ChangesParams = {}): Promise<Change[]> {
    const { format = this.defaultFormat, ...changeParams } = params;
    return this.makeRequest<Change[]>(BmltEndpoint.GET_CHANGES, changeParams, format);
  }

  /**
   * Get available field keys
   */
  async getFieldKeys(): Promise<FieldKey[]> {
    return this.makeRequest<FieldKey[]>(BmltEndpoint.GET_FIELD_KEYS);
  }

  /**
   * Get field values for a specific field key
   */
  async getFieldValues(params: FieldValuesParams): Promise<FieldValue[]> {
    const { format = this.defaultFormat, ...fieldParams } = params;
    return this.makeRequest<FieldValue[]>(BmltEndpoint.GET_FIELD_VALUES, fieldParams, format);
  }

  /**
   * Get NAWS dump for a service body (CSV format only)
   */
  async getNAWSDump(params: NAWSDumpParams): Promise<string> {
    return this.makeRequest<string>(BmltEndpoint.GET_NAWS_DUMP, params, BmltDataFormat.CSV);
  }

  /**
   * Get server information
   */
  async getServerInfo(): Promise<ServerInfo> {
    const result = await this.makeRequest<unknown[]>(BmltEndpoint.GET_SERVER_INFO);
    return transformServerInfo(result[0]);
  }

  /**
   * Get server coverage area
   */
  async getCoverageArea(): Promise<CoverageArea> {
    const result = await this.makeRequest<unknown[]>(BmltEndpoint.GET_COVERAGE_AREA);
    return transformCoverageArea(result[0]);
  }

  /**
   * Geocode an address using the built-in geocoding service
   */
  async geocodeAddress(address: string, options?: Partial<GeocodeOptions>) {
    if (!this.geocodingService) {
      throw new Error('Geocoding is not enabled. Initialize client with enableGeocoding: true');
    }

    return this.geocodingService.geocode(address, options);
  }

  /**
   * Reverse geocode coordinates to an address
   */
  async reverseGeocode(coordinates: Coordinates, options?: Partial<GeocodeOptions>) {
    if (!this.geocodingService) {
      throw new Error('Geocoding is not enabled. Initialize client with enableGeocoding: true');
    }

    return this.geocodingService.reverseGeocode(coordinates, options);
  }

  /**
   * Get the server URL
   */
  getServerURL(): string {
    return this.serverURL;
  }

  /**
   * Update the server URL
   */
  setServerURL(url: string): void {
    this.serverURL = validateServerURL(url);
  }

  /**
   * Get the default data format
   */
  getDefaultFormat(): BmltDataFormat {
    return this.defaultFormat;
  }

  /**
   * Set the default data format
   */
  setDefaultFormat(format: BmltDataFormat): void {
    this.defaultFormat = format;
  }

  /**
   * Get geocoding service statistics
   */
  getGeocodingStats() {
    if (!this.geocodingService) {
      return null;
    }

    return {
      queueSize: this.geocodingService.getQueueSize(),
      pendingCount: this.geocodingService.getPendingCount(),
    };
  }

  /**
   * Clear the geocoding queue
   */
  clearGeocodingQueue(): void {
    if (this.geocodingService) {
      this.geocodingService.clearQueue();
    }
  }

  /**
   * Get the current user agent string
   */
  getUserAgent(): string {
    return this.userAgent;
  }

  /**
   * Set the user agent string for HTTP requests
   */
  setUserAgent(userAgent: string): void {
    if (!userAgent || userAgent.trim().length === 0) {
      throw new Error('User agent must be a non-empty string');
    }
    this.userAgent = userAgent.trim();

    // Also update the geocoding service user agent if it exists
    if (this.geocodingService) {
      this.geocodingService.setUserAgent(this.userAgent);
    }
  }

  /**
   * Get the current timeout setting
   */
  getTimeout(): number {
    return this.timeout;
  }

  /**
   * Set the timeout for HTTP requests
   */
  setTimeout(timeout: number): void {
    if (!Number.isInteger(timeout) || timeout <= 0) {
      throw new Error('Timeout must be a positive integer');
    }
    this.timeout = timeout;
  }
}
