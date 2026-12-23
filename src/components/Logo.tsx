import { LOGO_VIEWBOX, MARK_DOT, MARK_PATH, WORDMARK_PATH } from "@/lib/brand";

/** Letters follow `currentColor`; the dot follows `--dot` so it stays visible on an orange background. */
export function Logo({ className = "", markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <svg className={`logo ${className}`} viewBox={markOnly ? "4 4 104 108" : LOGO_VIEWBOX} role="img" aria-label="Justtechhub">
      <path className="logo-mark" d={MARK_PATH} />
      <circle className="logo-dot" cx={MARK_DOT.x} cy={MARK_DOT.y} r={MARK_DOT.r} />
      {!markOnly && <path fill="currentColor" d={WORDMARK_PATH} />}
    </svg>
  );
}
