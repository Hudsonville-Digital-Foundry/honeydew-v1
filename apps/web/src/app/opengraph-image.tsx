import { ImageResponse } from "next/og";

export const alt = "Honeydew — the binder your house has been missing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "80px",
        backgroundColor: "#F4F6F3",
        backgroundImage:
          "radial-gradient(at 0% 0%, #D6EBD8 0px, transparent 50%), radial-gradient(at 100% 0%, #FCE4D2 0px, transparent 50%), radial-gradient(at 100% 100%, #DDE9F2 0px, transparent 50%), radial-gradient(at 0% 100%, #D6EBD8 0px, transparent 50%)",
        color: "#0E1410",
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, fontWeight: 400 }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: 9999,
            backgroundColor: "#7FB996",
          }}
        />
        <span>honeydew</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 900 }}>
        <h1
          style={{
            fontSize: 96,
            fontWeight: 300,
            lineHeight: 1.05,
            letterSpacing: "-0.04em",
            margin: 0,
          }}
        >
          The binder your house has been missing.
        </h1>
        <p
          style={{
            fontSize: 28,
            fontWeight: 300,
            color: "#5C6B62",
            margin: 0,
            maxWidth: 820,
          }}
        >
          Tasks, maintenance, warranties, and history in one place — yours while you live there,
          theirs when you sell.
        </p>
      </div>

      <div style={{ display: "flex", gap: 40, fontSize: 18, fontWeight: 400, color: "#5C6B62" }}>
        <span>Shared chores</span>
        <span>·</span>
        <span>Document vault</span>
        <span>·</span>
        <span>Maintenance schedule</span>
      </div>
    </div>,
    { ...size },
  );
}
