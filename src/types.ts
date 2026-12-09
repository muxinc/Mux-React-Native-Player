import type { NativeSyntheticEvent, ViewProps } from 'react-native';

export type MuxMaxResolution = '720p' | '1080p' | '1440p' | '2160p';
export type MuxMinResolution = '480p' | '540p' | '720p' | '1080p' | '1440p' | '2160p';
export type MuxRenditionOrder = 'default' | 'desc';
export type MuxContentFit = 'contain' | 'cover' | 'fill';
export type MuxVideoControls = 'native' | 'custom' | 'none';

/**
 * Poster image shown before the first frame renders.
 * - `undefined` / `true`: auto-generate from the Mux thumbnail endpoint
 * - `false`: no poster
 * - `string` / `{ uri }`: a custom poster image
 */
export type MuxPosterSource = boolean | string | { uri: string };

/**
 * Styling for natively-rendered captions/subtitles. Colors are hex strings
 * (`#RRGGBB` / `#AARRGGBB`); `fontScale` multiplies the default caption size.
 * Omitted fields fall back to the OS caption-appearance settings.
 */
export type MuxCaptionStyle = {
  textColor?: string;
  backgroundColor?: string;
  fontScale?: number;
};

export type MuxCustomData = Partial<Record<
  | 'customData1'
  | 'customData2'
  | 'customData3'
  | 'customData4'
  | 'customData5'
  | 'customData6'
  | 'customData7'
  | 'customData8'
  | 'customData9'
  | 'customData10',
  string
>> & Record<string, string | undefined>;

export type MuxVideoMetadata = {
  envKey?: string;
  playerName?: string;
  playerVersion?: string;
  videoTitle?: string;
  videoId?: string;
  videoSeries?: string;
  viewerUserId?: string;
  customData?: MuxCustomData;
};

export type MuxVideoClipping = {
  assetStartTime?: number;
  assetEndTime?: number;
};

export type MuxVideoSourceObject = {
  playbackId: string;
  assetId?: string;
  playbackToken?: string;
  drmToken?: string;
  thumbnailToken?: string;
  storyboardToken?: string;
  customDomain?: string;
  minResolution?: MuxMinResolution;
  maxResolution?: MuxMaxResolution;
  renditionOrder?: MuxRenditionOrder;
  clipping?: MuxVideoClipping;
  metadata?: MuxVideoMetadata;
};

export type MuxVideoSource = string | MuxVideoSourceObject;

export type NormalizedMuxVideoSource = MuxVideoSourceObject & {
  /** Internal, non-secret identity echoed by native events across source changes. */
  sourceId?: string;
  playbackId: string;
  renditionOrder: MuxRenditionOrder;
};

export type MuxPlaybackStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

export type MuxPlayerStatus = {
  sourceId?: string;
  /** Last JavaScript playback intent applied by the native view. */
  playbackIntentRevision?: number;
  playbackId?: string;
  /** Native playback intent, preserved during a temporary lifecycle suspension. */
  playWhenReady?: boolean;
  status: MuxPlaybackStatus;
  currentTime: number;
  duration: number;
  bufferedPosition: number;
  muted: boolean;
  volume: number;
  loop: boolean;
  playbackRate: number;
  captionTracks?: MuxVideoCaptionTrack[];
  selectedCaptionTrackId?: string | null;
  audioTracks?: MuxVideoAudioTrack[];
  selectedAudioTrackId?: string | null;
  externalPlaybackActive?: boolean;
  isLive?: boolean;
  seekableStart?: number;
  seekableEnd?: number;
  error?: string;
};

export type MuxStatusChangeEvent = MuxPlayerStatus;

export type MuxPlayingChangeEvent = {
  sourceId?: string;
  playbackId?: string;
  isPlaying: boolean;
};

export type MuxTimeUpdateEvent = {
  sourceId?: string;
  playbackId?: string;
  currentTime: number;
  duration: number;
  bufferedPosition: number;
  /**
   * Live state and seekable window at this tick. A live window grows or slides
   * between status changes, so each time update carries it.
   */
  isLive?: boolean;
  seekableStart?: number;
  seekableEnd?: number;
};

export type MuxVideoRobotsContext = {
  assetId: string;
  duration: number;
  currentTime: number;
};

export type MuxVideoSummary = {
  title: string;
  description: string;
  tags?: string[];
};

export type MuxVideoChapter = {
  startTime: number;
  title: string;
};

export type MuxVideoKeyMoment = {
  startTime: number;
  endTime: number;
  title: string;
  description?: string;
  score?: number;
};

export type MuxVideoTranscriptCue = {
  startTime: number;
  endTime?: number;
  text: string;
  speaker?: string;
};

export type MuxVideoTranscript = {
  cues: MuxVideoTranscriptCue[];
};

export type MuxVideoRobotsConfig = {
  enabled?: boolean;
  assetId?: string;
  summary?: MuxVideoSummary;
  chapters?: MuxVideoChapter[];
  keyMoments?: MuxVideoKeyMoment[];
  transcript?: MuxVideoTranscript;
  onSummarize?: (context: MuxVideoRobotsContext) => Promise<MuxVideoSummary>;
  onGenerateChapters?: (
    context: MuxVideoRobotsContext
  ) => Promise<MuxVideoChapter[]>;
  onFindKeyMoments?: (
    context: MuxVideoRobotsContext
  ) => Promise<MuxVideoKeyMoment[]>;
  onTranscribe?: (
    context: MuxVideoRobotsContext
  ) => Promise<MuxVideoTranscript>;
};

