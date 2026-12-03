# Protect Camera Card

Home Assistant Lovelace cards for UniFi Protect cameras. One file, two cards:

- **`protect-camera-card`:** the full card with a snapshot overview, live view and events per camera.
- **`protect-events-card`:** a compact row with the latest few events, for dashboards without room for the full card. See [Events card](#events-card).

![Overview with snapshots, event counts per camera and the latest events](docs/overview.jpg)

*Overview with Norwegian UI. Snapshots, camera names and the event strip are redacted for privacy.*

- **Overview:** snapshots that refresh in the background, event count for the last 24 hours per camera, and a strip with the latest events from Protect's *All cameras* list, in the same order as the Media panel. Events from cameras that are not in the card show the Protect camera name but cannot be opened.
- **Camera view:** high-resolution live view over WebRTC, falling back to Home Assistant's own player. Control buttons for related entities (lights, locks, sirens, scripts) and the camera's events for the last 24 hours.
- **Clips:** tap an event to play the recording in place.

Events come from the UniFi Protect integration's media source, the same source as the Media panel in Home Assistant. No extra integrations are needed.

The overview uses snapshots only. Live streaming starts only for the camera you open, which keeps the overview fast even with many cameras.

## Requirements

- Home Assistant 2024.11 or newer
- The [UniFi Protect integration](https://www.home-assistant.io/integrations/unifiprotect/)
- For fast live view: WebRTC through Home Assistant's built-in go2rtc. Without it, the card falls back to HLS, which typically takes several seconds to start.

## Installation

### HACS (custom repository)

1. HACS → three-dot menu → **Custom repositories**.
2. Add `https://github.com/trikkssitt-homeassistant/protect-camera-card` with type **Dashboard**.
3. Install **Protect Camera Card** and reload the browser. Both cards come in the same file.

### Manual

1. Copy `dist/protect-camera-card.js` to `/config/www/protect-camera-card.js`.
2. Add a dashboard resource: URL `/local/protect-camera-card.js?v=0.6.1`, type **JavaScript module**. Change `?v=` on every update so browsers fetch the new file.

## Configuration

```yaml
type: custom:protect-camera-card
cameras:
  - entity: camera.front_door_medium
    live_entity: camera.front_door_high
    controls:
      - light.front_door
      - lock.front_door
  - entity: camera.driveway_medium
  - entity: camera.garden_medium
    protect_name: Garden
```

### Card options

| Option | Default | Description |
| --- | --- | --- |
| `cameras` | required | List of cameras, see below. |
| `title` | translated "Cameras" | Card title. |
| `start_camera` | none | Open this camera's live view instead of the overview. Matches `entity` or `live_entity` of a camera in `cameras`. |
| `start_view` | `live` with `start_camera`, else `overview` | `overview` or `live`. `live` without `start_camera` opens the first camera. |
| `columns` | `4` | Columns in the overview grid. Narrow screens use 2. |
| `refresh_seconds` | `10` | Snapshot refresh interval. |
| `events_refresh_seconds` | `90` | Event refresh interval (minimum 20). |
| `event_type` | `all` | `all`, `smart`, `motion`, `ring` or `audio`. |
| `exclude` | `[audio]` | Event kinds to hide: `person`, `vehicle`, `animal`, `package`, `ring`, `motion`, `audio`, `other`. |
| `snapshot_width` | `640` | Width requested for overview snapshots. |
| `strip_limit` | `16` | Number of events in the overview strip. |
| `list_limit` | `40` | Number of events in the camera view. |
| `events_layout` | `thumbnails` | `list` shows events as rows with time, kind and camera (or duration in the camera view), without pictures. Applies to the overview and the camera view. `layout` is accepted as the same option. |
| `live_mode` | WebRTC | Set to `hls` to skip WebRTC and use Home Assistant's player directly. |
| `webrtc_ice` | `auto` | `auto` tries without ICE servers first (fast on the local network), then with Home Assistant's. `none` or `ha` forces one. |
| `webrtc_timeout` | `8` | Seconds without data before WebRTC gives up. |
| `nvr_id` | first console | Pick a console when you have several. |
| `language` | Home Assistant's language | `en` or `nb`. Other languages fall back to English. |

### Camera options

| Option | Description |
| --- | --- |
| `entity` | Camera entity for snapshots. A medium-resolution stream is usually enough. |
| `live_entity` | Camera entity for live view. Defaults to `entity`. |
| `name` | Display name. Defaults to the entity's friendly name. |
| `controls` | Entities shown as buttons in the camera view. Lights, switches, sirens and input booleans toggle; buttons are pressed; scripts and scenes run; anything else opens the more-info dialog. |
| `protect_name` | Protect camera name, when automatic matching fails. |
| `protect_id` | Protect camera ID, overrides `protect_name`. |

The card matches each entity to a Protect camera by name. If it cannot, it says so under the event strip and lists the available Protect names.

### Doorbell popup

Set `start_camera` to open the card directly in one camera's live view, for example in a popup when the doorbell rings. Only that camera's events are loaded, and the back button still leads to the overview. The card returns to its start view each time it is shown again.

```yaml
type: custom:protect-camera-card
start_camera: camera.front_door_medium
start_view: live
cameras:
  - entity: camera.front_door_medium
    live_entity: camera.front_door_high
    controls:
      - lock.front_door
```

## Events card

`protect-events-card` shows the latest events as a row of thumbnails with kind, time and camera, for example as "At the door" on a wall tablet. Tap an event to play the recording in a dialog. It uses the same media source and camera matching as the full card.

```yaml
type: custom:protect-events-card
title: At the door
count: 3
cameras:
  - camera.front_door_medium
  - entity: camera.driveway_medium
    protect_name: Driveway
more_path: /dashboard-cameras/0
```

| Option | Default | Description |
| --- | --- | --- |
| `title` | translated "Recent events" | Card title. `false` hides it. |
| `layout` | `thumbnails` | `list` shows events as rows with time, kind and camera, without pictures. `events_layout` is accepted as the same option. |
| `count` | `3`, or `10` with `layout: list` | Number of events: columns with thumbnails, rows with a list. |
| `cameras` | all cameras | Only show events from these cameras. Entity IDs, or objects with `entity`, `name`, `protect_name` and `protect_id` as in the full card. Without it, the card shows Protect's *All cameras* list. |
| `event_type` | `all` | `all`, `smart`, `motion`, `ring` or `audio`. |
| `exclude` | `[audio]` | Event kinds to hide, as in the full card. |
| `events_refresh_seconds` | `60` | Event refresh interval (minimum 20). |
| `more_path` | none | Dashboard path for an "All cameras" link in the header, for example the view with the full card. |
| `nvr_id` | first console | Pick a console when you have several. |
| `language` | Home Assistant's language | `en` or `nb`. |

Option names a card does not recognise are ignored and listed as a warning in the browser console (prefix `[protect-camera-card]` or `[protect-events-card]`).

A text-only list, for example beside other cards on a wall tablet:

```yaml
type: custom:protect-events-card
title: Events today
layout: list
count: 8
```

With `cameras` set, the card looks up the camera of each candidate event before showing it, so the row can take a moment to fill on first load.

## Theming

Each event kind has its own icon, shown in the secondary text color, so kinds are told apart without relying on color. The colors are CSS variables that a theme can override:

| Variable | Default | Used for |
| --- | --- | --- |
| `--protect-event-color` | `--secondary-text-color` | All event icons. |
| `--protect-event-<kind>-color` | `--protect-event-color` | One kind: `person`, `vehicle`, `animal`, `package`, `ring`, `motion`, `audio`, `other`. |
| `--protect-live-color` | text color | The dot next to "Live" in the camera view. |

On snapshot tiles, icons follow the white caption text unless a kind color is set. The events card uses the same variables.

```yaml
# In a theme
protect-event-ring-color: "#e35d6a"
protect-event-person-color: var(--primary-color)
```

## Known limitations

- **Events depend on the integration's internal format.** The card reads event IDs and titles such as `Object Detection - person` from the UniFi Protect media source. This is not a public API. If an update changes the format, the card shows a notice instead of events. Please open an issue with your Home Assistant version.
- Only the last 24 hours of events are shown.
- The integration fetches at most `max_media` events (default 1000) per request, oldest first, for the whole console. On a busy system the newest events are cut off and the counts show `+`. If this happens, raise the `max_media` limit in the UniFi Protect integration options.
- On iPhone and iPad, fullscreen works on the video only, not the whole stage.

## Development

```sh
npm test    # parser, formatting and event selection tests, no dependencies
```

Releases are created from tags (`v0.6.1`). The tag must match `CARD_VERSION` in the card.

## License

MIT
