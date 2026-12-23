"use client";

import { useRef, useState } from "react";
import { PAD } from "@/lib/agreements";

/** A box to draw a signature in, with a finger, a pen or a mouse. The typed name is what signs, so this can stay empty. */
export function SignaturePad({ name }: { name: string }) {
  const [path, setPath] = useState("");
  const drawing = useRef(false);

  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - box.left) / box.width) * PAD.width);
    const y = Math.round(((e.clientY - box.top) / box.height) * PAD.height);
    return `${Math.min(PAD.width, Math.max(0, x))} ${Math.min(PAD.height, Math.max(0, y))}`;
  };

  return (
    <div className="wide signature-pad">
      <p>
        <span>
          Draw your signature <small>optional</small>
        </span>
        {path && (
          <button type="button" onClick={() => setPath("")}>
            Clear
          </button>
        )}
      </p>
      <svg
        viewBox={`0 0 ${PAD.width} ${PAD.height}`}
        role="img"
        aria-label={path ? "Your drawn signature" : "Empty signature box"}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const at = point(e);
          setPath((p) => `${p}M${at}L${at}`);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const at = point(e);
          setPath((p) => (p.endsWith(`L${at}`) ? p : `${p}L${at}`));
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      >
        <line x1="30" x2={PAD.width - 30} y1={PAD.height - 40} y2={PAD.height - 40} />
        <path d={path} />
      </svg>
      <input type="hidden" name={name} value={path} />
    </div>
  );
}
