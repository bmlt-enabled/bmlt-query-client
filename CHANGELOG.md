# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.7.1] - 2026-12-28

### Changed

- In browsers, requests use the browser's own user agent unless you set `userAgent`. The library's custom one cost Firefox and Safari an extra CORS preflight request.
- Elsewhere the default user agent has the real version (e.g. `bmlt-query-client/1.7.1`) instead of always `1.0.0`.

## [1.7.0] - 2026-12-28

### Added

- `Language.FINNISH`, and `getFormats({ lang_enum: [...] })` for several languages at once.
- `root_server_ids` for `getFormats()` and `getServiceBodies()`, and `root_server_id` on `Meeting`, `Format` and `ServiceBody` (aggregator mode only).
- `ServiceBody.contact_email`, `formats_comparison_operator: 'AND'` and `advanced_published: 1`.
- `BmltClient.searchFormats()` and `MeetingQueryBuilder.executeFormats()` return only the formats used by the meetings matching a search.
- `TsmlMeeting` type, returned by `searchMeetings({ format: BmltDataFormat.TSML })`.
- `searchMeetingsByAddress` and `searchMeetingsByCoordinates` accept a negative whole-number radius (BMLT auto-radius): `-10` finds roughly the nearest 10 meetings.

### Changed

- **Types:** `Change` and `FieldValue` now match what the server sends, which can cause compile errors in code that used the old fields (they were always `undefined`). `Change` has `date_int`, `date_string`, `meeting_name`, `service_body_name`, `meeting_exists` and `details` instead of `change_date`, `change_time`, `change_description`, `original_meeting_name`, `changed_meeting_name` and `root_server_uri`. `FieldValue` is `{ [meeting_key]: value, ids: '1,2,3' }`.
- **Types:** `ServerInfo.google_api_key` can be `null` (aggregator mode), and `ServiceBody.root_server_uri` is removed, as the server never sends it.
- Addresses with no match fail right away instead of being retried for about 7 seconds.
- The `timeout` option now covers the response body and restarts whenever data arrives, so stalled downloads fail and slow ones that keep moving don't.
- HTTP errors include the server's explanation in `message`, and the response body in `response`.
- `QuickSearch.evening()` includes meetings starting at exactly 5:00 PM.
- Geocoding now searches worldwide by default. It was limited to the US, so addresses elsewhere were not found or matched a US place of the same name. Set `geocodingOptions.countryCode: 'us'` to keep the old behavior.
- Coordinate and address searches without a radius now return roughly the nearest 10 meetings. The server answers these with an empty list.
- `QuickSearch.virtualSoonest()` returns the first 50 meetings by default, because the aggregator answers an unfiltered, unpaged query with an empty list.
- `clearGeocodingQueue()` now makes waiting geocoding requests reject with an `AbortError` instead of never settling (`p-queue` 10).
- Updated `p-queue` to 10 and `p-retry` to 9.

### Fixed

- The client's `userAgent` option is also used for geocoding, unless `geocodingOptions.userAgent` is set.
- `reverseGeocode()` rejects with a geocoding error when nothing is found, instead of returning `NaN` coordinates.
- `QuickSearch.today()` searched for yesterday's meetings on every day except Sunday.
- `includeFormats().execute()` and `searchMeetings({ get_used_formats })` no longer crash; they return the meetings. `formatsOnly().execute()` now throws an error pointing to `executeFormats()`.
- `get_used_formats: false` and `get_formats_only: false` are left out of the request, because the server turns them on for any value.
- Meeting fields left out by `data_field_key` (`selectFields()`) are no longer added as `NaN`, and TSML meetings are no longer given `NaN` fields.
- `searchMeetingsWithFormats()` no longer crashes when the server returns a bare empty list.

## [1.6.0] - 2026-10-08

### Added

- `Meeting.source_id` (optional number): the meeting's ID on its own root server, returned by the aggregator (BMLT Server 4.2.9+). `id_bigint` is the aggregator's own ID there, so use `source_id` when linking back to the source server (e.g. a meeting update form). Can be requested via `data_field_key`.
- `ServiceBody.meeting_update_url` (optional string): the service body's meeting update form URL, returned by `GetServiceBodies` on BMLT Server 4.2.9+ (empty string when unset).

## [1.5.0] - 2026-09-13

### Added

