export const MAX_SECONDS = 600;
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4'];

/** Records the microphone and reports how loud it is. */
export class Recorder {
  private stream: MediaStream | null = null;
  private media: MediaRecorder | null = null;
  private audio: AudioContext | null = null;
  private ears: AnalyserNode | null = null;
  private buffer = new Uint8Array(0);
  private chunks: Blob[] = [];
  private startedAt = 0;
  private stopAt: ReturnType<typeof setTimeout> | undefined;
  private ended: Promise<Blob> | null = null;
  private dead = false;
  private closing = false;
  private full = false;
  private length: number | null = null;

  /** onStop runs if recording ends by itself: at ten minutes, or when the mic goes away. */
  async start(onStop: (full: boolean) => void) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (this.dead) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    try {
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const media = (this.media = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 }));
      media.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      this.ended = new Promise((done) => {
        media.onstop = () => {
          const own = this.closing;
          this.length = this.seconds();
          this.release();
          done(new Blob(this.chunks, { type: media.mimeType }));
          if (!own && !this.dead) onStop(this.full);
        };
      });
      media.start(1000);
    } catch (error) {
      this.release();
      throw error;
    }
    this.startedAt = performance.now();
    this.stopAt = setTimeout(() => { this.full = true; this.media?.stop(); }, MAX_SECONDS * 1000);
    try {
      this.audio = new AudioContext();
      this.ears = this.audio.createAnalyser();
      this.ears.fftSize = 256;
      this.ears.smoothingTimeConstant = 0.7;
      this.buffer = new Uint8Array(this.ears.frequencyBinCount);
      this.audio.createMediaStreamSource(stream).connect(this.ears);
    } catch {} // the bars are only decoration
  }

  seconds() {
    if (this.length !== null) return this.length;
    return this.startedAt ? Math.min(MAX_SECONDS, Math.floor((performance.now() - this.startedAt) / 1000)) : 0;
  }

  /** Loudness from 0 to 1 for each bar. */
  levels(bars: number): number[] {
    if (!this.ears) return Array(bars).fill(0);
    this.ears.getByteFrequencyData(this.buffer as Uint8Array<ArrayBuffer>);
    // Speech sits in the lower part of the range.
    const used = this.buffer.length * 0.6;
    return Array.from({ length: bars }, (_, i) => this.buffer[Math.floor((i / bars) * used)] / 255);
  }

  async finish(): Promise<Blob> {
    this.closing = true;
    if (this.media && this.media.state !== 'inactive') this.media.stop();
    return this.ended ?? new Blob();
  }

  cancel() {
    this.dead = true;
    if (this.media && this.media.state !== 'inactive') this.media.stop();
    this.release();
  }

  /** Lets go of the microphone, so the browser's recording light goes off. */
  private release() {
    clearTimeout(this.stopAt);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ears = null;
    if (this.audio && this.audio.state !== 'closed') void this.audio.close();
    this.audio = null;
  }
}
