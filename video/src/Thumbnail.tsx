import type { CSSProperties } from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const Thumbnail = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const textRise = spring({ fps, frame, config: { damping: 90, mass: 0.9 } });
  const mediaScale = interpolate(frame, [0, 24], [1.08, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  return (
    <AbsoluteFill style={styles.root}>
      <AbsoluteFill style={styles.backdrop} />
      <div style={styles.glowA} />
      <div style={styles.glowB} />
      <div style={styles.grid} />

      <div style={styles.content}>
        <div
          style={{
            ...styles.copy,
            transform: `translateY(${(1 - textRise) * 40}px)`,
            opacity: textRise
          }}
        >
          <div style={styles.kicker}>Gemini Live Agent Challenge</div>
          <h1 style={styles.title}>LeadCall</h1>
          <p style={styles.subtitle}>
            AI calls new leads in 60 seconds, qualifies them live, and updates the dashboard in
            real time.
          </p>
          <div style={styles.badges}>
            <span style={styles.badge}>Gemini Live</span>
            <span style={styles.badge}>Google Cloud</span>
            <span style={styles.badge}>Voice Agent</span>
          </div>
        </div>

        <div style={{ ...styles.mediaFrame, transform: `scale(${mediaScale}) rotate(-2deg)` }}>
          <Img src={staticFile("captures/demo-outbound-still.png")} style={styles.media} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const styles: Record<string, CSSProperties> = {
  root: {
    background: "#050b16",
    color: "#f8fbff",
    fontFamily: "\"Space Grotesk\", \"Segoe UI\", sans-serif",
    overflow: "hidden"
  },
  backdrop: {
    background:
      "radial-gradient(circle at 20% 20%, rgba(34,211,238,0.24), transparent 28%), radial-gradient(circle at 78% 22%, rgba(96,165,250,0.2), transparent 26%), linear-gradient(160deg, #06101d 0%, #081220 48%, #040814 100%)"
  },
  glowA: {
    position: "absolute",
    width: 760,
    height: 760,
    borderRadius: "50%",
    top: -240,
    right: -180,
    background: "radial-gradient(circle, rgba(56,189,248,0.34), rgba(56,189,248,0))",
    filter: "blur(18px)"
  },
  glowB: {
    position: "absolute",
    width: 680,
    height: 680,
    borderRadius: "50%",
    bottom: -260,
    left: -140,
    background: "radial-gradient(circle, rgba(99,102,241,0.28), rgba(99,102,241,0))",
    filter: "blur(18px)"
  },
  grid: {
    position: "absolute",
    inset: 0,
    backgroundImage:
      "linear-gradient(rgba(148,163,184,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.07) 1px, transparent 1px)",
    backgroundSize: "56px 56px",
    opacity: 0.24
  },
  content: {
    position: "absolute",
    inset: 72,
    display: "grid",
    gridTemplateColumns: "1.05fr 0.95fr",
    gap: 48,
    alignItems: "center"
  },
  copy: {
    display: "flex",
    flexDirection: "column",
    gap: 18,
    maxWidth: 720
  },
  kicker: {
    alignSelf: "flex-start",
    padding: "10px 18px",
    borderRadius: 999,
    background: "rgba(34,211,238,0.14)",
    border: "1px solid rgba(34,211,238,0.25)",
    color: "#a5f3fc",
    fontSize: 19,
    letterSpacing: "0.22em",
    textTransform: "uppercase"
  },
  title: {
    margin: 0,
    fontSize: 112,
    lineHeight: 0.94
  },
  subtitle: {
    margin: 0,
    fontSize: 34,
    lineHeight: 1.4,
    color: "#c5d6ea",
    fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif"
  },
  badges: {
    display: "flex",
    gap: 14,
    flexWrap: "wrap",
    marginTop: 10
  },
  badge: {
    padding: "12px 18px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.06)",
    fontSize: 20,
    color: "#f8fbff"
  },
  mediaFrame: {
    padding: 18,
    borderRadius: 38,
    background: "linear-gradient(180deg, rgba(15,23,42,0.92), rgba(7,15,30,0.86))",
    border: "1px solid rgba(96,165,250,0.22)",
    boxShadow: "0 30px 90px rgba(0,0,0,0.42)"
  },
  media: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    borderRadius: 28
  }
};
