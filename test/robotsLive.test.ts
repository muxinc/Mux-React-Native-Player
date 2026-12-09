import { describe, expect, it } from 'vitest';
import { MuxVideoPlayer } from '../src/MuxVideoPlayer';
import {
  activeRobotsChapter,
  liveRobotsSeekTime,
  robotsAvailability,
  robotsCanGenerate,
  robotsTrackMarks,
} from '../src/robotsTimeline';
import { tvTimeline } from '../src/tv/controls';
import { normalizeRobotsContent, robotsSeekTarget, suppliedRobotsContent, timelineRobotsList } from '../src/tv/robotsState';
import type { MuxPlayerStatus, MuxVideoRobotsConfig } from '../src/types';

const window = { start: 100, duration: 60 }; // a live window from 100 s to 160 s
const moment = (startTime: number, endTime: number) => ({ startTime, endTime, title: `${startTime}-${endTime}` });
const chapter = (startTime: number) => ({ startTime, title: `At ${startTime}` });
const ranges = (moments: ReturnType<typeof moment>[], at = window) => robotsTrackMarks('moments', [], moments, at).ranges;
const markers = (chapters: ReturnType<typeof chapter>[], at = window) => robotsTrackMarks('chapters', chapters, [], at).markers;

describe('live timeline marks', () => {
  it('places a mark inside the window relative to its start', () => {
    expect(ranges([moment(110, 130)])).toEqual([[10 / 60, 30 / 60]]);
    // The first chapter opens the content and marks no boundary.
    expect(markers([chapter(0), chapter(130)])).toEqual([0.5]);
    expect(markers([chapter(0), chapter(100), chapter(160)])).toEqual([0, 1]);
  });

  it('hides a mark wholly outside the window', () => {
    expect(ranges([moment(40, 60), moment(90, 100), moment(160, 170), moment(200, 210)])).toEqual([]);
    expect(markers([chapter(0), chapter(60), chapter(99), chapter(161)])).toEqual([]);
  });

  it('clips a range crossing either edge of the window', () => {
    expect(ranges([moment(90, 110)])).toEqual([[0, 10 / 60]]);
    expect(ranges([moment(150, 175)])).toEqual([[50 / 60, 1]]);
    expect(ranges([moment(80, 190)])).toEqual([[0, 1]]);
  });

  it('moves marks as an EVENT window grows and as a sliding window slides', () => {
    const play = [moment(30, 40)];
    expect(ranges(play, { start: 0, duration: 60 })).toEqual([[0.5, 40 / 60]]);
    expect(ranges(play, { start: 0, duration: 120 })).toEqual([[0.25, 40 / 120]]);
    expect(ranges(play, { start: 35, duration: 60 })).toEqual([[0, 5 / 60]]);
    expect(ranges(play, { start: 45, duration: 60 })).toEqual([]);
  });

  it('draws only the open panel’s marks, and none before the window is known', () => {
    const chapters = [chapter(0), chapter(130)];
    const moments = [moment(110, 130)];
    expect(robotsTrackMarks(null, chapters, moments, window)).toEqual({ markers: [], ranges: [] });
    expect(robotsTrackMarks('chapters', chapters, moments, window).ranges).toEqual([]);
    expect(robotsTrackMarks('moments', chapters, moments, window).markers).toEqual([]);
    for (const duration of [0, -5, NaN, Infinity]) {
      expect(robotsTrackMarks('moments', chapters, moments, { start: 100, duration })).toEqual({ markers: [], ranges: [] });
    }
  });

  it('keeps on-demand marks at startTime / duration', () => {
    const vod = { start: 0, duration: 120 };
    expect(markers([chapter(0), chapter(30), chapter(60)], vod)).toEqual([0.25, 0.5]);
    expect(ranges([moment(12, 24), moment(110, 130)], vod)).toEqual([[0.1, 0.2], [110 / 120, 1]]);
  });

  it('names the chapter playing on live, including one whose start has left the window', () => {
    const chapters = [chapter(0), chapter(60), chapter(120)];
    expect(activeRobotsChapter(chapters, 150)?.startTime).toBe(120);
    expect(activeRobotsChapter(chapters, 119.9)?.startTime).toBe(60);
    expect(activeRobotsChapter([chapter(10)], 5)).toBeUndefined();
  });
});

