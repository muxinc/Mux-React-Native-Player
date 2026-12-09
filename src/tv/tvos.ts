import * as ReactNative from 'react-native';
import { View } from 'react-native';

/**
 * react-native-tvos adds focus guides and remote events to 'react-native';
 * stock React Native has neither. MuxVideoView imports the TV controls on every
 * platform, so this is the only module that reads those exports, and it falls
 * back to stand-ins that let a phone app on stock React Native load the player.
 * The TV controls render only when `Platform.isTV`, where react-native-tvos
 * supplies the real ones.
 */
export const TVFocusGuideView: typeof ReactNative.TVFocusGuideView =
  ReactNative.TVFocusGuideView ?? (View as unknown as typeof ReactNative.TVFocusGuideView);

export const useTVEventHandler: typeof ReactNative.useTVEventHandler =
  ReactNative.useTVEventHandler ?? (() => {});
