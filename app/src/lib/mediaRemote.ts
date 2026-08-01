import { Capacitor, registerPlugin } from "@capacitor/core";

// Custom native plugin (Android only) that controls whatever media app is
// currently playing — Amazon Music, Spotify, podcasts, etc. — via Android's
// MediaSessionManager. Implemented in android/.../MediaRemotePlugin.kt.
// On web / non-Android these methods reject; callers guard with isMediaRemoteNative().

export interface NowPlaying {
  hasSession: boolean;
  playing: boolean;
  title?: string;
  artist?: string;
  packageName?: string;
  canNext: boolean;
  canPrev: boolean;
}

export interface MediaRemotePlugin {
  /** Is the app's Notification Access enabled? (required to read/control sessions) */
  isNotificationAccessEnabled(): Promise<{ enabled: boolean }>;
  /** Deep-link the user to the Notification Access settings screen. */
  openNotificationAccessSettings(): Promise<void>;
  /** Current now-playing state from the active media session. */
  getNowPlaying(): Promise<NowPlaying>;
  play(): Promise<void>;
  pause(): Promise<void>;
  playPause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
}

export const MediaRemote = registerPlugin<MediaRemotePlugin>("MediaRemote");

export const isMediaRemoteNative = (): boolean =>
  Capacitor.getPlatform() === "android";