describe('Robots buttons on live', () => {
  const live = { isLive: true, duration: 0 };
  const vod = { isLive: false, duration: 600 };
  const callbacks: MuxVideoRobotsConfig = {
    onSummarize: async () => ({ title: 't', description: 'd' }),
    onGenerateChapters: async () => [],
    onFindKeyMoments: async () => [],
    onTranscribe: async () => ({ cues: [] }),
  };
  const shown = (robots: MuxVideoRobotsConfig | undefined, options: { isLive: boolean; duration: number; assetId?: string }) =>
    Object.entries(robotsAvailability(robots, robots ?? {}, options)).filter(([, on]) => on).map(([kind]) => kind);

  it('shows the buttons for supplied content without an asset ID, as an app passing live moments does', () => {
    const robots = { summary: { title: 'Game', description: 'Live' }, chapters: [chapter(0)], keyMoments: [moment(10, 20)], transcript: { cues: [{ startTime: 1, text: 'Tip-off' }] } };
    expect(shown(robots, live)).toEqual(['summary', 'chapters', 'moments', 'transcript']);
    expect(shown(robots, vod)).toEqual(['summary', 'chapters', 'moments', 'transcript']);
  });

  it('shows a live feature whose list is still empty, so its button does not appear mid-stream', () => {
    expect(shown({ keyMoments: [] }, live)).toEqual(['moments']);
    expect(shown({ chapters: [], transcript: { cues: [] } }, live)).toEqual(['chapters', 'transcript']);
    // On demand an empty list still means nothing to show.
    expect(shown({ keyMoments: [] }, vod)).toEqual([]);
  });

  it('does not call callbacks while live, and offers them once the stream is on demand', () => {
    const robots = { ...callbacks, assetId: 'asset-live' };
    expect(shown(robots, { ...live, assetId: 'asset-live' })).toEqual([]);
    expect(shown(robots, { ...vod, assetId: 'asset-live' })).toEqual(['summary', 'chapters', 'moments', 'transcript']);
    for (const kind of ['summary', 'chapters', 'moments', 'transcript'] as const) {
      expect(robotsCanGenerate(kind, robots, { ...live, assetId: 'asset-live' })).toBe(false);
      expect(robotsCanGenerate(kind, robots, { ...vod, assetId: 'asset-live' })).toBe(true);
      expect(robotsCanGenerate(kind, robots, vod)).toBe(false);
    }
    // Supplied content still shows beside a callback on live.
    expect(shown({ ...robots, keyMoments: [moment(10, 20)] }, { ...live, assetId: 'asset-live' })).toEqual(['moments']);
  });

  it('offers no callback until the player knows the source is on demand', () => {
    // A live source reads isLive false until it loads, with no duration yet, so a
    // tap then would ask the backend about the live asset and keep the answer.
    const robots = { ...callbacks, assetId: 'asset-live' };
    const loading = { assetId: 'asset-live', isLive: false, duration: 0 };
    expect(shown(robots, loading)).toEqual([]);
    for (const kind of ['summary', 'chapters', 'moments', 'transcript'] as const) {
      expect(robotsCanGenerate(kind, robots, loading)).toBe(false);
    }
    // Supplied content still shows while the source loads.
    expect(shown({ ...robots, keyMoments: [moment(10, 20)] }, loading)).toEqual(['moments']);
  });

  it('offers no callback when a live source loads, before its next status event', () => {
    // Android's source-load event carries the live window as the duration, and the
    // status event that sets isLive follows it. Both must land as live.
    const player = new MuxVideoPlayer({ playbackId: 'live', assetId: 'asset-live' });
    const robots = { ...callbacks, assetId: 'asset-live' };
    const offered = () => {
      const { status } = player._getSnapshot();
      return shown(robots, { assetId: 'asset-live', isLive: status.isLive === true, duration: status.duration });
    };
    expect(offered()).toEqual([]);
    player._handleSourceLoad({ playbackId: 'live', duration: 42, isLive: true });
    expect(offered()).toEqual([]);
    player._handleStatusChange({ ...player._getSnapshot().status, playbackId: 'live', status: 'playing', isLive: true, duration: 42 });
    expect(offered()).toEqual([]);

    // An on-demand source offers its callbacks as soon as it loads.
    const vodPlayer = new MuxVideoPlayer({ playbackId: 'vod', assetId: 'asset-vod' });
    vodPlayer._handleSourceLoad({ playbackId: 'vod', duration: 600, isLive: false });
    const { status } = vodPlayer._getSnapshot();
    expect(shown({ ...callbacks, assetId: 'asset-vod' }, { assetId: 'asset-vod', isLive: status.isLive === true, duration: status.duration }))
      .toEqual(['summary', 'chapters', 'moments', 'transcript']);
  });

  it('shows nothing when Robots is absent or disabled', () => {
    expect(shown(undefined, live)).toEqual([]);
    expect(shown({ enabled: false, keyMoments: [moment(10, 20)] }, live)).toEqual([]);
    expect(robotsCanGenerate('moments', { ...callbacks, enabled: false }, { ...vod, assetId: 'a' })).toBe(false);
  });
});

