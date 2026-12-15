import { storage } from '../storage';

export const winterProgressVersion = 1;
export const winterProgressKey = (profile: string) => 'christmas-release/save/' + encodeURIComponent(profile);
/** Only an explicitly saved mute disables map music for a profile. No state is written here. */
export function mapMusicForProfile(profile: string): boolean {
  try {
    const saved = JSON.parse(storage.getItem(winterProgressKey(profile)) ?? 'null');
    return saved?.schemaVersion !== winterProgressVersion || saved.playerId !== profile || saved.settings?.music !== false;
  } catch { return true; }
}

let intro: AudioContext | undefined;
let bus: GainNode | undefined;
let finish: number | undefined;
let used = false;

export function stopMapMusicIntro(reset = false) {
  if (reset) used = false;
  if (!intro) return;
  if (finish !== undefined) window.clearTimeout(finish);
  finish = undefined;
  window.removeEventListener('hashchange', onRoute);
  document.removeEventListener('visibilitychange', onVisibility);
  const old = intro;
  intro = undefined;
  bus?.disconnect();
  bus = undefined;
  void old.close().catch(() => undefined);
}
/** Fade the last few waveform samples at the soundtrack handoff to avoid a click.
 * Explicit mute, route exits and hidden tabs still disconnect immediately. */
export function handoffMapMusicIntro() {
  if (!intro || !bus) return;
  const time = intro.currentTime, level = bus.gain;
  level.cancelScheduledValues(time);
  level.setValueAtTime(level.value, time);
  level.linearRampToValueAtTime(0, time + .009);
  if (finish !== undefined) window.clearTimeout(finish);
  finish = window.setTimeout(() => stopMapMusicIntro(), 18);
}
function onRoute() {
  if (!/^#\/games\/?$/.test(location.hash)) stopMapMusicIntro(true);
}
function onVisibility() {
  if (document.hidden) stopMapMusicIntro(true);
}

/** Quiet winter bells bridge a cold load of the soundtrack. Call in a real
 * activation, not on render or in a timeout; there is no media download here. */
export function startMapMusicIntro() {
  if (used || document.hidden) return;
  const Audio = globalThis.AudioContext ??
    (globalThis as typeof globalThis & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Audio) return;
  used = true;
  try {
    const ctx = intro = new Audio();
    const out = bus = ctx.createGain();
    out.gain.value = .72;
    out.connect(ctx.destination);
    const t = ctx.currentTime + .016;
    const phrase = [[0, 523.25], [.29, 659.25], [.61, 783.99], [1.01, 659.25], [1.38, 587.33],
      [1.78, 523.25], [2.41, 392], [2.84, 523.25], [3.19, 659.25], [3.63, 783.99]] as const;
    // A small finite bridge, not an endless alternate playlist on weak links.
    for (let round = 0; round < 3; round++) for (const [at, hz] of phrase) {
      const start = t + round * 4.1 + at;
      for (const [mult, peak, duration] of [[1, .075, .58], [2.01, .018, .22]] as const) {
        const osc = ctx.createOscillator(), envelope = ctx.createGain();
        osc.frequency.value = hz * mult;
        envelope.gain.setValueAtTime(.0001, start);
        envelope.gain.exponentialRampToValueAtTime(peak, start + .022);
        envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
        osc.connect(envelope);
        envelope.connect(out);
        osc.start(start);
        osc.stop(start + duration + .01);
      }
    }
    void ctx.resume().catch(() => { if (intro === ctx) stopMapMusicIntro(); });
    window.addEventListener('hashchange', onRoute);
    document.addEventListener('visibilitychange', onVisibility);
    finish = window.setTimeout(() => stopMapMusicIntro(), 12500);
  } catch { stopMapMusicIntro(); }
}

/** User-entered route (a middle-click / Cmd-click opens elsewhere). */
export function isMapEntryClick(event: MouseEvent) {
  return event.isTrusted && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
}
