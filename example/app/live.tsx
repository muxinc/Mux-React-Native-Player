import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MuxVideoView,
  useMuxVideoPlayer,
  type MuxStatusChangeEvent,
  type MuxTimeUpdateEvent,
  type MuxVideoKeyMoment,
} from '@mux/mux-react-native-player';

import {
  liveDemoChapters,
  liveDemoMoments,
  liveDemoSummary,
  liveEnvCustomDomain,
  liveEnvPlaybackId,
} from '../lib/liveDemo';

type Readout = Pick<
  MuxStatusChangeEvent,
  'isLive' | 'duration' | 'seekableStart' | 'seekableEnd' | 'currentTime'
>;

const LOG_EVERY_MS = 2000;

export default function LiveScreen() {
  const params = useLocalSearchParams<{ playbackId?: string; customDomain?: string }>();
  const playbackId = params.playbackId || liveEnvPlaybackId;
  const customDomain = params.customDomain || liveEnvCustomDomain;
  const source = useMemo(
    () =>
      playbackId
        ? {
            playbackId,
            customDomain: customDomain || undefined,
            metadata: { playerName: 'MuxReactNativePlayerExample', videoTitle: 'Live demo' },
          }
        : undefined,
    [customDomain, playbackId]
  );
  const player = useMuxVideoPlayer(source, p => {
    p.play().catch(() => {
      // Autoplay is best-effort in the example.
    });
  });

  const [readout, setReadout] = useState<Readout | null>(null);
  const [highWater, setHighWater] = useState(0);
  const [keyMoments, setKeyMoments] = useState<MuxVideoKeyMoment[]>([]);
  const lastLog = useRef(0);

  useEffect(() => {
    setHighWater(0);
    setKeyMoments([]);
    setReadout(null);
  }, [source]);

  // Grow the array only when another moment is due, as an app polling its
  // backend would.
  useEffect(() => {
    const due = liveDemoMoments(highWater);
    setKeyMoments(current => (due.length === current.length ? current : due));
  }, [highWater]);
  const chapterCount = liveDemoChapters(highWater).length;
  const chapters = useMemo(() => liveDemoChapters(highWater), [chapterCount]);

  const onStatusChange = (event: MuxStatusChangeEvent) => {
    setReadout({
      isLive: event.isLive,
      duration: event.duration,
      seekableStart: event.seekableStart,
      seekableEnd: event.seekableEnd,
      currentTime: event.currentTime,
    });
    // Lets a developer read what each platform reports from the Metro log.
    console.log(
      `[live-status] ${JSON.stringify({
        platform: Platform.OS,
        event: 'status',
        at: Date.now(),
        status: event.status,
        isLive: event.isLive,
        duration: event.duration,
        seekableStart: event.seekableStart,
        seekableEnd: event.seekableEnd,
        currentTime: event.currentTime,
      })}`
    );
  };

  const onTimeUpdate = (event: MuxTimeUpdateEvent) => {
    setHighWater(current => Math.max(current, event.currentTime));
    // Each time update carries the live window as it grows or slides.
    setReadout(
      current =>
        current && {
          ...current,
          duration: event.duration,
          currentTime: event.currentTime,
          isLive: event.isLive ?? current.isLive,
          seekableStart: event.seekableStart ?? current.seekableStart,
          seekableEnd: event.seekableEnd ?? current.seekableEnd,
        }
    );
    const now = Date.now();
    if (now - lastLog.current >= LOG_EVERY_MS) {
      lastLog.current = now;
      console.log(
        `[live-status] ${JSON.stringify({
          platform: Platform.OS,
          event: 'time',
          at: now,
          ...event,
        })}`
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>live robots</Text>
      </View>

      {source ? (
        <MuxVideoView
          player={player}
          controls="custom"
          contentFit="contain"
          robots={{ summary: liveDemoSummary, chapters, keyMoments }}
          style={styles.video}
          onStatusChange={onStatusChange}
          onTimeUpdate={onTimeUpdate}
        />
      ) : (
        <Text style={styles.statusText}>
          Open muxrnplayer://live?playbackId=…&customDomain=… or set
          EXPO_PUBLIC_LIVE_PLAYBACK_ID to play a live stream.
        </Text>
      )}

      {readout ? (
        <View style={styles.readout}>
          <Text style={styles.statusText}>isLive {String(readout.isLive)}</Text>
          <Text style={styles.statusText}>
            seekable {format(readout.seekableStart)}–{format(readout.seekableEnd)}
          </Text>
          <Text style={styles.statusText}>
            currentTime {format(readout.currentTime)} · duration {format(readout.duration)}
          </Text>
          <Text style={styles.statusText}>
            moments passed {keyMoments.length} · chapters {chapters.length}
          </Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function format(value: number | undefined): string {
  return value === undefined || !Number.isFinite(value) ? '–' : value.toFixed(1);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#101820',
    padding: 20,
  },
  header: {
    marginBottom: 24,
    marginTop: 24,
  },
  eyebrow: {
    color: '#39d98a',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  video: {
    aspectRatio: 16 / 9,
    backgroundColor: 'black',
    borderRadius: 18,
    overflow: 'hidden',
    width: '100%',
  },
  readout: {
    gap: 4,
    marginTop: 16,
  },
  statusText: {
    color: '#c9d6df',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