- Virtual-meeting ordering params on `SearchResultsParams`, mirroring the BMLT aggregator's timezone-aware "starting soonest" support: `sort_results_by_next_start` (order by each meeting's next occurrence as an absolute instant), `next_start_grace_minutes` (keep recently-started meetings sorting high), and `target_time_zone` (evaluate weekday/time-of-day filters in the reader's IANA zone). All three are aggregator-mode only and ignored on ordinary root servers.
- Fluent builder helpers `MeetingQueryBuilder.sortByNextStart(graceMinutes?)` and `.targetTimeZone(tz)`, plus `QuickSearch.virtualSoonest(tz?)` (virtual + hybrid, ordered soonest-first).

## [1.4.2] - 2026-05-19

### Fixed

- `countUniqueGroups` now matches crouton's long-standing definition: groups are identified by `(service_body, normalized meeting name, location)` — physical coordinates for in-person/hybrid (`venue_type !== 2`), virtual link + additional info for virtual (`venue_type === 2`). The previous algorithm keyed only on `(service_body, name)`, which under-counted whenever two distinct home groups happened to share a name but met at different locations (real-world example: MCANA returned 12 groups vs. crouton's 17 for the same 30 meetings). Bug; widget headers and downstream callers now agree with crouton.

## [1.4.1] - 2026-05-15

### Fixed

- Republish of 1.4.0 with regenerated `dist/` files. The 1.4.0 npm tarball shipped stale type declarations (`dist/app.d.ts` was baked from a 1.3.0-era build), so TypeScript consumers still saw the old `string` types for `Meeting.weekday_tinyint`, `latitude`, `longitude`, etc. — even though the source had been updated to `number`. No source changes; this release just ensures `dist/` matches `src/`.
- Added a `prepublishOnly` script (`npm run clean && npm run build`) so future publishes always ship a fresh build.

## [1.4.0] - 2026-05-15

### Added

- Response transforms applied inside `searchMeetings`, `searchMeetingsByAddress`, `searchMeetingsByCoordinates`, `searchMeetingsWithFormats`, `getServerInfo`, and `getCoverageArea`. BMLT serializes numeric fields as quoted strings; the client now coerces them to real `number` values so consumers get idiomatic types without needing to parse manually.

### Changed

- **Breaking:** `Meeting` numeric fields are now typed and returned as `number` (were `string` in 1.3.0): `weekday_tinyint`, `venue_type`, `published`, `latitude`, `longitude`.
- **Breaking:** `Meeting.distance_in_km` and `Meeting.distance_in_miles` are `number | undefined` (were `string | undefined`); the transform maps the empty strings BMLT returns for non-geographic searches to `undefined`.
- **Breaking:** `ServerInfo` numeric fields are now `number` (were `string`): `versionInt`, `centerLongitude`, `centerLatitude`, `centerZoom`, `semanticAdmin`, `changesPerMeeting`.
- **Breaking:** `CoverageArea` corner fields are now `number` (were `string`): `nw_corner_longitude`, `nw_corner_latitude`, `se_corner_longitude`, `se_corner_latitude`.

## [1.3.0] - 2026-05-15

### Added

- `Meeting` response type now includes fields previously missing from the interface: `formats` (comma-separated format key strings), `phone_meeting_number`, `bus_lines`, `train_lines`, `shared_group_id_bigint`, `lang_enum`, `contact_name_1`/`contact_name_2`, `contact_phone_1`/`contact_phone_2`, `contact_email_1`/`contact_email_2`, and `admin_notes`.
- `ServerInfo` response type rewritten to match the actual `GetServerInfo` response: added `versionInt`, `centerLongitude`, `centerLatitude`, `centerZoom`, `defaultDuration`, `regionBias`, `charSet`, `distanceUnits`, `semanticAdmin`, `changesPerMeeting`, `meeting_states_and_provinces`, `meeting_counties_and_sub_provinces`, `available_keys`, `google_api_key`, `dbVersion`, `dbPrefix`, `phpVersion`, `auto_geocoding_enabled`, `county_auto_geocoding_enabled`, `zip_auto_geocoding_enabled`, `commit`, `default_closed_status`, and `aggregator_mode_enabled`.

### Changed

