/**
 * Offline tests for search requests and responses (fetch is mocked, no network).
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  BmltClient,
  BmltDataFormat,
  BmltErrorType,
  GeocodingService,
  Language,
  MeetingQueryBuilder,
  QuickSearch,
  Weekday,
  validateRadius,
} from '../src/index';
import type { Change, FieldValue } from '../src/index';

const fetchMock = vi.fn<typeof fetch>();
const client = new BmltClient({ serverURL: 'https://example.org/main_server' });
const nyc = { latitude: 40.758, longitude: -73.9855 };
const meeting = { id_bigint: '1', weekday_tinyint: '2', latitude: '40.7', longitude: '-73.9' };
const format = { id: '17', key_string: 'O' };

const respondWith = (body: unknown) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body)));
const sentParams = (call = 0) => new URL(String(fetchMock.mock.calls[call][0])).searchParams;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('QuickSearch.today()', () => {
  test.each([
    ['Sunday', 27, Weekday.SUNDAY],
    ['Monday', 28, Weekday.MONDAY],
    ['Tuesday', 29, Weekday.TUESDAY],
    ['Wednesday', 30, Weekday.WEDNESDAY],
    ['Thursday', 31, Weekday.THURSDAY],
    ['Friday', 32, Weekday.FRIDAY],
    ['Saturday', 33, Weekday.SATURDAY],
  ])('searches for %s on a %s', (_name, day, expected) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, day, 12));
    expect(new QuickSearch(client).today().getParams().weekdays).toBe(expected);
  });
});

describe('searches that include formats', () => {
  test('includeFormats().execute() returns the meetings', async () => {
    respondWith([meeting]);
    const meetings = await new MeetingQueryBuilder(client).includeFormats().execute();
    expect(meetings[0].id_bigint).toBe('1');
    expect(sentParams().has('get_used_formats')).toBe(false);
  });

  test('false leaves both format parameters out of the request', async () => {
    respondWith([meeting]);
    await client.searchMeetings({ get_used_formats: false, get_formats_only: false });
    expect(sentParams().has('get_used_formats')).toBe(false);
    expect(sentParams().has('get_formats_only')).toBe(false);
  });

  test('formatsOnly() works with executeFormats() and explains itself with execute()', async () => {
    respondWith({ formats: [format] });
    const query = new MeetingQueryBuilder(client).formatsOnly();
    expect(await query.executeFormats()).toEqual([format]);
    expect(sentParams().get('get_formats_only')).toBe('1');
    await expect(query.execute()).rejects.toThrow('searchFormats()');
  });

  test('a bare [] from the server is an empty result', async () => {
    respondWith([]);
    expect(await client.searchMeetingsWithFormats()).toEqual({ meetings: [], formats: [] });
    expect(await client.searchFormats()).toEqual([]);
  });
});

describe('search radius', () => {
  beforeEach(() => respondWith([]));

  test('defaults to the nearest 10 when none is given', async () => {
    await client.searchMeetingsByCoordinates(nyc);
    await new MeetingQueryBuilder(client).nearCoordinates(nyc).execute();
    await client.searchMeetingsWithFormats({ lat_val: nyc.latitude, long_val: nyc.longitude });
    for (const call of [0, 1, 2]) expect(sentParams(call).get('geo_width')).toBe('-10');
  });

  test('an address search without a radius also gets the default', async () => {
    fetchMock.mockImplementation(async url =>
      String(url).includes('nominatim')
        ? new Response(JSON.stringify([{ lat: '40.7', lon: '-73.9', display_name: 'NYC' }]))
        : new Response('[]')
    );
    await client.searchMeetingsByAddress({ address: 'New York' });
    expect(sentParams(1).get('geo_width')).toBe('-10');
  });

  test('keeps an explicit radius', async () => {
    await client.searchMeetingsByCoordinates(nyc, 5);
    await client.searchMeetingsByCoordinates(nyc, undefined, 8);
    await client.searchMeetingsByCoordinates(nyc, -25);
    expect(sentParams(0).get('geo_width')).toBe('5');
    expect(sentParams(1).get('geo_width_km')).toBe('8');
    expect(sentParams(1).has('geo_width')).toBe(false);
    expect(sentParams(2).get('geo_width')).toBe('-25');
  });

  test('adds nothing to other searches, or when a distance field is requested', async () => {
    await client.searchMeetings({ weekdays: Weekday.MONDAY });
    await client.searchMeetingsByCoordinates(nyc, undefined, undefined, {
      data_field_key: 'id_bigint,distance_in_miles',
    });
    expect(sentParams(0).has('geo_width')).toBe(false);
    expect(sentParams(1).has('geo_width')).toBe(false);
  });

  test('validateRadius accepts whole negative numbers only', () => {
    expect(() => validateRadius(-10)).not.toThrow();
    expect(() => validateRadius(0)).toThrow();
    expect(() => validateRadius(-1.5)).toThrow();
  });
});

describe('QuickSearch.virtualSoonest()', () => {
  test('sets a page size, which can be overridden', () => {
    const query = new QuickSearch(client).virtualSoonest();
    expect(query.getParams().page_size).toBe(50);
    expect(query.paginate(5, 2).getParams()).toMatchObject({ page_size: 5, page_num: 2 });
  });
});

describe('geocoding country', () => {
  beforeEach(() => respondWith([{ lat: '52.5', lon: '13.4', display_name: 'Berlin' }]));

  test('searches worldwide by default', async () => {
    await new GeocodingService().geocode('Berlin, Germany');
    expect(sentParams().has('countrycodes')).toBe(false);
  });

  test('is limited to a country when one is set', async () => {
    await new GeocodingService({ countryCode: 'de' }).geocode('10115');
    expect(sentParams().get('countrycodes')).toBe('de');
  });
});

describe('QuickSearch.evening()', () => {
  test('includes meetings at exactly 5 PM', () => {
    const { StartsAfterH, StartsAfterM } = new QuickSearch(client).evening().getParams();
    expect([StartsAfterH, StartsAfterM]).toEqual([16, 59]);
  });
});

describe('number conversion', () => {
  test('converts the fields that were sent and adds no others', async () => {
    respondWith([{ meeting_name: 'A', latitude: '40.7', distance_in_km: '' }]);
    const [result] = await client.searchMeetings({ data_field_key: 'meeting_name,latitude' });
    expect(result).toEqual({ meeting_name: 'A', latitude: 40.7, distance_in_km: undefined });
    expect(Object.keys(result)).not.toContain('longitude');
  });

  test('returns TSML meetings as sent', async () => {
    const tsml = { day: 0, time: '07:30', name: 'A' };
    respondWith([tsml]);
    const [result] = await client.searchMeetings({ format: BmltDataFormat.TSML });
    expect(result).toEqual(tsml);
    expect(result.day).toBe(0);
  });
});

describe('HTTP errors', () => {
  const failWith = (body: string, status: number, statusText = '') =>
    fetchMock.mockImplementation(async () => new Response(body, { status, statusText }));

  test("carry the server's explanation and the parsed body", async () => {
    const body = { message: 'Bad start date.', errors: { start_date: ['Bad start date.'] } };
    failWith(JSON.stringify(body), 422);
    await expect(client.getChanges({ start_date: 'bad' })).rejects.toMatchObject({
      type: BmltErrorType.CLIENT_ERROR,
      statusCode: 422,
      message: 'HTTP 422: Bad start date.',
      response: body,
    });
  });

  test('use plain text, but not an HTML page, as the explanation', async () => {
    failWith('You are blocked', 403);
    await expect(client.getFormats()).rejects.toThrow('HTTP 403: You are blocked');
    failWith('<html>oops</html>', 502, 'Bad Gateway');
    await expect(client.getFormats()).rejects.toMatchObject({
      message: 'HTTP 502: Bad Gateway',
      response: '<html>oops</html>',
    });
  });
});

describe('timeout', () => {
  /** Respond with the given chunks, waiting gap ms before each; never finish if stalled */
  const streamWith = (chunks: string[], gap: number, stall = false) =>
    fetchMock.mockImplementation(async (_url, init) => {
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
          for (const chunk of chunks) {
            await new Promise(resolve => setTimeout(resolve, gap));
            controller.enqueue(encoder.encode(chunk));
          }
          if (!stall) controller.close();
        },
      });
      return new Response(body);
    });
  const quick = new BmltClient({ serverURL: 'https://example.org', timeout: 100 });

  test('applies when the body stalls', async () => {
    vi.useFakeTimers();
    streamWith(['['], 10, true);
    const result = expect(quick.getFormats()).rejects.toMatchObject({
      type: BmltErrorType.TIMEOUT_ERROR,
    });
    await vi.advanceTimersByTimeAsync(200);
    await result;
  });

  test('does not cut off a slow download that keeps moving', async () => {
    vi.useFakeTimers();
    streamWith(['[', '{"id":', '"1"', '}', ']'], 60);
    const result = quick.getFormats();
    await vi.advanceTimersByTimeAsync(400);
    expect(await result).toEqual([{ id: '1' }]);
  });
});