describe('live tap-to-seek', () => {
  const live = { start: 40, end: 80 };
  it('seeks to an item inside the window, or to the window start for one crossing it', () => {
    expect(liveRobotsSeekTime(50, 60, live)).toBe(50);
    expect(liveRobotsSeekTime(80, undefined, live)).toBe(80);
    expect(liveRobotsSeekTime(30, 50, live)).toBe(40);
  });

  it('refuses items that have left the window or start past its live end', () => {
    expect(liveRobotsSeekTime(20, 40, live)).toBeNull();
    expect(liveRobotsSeekTime(20, undefined, live)).toBeNull();
    expect(liveRobotsSeekTime(81, 90, live)).toBeNull();
    expect(liveRobotsSeekTime(50, 60, { start: 40, end: 40 })).toBeNull();
    expect(liveRobotsSeekTime(NaN, 60, live)).toBeNull();
  });
});

describe('TV controls on live', () => {
  const status: MuxPlayerStatus = {
    status: 'playing', currentTime: 150, duration: 0, bufferedPosition: 152, muted: false, volume: 1, loop: false,
    playbackRate: 1, isLive: true, seekableStart: 100, seekableEnd: 160,
  };

  it('marks the TV timeline over the live window', () => {
    const timeline = tvTimeline(status);
    expect(timeline).toEqual({ start: 100, end: 160, duration: 60 });
    const moments = [moment(40, 60), moment(90, 110), moment(130, 145)];
    expect(robotsTrackMarks('moments', [], moments, timeline).ranges).toEqual([[0, 10 / 60], [0.5, 45 / 60]]);
  });

  it('shows the Moments workflow for live moments the app passes without an asset ID', () => {
    const robots: MuxVideoRobotsConfig = { keyMoments: [] };
    expect(robotsAvailability(robots, robots, { isLive: status.isLive === true, duration: status.duration }).moments).toBe(true);
    // The panel opens on that empty list rather than generating.
    expect(normalizeRobotsContent('moments', robots.keyMoments)).toEqual({ rows: [] });
  });

  it('seeks from a live panel row within the window, clipping a moment that crosses its start', () => {
    const [inside, crossing, expired] = normalizeRobotsContent('moments', [moment(130, 145), moment(90, 110), moment(40, 60)]).rows;
    expect(robotsSeekTarget(inside, status)).toBe(130);
    expect(robotsSeekTarget(crossing, status)).toBe(100);
    expect(robotsSeekTarget(expired, status)).toBeNull();
    // A chapter has no end, so once its start leaves the window it cannot be reached.
    expect(robotsSeekTarget({ title: 'Q1', startTime: 90 }, status)).toBeNull();
  });
});

describe('TV Robots once a live stream is on demand', () => {
  // The live docs recommend passing keyMoments: [] so the button is there from
  // the start. Once the source is on demand, an empty list must not stop the
  // callback, as on mobile, which generates whenever the list is empty.
  it('calls the callback when the supplied list is empty and a callback can run', () => {
    expect(suppliedRobotsContent('moments', [], true)).toBeUndefined();
    expect(suppliedRobotsContent('chapters', [], true)).toBeUndefined();
    expect(suppliedRobotsContent('transcript', { cues: [] }, true)).toBeUndefined();
  });

  it('keeps supplied content that has items, and an empty list while no callback can run', () => {
    const moments = [moment(10, 20)];
    expect(suppliedRobotsContent('moments', moments, true)).toBe(moments);
    const summary = { title: 'Game', description: 'Final' };
    expect(suppliedRobotsContent('summary', summary, true)).toBe(summary);
    // On live, or with no callback, the panel opens on the empty list.
    expect(suppliedRobotsContent('moments', [], false)).toEqual([]);
    expect(suppliedRobotsContent('transcript', { cues: [] }, false)).toEqual({ cues: [] });
  });

  it('marks generated moments on the timeline when the supplied list is empty', () => {
    const generated = [moment(10, 20)];
    expect(timelineRobotsList([], generated)).toBe(generated);
    expect(timelineRobotsList([moment(1, 2)], generated)).toEqual([moment(1, 2)]);
    expect(timelineRobotsList([], undefined)).toEqual([]);
    expect(timelineRobotsList(undefined, undefined)).toEqual([]);
  });
});
