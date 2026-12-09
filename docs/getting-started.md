# Getting Started

## 1. Install

```sh
npx expo install @mux/mux-react-native-player expo-font expo-linear-gradient
```

`expo-font` and `expo-linear-gradient` are peer dependencies used by the custom controls.

### Native player versions

- iOS: [Mux Player Swift 1.8.1](https://github.com/muxinc/mux-player-swift/releases/tag/v1.8.1)
  or a compatible newer 1.x release, resolved by Swift Package Manager.
- Android: [Mux Player Android 1.6.0](https://github.com/muxinc/mux-player-android/releases/tag/v1.6.0),
  with Media3 UI and session dependencies defaulting to 1.11.0 to match the player.
  Requires Android `compileSdk` 37 or newer; the config plugin sets it to 37.
  This does not change the app's `minSdk` or `targetSdk`.

Android API 37 also needs a compatible host build toolchain. Google's supported
minimum is [Android Gradle Plugin 9.1.1 with Gradle 9.3.1 and JDK 17](https://developer.android.com/build/releases/agp-9-1-0-release-notes).
The plugin does not upgrade the host app's AGP or Gradle wrapper. Expo SDK 57's
default toolchain needs the [host configuration and versioned compatibility patches](native-player-upgrade.md)
used by this repository's example before building Mux Android 1.6.0.

After upgrading this package, rebuild the native app. For existing iOS projects,
run `pod install` in the app's iOS directory to refresh the Swift package requirement,
then let Xcode resolve packages during the next build. A JavaScript reload alone
does not update the native players.

See the [native upgrade notes](native-player-upgrade.md) for host-toolchain
requirements, example build settings, and verification limitations.

## 2. Add the config plugin

In `app.json` (or `app.config.js`):

```json
{
  "expo": {
    "plugins": [
      [
        "@mux/mux-react-native-player/plugin",
        {
          "enablePictureInPicture": true,
          "enableBackgroundAudio": false
        }
      ]
    ]
  }
}
```

### Plugin options

| Option | Default | Effect |
| --- | --- | --- |
| `enablePictureInPicture` | `false` | Adds the `audio` background mode on iOS so video keeps playing in PiP |
| `enableBackgroundAudio` | `false` | Adds the `audio` background mode on iOS for background playback |
| `enableNowPlaying` | `false` | Adds Android notification permissions (`POST_NOTIFICATIONS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`) for lock-screen controls. Pair with the `enableNowPlaying` view prop |

### What the plugin configures for you

- **iOS**: adds a build phase that embeds `MuxCore.framework` (required by Mux Player Swift), and the `UIBackgroundModes` entry when PiP/background audio is enabled
- **Android**: adds the Mux Maven repository, `INTERNET` / `ACCESS_NETWORK_STATE` permissions, and `compileSdk` 37. Kotlin remains managed by the host app's Expo/React Native version.

## 3. Rebuild the native app

The player is a native module, so it does not run in Expo Go. Generate native projects and build a development client:

```sh
npx expo prebuild
npx expo run:ios
npx expo run:android
```

After this first build, day-to-day development works with `npx expo start` as usual. You only need to rebuild after changing native config (plugin options, new native modules).

## 4. Render a player

```tsx
import { MuxVideoView, useMuxVideoPlayer } from '@mux/mux-react-native-player';

export default function PlayerScreen() {
  const player = useMuxVideoPlayer({
    playbackId: 'YOUR_MUX_PLAYBACK_ID',
    metadata: {
      envKey: 'YOUR_MUX_DATA_ENV_KEY', // optional: enables Mux Data
      videoTitle: 'My first video',
      viewerUserId: 'user-123',
    },
  });

  return (
    <MuxVideoView
      player={player}
      controls="custom"
      contentFit="contain"
      style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: 'black' }}
    />
  );
}
```

- `controls="custom"` renders the shared cross-platform controls (scrubber, captions, fullscreen, optional Robots buttons). Use `"native"` for platform controls or `"none"` for a bare video surface.
- The player starts paused. Call `player.play()` or let the user tap play.

## Next steps

- Want fullscreen / landscape? Your app must allow landscape orientations — see [Orientation & Fullscreen](orientation-and-fullscreen.md).
- Full prop and command listing: [API Reference](api-reference.md).
- AI summaries, chapters, and key moments: [Mux Robots](robots.md).
