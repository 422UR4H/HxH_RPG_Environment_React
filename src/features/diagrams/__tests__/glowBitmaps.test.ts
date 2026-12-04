import { describe, expect, it } from "vitest";
import { encodeBmp } from "../glowBitmaps";

describe("encodeBmp", () => {
  it("writes a top-down 32-bit BMP with alpha, pixels as BGRA", () => {
    // 2×1: vermelho meio transparente, azul opaco
    const data = new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 255, 255]);
    const view = new DataView(encodeBmp({ width: 2, height: 1, data }));
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1))).toBe("BM");
    expect(view.getUint32(2, true)).toBe(view.byteLength);
    const offset = view.getUint32(10, true);
    expect(view.getInt32(18, true)).toBe(2);
    expect(view.getInt32(22, true)).toBe(-1); // de cima para baixo
    expect(view.getUint16(28, true)).toBe(32);
    expect(view.getUint32(30, true)).toBe(3); // BI_BITFIELDS: o canal alfa vale
    expect(view.getUint32(66, true)).toBe(0xff000000);
    expect(Array.from(new Uint8Array(view.buffer, offset))).toEqual([0, 0, 255, 128, 255, 0, 0, 255]);
  });
});
