# Mux Robots

On TV, `controls="custom"` uses dedicated remote-focused Summary, Chapters, Moments,
and Transcript panels. Supplied content works without an asset ID; asynchronous
callbacks require one. Timed rows seek and return focus to the panel’s opening
button. As on mobile, the TV timeline marks chapters and key moments while their
panel is open. See [TV support](tv-support.md#custom-controls-and-robots).

[Mux Robots](https://www.mux.com) can generate an AI summary, chapters, key moments, and a transcript for a video. With `controls="custom"`, the player renders Robots buttons that trigger these on demand — chapters become timeline markers while the Chapters panel is open, key moments become highlighted ranges while the Moments panel is open, and tapping a chapter / key moment / transcript line seeks to its start.

Robots is **opt-in**: without the `robots` prop you get a standard video player and nothing on this page applies.

## Security model — bring your own backend

Generating Robots data calls the Mux API, which requires your `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET`. **Never embed these in your app.** Instead, run a small authenticated endpoint on your backend that holds the secret, and pass callbacks that call it:

```
app (this package) → robots callbacks → your backend → Mux API (with your token)
```

```tsx
<MuxVideoView
  player={player}
  controls="custom"
  robots={{
    onSummarize: ({ assetId }) => postJson('/api/mux/robots/summarize', { assetId }),
    onGenerateChapters: ({ assetId }) => postJson('/api/mux/robots/chapters', { assetId }),
    onFindKeyMoments: ({ assetId }) => postJson('/api/mux/robots/key-moments', { assetId }),
    onTranscribe: ({ assetId }) => postJson('/api/mux/robots/transcript', { assetId }),
  }}
/>
```

A reference backend implementation lives in this repo at [`example/scripts/robots-server.cjs`](../example/scripts/robots-server.cjs) — port it to your own stack (Next.js API route, Lambda, etc.). It reuses an asset's completed job before starting a new one (Mux keeps jobs for 30 days), and serves the transcript from the asset's ready caption track rather than a Robots workflow.

Each callback receives `{ assetId, duration, currentTime }` and must resolve to the corresponding shape:

```ts
type MuxVideoSummary = { title: string; description: string; tags?: string[] };
type MuxVideoChapter = { startTime: number; title: string };
type MuxVideoKeyMoment = {
  startTime: number;
  endTime: number;
  title: string;
  description?: string;
  score?: number;
};
type MuxVideoTranscript = { cues: MuxVideoTranscriptCue[] };
type MuxVideoTranscriptCue = {
  startTime: number;
  endTime?: number;
  text: string;
  speaker?: string;
};
```

## Requirements for the buttons to appear

A Robots button renders only when its action is possible:

- the `robots` prop is set (and `enabled` is not `false`), **and**
- either pre-computed data for that feature exists, **or** its callback (`onSummarize`, `onGenerateChapters`, `onFindKeyMoments`, `onTranscribe`) exists, an `assetId` is available — set it on `robots.assetId` or on the video source (`source.assetId`) — and the video has loaded as on demand.

A callback's button appears once the player has loaded the video and measured its duration. Until then a live stream looks the same as a video that hasn't loaded, since both report `status.isLive` as `false`, so the player doesn't offer a callback for either.

No data and no callback for an action → no button for it. This lets you enable just chapters, for example. Live streams follow slightly different rules; see [Live streams](#live-streams).

Available features also appear in the **…** menu at the top right, where viewers switch
each top-row button on or off. Summary, Chapters and Moments start on; Transcript starts
off (unless it is the only feature) and can be switched on from that menu.

## Pre-computed data (no backend at all)

If you generate Robots data ahead of time (at upload, in a CMS), pass it directly and skip the callbacks entirely:

```tsx
<MuxVideoView
  player={player}
  controls="custom"
  robots={{
    summary: { title: 'Tears of Steel', description: '…' },
    chapters: [
      { startTime: 0, title: 'Opening' },
      { startTime: 120, title: 'The heist' },
    ],
    keyMoments: [{ startTime: 45, endTime: 60, title: 'Reveal' }],
  }}
/>
```

Callbacks and pre-computed data can be mixed; freshly generated results take precedence over the pre-computed values.

## Live streams

On a live source, the Robots controls look and work as they do on demand: the same Summary, Chapters, Moments and Transcript buttons and panels, the same timeline marks, and tap-to-seek from every panel. The same applies on TV. What differs:

**The timeline is the seekable window.** A live timeline spans `status.seekableStart` to `status.seekableEnd`, not `0..duration`, and chapter and key-moment marks are placed on it. A mark wholly outside the window is hidden, a key-moment range crossing either edge is clipped to it, and the marks move as the window grows or slides. The bar shows the playing chapter's title beside the LIVE badge.

**Times use the player's clock.** Give `startTime` and `endTime` in the seconds that `status.currentTime` reports. On an HLS EVENT playlist that grows from its first segment, such as a Mux live stream's active asset playback ID, that clock counts seconds from the stream's first segment on both iOS and Android, so times measured from the start of the stream land where they should. A sliding-window playlist has no such fixed origin: iOS counts from the first segment the player loaded, and Android counts from the start of the current window. Play a DVR (EVENT) playlist when you show timed Robots content on a live stream.

**Buttons follow the content you pass.** On live, a feature's button shows whenever you pass its content in `robots`, even an empty array, and no `assetId` is needed. Pass `keyMoments: []` from the start and the Moments button is there from the first frame instead of appearing mid-stream; its panel says "No key moments yet." until the first moment arrives.

**Callbacks wait for the stream to end.** While `status.isLive` is `true`, and while the source is still loading, the player never calls `onSummarize`, `onGenerateChapters`, `onFindKeyMoments` or `onTranscribe`, and a callback alone shows no button. Mux Robots needs an asset that is no longer live. The live asset doesn't qualify until its stream ends. A clip cut from it, an asset created from `mux://assets/<live asset id>` with `start_time` and `end_time`, is its own finished asset, so it qualifies while the stream is still live, but its content is only what had been recorded when it was cut. Once a callback answers, the player keeps that answer for the asset and doesn't ask again, so an answer given mid-stream would never cover what is recorded after it. To show Robots results during a stream, run jobs on clips in your backend as the stream records, and pass the growing results through `robots`. Once the player reports the source as on demand (`status.isLive` is `false` and `status.duration` is above 0, for example after you switch to the recorded asset), the callbacks behave as described above and receive `{ assetId, duration, currentTime }` as usual.

**Tap-to-seek stays inside the window.** A chapter, key moment or transcript line seeks to its start while that start is in the window. A key moment or transcript line whose start has slid out but whose end is still inside seeks to the window's start; a chapter has no end, so it can't be reached once its start has left. Anything wholly outside the window, or starting after the live edge, is dimmed and can't be selected; on TV it reads "Time unavailable".

The player draws exactly what it is given and doesn't filter by playhead, so replace the array as your backend finds moments and hold back any you don't want shown yet:

```tsx
import { useEffect, useState } from 'react';
import { MuxVideoView, useMuxVideoPlayer, type MuxVideoKeyMoment } from '@mux/mux-react-native-player';

function LiveGame({ playbackId, gameId }: { playbackId: string; gameId: string }) {
  // The active asset's playback ID: an EVENT playlist that grows from the first segment.
  const player = useMuxVideoPlayer({ playbackId }, p => {
    p.play().catch(() => {});
  });
  // Start with an empty array so the Moments button is there from the first frame.
  const [keyMoments, setKeyMoments] = useState<MuxVideoKeyMoment[]>([]);

  useEffect(() => {
    const timer = setInterval(async () => {
      // Seconds from the stream's first segment, e.g.
      // [{ startTime: 312, endTime: 327, title: 'Opening goal' }, ...]
      const response = await fetch(`https://api.example.com/games/${gameId}/key-moments`);
      setKeyMoments(await response.json());
    }, 10_000);
    return () => clearInterval(timer);
  }, [gameId]);

  return <MuxVideoView player={player} controls="custom" robots={{ keyMoments }} />;
}
```

## Config reference

```ts
type MuxVideoRobotsConfig = {
  enabled?: boolean;     // default true when the prop is present
  assetId?: string;      // falls back to source.assetId
  summary?: MuxVideoSummary;
  chapters?: MuxVideoChapter[];
  keyMoments?: MuxVideoKeyMoment[];
  transcript?: MuxVideoTranscript;
  // Callbacks are not called while the source is live; see Live streams.
  onSummarize?: (ctx: MuxVideoRobotsContext) => Promise<MuxVideoSummary>;
  onGenerateChapters?: (ctx: MuxVideoRobotsContext) => Promise<MuxVideoChapter[]>;
  onFindKeyMoments?: (ctx: MuxVideoRobotsContext) => Promise<MuxVideoKeyMoment[]>;
  onTranscribe?: (ctx: MuxVideoRobotsContext) => Promise<MuxVideoTranscript>;
};

type MuxVideoRobotsContext = { assetId: string; duration: number; currentTime: number };
```
