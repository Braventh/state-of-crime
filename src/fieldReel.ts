// Tiny original cues, synthesized only when a player presses a tape key.
let audio: AudioContext | undefined;
type Cue = [number, number, number, OscillatorType];
const tracks: Record<string, Cue[]> = {
  Quarter: [[0, 587, 0.1, 'triangle']],
  Spoon: [
    [0, 740, 0.07, 'sine'],
    [0.1, 740, 0.08, 'sine'],
  ],
  Glass: [[0, 880, 0.36, 'sine']],
  sign: [
    [0, 123, 0.42, 'triangle'],
    [0.44, 117, 0.23, 'triangle'],
  ],
  pool: [
    [0, 225, 0.06, 'triangle'],
    [0.16, 205, 0.06, 'triangle'],
    [0.4, 587, 0.12, 'sine'],
  ],
};
export function playReel(key: string) {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    const notes =
      key === 'master'
        ? ['Quarter', 'Spoon', 'Glass', 'sign', 'pool'].flatMap((track, i) =>
            tracks[track].map(
              ([t, hz, length, wave]): Cue => [t + i * 0.37, hz, length, wave],
            ),
          )
        : (tracks[key] ?? []);
    void ctx
      .resume()
      .then(() => {
        const start = ctx.currentTime + 0.015;
        for (const [delay, hz, duration, wave] of notes) {
          const source = ctx.createOscillator(),
            gain = ctx.createGain();
          const t = start + delay;
          source.type = wave;
          source.frequency.value = hz;
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.exponentialRampToValueAtTime(0.07, t + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
          source.connect(gain).connect(ctx.destination);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
          };
          source.start(t);
          source.stop(t + duration);
        }
      })
      .catch(() => {});
  } catch {
    /* The complete story is also playable without audio. */
  }
}
