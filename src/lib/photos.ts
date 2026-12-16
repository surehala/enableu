// Photo checks used on the server. Phones shrink photos before upload (see
// components/photo-picker.tsx); the server still checks every file, because a
// form can be sent without JavaScript or by a script.

export const MAX_PHOTOS = 5;
/** Matches the item-photos bucket limit. A shrunk phone photo is about 0.3 MB. */
export const MAX_PHOTO_BYTES = 1024 * 1024;

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * Removes metadata segments (EXIF with GPS location, XMP, comments, maker notes)
 * from a JPEG, keeping only what is needed to show the picture. Returns null if
 * the file is not a well-formed JPEG.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array | null {
  if (!isJpeg(bytes)) return null;
  const out: number[] = [0xff, 0xd8];
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    // Skip fill bytes.
    while (bytes[i + 1] === 0xff) i++;
    const marker = bytes[i + 1];
    if (marker === undefined) return null;
    if (marker === 0xd9) {
      out.push(0xff, 0xd9);
      break;
    }
    // Markers without a length field.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(0xff, marker);
      i += 2;
      continue;
    }
    if (i + 3 >= bytes.length) return null;
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2 || i + 2 + length > bytes.length) return null;
    const isAppOrComment = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isAppOrComment) {
      for (let j = i; j < i + 2 + length; j++) out.push(bytes[j]);
    }
    i += 2 + length;
    if (marker === 0xda) {
      // Start of scan: the rest is image data up to the end marker.
      for (let j = i; j < bytes.length; j++) out.push(bytes[j]);
      return Uint8Array.from(out);
    }
  }
  return Uint8Array.from(out);
}
