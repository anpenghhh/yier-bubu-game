/**
 * WebAudio 合成音效与背景音乐，不引入任何外部音频文件。
 * 音效：跳跃/收集/蹦床/拉杆/死亡/通关小旋律；音乐：五声音阶温柔琶音循环。
 */

/** MIDI 音高转频率（69 = A4 = 440Hz）。 */
export function noteFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const SFX: Record<string, Array<[number, number, number]>> = {
  // [midi, 延迟秒, 时长秒]
  jump: [[72, 0, 0.12], [79, 0.05, 0.12]],
  collect: [[84, 0, 0.12], [88, 0.07, 0.16], [91, 0.14, 0.22]],
  spring: [[67, 0, 0.1], [79, 0.06, 0.12], [86, 0.12, 0.18]],
  lever: [[64, 0, 0.1], [76, 0.08, 0.18]],
  portal: [[76, 0, 0.1], [83, 0.06, 0.1], [88, 0.12, 0.16]],
  fan: [[67, 0, 0.12], [74, 0.08, 0.12], [79, 0.16, 0.18]],
  "fan-off": [[79, 0, 0.1], [72, 0.08, 0.14]],
  "box-splash": [[62, 0, 0.14], [55, 0.08, 0.2]],
  "box-respawn": [[74, 0, 0.1], [81, 0.07, 0.14]],
  "crumble-crack": [[58, 0, 0.08], [55, 0.06, 0.08]],
  "crumble-break": [[62, 0, 0.1], [50, 0.07, 0.16], [43, 0.14, 0.2]],
  "crumble-respawn": [[74, 0, 0.09], [79, 0.07, 0.12]],
  mirror: [[88, 0, 0.09], [93, 0.05, 0.12]],
  "rainbow-on": [[79, 0, 0.12], [84, 0.08, 0.12], [88, 0.16, 0.14], [91, 0.24, 0.2]],
  "rainbow-off": [[84, 0, 0.1], [79, 0.08, 0.14]],
  button: [[76, 0, 0.1]],
  death: [[72, 0, 0.18], [68, 0.14, 0.18], [64, 0.28, 0.3]],
  win: [[72, 0, 0.18], [76, 0.16, 0.18], [79, 0.32, 0.18], [84, 0.48, 0.4], [79, 0.7, 0.18], [84, 0.86, 0.55]],
  click: [[79, 0, 0.07]],
  diamond: [[84, 0, 0.14], [88, 0.09, 0.14], [91, 0.18, 0.16], [96, 0.27, 0.3]],
};

/** 背景音乐旋律（C 大调五声，温柔摇篮感），每拍 0.42s。 */
const MELODY = [72, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 74, 69, 72, 74, 0,
  72, 76, 79, 76, 81, 84, 81, 79, 76, 79, 76, 74, 72, 0, 0, 0];
const BASS = [48, 55, 53, 55, 50, 55, 48, 55];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicTimer = 0;
  private beat = 0;
  muted = false;
  musicOn = true;

  /** 必须在用户手势后调用（浏览器自动播放策略）。 */
  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    if (this.musicOn) this.startMusic();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.03);
    }
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  private tone(midi: number, delay: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = noteFreq(midi);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  play(event: string): void {
    if (!this.ctx || this.muted) return;
    const notes = SFX[event];
    if (!notes) return;
    for (const [midi, delay, dur] of notes) {
      this.tone(midi, delay, dur, event === "death" ? "triangle" : "sine", 0.22);
    }
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer) return;
    const step = () => {
      if (!this.musicOn) return;
      const midi = MELODY[this.beat % MELODY.length]!;
      if (midi > 0) this.tone(midi, 0, 0.5, "sine", 0.07);
      if (this.beat % 4 === 0) {
        const bass = BASS[(this.beat / 4) % BASS.length]!;
        this.tone(bass, 0, 1.5, "triangle", 0.06);
      }
      this.beat += 1;
    };
    step();
    this.musicTimer = window.setInterval(step, 420);
  }

  private stopMusic(): void {
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }
}
