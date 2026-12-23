import { ImageResponse } from "next/og";
import { LOGO_VIEWBOX, MARK_DOT, MARK_PATH, WORDMARK_PATH } from "@/lib/brand";

export const alt = "Justtechhub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2A1BF0" }}>
        <svg width="960" height="163" viewBox={LOGO_VIEWBOX}>
          <path fill="#fff" d={MARK_PATH} />
          <circle fill="#FF5A1F" cx={MARK_DOT.x} cy={MARK_DOT.y} r={MARK_DOT.r} />
          <path fill="#fff" d={WORDMARK_PATH} />
        </svg>
      </div>
    ),
    size,
  );
}
