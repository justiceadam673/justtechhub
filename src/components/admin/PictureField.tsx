"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { uploadPicture } from "@/app/admin/portfolio-actions";
import { MAX_PICTURE_BYTES, MAX_PICTURES, type Picture } from "@/lib/work";

/** Makes a picture small enough to send and quick to open on a phone. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, 1600 / bitmap.width, 8000 / bitmap.height);
  const canvas = document.createElement("canvas");
  for (let attempt = 0; attempt < 6; attempt++, scale *= 0.75) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#fff"; // JPG has no see-through parts
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.7]) {
      const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
      let blob = await as("image/webp");
      if (blob?.type !== "image/webp") blob = await as("image/jpeg"); // Safari can't write WebP
      if (blob && blob.size <= MAX_PICTURE_BYTES) return { blob, width: canvas.width, height: canvas.height };
    }
  }
  throw new Error("too large");
}

export function PictureField({ pictures: saved }: { pictures: Picture[] }) {
  const [pictures, setPictures] = useState(saved);
  const [waiting, setWaiting] = useState(0);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function add(list: FileList) {
    const files = [...list];
    setError("");
    if (pictures.length + files.length > MAX_PICTURES) {
      setError(`A project can have up to ${MAX_PICTURES} pictures.`);
      return;
    }
    // The form can't be sent until this is cleared, so no picture is left behind.
    input.current?.setCustomValidity("Wait for the pictures to finish uploading.");
    setWaiting(files.length);
    for (const file of files) {
      try {
        const { blob, width, height } = await shrink(file);
        const data = new FormData();
        data.set("file", blob, "picture");
        data.set("width", String(width));
        data.set("height", String(height));
        const result = await uploadPicture(data);
        if (result.picture) setPictures((now) => [...now, result.picture]);
        else setError(`${file.name}: ${result.error}`);
      } catch {
        setError(`${file.name} couldn’t be added. Check your connection, and use a JPG, PNG or WebP picture.`);
      }
      setWaiting((n) => n - 1);
    }
    input.current?.setCustomValidity("");
  }

  return (
    <div className="pictures wide">
      <input type="hidden" name="pictures" value={pictures.map((p) => p.id).join(",")} />
      <h3>Pictures</h3>
      {pictures.length > 0 && (
        <ul>
          {pictures.map((p, i) => (
            <li key={p.id}>
              <Image src={p.src} alt={`Picture ${i + 1}`} width={p.width} height={p.height} sizes="240px" />
              <div>
                {i === 0 ? (
                  <strong>Main picture</strong>
                ) : (
                  <button type="button" onClick={() => setPictures([p, ...pictures.filter((x) => x !== p)])}>
                    Make main
                  </button>
                )}
                <button type="button" className="link-danger" aria-label={`Remove picture ${i + 1}`} onClick={() => setPictures(pictures.filter((x) => x !== p))}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <label
        className="drop"
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!waiting) add(e.dataTransfer.files);
        }}
      >
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-disabled={waiting > 0}
          onClick={(e) => waiting > 0 && e.preventDefault()}
          onChange={(e) => {
            if (e.target.files?.length) add(e.target.files);
            e.target.value = "";
          }}
        />
        <strong>{waiting ? `Uploading, ${waiting} to go…` : "Choose pictures"}</strong>
        <span>or drop them here. Screenshots of the finished product work best, wide ones for the main picture.</span>
      </label>
      <p role="status" className="form-error">
        {error}
      </p>
    </div>
  );
}
