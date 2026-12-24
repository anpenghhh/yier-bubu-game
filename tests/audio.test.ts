import { describe, expect, it } from "vitest";
import { noteFreq } from "../src/audio";

describe("合成音效", () => {
  it("MIDI 音高转频率正确", () => {
    expect(noteFreq(69)).toBeCloseTo(440);
    expect(noteFreq(81)).toBeCloseTo(880);
    expect(noteFreq(57)).toBeCloseTo(220);
  });
});