- **Breaking:** `Meeting` numeric fields are now typed as `string` to match the actual JSON response (BMLT returns these as quoted strings): `weekday_tinyint`, `venue_type`, `published`, `latitude`, `longitude`, `distance_in_km`, `distance_in_miles`.
- **Breaking:** `ServiceBody` fields `description`, `url`, `helpline`, `world_id`, and `parent_id` are now required (the server always returns them, possibly as empty strings).
- **Breaking:** `Format` fields `world_id` and `format_type_enum` are now required (the server always returns them, possibly as empty strings).
- **Breaking:** `ServerInfo` interface no longer includes the fictional fields `availableEndpoints`, `supportedFormats`, `name`, `description`, or `coverageArea`. `langs` is now a comma-separated `string` (was `string[]`).
- **Breaking:** `CoverageArea` rewritten with the actual response fields (`nw_corner_longitude`, `nw_corner_latitude`, `se_corner_longitude`, `se_corner_latitude` — all numeric strings); replaces the previous `north_latitude`/`south_latitude`/`east_longitude`/`west_longitude` fields.
- `BmltClient.getServerInfo()` and `getCoverageArea()` now unwrap the single-element array returned by the server, preserving the single-object return type.

### Fixed

- Misleading doc comment on `Meeting.format_shared_id_list` — clarified that this field is comma-separated format IDs while the new `formats` field is comma-separated format key strings.

## [1.2.0] - 2026-05-12

### Added

- `BmltClient.rawQuery<T>(queryString, format?)` — execute a raw BMLT query string directly against the server. The switcher can be written as a bare endpoint name (`GetSearchResults&...`) or with the explicit `switcher=` key (`switcher=GetSearchResults&...`).
- `meeting_key_value` in `SearchResultsParams` now accepts `string | string[]`, enabling multi-value field searches (e.g. `meeting_key_value: ['USA', 'US']` serialises as `meeting_key_value[]=USA&meeting_key_value[]=US`).
- `MeetingQueryBuilder.fieldValue()` now accepts `string | string[]` to match multiple values for a field key.
- Raw query input section added to the browser demo (`docs/index.html`).

## [1.1.0] - 2026-04-27

### Added

- `BmltClient.searchMeetingsWithFormats()` — fetches meetings and the formats they reference in a single round-trip using `get_used_formats=true`. Avoids a separate `getFormats()` call on large servers.
- `MeetingQueryBuilder.executeWithFormats()` — equivalent fluent builder method that returns `MeetingsWithFormats`.
- `BmltClient.getServerURL()` and `BmltClient.setServerURL()` — read and update the server URL after construction.
- `findDuplicateMeetings(lists, options?)` utility — identifies the same meeting appearing across multiple result lists. Configurable comparison fields and normalization.
- `countUniqueGroups(meetings)` utility — counts distinct groups (service body + meeting name) in a meeting list.
- Additional language codes added to the `Language` enum.

## [1.0.6] - 2026-03-26

### Fixed

- Response type corrections in `responses.ts`.

### Changed

- Dependency updates.

## [1.0.0] - 2025-09-06

### Added

- Initial release.
- `BmltClient` with full BMLT Semantic API coverage: `searchMeetings`, `getFormats`, `getServiceBodies`, `getChanges`, `getFieldKeys`, `getFieldValues`, `getNAWSDump`, `getServerInfo`, `getCoverageArea`.
- `MeetingQueryBuilder` — fluent, chainable query builder for meeting searches.
- `QuickSearch` — convenience helpers (`today()`, `virtual()`, `evening()`, `weekend()`, etc.).
- Built-in geocoding via OpenStreetMap Nominatim with rate limiting and retry.
- `BmltClient.searchMeetingsByAddress()` and `searchMeetingsByCoordinates()` for geographic searches.
- `BmltClient.geocodeAddress()` and `reverseGeocode()`.
- Configurable user agent, timeout, default format, and geocoding options.
- `BmltQueryError` / `BmltErrorType` for typed error handling.
- Zero external runtime dependencies — p-queue and p-retry are bundled via Vite.
- ES module only; native `fetch` API; TypeScript declarations included.

[Unreleased]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.4.2...HEAD
[1.4.2]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.0.6...v1.1.0
[1.0.6]: https://github.com/bmlt-enabled/bmlt-query-client/compare/v1.0.0...v1.0.6
[1.0.0]: https://github.com/bmlt-enabled/bmlt-query-client/releases/tag/v1.0.0
