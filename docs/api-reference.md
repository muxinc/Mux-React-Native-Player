# API Reference

## Creating a player

### `useMuxVideoPlayer(source?, setup?)`

React hook that creates a `MuxVideoPlayer` and keeps it in sync with `source`. Changing the source (by identity) reloads the video.

```tsx
const player = useMuxVideoPlayer(
  { playbackId: 'abc123' },
  player => player.setMuted(true) // optional one-time setup
);
```

### `createMuxVideoPlayer(source?)`

Imperative factory for use outside React components. You own the lifecycle — call `player.release()` when done.

## Video sources

A source is either a playback ID string or an object:

```ts
type MuxVideoSourceObject = {
  playbackId: string;
  assetId?: string;          // required for Mux Robots callbacks
  playbackToken?: string;    // signed playback
  drmToken?: string;         // DRM (requires playbackToken)
  customDomain?: string;     // e.g. media.example.com
  minResolution?: '480p' | '540p' | '720p' | '1080p' | '1440p' | '2160p';
  maxResolution?: '720p' | '1080p' | '1440p' | '2160p';
  renditionOrder?: 'default' | 'desc';
  clipping?: { assetStartTime?: number; assetEndTime?: number };
  metadata?: MuxVideoMetadata;
};
```

### Mux Data metadata

