import { ImageResponse } from "next/og";

export const alt = "TailPulse - What happens to Solana launchpad pools after hour 1?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #06090f 0%, #0f172a 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", color: "#14f195", fontSize: 26, fontWeight: 700, letterSpacing: 2 }}>
            LONG TAIL HACKATHON - TRACK 2 - ANALYTICS, DATA & MEDIA
          </div>
          <div style={{ display: "flex", color: "#ffffff", fontSize: 96, fontWeight: 800, marginTop: 18 }}>
            TailPulse
          </div>
          <div style={{ display: "flex", color: "#cbd5e1", fontSize: 40, marginTop: 10, maxWidth: 1000 }}>
            What happens to Solana launchpad pools after hour 1?
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 24 }}>
          <div style={{ display: "flex", padding: "12px 22px", borderRadius: 999, border: "2px solid #14f195", color: "#e2e8f0", fontSize: 26, marginRight: 14, marginBottom: 14 }}>800+ real pools tracked</div>
          <div style={{ display: "flex", padding: "12px 22px", borderRadius: 999, border: "2px solid #14f195", color: "#e2e8f0", fontSize: 26, marginRight: 14, marginBottom: 14 }}>Hourly 10-day dataset</div>
          <div style={{ display: "flex", padding: "12px 22px", borderRadius: 999, border: "2px solid #14f195", color: "#e2e8f0", fontSize: 26, marginRight: 14, marginBottom: 14 }}>Wash-trade forensics</div>
          <div style={{ display: "flex", padding: "12px 22px", borderRadius: 999, border: "2px solid #14f195", color: "#e2e8f0", fontSize: 26, marginRight: 14, marginBottom: 14 }}>Embeddable widgets</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", color: "#94a3b8", fontSize: 26 }}>tailpulse.vercel.app</div>
          <div style={{ display: "flex", color: "#8dc63f", fontSize: 28, fontWeight: 700 }}>Powered by CoinGecko API</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
