import { type Canvas, CANVAS_PARTS, type CanvasPart } from "@/lib/canvas";

/** A Business Model Canvas in its usual layout: nine boxes that read as one sheet. */
export function CanvasSheet({ canvas }: { canvas: Canvas }) {
  return (
    <div className="canvas-sheet">
      {(Object.keys(CANVAS_PARTS) as CanvasPart[]).map((part) => (
        <section key={part} data-part={part}>
          <h3>{CANVAS_PARTS[part]}</h3>
          {canvas[part].length ? (
            <ul>
              {canvas[part].map((note) => (
                <li key={note.text} data-guess={note.guess || undefined}>
                  {note.text}
                </li>
              ))}
            </ul>
          ) : (
            <p>To talk about together</p>
          )}
        </section>
      ))}
    </div>
  );
}