describe('formats and service bodies', () => {
  test('sends several languages and root servers as repeated parameters', async () => {
    respondWith([]);
    await client.getFormats({
      lang_enum: [Language.ENGLISH, Language.FINNISH],
      root_server_ids: [1, -2],
    });
    await client.getServiceBodies({ root_server_ids: 3 });
    expect(sentParams(0).getAll('lang_enum[]')).toEqual(['en', 'fi']);
    expect(sentParams(0).getAll('root_server_ids[]')).toEqual(['1', '-2']);
    expect(sentParams(1).get('root_server_ids')).toBe('3');
  });
});

describe('geocoding requests', () => {
  test('an address with no match fails without retrying', async () => {
    respondWith([]);
    await expect(client.geocodeAddress('Nowhere')).rejects.toMatchObject({
      type: BmltErrorType.GEOCODING_ERROR,
      message: 'No results found for address: Nowhere',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('reverse geocoding with no match fails without retrying', async () => {
    respondWith({ error: 'Unable to geocode' });
    await expect(client.reverseGeocode({ latitude: 0, longitude: -30 })).rejects.toMatchObject({
      type: BmltErrorType.GEOCODING_ERROR,
      message: 'No results found for coordinates: 0, -30',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("use the client's userAgent unless geocoding has its own", async () => {
    respondWith([{ lat: '1', lon: '2', display_name: 'A' }]);
    const options = { serverURL: 'https://example.org', userAgent: 'my-app/1' };
    await new BmltClient(options).geocodeAddress('A');
    await new BmltClient({
      ...options,
      geocodingOptions: { userAgent: 'my-geocoder/1' },
    }).geocodeAddress('A');
    const agents = fetchMock.mock.calls.map(call =>
      new Headers(call[1]?.headers).get('User-Agent')
    );
    expect(agents).toEqual(['my-app/1', 'my-geocoder/1']);
  });
});

describe('changes and field values', () => {
  // The test server usually has no changes, so this mirrors MeetingChangeResource in
  // bmlt-server and its GetChangesTest. Update both if the server's fields change.
  const change: Change = {
    date_int: '1798486200',
    date_string: '7:30 PM, 12/28/2026',
    change_type: 'comdef_change_type_change',
    change_id: '12',
    meeting_id: '1452',
    meeting_name: '11th Step Meditation',
    user_id: '1',
    user_name: 'Server Administrator',
    service_body_id: '1003',
    service_body_name: 'Eastern Long Island Area Service',
    meeting_exists: '1',
    details: 'The meeting start time was changed.',
    json_data: { before: { start_time: '07:00:00' }, after: { start_time: '07:30:00' } },
  };

  test('getChanges() sends its filters and returns every field as sent', async () => {
    const deleted: Change = { ...change, meeting_exists: '0', json_data: {} };
    respondWith([change, deleted]);
    const changes = await client.getChanges({
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      meeting_id: 1452,
      service_body_id: 1003,
    });
    expect(changes).toEqual([change, deleted]);
    expect(changes[0].json_data.after?.start_time).toBe('07:30:00');
    expect(changes[1].json_data.after).toBeUndefined();
    expect(Object.fromEntries(sentParams())).toEqual({
      switcher: 'GetChanges',
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      meeting_id: '1452',
      service_body_id: '1003',
    });
  });

  test('getFieldValues() returns each value under the requested field name', async () => {
    const values: FieldValue[] = [
      { location_province: 'NY', ids: '799,1557,803' },
      { location_province: 'NULL', ids: '12' },
    ];
    respondWith(values);
    const result = await client.getFieldValues({
      meeting_key: 'location_province',
      specific_formats: '17,41',
      all_formats: true,
    });
    expect(result.map(value => value.location_province)).toEqual(['NY', 'NULL']);
    expect(result[0].ids.split(',')).toHaveLength(3);
    expect(sentParams().get('meeting_key')).toBe('location_province');
    expect(sentParams().get('specific_formats')).toBe('17,41');
    expect(sentParams().get('all_formats')).toBe('1');
  });
});

describe('user agent', () => {
  const browser = 'Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0';
  const sentAgents = () =>
    fetchMock.mock.calls.map(call => new Headers(call[1]?.headers).get('User-Agent'));

  beforeEach(() => respondWith([{ lat: '1', lon: '2', display_name: 'A' }]));

  test("is the library's name and version outside browsers", async () => {
    const node = new BmltClient({ serverURL: 'https://example.org' });
    await node.getFormats();
    await node.geocodeAddress('A');
    const name = expect.stringMatching(/^bmlt-query-client\/\d+\.\d+\.\d+/);
    expect(sentAgents()).toEqual([name, name]);
  });

  test('is left to the browser unless one is chosen', async () => {
    vi.stubGlobal('navigator', { userAgent: browser });
    const web = new BmltClient({ serverURL: 'https://example.org' });
    expect(web.getUserAgent()).toBe(browser);
    await web.getFormats();
    await web.geocodeAddress('A');
    web.setUserAgent('my-app/1');
    await web.getFormats();
    expect(sentAgents()).toEqual([null, null, 'my-app/1']);
  });
});
