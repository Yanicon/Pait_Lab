import { handoffMapMusicIntro, startMapMusicIntro, stopMapMusicIntro } from './mapMusicIntro';
import { MAP_MUSIC, type MapMusicTrack } from './mapMusicTracks';

// Attempt playback on map entry; the next user gesture retries if the browser
// does not allow sound to start automatically.
export function createMapMusic(
  getMedia: () => HTMLAudioElement | null,
  tracks: readonly MapMusicTrack[] = MAP_MUSIC,
) {
  let index = 0;
  let errors = 0;
  let enabled = false;
  let request: Promise<void> | undefined;
  const path = (track: MapMusicTrack) => import.meta.env.BASE_URL + 'christmas/music/' + track.filename;

  function resume() {
    const media = getMedia();
    if (!media || !enabled || document.hidden || !tracks.length || errors >= tracks.length) return;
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
    if (!media || !enabled || document.hidden || !tracks.length) return;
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
      if (!enabled || !tracks.length) return;
      errors += 1;
      if (errors < tracks.length) advance();
      else getMedia()?.pause();
    },
    close() {
      enabled = false;
      request = undefined;
      errors = 0;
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

/** Mounted once outside the lazy map so Safari can authorize and the browser
 * can fetch the real first song in the same click that opens the route. */
let media: HTMLAudioElement | null = null;
export const mapSoundtrack = createMapMusic(() => media);

export function bindMapSoundtrack(element: HTMLAudioElement | null) {
  if (media === element) return;
  if (media) {
    mapSoundtrack.close();
    media.removeEventListener('playing', handoffMapMusicIntro);
    media.removeEventListener('ended', mapSoundtrack.ended);
    media.removeEventListener('error', mapSoundtrack.failed);
  } else if (element) {
    window.addEventListener('hashchange', onMapHashChange);
    document.addEventListener('visibilitychange', onSoundtrackVisibility);
  }
  media = element;
  if (element) {
    element.addEventListener('playing', handoffMapMusicIntro);
    element.addEventListener('ended', mapSoundtrack.ended);
    element.addEventListener('error', mapSoundtrack.failed);
  } else {
    window.removeEventListener('hashchange', onMapHashChange);
    document.removeEventListener('visibilitychange', onSoundtrackVisibility);
  }
}

function onMapHashChange() {
  const hash = location.hash;
  if (/^#\/games\/?$/.test(hash)) return;
  if (hash.startsWith('#/games/') && media && media.readyState >= 2) {
    // Preserve the playlist position during short visits to rooms and games.
    // Never leave an unfinished first download competing with game startup.
    stopMapMusicIntro(true);
    mapSoundtrack.setEnabled(false);
  } else cancelMapSoundtrack();
}
function onSoundtrackVisibility() {
  if (document.hidden) mapSoundtrack.setEnabled(false);
}

export function startMapSoundtrack() {
  if (!media || document.hidden) return;
  const loading = media.readyState < 3;
  mapSoundtrack.gesture(true);
  if (loading) startMapMusicIntro();
}

export function cancelMapSoundtrack() {
  stopMapMusicIntro(true);
  mapSoundtrack.close();
}
