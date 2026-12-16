"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "./icon";

const MAX = 5;
const TARGET_BYTES = 350 * 1024;

type Copy = {
  label: string;
  hint: string;
  add: string;
  remove: string; // "Remove photo {n}"
  count: string; // "{count} of 5 photos added"
  working: string;
  unreadable: string; // "{name} couldn't be opened. Try a JPEG photo."
  tooMany: string;
};

/**
 * Picks up to 5 photos and shrinks each one on the phone before upload
 * (about 0.3 MB, longest side 1600 px). Drawing to a canvas also drops the
 * hidden EXIF data, including GPS location. Without JavaScript the plain file
 * input still works and the server checks and cleans the files.
 */
export function PhotoPicker({ copy, error }: { copy: Copy; error?: string }) {
  // False in the server HTML (plain file input), true once JavaScript runs.
  const enhanced = useSyncExternalStore(noop, () => true, () => false);
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const hidden = useRef<HTMLInputElement>(null);

  // Keep the named (hidden) input in step with the chosen photos.
  useEffect(() => {
    if (!hidden.current) return;
    const dt = new DataTransfer();
    photos.forEach((p) => dt.items.add(p.file));
    hidden.current.files = dt.files;
  }, [photos]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    setBusy(true);
    setNotice("");
    const room = MAX - photos.length;
    const added: { file: File; url: string }[] = [];
    const problems: string[] = [];
    for (const f of picked.slice(0, room)) {
      try {
        const small = await shrink(f);
        added.push({ file: small, url: URL.createObjectURL(small) });
      } catch {
        problems.push(copy.unreadable.replace("{name}", f.name));
      }
    }
    if (picked.length > room) problems.push(copy.tooMany);
    setPhotos((prev) => [...prev, ...added]);
    setNotice(problems.join(" "));
    setBusy(false);
  }

  function removeAt(i: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[i].url);
      return prev.filter((_, j) => j !== i);
    });
  }

  const describedBy = ["photos-hint", error ? "photos-error" : ""].filter(Boolean).join(" ");
  return (
    <fieldset className="mb-5" aria-describedby={describedBy}>
      <legend className="font-semibold">{copy.label}</legend>
      <p id="photos-hint" className="mt-1 text-sm text-ink-soft">{copy.hint}</p>
      {error && <p id="photos-error" className="mt-1 font-semibold text-danger">{error}</p>}

      {enhanced && photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((p, i) => (
            <li key={p.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
              <button type="button" onClick={() => removeAt(i)}
                className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-full bg-ink/80 text-white"
                aria-label={copy.remove.replace("{n}", String(i + 1))}>
                <Icon name="x" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {busy ? copy.working : copy.count.replace("{count}", String(photos.length))} {notice}
      </p>
      {notice && <p className="mt-2 font-semibold text-danger">{notice}</p>}

      {(!enhanced || photos.length < MAX) && (
        <label className="btn-outline mt-3 inline-flex cursor-pointer items-center gap-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus">
          <Icon name="camera" className="size-5" />
          {busy ? copy.working : copy.add}
          <input
            id="photos"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            multiple
            name={enhanced ? undefined : "photos"}
            onChange={enhanced ? onPick : undefined}
            className="sr-only"
            aria-invalid={error ? true : undefined}
          />
        </label>
      )}
      {enhanced && <p className="mt-2 text-sm text-ink-soft">{copy.count.replace("{count}", String(photos.length))}</p>}
      {enhanced && <input ref={hidden} type="file" name="photos" multiple hidden tabIndex={-1} aria-hidden="true" />}
    </fieldset>
  );
}

const noop = () => () => {};

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  let edge = 1600;
  let quality = 0.82;
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) throw new Error("encode");
    if (blob.size <= TARGET_BYTES || attempt === 3) {
      bitmap.close();
      return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    }
    if (quality > 0.66) quality -= 0.08;
    else edge = Math.round(edge * 0.8);
  }
  throw new Error("unreachable");
}
