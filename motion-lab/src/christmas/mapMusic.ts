import { MAP_MUSIC, type MapMusicTrack } from './mapMusicTracks';

// An explicit gesture unlocks the playlist. Mounting the map or loading saved
// settings does not construct a media source or download an audio file.
export function createMapMusic(
  getMedia: () => HTMLAudioElement | null,
  tracks: readonly MapMusicTrack[] = MAP_MUSIC,
) {
  let index = 0;
  let errors = 0;
  let enabled = false;
  let unlocked = false;
  let request: Promise<void> | undefined;
  const path = (track: MapMusicTrack) => import.meta.env.BASE_URL + 'christmas/music/' + track.filename;

  function resume() {
    const media = getMedia();
    if (!media || !enabled || !unlocked || document.hidden || !tracks.length || errors >= tracks.length) return;
    if (!media.getAttribute('src')) {
      // The files themselves are normalized, including for browsers that ignore volume.
      try { media.volume = .72; } catch { /* Hardware volume remains in charge. */ }
      media.src = path(tracks[index]);
    }
    if (!media.paused || request) return;
    try {
      const now = media.play();
      request = now;
      void now.catch(() => undefined).finally(() => {
        if (request === now) request = undefined;
      });
    } catch { /* Playback is optional; the next gesture can retry. */ }
  }

  function advance() {
    const media = getMedia();
    if (!media || !enabled || !unlocked || document.hidden || !tracks.length) return;
    index = (index + 1) % tracks.length;
    request = undefined;
    media.src = path(tracks[index]);
    resume();
  }

  return {
    gesture(permit: boolean) {
      if (!permit) return;
      if (errors >= tracks.length) {
        errors = 0;
        getMedia()?.removeAttribute('src');
      }
      enabled = true;
      unlocked = true;
      resume();
    },
    setEnabled(value: boolean) {
      enabled = value;
      if (value) resume();
      else {
        request = undefined;
        getMedia()?.pause();
      }
    },
    ended() {
      errors = 0;
      advance();
    },
    failed() {
      if (!enabled || !unlocked || !tracks.length) return;
      errors += 1;
      if (errors < tracks.length) advance();
      else getMedia()?.pause();
    },
    close() {
      enabled = false;
      unlocked = false;
      request = undefined;
      const media = getMedia();
      if (media) {
        media.pause();
        if (media.hasAttribute('src')) {
          media.removeAttribute('src');
          media.load();
        }
      }
    },
  };
}
