import type { RobotsKind, TrackMarks } from './controlsDesign';
import type { MuxVideoRobotsConfig } from './types';

/**
 * The span a timeline draws: the seekable window on a live stream, `0..duration`
 * on demand. Times are on the player's clock, the one `status.currentTime` uses.
 */
export type RobotsTimelineWindow = { start: number; duration: number };

/** Robots content to check for each feature; `undefined` means none was supplied. */
export type RobotsData = {
  summary?: unknown;
  chapters?: readonly unknown[];
  keyMoments?: readonly unknown[];
  transcript?: { cues?: readonly unknown[] };
};

const NO_MARKS: TrackMarks = { markers: [], ranges: [] };

/**
 * Chapter and key-moment marks for the open panel, as 0–1 positions on the
 * timeline. Chapters come sorted; the first starts the content, so it marks no
 * boundary. A mark wholly outside the window is hidden and a range crossing an
 * edge is clipped to it, so on a live stream the marks move as the window grows
 * or slides. On demand the window is `0..duration`, which nothing crosses.
 */
export function robotsTrackMarks(
  panel: RobotsKind | null,
  chapters: readonly { startTime: number }[],
  moments: readonly { startTime: number; endTime: number }[],
  window: RobotsTimelineWindow
): TrackMarks {
  const { start, duration } = window;
  if (!(duration > 0) || !Number.isFinite(start) || !Number.isFinite(duration)) return NO_MARKS;
  const position = (time: number) => (time - start) / duration;
  return {
    markers:
      panel === 'chapters'
        ? chapters
            .slice(1)
            .map(chapter => position(chapter.startTime))
            .filter(marker => marker >= 0 && marker <= 1)
        : [],
    ranges:
      panel === 'moments'
        ? moments.flatMap(moment => {
            const from = position(moment.startTime);
            const to = position(moment.endTime);
            return to > 0 && from < 1 ? [[Math.max(0, from), Math.min(1, to)] as [number, number]] : [];
          })
        : [],
  };
}

/** The chapter playing at `time`: the last of the sorted chapters that has started. */
export function activeRobotsChapter<T extends { startTime: number }>(chapters: readonly T[], time: number): T | undefined {
  let current: T | undefined;
  for (const chapter of chapters) {
    if (chapter.startTime > time) break;
    current = chapter;
  }
  return current;
}

/** What the Robots controls need to know about the source. */
export type RobotsSourceState = {
  assetId?: string;
  isLive: boolean;
  /** The player's `status.duration`: 0 until the source has loaded. */
  duration: number;
};

/**
 * Whether the player has found the source to be on demand. A live source reads
 * `isLive: false` until it has loaded, the same as on-demand media that hasn't
 * loaded yet, so only a measured duration tells the two apart.
 */
export function robotsSourceOnDemand({ isLive, duration }: RobotsSourceState): boolean {
  return !isLive && duration > 0;
}

/**
 * Whether the player may call a feature's callback: only once it has found the
 * source to be on demand, never while it is live or still loading. Mux Robots
 * needs an asset that is no longer live, so the live asset doesn't qualify until
 * its stream ends, and a clip cut from it holds only what was recorded when it
 * was cut, while the player keeps a callback's first answer. Live apps pass
 * results through `robots` instead.
 */
export function robotsCanGenerate(
  kind: RobotsKind,
  robots: MuxVideoRobotsConfig | undefined,
  source: RobotsSourceState
): boolean {
  if (!robots || robots.enabled === false || !robotsSourceOnDemand(source) || !source.assetId) return false;
  const callback = {
    summary: robots.onSummarize,
    chapters: robots.onGenerateChapters,
    moments: robots.onFindKeyMoments,
    transcript: robots.onTranscribe,
  }[kind];
  return typeof callback === 'function';
}

/**
 * Which Robots buttons show. On demand a feature needs content or a callback it
 * can call. On a live stream a feature shows for any content the app supplies,
 * even an empty array, since its items arrive while the stream plays; the panel
 * says there are none yet. Callbacks are called only once the source is known
 * to be on demand (see `robotsCanGenerate`), so they alone show no button on
 * live or while the source loads.
 */
export function robotsAvailability(
  robots: MuxVideoRobotsConfig | undefined,
  data: RobotsData,
  options: RobotsSourceState
): Record<RobotsKind, boolean> {
  const enabled = !!robots && robots.enabled !== false;
  const can = (kind: RobotsKind) => robotsCanGenerate(kind, robots, options);
  if (!enabled) return { summary: false, chapters: false, moments: false, transcript: false };
  if (options.isLive) {
    return {
      summary: data.summary != null,
      chapters: Array.isArray(data.chapters),
      moments: Array.isArray(data.keyMoments),
      transcript: Array.isArray(data.transcript?.cues),
    };
  }
  return {
    summary: !!data.summary || can('summary'),
    chapters: (data.chapters?.length ?? 0) > 0 || can('chapters'),
    moments: (data.keyMoments?.length ?? 0) > 0 || can('moments'),
    transcript: (data.transcript?.cues?.length ?? 0) > 0 || can('transcript'),
  };
}

/**
 * Where a timed item seeks on a live window: its start while that is inside
 * the window, or the window's start while only the item's end is still inside.
 * `null` once the item has left the window or starts past its live end.
 */
export function liveRobotsSeekTime(
  startTime: number,
  endTime: number | undefined,
  window: { start: number; end: number }
): number | null {
  if (!Number.isFinite(startTime) || !Number.isFinite(window.start) || !Number.isFinite(window.end) || window.end <= window.start) {
    return null;
  }
  if (startTime > window.end) return null;
  if (startTime >= window.start) return startTime;
  return endTime !== undefined && Number.isFinite(endTime) && endTime > window.start ? window.start : null;
}