Set `metadata.envKey` to enable [Mux Data](https://www.mux.com/data) monitoring; the other fields enrich the views it records:

```ts
type MuxVideoMetadata = {
  envKey?: string;
  playerName?: string;
  playerVersion?: string;
  videoTitle?: string;
  videoId?: string;
  videoSeries?: string;
  viewerUserId?: string;
  customData?: Record<string, string>; // customData1–customData10
};
```

## `<MuxVideoView />` props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `player` | `MuxVideoPlayer` | required | The player instance driving this view |
| `controls` | `'native' \| 'custom' \| 'none'` | `'native'` | Platform controls, the shared JS controls, or none |
| `controlsTheme` | `MuxVideoControlsTheme` | — | Colors/sizing for the custom controls (below) |
| `robots` | `MuxVideoRobotsConfig` | — | Enables Mux Robots buttons in custom controls — see [Mux Robots](robots.md) |
| `contentFit` | `'contain' \| 'cover' \| 'fill'` | `'contain'` | How video fills the view |
| `poster` | `boolean \| string \| { uri }` | auto | Poster before first frame. Omit/`true` = auto Mux thumbnail, `false` = none, string/`{uri}` = custom |
| `posterTime` | `number` | — | Time (seconds) for the auto-generated poster frame |
| `thumbnailPreviews` | `boolean` | `true` | Show image previews during mobile scrubbing or TV remote seek preview |
| `captionStyle` | `{ textColor?, backgroundColor?, fontScale? }` | OS default | Style natively-rendered captions. See [Accessibility](accessibility.md) |
| `settingsMenu` | `boolean \| { speed?, quality? }` | `true` | Gear menu for playback speed & quality. `false` hides it; `{ speed: false }` / `{ quality: false }` hides one section |
| `allowsFullscreen` | `boolean` | `true` | Fullscreen button + rotate-to-fullscreen ([setup required](orientation-and-fullscreen.md)) |
| `allowsAirPlay` | `boolean` | `true` | Show the AirPlay route button in the custom controls (iOS only) |
| `allowsPictureInPicture` | `boolean` | — | PiP support (also enable the plugin option) |
| `enableNowPlaying` | `boolean` | `false` | Publish lock-screen / Now Playing controls (title, artwork, transport). See [Now Playing](#now-playing--lock-screen-controls) |
| `timeUpdateEventInterval` | `number` | — | Seconds between `onTimeUpdate` events |
| `startupBufferDuration` | `number` | — | Target startup buffer in seconds |
| `onStatusChange` | `(e: MuxPlayerStatus) => void` | — | Status, time, duration, volume, captions snapshot |
| `onPlayingChange` | `(e: { isPlaying }) => void` | — | Play/pause transitions |
| `onTimeUpdate` | `(e: { currentTime, duration, bufferedPosition, isLive?, seekableStart?, seekableEnd? }) => void` | — | Playback progress, with the live window at each tick |
| `onSourceLoad` | `(e: { playbackId, duration, isLive?, captionTracks }) => void` | — | Source became ready |
| `onSourceError` | `(e: { message, code?, playbackId? }) => void` | — | Source failed to load |
| `onFullscreenChange` | `(isFullscreen: boolean) => void` | — | Fullscreen entered/exited |

Plus all standard `ViewProps` (`style`, etc.).

### View ref

`<MuxVideoView ref={...} />` exposes the native commands plus `enterFullscreen()` / `exitFullscreen()` if you need to drive fullscreen programmatically.

## Player commands & state

All commands return promises and are safely queued until the native view attaches:

```ts
await player.play();
await player.pause();
await player.replay();
await player.seekTo(12);          // absolute seconds
await player.seekBy(10);          // relative seconds (negative rewinds)
await player.seekToLiveEdge();    // jump to the live edge (no-op for VOD)
await player.setMuted(true);
await player.setVolume(0.5);      // 0–1
await player.setLoop(true);
await player.setPlaybackRate(1.25); // 0.25–4
player.setMaxResolution('720p');  // cap quality; undefined = Auto. Reloads + resumes
await player.setCaptionTrack(trackId); // or null to disable
await player.setAudioTrack(trackId);   // dubbed audio; null = automatic selection
player.replace({ playbackId: 'NEW_ID' }); // swap source, keeps settings
await player.release();           // tear down native playback
```

Readable state on the instance: `status`, `currentTime`, `duration`, `bufferedPosition`, `error`, `muted`, `volume`, `loop`, `playbackRate`, `maxResolution`, `isLive`.

### Playback status values

`idle → loading → ready → playing / paused / buffering → ended`, with `error` on failure. Subscribe via `onStatusChange` on the view.

### First-frame event

`onFirstFrame` fires once per source at the exact moment the first video frame is
ready on screen (ExoPlayer's `onRenderedFirstFrame` on Android,
`AVPlayerViewController.isReadyForDisplay` on iOS). Use it to hide a poster or
thumbnail overlay with zero polling latency — for feeds, this is what makes a
preloaded video appear to start instantly:

```tsx
<MuxVideoView
  player={player}
  onFirstFrame={() => setShowPoster(false)}
/>
```

## Data-only preloading

Warm a source without rendering a player surface, so the next video in a feed starts
from a warm buffer instead of a network cold start:

- `preloadMuxVideo(source, { bufferAheadSeconds? })` — begin buffering (default 5s ahead, clamped to 30s). Best-effort: resolves without error when unsupported or failed.
- `cancelMuxVideoPreload(playbackId)` / `cancelAllMuxVideoPreloads()` — release preload resources.
- `isMuxVideoPreloadSupported()` — true when the running binary exposes the native preload API.

DRM sources are never preloaded. See [Feeds & Shorts](./feeds.md#data-only-media-preloading) for platform mechanics and feed integration.

## Live streams & DVR

Live playback is detected automatically and exposed on the status:

- `status.isLive` — `true` for a live stream.
- `status.seekableStart` / `status.seekableEnd` — the seekable (DVR) window in seconds.
  The custom-controls scrubber maps over this window for live, instead of `0..duration`.
  Each time update carries the window too, so it follows the stream as it grows or slides.

The window and `currentTime` share one clock, which depends on the playlist:

| Playlist | iOS | Android |
| --- | --- | --- |
| EVENT (DVR, grows from the first segment) | `seekableStart` 0; `currentTime` is seconds from the first segment; `duration` 0 | `seekableStart` 0; `seekableEnd` and `duration` are the window length; `currentTime` is seconds from the first segment |
| Sliding window | seconds from the first segment the player loaded; `seekableStart` slides forward | seconds from the start of the current window; `seekableStart` stays 0 and `seekableEnd` is the window length |

iOS holds the seekable end back about three target durations from the newest segment, so `currentTime` can run up to one segment past `seekableEnd` between playlist refreshes.

With `controls="custom"`, a live stream shows a **LIVE badge** instead of the time
readout: filled with the accent color when at the live edge, and showing how far behind
(`LIVE −0:12`) when you scrub back into the DVR window. Tapping it jumps to the edge.

Programmatically: `player.seekToLiveEdge()` (no-op for VOD) and the `player.isLive` getter.

> Status: the values above were measured on the iOS simulator and an Android emulator
> against local HLS EVENT and sliding-window playlists. They have not yet been checked on
> physical devices or against a Mux live stream — verify with a real stream and device build.

## Captions & audio tracks

Available tracks arrive on `onSourceLoad` / `onStatusChange` as `captionTracks` (`{ id, label, language?, kind? }`) and `audioTracks` (`{ id, label, language? }`). Select with `player.setCaptionTrack(id)` (disable with `null`) and `player.setAudioTrack(id)` (`null` restores automatic selection). The currently selected tracks are reported as `selectedCaptionTrackId` / `selectedAudioTrackId` on the status.

With `controls="custom"`, the CC button opens a panel with horizontally scrolling language chips — a **Captions** row (Off + one chip per track) and, when the asset has more than one audio track, an **Audio** row for dubbed audio.

TV uses dedicated remote-focused controls and scrollable track/settings panels.
Playing or paused, the overlay fades away after three seconds without input, leaving captions
unobstructed; any remote press brings it back.
See [TV support](tv-support.md) for platform differences, theme behavior and
release qualification.

## Custom controls theming

```tsx
<MuxVideoView
  player={player}
  controls="custom"
  controlsTheme={{
    accentColor: '#0072e3', // live dot, AirPlay while active, TV scrub speed badge
    buttonBackgroundColor: 'rgba(36,38,40,0.8)', // play/seek and top-row circles
    panelBackgroundColor: 'rgba(36,38,40,0.8)', // bottom bar, Robots, settings and CC panels
    buttonTextColor: '#ffffff', // icon tint
    textColor: '#ffffff',
    progressTrackColor: 'rgba(0,114,227,0.8)',
    bufferedTrackColor: 'rgba(208,210,200,0.6)',
    trackColor: 'rgba(208,210,200,0.3)',
    seekSeconds: 10, // skip amount, also shown inside the seek icons
    // Sizes default to the design and scale down on small players:
    // trackHeight, buttonSize (seek circles), playButtonSize, fullscreenButtonSize (bar icons)
  }}
/>
```

All fields are optional; the defaults follow the Mux player design (charcoal surfaces at
80% opacity, core-blue progress). Size fields are in points and, when set, override the
design's size for that element.

## AirPlay & casting

**AirPlay (iOS)** — with `controls="custom"`, an `AVRoutePickerView` button appears in
the controls (toggle with `allowsAirPlay`). External playback is enabled on the player,
so routing also works from Control Center. When playback moves to an AirPlay device,
`status.externalPlaybackActive` becomes `true` and the controls show a "Playing via
AirPlay" indicator. AirPlay is Apple-only; the button does not render on Android.

The player configures the shared `AVAudioSession` with the `.longFormVideo`
route-sharing policy when a source loads — required for AirPlay to carry the video
stream rather than audio only. The config plugin also sets
`AVInitialRouteSharingPolicy` to `LongFormVideo` in the app's Info.plist so routing
behaves correctly from app launch (skipped if the app already sets the key).

**Chromecast** is not yet included. It requires the Google Cast SDK (a large dependency)
plus app-level `GCKCastContext` initialization, so it is tracked as a separate roadmap
item rather than bundled here. See `docs/PRD.md` item 4b.

## Now Playing / lock-screen controls

Set `enableNowPlaying` to surface system media controls (lock screen, Control
Center, media notification) wired to the player.

```tsx
<MuxVideoView player={player} enableNowPlaying />
```

- **Title & artwork** come from the source: `metadata.videoTitle` and the Mux
  thumbnail (`thumbnailToken` is used for signed playback).
- **iOS** populates `MPNowPlayingInfoCenter` and handles play/pause/skip/scrub via
  `MPRemoteCommandCenter`. It also activates the `AVAudioSession` playback category —
  enable the audio background mode in the config plugin (`enableBackgroundAudio: true`
  or `enablePictureInPicture: true`) for audio to continue when backgrounded.
- **Android** attaches a `MediaSession` + media notification to the player. Add the
  plugin option `enableNowPlaying: true` so the required permissions
  (`POST_NOTIFICATIONS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`)
  are merged into the manifest, and request notification permission at runtime on
  Android 13+.

> Status: the native Now Playing code ships in this version but its on-device behavior
> has not yet been validated by the maintainers — verify with a development build.

## Poster & scrubber thumbnail previews

Mux generates a poster image and a storyboard sprite sheet for every asset, so
these work with no extra backend setup.

- **Poster** — before the first frame the player shows
  `https://image.mux.com/{playbackId}/thumbnail.jpg`. Use `posterTime` to pick a
  frame, `poster={false}` to disable, or `poster="https://…"` for a custom image.
- **Scrubber previews** — while scrubbing with `controls="custom"`, a thumbnail of
  the target time renders above the scrubber, sourced from the storyboard VTT
  (`storyboard.vtt` + sprite sheet). Disable with `thumbnailPreviews={false}`. If
  the storyboard is unavailable the player falls back to per-time thumbnails, and
  if both fail it degrades silently (no preview, no error).

### Signed playback

For signed playback, pass the matching tokens on the source so image URLs are
authorized:

```ts
{
  playbackId: 'abc',
  playbackToken: '…',   // video
  thumbnailToken: '…',  // poster + fallback scrubber thumbnails
  storyboardToken: '…', // storyboard sprite previews
}
```

### Building image URLs yourself

The URL helpers are exported if you need posters/thumbnails elsewhere:

```ts
import { buildMuxThumbnailUrl, buildMuxStoryboardVttUrl } from '@mux/mux-react-native-player';

buildMuxThumbnailUrl({ playbackId: 'abc' }, { time: 30, width: 640 });
buildMuxStoryboardVttUrl({ playbackId: 'abc' });
```
