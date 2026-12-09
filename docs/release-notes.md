# Release notes

## 0.3.0 — Robots on live streams

`0.3.0` shows Mux Robots content on live streams, on phones, tablets and TV, and lets
phone and tablet apps load the package on upstream React Native:

```sh
npm install @mux/mux-react-native-player
npx expo install expo-font expo-linear-gradient
```

`expo-font` and `expo-linear-gradient` are peer dependencies used by the custom controls.
`npx expo install` picks the versions that match your Expo SDK.

This release changes native code on iOS and Android. Rebuild your app after upgrading
(in Expo, make a new development build); an over-the-air JavaScript update alone won't
deliver the new event fields.

### Added

- Robots content on live streams. Pass a summary, chapters, key moments or transcript
  cues in `robots` and a live source shows the same Summary, Chapters, Moments and
  Transcript buttons and panels as on demand, with no `assetId` needed. On live a
  feature's button shows for any content you pass, even an empty array, so
  `keyMoments: []` puts the Moments button on screen from the first frame and its panel
  says "No key moments yet." until you replace the array.
- Timeline marks on the live window. Chapter and key-moment marks sit on the seekable
  window (`status.seekableStart` to `status.seekableEnd`) and move as it grows or slides.
  A range that crosses an edge is clipped to it, and a mark wholly outside is hidden.
  The bar shows the playing chapter beside the live badge.
- Tap-to-seek inside the live window. A chapter, key moment or transcript line seeks to
  its start while that start is in the window. Rows wholly outside it are dimmed and
  can't be selected; on TV they read "Time unavailable".
- `onTimeUpdate` events carry optional `isLive`, `seekableStart` and `seekableEnd`
  (`MuxTimeUpdateEvent`), so each tick reports the live window.
- `onSourceLoad` events carry an optional `isLive` (`MuxSourceLoadEvent`), so a source's
  duration and live state arrive together.
- The example app has a live screen whose key-moments list grows as the stream plays.

Give live `startTime` and `endTime` values in the seconds `status.currentTime` reports.
Play a DVR (EVENT) playlist, such as a Mux live stream's active asset playback ID, when
you show timed content: its clock counts from the stream's first segment on iOS and
Android. See [Robots: live streams](robots.md#live-streams).

### Changed

- The Robots callbacks (`onSummarize`, `onGenerateChapters`, `onFindKeyMoments`,
  `onTranscribe`) are no longer called while the source is live or still loading, and a
  callback alone shows no button then. In 0.2.0 a callback could run for a live stream's
  asset, but Mux Robots needs an asset that is no longer live. To show Robots results
  during a stream, run jobs on clips in your backend and pass the results through
  `robots`. Once the source is on demand, the callbacks work as before.
- On demand, a callback's button appears once the video has loaded and the player has
  measured its duration. Buttons for content you pass still show straight away.
- On TV, an empty `chapters`, `keyMoments` or transcript `cues` list no longer stops the
  matching callback on demand. The callback runs, as it does on mobile, and the timeline
  marks the generated chapters and moments. Where no callback can run, such as on live,
  the empty list still shows its button and panel.

### Fixed

- Phone and tablet apps on upstream React Native no longer crash when the bundle loads.
  0.2.0 read `TVFocusGuideView` from `react-native` at import time, which only
  react-native-tvos exports, so an app without the `react-native` →
  `react-native-tvos` alias failed at startup. The custom TV controls still need
  react-native-tvos; see [TV support](tv-support.md).

### Docs

- [Robots](robots.md#live-streams) has a Live streams section: the seekable-window
  timeline, which clock to give times in, button rules, why callbacks wait, tap-to-seek,
  and an example that grows a `keyMoments` array.
- The [API reference](api-reference.md) lists the new event fields and the live clock
  measured on iOS and Android for EVENT and sliding-window playlists.
- [TV support](tv-support.md) points TV at the live rules and explains which apps need
  react-native-tvos.

## 0.2.0 — Apple TV and Android TV

See the [0.2.0 release notes](tv-release-notes.md).
