import { describe, expect, it } from "vitest";
import { isJpeg, stripJpegMetadata } from "../photos";

const seg = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload];
const exif = seg(0xe1, [...Buffer.from("Exif\0\0GPS 12.97N 77.59E")]);
const jfif = seg(0xe0, [...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const comment = seg(0xfe, [...Buffer.from("taken at home")]);
const dqt = seg(0xdb, [0, ...Array(64).fill(1)]);
const sos = seg(0xda, [1, 1, 0, 0, 63, 0]);
const scan = [0x12, 0x34, 0xff, 0x00, 0x56];
const file = Uint8Array.from([0xff, 0xd8, ...jfif, ...exif, ...comment, ...dqt, ...sos, ...scan, 0xff, 0xd9]);

describe("photo checks", () => {
  it("recognises JPEG by its first bytes, not its name", () => {
    expect(isJpeg(file)).toBe(true);
    expect(isJpeg(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });

  it("removes EXIF (location) and comments but keeps the picture", () => {
    const out = stripJpegMetadata(file)!;
    const text = Buffer.from(out).toString("latin1");
    expect(text).not.toContain("GPS");
    expect(text).not.toContain("taken at home");
    expect(text).toContain("JFIF");
    expect(Array.from(out.slice(-7))).toEqual([...scan, 0xff, 0xd9]);
    expect(out.length).toBe(file.length - exif.length - comment.length);
  });

  it("rejects broken files", () => {
    expect(stripJpegMetadata(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]))).toBeNull();
    expect(stripJpegMetadata(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
});
