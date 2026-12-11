import { ImageResponse } from "next/og";

export const alt = "FIXERR MUSIC";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 72, background: "#0a0a0b", color: "#f3f1ec", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 10, color: "#8b8b93" }}>OFFICIAL WEBSITE</div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 900, letterSpacing: -4, lineHeight: 1 }}>FIXERR</div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 900, letterSpacing: -4, lineHeight: 1, color: "#ff1f3d" }}>MUSIC</div>
        <div style={{ display: "flex", marginTop: 30, width: 120, height: 8, background: "#ff1f3d" }} />
      </div>
    ),
    size,
  );
}
