"use client";

export function PrintButton() {
  return (
    <button className="button" onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );
}
