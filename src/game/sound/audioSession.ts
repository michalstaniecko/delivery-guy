import type { SoundLevel } from '../../core/settings/settings';

/** Part of the Audio Session API, which only Safari has so far, and TypeScript does not know. */
interface AudioSession {
  type: 'auto' | 'ambient' | 'playback';
}

declare global {
  interface Navigator {
    readonly audioSession?: AudioSession;
  }
}

/**
 * An iPhone in silent mode mutes web pages, unless they play sound as their main purpose. That
 * stops music from other apps, so a game without sound leaves it alone.
 */
export function claimSpeakers(level: SoundLevel): void {
  const { audioSession } = navigator;
  if (audioSession) audioSession.type = level === 'off' ? 'ambient' : 'playback';
}
