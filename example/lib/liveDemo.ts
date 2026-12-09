import type {
  MuxVideoChapter,
  MuxVideoKeyMoment,
  MuxVideoSummary,
} from '@mux/mux-react-native-player';

/**
 * The live source, from a deep link or the environment, e.g.
 * `muxrnplayer://live?playbackId=<id>&customDomain=<domain>`, or
 * EXPO_PUBLIC_LIVE_PLAYBACK_ID and EXPO_PUBLIC_LIVE_CUSTOM_DOMAIN. Use the
 * playback ID of the live stream's active asset for DVR from the first segment.
 */
export const liveEnvPlaybackId = process.env.EXPO_PUBLIC_LIVE_PLAYBACK_ID;
export const liveEnvCustomDomain = process.env.EXPO_PUBLIC_LIVE_CUSTOM_DOMAIN;

export const liveDemoSummary: MuxVideoSummary = {
  title: 'Live demo',
  description:
    'Supplied by the app. While a stream is live, the player shows what the app passes in robots and does not call the Robots callbacks.',
};

const MOMENT_EVERY = 30;
const MOMENT_START = 10;
const MOMENT_LENGTH = 8;
const CHAPTER_EVERY = 60;

/**
 * Stands in for moments a backend detects while the stream is live: one every
 * 30 seconds of stream time. Like an app that avoids spoilers, it passes a
 * moment only once the furthest playhead (`highWater`) has passed its end, so
 * the array grows as the viewer watches.
 */
export function liveDemoMoments(highWater: number): MuxVideoKeyMoment[] {
  const moments: MuxVideoKeyMoment[] = [];
  for (let index = 0; ; index++) {
    const startTime = index * MOMENT_EVERY + MOMENT_START;
    const endTime = startTime + MOMENT_LENGTH;
    if (endTime > highWater) return moments;
    moments.push({
      startTime,
      endTime,
      title: `Play ${index + 1}`,
      description: `Seconds ${startTime}-${endTime} of the stream`,
    });
  }
}

/** A chapter every minute of stream time, passed once the playhead reaches it. */
export function liveDemoChapters(highWater: number): MuxVideoChapter[] {
  const chapters: MuxVideoChapter[] = [];
  for (let startTime = 0; startTime <= highWater; startTime += CHAPTER_EVERY) {
    chapters.push({ startTime, title: `Minute ${startTime / CHAPTER_EVERY + 1}` });
  }
  return chapters;
}
