import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0f1a",
          color: "#ffffff",
        }}
      >
        <div
          style={{
            fontSize: 96,
            fontWeight: 900,
            letterSpacing: 12,
            textTransform: "uppercase",
          }}
        >
          Market Atlas
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 36,
            color: "#facc15",
            fontWeight: 700,
          }}
        >
          Mercados · Economia · Cripto · Tecnologia
        </div>
      </div>
    ),
    { ...size },
  );
}