export type MuxSourceLoadEvent = {
  sourceId?: string;
  playbackId: string;
  duration: number;
  /**
   * Whether the source is live. A live window's length can arrive as `duration`,
   * so the load event carries live state with it.
   */
  isLive?: boolean;
  captionTracks?: MuxVideoCaptionTrack[];
  selectedCaptionTrackId?: string | null;
  audioTracks?: MuxVideoAudioTrack[];
  selectedAudioTrackId?: string | null;
};

export type MuxSourceErrorEvent = {
  sourceId?: string;
  playbackId?: string;
  message: string;
  code?: string;
};

/**
 * Fired once per source, the moment the first video frame is ready on screen
 * (ExoPlayer `onRenderedFirstFrame` on Android; `AVPlayerViewController.isReadyForDisplay`
 * on iOS). This is the exact signal for hiding a poster/thumbnail overlay —
 * unlike time updates, it is event-driven and carries no polling latency.
 */
export type MuxFirstFrameEvent = {
  sourceId?: string;
  playbackId?: string;
};

export type MuxNativeViewRef = {
  play: () => Promise<void>;
  pause: () => Promise<void>;
  replay: () => Promise<void>;
  seekBy: (seconds: number) => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  seekToLive: () => Promise<void>;
  setMuted: (muted: boolean) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  setLoop: (loop: boolean) => Promise<void>;
  setPlaybackRate: (rate: number) => Promise<void>;
  setCaptionTrack: (trackId: string | null) => Promise<void>;
  setAudioTrack: (trackId: string | null) => Promise<void>;
  release: () => Promise<void>;
};

export type MuxVideoCaptionTrack = {
  id: string;
  label: string;
  language?: string;
  kind?: 'subtitles' | 'captions' | 'forced' | string;
};

export type MuxVideoAudioTrack = {
  id: string;
  label: string;
  language?: string;
};

export type MuxVideoControlsTheme = {
  accentColor?: string;
  backgroundColor?: string;
  buttonBackgroundColor?: string;
  panelBackgroundColor?: string;
  buttonTextColor?: string;
  buttonSize?: number;
  playButtonSize?: number;
  fullscreenButtonSize?: number;
  progressTrackColor?: string;
  bufferedTrackColor?: string;
  trackColor?: string;
  trackHeight?: number;
  textColor?: string;
  seekSeconds?: number;
};

export type MuxVideoViewProps = ViewProps & {
  player: import('./MuxVideoPlayer').MuxVideoPlayer;
  /** TV `custom` uses a remote-focused overlay; `none` requires host-owned remote UI. */
  controls?: MuxVideoControls;
  controlsTheme?: MuxVideoControlsTheme;
  robots?: MuxVideoRobotsConfig;
  nativeControls?: boolean;
  contentFit?: MuxContentFit;
  poster?: MuxPosterSource;
  posterTime?: number;
  thumbnailPreviews?: boolean;
  captionStyle?: MuxCaptionStyle;
  settingsMenu?: boolean | { speed?: boolean; quality?: boolean };
  /** Mobile fullscreen. TV uses a host-owned fullscreen screen. */
  allowsFullscreen?: boolean;
  allowsAirPlay?: boolean;
  allowsPictureInPicture?: boolean;
  enableNowPlaying?: boolean;
  timeUpdateEventInterval?: number;
  startupBufferDuration?: number;
  onStatusChange?: (event: MuxStatusChangeEvent) => void;
  onPlayingChange?: (event: MuxPlayingChangeEvent) => void;
  onTimeUpdate?: (event: MuxTimeUpdateEvent) => void;
  onSourceLoad?: (event: MuxSourceLoadEvent) => void;
  onSourceError?: (event: MuxSourceErrorEvent) => void;
  onFirstFrame?: (event: MuxFirstFrameEvent) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
};

export type NativeMuxVideoViewProps = Omit<
  MuxVideoViewProps,
  | 'player'
  | 'controls'
  | 'controlsTheme'
  | 'robots'
  | 'onStatusChange'
  | 'onPlayingChange'
  | 'onTimeUpdate'
  | 'onSourceLoad'
  | 'onSourceError'
  | 'onFirstFrame'
  | 'onFullscreenChange'
> & {
  playbackIntent?: { revision: number; playWhenReady: boolean };
  source?: NormalizedMuxVideoSource;
  playWhenReady: boolean;
  muted: boolean;
  volume: number;
  loop: boolean;
  playbackRate: number;
  onStatusChange?: (event: NativeSyntheticEvent<MuxStatusChangeEvent>) => void;
  onPlayingChange?: (event: NativeSyntheticEvent<MuxPlayingChangeEvent>) => void;
  onTimeUpdate?: (event: NativeSyntheticEvent<MuxTimeUpdateEvent>) => void;
  onSourceLoad?: (event: NativeSyntheticEvent<MuxSourceLoadEvent>) => void;
  onSourceError?: (event: NativeSyntheticEvent<MuxSourceErrorEvent>) => void;
  onFirstFrame?: (event: NativeSyntheticEvent<MuxFirstFrameEvent>) => void;
};
