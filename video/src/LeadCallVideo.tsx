import type { CSSProperties, ReactNode } from "react";
import { Audio, Video } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  TransitionSeries,
  linearTiming,
  springTiming,
} from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import {
  DEFAULT_VOICEOVER_MANIFEST,
  FPS,
  SCENES,
  TRANSITION_DURATION_IN_FRAMES,
  getSceneDurationInFrames,
} from "./data/scenes";
import type { LeadCallVideoProps } from "./Root";
import type { SceneSpec, VoiceoverManifestEntry } from "./types";

const OUTBOUND_TRANSCRIPT = [
  ["Agent", "Hi Ahmed, this is Lea from LeadCall. You recently asked about AI calling for your sales team."],
  ["Lead", "Yes, we need faster response when a new lead comes in."],
  ["Agent", "Perfect. How soon are you looking to launch, and how large is your team?"],
  ["Lead", "We want a pilot this month for eight reps and we already have budget."],
];

const INBOUND_CAPTURE = [
  ["Caller name", "Ahmed Khan"],
  ["Phone", "+92 300 1234567"],
  ["Email", "ahmed@acmepk.com"],
  ["Company", "Acme Pakistan"],
  ["Interest", "Inbound AI receptionist"],
];

const MONTAGE_STILLS = [
  ["Calls", "captures/calls-still.png"],
  ["Leads", "captures/leads-still.png"],
  ["Settings", "captures/settings-still.png"],
  ["Dashboard", "captures/dashboard-still.png"],
] as const;

export const LeadCallVideo = ({ mode = "submission" }: LeadCallVideoProps) => {
  void mode;

  return (
    <AbsoluteFill style={styles.root}>
      <TransitionSeries>
        {SCENES.flatMap((scene, index) => {
          const durationInFrames = getSceneDurationInFrames(
            scene,
            DEFAULT_VOICEOVER_MANIFEST
          );
          const voiceover = DEFAULT_VOICEOVER_MANIFEST.scenes[scene.id];
          const isLast = index === SCENES.length - 1;

          return [
            <TransitionSeries.Sequence
              key={`sequence-${scene.id}`}
              durationInFrames={durationInFrames}
            >
              <SceneAudio scene={scene} voiceover={voiceover} />
              <SceneSwitch scene={scene} sceneIndex={index} />
            </TransitionSeries.Sequence>,
            isLast ? null : (
              <TransitionSeries.Transition
                key={`transition-${scene.id}`}
                presentation={getPresentation(scene.transition) as never}
                timing={
                  scene.transition === "fade"
                    ? linearTiming({
                        durationInFrames: TRANSITION_DURATION_IN_FRAMES,
                      })
                    : springTiming({
                        durationInFrames: TRANSITION_DURATION_IN_FRAMES,
                        config: { damping: 120, mass: 0.85 },
                      })
                }
              />
            ),
          ];
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};

const SceneAudio = ({
  scene,
  voiceover,
}: {
  scene: SceneSpec;
  voiceover?: VoiceoverManifestEntry;
}) => {
  return (
    <>
      {voiceover?.audioFile ? <Audio src={staticFile(voiceover.audioFile)} volume={1} /> : null}
      {scene.callAudio ? (
        <Audio
          src={staticFile(scene.callAudio)}
          volume={(frame) =>
            interpolate(frame, [0, FPS * 1.5, FPS * 5], [0, 0.018, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      ) : null}
    </>
  );
};

const SceneSwitch = ({
  scene,
  sceneIndex,
}: {
  scene: SceneSpec;
  sceneIndex: number;
}) => {
  switch (scene.tone) {
    case "problem":
      return <ProblemScene scene={scene} sceneIndex={sceneIndex} />;
    case "product":
      return <ProductScene scene={scene} sceneIndex={sceneIndex} />;
    case "live":
      return <OutboundScene scene={scene} sceneIndex={sceneIndex} />;
    case "analysis":
      return <QualificationScene scene={scene} sceneIndex={sceneIndex} />;
    case "inbound":
      return <InboundScene scene={scene} sceneIndex={sceneIndex} />;
    case "montage":
      return <MontageScene scene={scene} sceneIndex={sceneIndex} />;
    case "architecture":
      return <ArchitectureScene scene={scene} sceneIndex={sceneIndex} />;
    default:
      return <ProductScene scene={scene} sceneIndex={sceneIndex} />;
  }
};

const ProblemScene = ({ scene, sceneIndex }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ fps, frame, config: { damping: 90, mass: 0.9 } });

  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <div style={styles.gridTwo}>
        <TextColumn scene={scene} />
        <div style={styles.cardPanel}>
          <div
            style={{
              ...styles.orb,
              transform: `translateY(${Math.sin(frame / 14) * 8}px) scale(${0.96 + hero * 0.04})`,
              boxShadow: `0 0 0 1px ${scene.accent}22, 0 24px 90px rgba(0,0,0,0.36)`,
            }}
          >
            <div style={{ ...styles.orbRing, borderColor: `${scene.accent}66` }} />
            <div style={styles.orbValue}>60s</div>
            <div style={styles.orbLabel}>callback time</div>
          </div>
          <div style={styles.bulletList}>
            {[
              "Lead submits a form",
              "Cloud Task schedules the call",
              "Gemini Live starts speaking",
              "Sales gets a scored record",
            ].map((item, index) => {
              const reveal = interpolate(frame, [10 + index * 4, 24 + index * 4], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });

              return (
                <div
                  key={item}
                  style={{
                    ...styles.bulletRow,
                    opacity: reveal,
                    transform: `translateX(${(1 - reveal) * 20}px)`,
                  }}
                >
                  <span style={{ ...styles.bulletDot, background: scene.accent }} />
                  <span>{item}</span>
                </div>
              );
            })}
          </div>
          <WaveStrip accent={scene.accent} bars={22} />
        </div>
      </div>
    </SceneFrame>
  );
};

const ProductScene = ({ scene, sceneIndex }: SceneProps) => {
  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <div style={styles.gridTwo}>
        <TextColumn scene={scene} />
        <MediaPanel
          title="Operator dashboard"
          subtitle="Actual LeadCall UI"
          still={scene.capture?.still || "captures/demo-outbound-still.png"}
          accent={scene.accent}
        />
      </div>
    </SceneFrame>
  );
};

const OutboundScene = ({ scene, sceneIndex }: SceneProps) => {
  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <div style={styles.gridTwo}>
        <div style={styles.stack}>
          <TextColumn scene={scene} />
          <div style={styles.pillRow}>
            <InfoPill text="Cloud Task queued" accent={scene.accent} />
            <InfoPill text="WebSocket live" accent="#34d399" />
            <InfoPill text="Gemini speaking" accent="#818cf8" />
          </div>
          <WaveStrip accent={scene.accent} bars={18} />
        </div>
        <div style={styles.stack}>
          <MediaPanel
            title="Outbound hero footage"
            subtitle="Recorded from the demo flow"
            still={scene.capture?.still || "captures/demo-outbound-still.png"}
            video={scene.capture?.video}
            accent={scene.accent}
          />
          <TranscriptBoard />
        </div>
      </div>
    </SceneFrame>
  );
};

const QualificationScene = ({ scene, sceneIndex }: SceneProps) => {
  const frame = useCurrentFrame();
  const score = interpolate(frame, [0, 24], [0.15, 0.88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <div style={styles.gridTwo}>
        <div style={styles.scoreCard}>
          <div style={styles.eyebrow}>Lead Score</div>
          <ScoreDial value={88} progress={score} accent={scene.accent} />
          <p style={styles.bodyCopy}>
            Strong buying intent, approved budget, and a near-term rollout surfaced during the
            live conversation.
          </p>
          <div style={styles.metricGrid}>
            {[
              ["Budget", "Confirmed"],
              ["Timeline", "Within month"],
              ["Decision maker", "Yes"],
              ["Booking", "Scheduled"],
            ].map(([label, value]) => (
              <MetricTile key={label} label={label} value={value} />
            ))}
          </div>
        </div>
        <div style={styles.stack}>
          <TextColumn scene={scene} />
          <MediaPanel
            title="Dashboard refresh"
            subtitle="Pipeline updates in one place"
            still={scene.capture?.still || "captures/dashboard-still.png"}
            video={scene.capture?.video}
            accent={scene.accent}
          />
        </div>
      </div>
    </SceneFrame>
  );
};

const InboundScene = ({ scene, sceneIndex }: SceneProps) => {
  const frame = useCurrentFrame();

  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <div style={styles.gridTwo}>
        <MediaPanel
          title="Inbound caller view"
          subtitle="AI answers and captures context"
          still={
            scene.capture?.still || scene.capture?.fallbackStill || "captures/demo-inbound-still.png"
          }
          video={scene.capture?.video}
          accent={scene.accent}
        />
        <div style={styles.captureCard}>
          <TextColumn scene={scene} compact />
          <div style={styles.captureGrid}>
            {INBOUND_CAPTURE.map(([label, value], index) => {
              const reveal = interpolate(frame, [12 + index * 5, 28 + index * 5], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={label}
                  style={{
                    ...styles.captureTile,
                    opacity: reveal,
                    transform: `translateY(${(1 - reveal) * 14}px)`,
                  }}
                >
                  <div style={styles.captureLabel}>{label}</div>
                  <div style={styles.captureValue}>{value}</div>
                </div>
              );
            })}
          </div>
          <div style={styles.summaryTile}>
            <div style={styles.captureLabel}>Need summary</div>
            <p style={{ ...styles.bodyCopy, margin: "10px 0 0 0" }}>
              The caller wants an AI front desk that answers in real time, captures contact
              details, and routes qualified conversations to the sales team.
            </p>
          </div>
        </div>
      </div>
    </SceneFrame>
  );
};

const MontageScene = ({ scene, sceneIndex }: SceneProps) => {
  const frame = useCurrentFrame();

  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <TextColumn scene={scene} />
      <div style={styles.montageGrid}>
        {MONTAGE_STILLS.map(([label, src], index) => {
          const reveal = spring({
            fps: FPS,
            frame: frame - index * 4,
            config: { damping: 100, mass: 0.8 },
          });

          return (
            <div
              key={label}
              style={{
                ...styles.montageCard,
                opacity: reveal,
                transform: `translateY(${(1 - reveal) * 30}px) scale(${0.94 + reveal * 0.06})`,
              }}
            >
              <Img src={staticFile(src)} style={styles.montageImage} />
              <div style={styles.montageTag}>{label}</div>
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
};

const ArchitectureScene = ({ scene, sceneIndex }: SceneProps) => {
  const frame = useCurrentFrame();
  const reveal = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <SceneFrame scene={scene} sceneIndex={sceneIndex}>
      <TextColumn scene={scene} />
      <div
        style={{
          ...styles.architectureCard,
          opacity: reveal,
          transform: `translateY(${(1 - reveal) * 18}px)`,
        }}
      >
        <Img
          src={staticFile(scene.capture?.still || "architecture/leadcall-architecture.svg")}
          style={styles.architectureImage}
        />
      </div>
      <div style={styles.closeBanner}>
        <div style={styles.closeLabel}>Built for judges</div>
        <div style={styles.closeTitle}>
          LeadCall proves Gemini Live can turn a cold form fill into a live business conversation.
        </div>
      </div>
    </SceneFrame>
  );
};

const SceneFrame = ({
  children,
  scene,
  sceneIndex,
}: {
  children: ReactNode;
  scene: SceneSpec;
  sceneIndex: number;
}) => {
  return (
    <AbsoluteFill style={styles.frame}>
      <Backdrop accent={scene.accent} />
      <div style={styles.topRail}>
        <div style={styles.brandChip}>LeadCall</div>
        <div style={styles.sceneChip}>Scene {String(sceneIndex + 1).padStart(2, "0")}</div>
      </div>
      <div style={styles.content}>{children}</div>
    </AbsoluteFill>
  );
};

const Backdrop = ({ accent }: { accent: string }) => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 150], [0, 90], {
    extrapolateLeft: "clamp",
    extrapolateRight: "extend",
  });

  return (
    <AbsoluteFill style={styles.backdrop}>
      <div
        style={{
          ...styles.glowA,
          transform: `translate(${drift}px, ${-drift * 0.2}px)`,
          background: `radial-gradient(circle, ${accent}33, transparent 70%)`,
        }}
      />
      <div
        style={{
          ...styles.glowB,
          transform: `translate(${-drift * 0.6}px, ${drift * 0.2}px)`,
          background: "radial-gradient(circle, rgba(99,102,241,0.18), transparent 72%)",
        }}
      />
      <div
        style={{
          ...styles.grid,
          transform: `translateY(${(frame * 0.7) % 60}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

const TextColumn = ({ scene, compact = false }: { scene: SceneSpec; compact?: boolean }) => {
  return (
    <div style={{ ...styles.textColumn, maxWidth: compact ? 700 : 860 }}>
      <div style={styles.kicker}>{scene.label}</div>
      <h2 style={{ ...styles.title, fontSize: compact ? 54 : 64 }}>{scene.title}</h2>
      <p style={styles.caption}>{scene.caption}</p>
      {scene.stats?.length ? (
        <div style={styles.statsRow}>
          {scene.stats.map((stat) => (
            <div key={stat.label} style={styles.statCard}>
              <div style={styles.statLabel}>{stat.label}</div>
              <div style={styles.statValue}>{stat.value}</div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

const MediaPanel = ({
  title,
  subtitle,
  still,
  video,
  accent,
}: {
  title: string;
  subtitle: string;
  still: string;
  video?: string;
  accent: string;
}) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 18], [1.03, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...styles.mediaPanel,
        transform: `scale(${zoom})`,
        boxShadow: `0 0 0 1px ${accent}22, 0 30px 90px rgba(0,0,0,0.38)`,
      }}
    >
      <div style={styles.mediaHeader}>
        <div>
          <div style={styles.eyebrow}>{title}</div>
          <div style={styles.mediaSubtitle}>{subtitle}</div>
        </div>
        <div style={{ ...styles.liveDot, background: accent }} />
      </div>
      <div style={styles.mediaViewport}>
        {video ? (
          <Video src={staticFile(video)} muted style={styles.mediaAsset} />
        ) : (
          <Img src={staticFile(still)} style={styles.mediaAsset} />
        )}
      </div>
    </div>
  );
};

const TranscriptBoard = () => {
  const frame = useCurrentFrame();

  return (
    <div style={styles.transcriptCard}>
      <div style={styles.transcriptHeader}>
        <div>
          <div style={styles.eyebrow}>Live Transcript</div>
          <div style={styles.transcriptTitle}>Realtime qualification</div>
        </div>
        <div style={styles.counter}>02:18</div>
      </div>
      <div style={styles.transcriptList}>
        {OUTBOUND_TRANSCRIPT.map(([speaker, text], index) => {
          const reveal = interpolate(frame, [14 + index * 6, 28 + index * 6], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={`${speaker}-${index}`}
              style={{
                ...styles.transcriptBubble,
                opacity: reveal,
                transform: `translateX(${(1 - reveal) * (speaker === "Agent" ? -18 : 18)}px)`,
                background:
                  speaker === "Agent" ? "rgba(34,211,238,0.1)" : "rgba(255,255,255,0.05)",
              }}
            >
              <div style={styles.transcriptSpeaker}>{speaker}</div>
              <div style={styles.transcriptText}>{text}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ScoreDial = ({
  value,
  progress,
  accent,
}: {
  value: number;
  progress: number;
  accent: string;
}) => {
  const degrees = 360 * progress;

  return (
    <div
      style={{
        ...styles.scoreDial,
        background: `conic-gradient(${accent} ${degrees}deg, rgba(255,255,255,0.08) ${degrees}deg)`,
      }}
    >
      <div style={styles.scoreInner}>
        <div style={styles.scoreValue}>{value}</div>
        <div style={styles.scoreLabel}>qualified lead</div>
      </div>
    </div>
  );
};

const MetricTile = ({ label, value }: { label: string; value: string }) => (
  <div style={styles.metricTile}>
    <div style={styles.captureLabel}>{label}</div>
    <div style={styles.metricValue}>{value}</div>
  </div>
);

const WaveStrip = ({ accent, bars }: { accent: string; bars: number }) => {
  const frame = useCurrentFrame();

  return (
    <div style={styles.waveStrip}>
      {Array.from({ length: bars }, (_, index) => {
        const height = 26 + ((index * 13) % 44) + Math.sin(frame / 6 + index * 0.42) * 16;
        return (
          <div
            key={index}
            style={{
              ...styles.waveBar,
              height,
              background: `linear-gradient(180deg, ${accent}, rgba(255,255,255,0.05))`,
            }}
          />
        );
      })}
    </div>
  );
};

const InfoPill = ({ text, accent }: { text: string; accent: string }) => (
  <div style={{ ...styles.infoPill, borderColor: `${accent}33` }}>
    <span style={{ ...styles.bulletDot, background: accent }} />
    {text}
  </div>
);

const getPresentation = (transition: SceneSpec["transition"]) => {
  switch (transition) {
    case "slide-left":
      return slide({ direction: "from-right" });
    case "slide-up":
      return slide({ direction: "from-bottom" });
    case "wipe":
      return wipe();
    case "fade":
    default:
      return fade();
  }
};

type SceneProps = {
  scene: SceneSpec;
  sceneIndex: number;
};

const styles: Record<string, CSSProperties> = {
  root: { background: "#040914", color: "#f8fbff" },
  frame: {
    background: "linear-gradient(160deg, #040914 0%, #07111d 50%, #050c16 100%)",
    overflow: "hidden",
    fontFamily: "\"Space Grotesk\", \"Segoe UI\", sans-serif",
  },
  backdrop: { background: "transparent" },
  glowA: { position: "absolute", width: 760, height: 760, top: -220, left: -120, borderRadius: "50%", filter: "blur(16px)" },
  glowB: { position: "absolute", width: 720, height: 720, right: -140, bottom: -180, borderRadius: "50%", filter: "blur(16px)" },
  grid: {
    position: "absolute",
    inset: -60,
    opacity: 0.22,
    backgroundImage:
      "linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)",
    backgroundSize: "60px 60px",
  },
  topRail: { position: "absolute", top: 46, left: 64, right: 64, display: "flex", justifyContent: "space-between", zIndex: 4 },
  brandChip: {
    padding: "12px 18px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    letterSpacing: "0.18em",
    textTransform: "uppercase",
    fontSize: 18,
  },
  sceneChip: {
    padding: "12px 18px",
    borderRadius: 999,
    border: "1px solid rgba(56,189,248,0.24)",
    background: "rgba(56,189,248,0.1)",
    color: "#c9f6ff",
    letterSpacing: "0.18em",
    textTransform: "uppercase",
    fontSize: 18,
  },
  content: { position: "absolute", inset: "132px 64px 64px 64px", display: "grid", gap: 26, alignContent: "start" },
  gridTwo: { display: "grid", gridTemplateColumns: "1.03fr 0.97fr", gap: 30, alignItems: "start" },
  stack: { display: "grid", gap: 18 },
  textColumn: { display: "grid", gap: 14 },
  kicker: {
    justifySelf: "start",
    padding: "10px 16px",
    borderRadius: 999,
    border: "1px solid rgba(34,211,238,0.22)",
    background: "rgba(34,211,238,0.11)",
    color: "#baf6ff",
    letterSpacing: "0.22em",
    textTransform: "uppercase",
    fontSize: 15,
  },
  title: { margin: 0, lineHeight: 1.04, fontSize: 64 },
  caption: {
    margin: 0,
    color: "#bfd2e8",
    fontSize: 24,
    lineHeight: 1.48,
    fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif",
  },
  statsRow: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14, marginTop: 6 },
  statCard: { padding: "16px 18px", borderRadius: 22, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)" },
  statLabel: { fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", color: "#7e95b1" },
  statValue: { marginTop: 8, fontSize: 25 },
  cardPanel: { display: "grid", gap: 20, padding: 24, borderRadius: 34, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(8,14,27,0.78)" },
  orb: { position: "relative", width: 250, height: 250, margin: "0 auto", borderRadius: "50%", display: "grid", placeItems: "center", background: "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.12), rgba(255,255,255,0.02) 54%, rgba(255,255,255,0.01) 100%)" },
  orbRing: { position: "absolute", inset: 16, borderRadius: "50%", border: "2px solid" },
  orbValue: { fontSize: 74, fontWeight: 700 },
  orbLabel: { position: "absolute", bottom: 50, letterSpacing: "0.16em", textTransform: "uppercase", fontSize: 16, color: "#adc0d7" },
  bulletList: { display: "grid", gap: 12 },
  bulletRow: { display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 20, background: "rgba(255,255,255,0.05)", fontSize: 20, fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  bulletDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  waveStrip: { display: "flex", alignItems: "end", gap: 7, height: 100 },
  waveBar: { width: 9, borderRadius: 999 },
  mediaPanel: { display: "grid", gap: 16, padding: 16, borderRadius: 30, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(10,17,31,0.82)" },
  mediaHeader: { display: "flex", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { fontSize: 13, letterSpacing: "0.2em", textTransform: "uppercase", color: "#7fe7ff" },
  mediaSubtitle: { marginTop: 8, fontSize: 18, color: "#9cb2cd", fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  liveDot: { width: 16, height: 16, borderRadius: "50%" },
  mediaViewport: { overflow: "hidden", borderRadius: 24, minHeight: 420, border: "1px solid rgba(255,255,255,0.08)" },
  mediaAsset: { width: "100%", height: "100%", objectFit: "cover" },
  transcriptCard: { padding: 20, borderRadius: 28, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(8,14,27,0.78)" },
  transcriptHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  transcriptTitle: { marginTop: 8, fontSize: 28 },
  counter: { padding: "10px 14px", borderRadius: 999, background: "rgba(255,255,255,0.06)", fontSize: 18 },
  transcriptList: { display: "grid", gap: 10, marginTop: 18 },
  transcriptBubble: { padding: "14px 16px", borderRadius: 20, border: "1px solid rgba(255,255,255,0.06)" },
  transcriptSpeaker: { fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: "#9bb8c9" },
  transcriptText: { marginTop: 8, fontSize: 19, lineHeight: 1.46, fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  pillRow: { display: "flex", gap: 12, flexWrap: "wrap" },
  infoPill: { display: "inline-flex", alignItems: "center", gap: 9, padding: "11px 15px", borderRadius: 999, border: "1px solid", background: "rgba(255,255,255,0.06)", fontSize: 17, fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  scoreCard: { display: "grid", gap: 18, padding: 24, borderRadius: 34, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(8,14,27,0.82)" },
  scoreDial: { width: 250, height: 250, borderRadius: "50%", display: "grid", placeItems: "center", margin: "0 auto" },
  scoreInner: { width: 180, height: 180, borderRadius: "50%", background: "#07111d", display: "grid", placeItems: "center", textAlign: "center" },
  scoreValue: { fontSize: 68, fontWeight: 700 },
  scoreLabel: { fontSize: 15, letterSpacing: "0.16em", textTransform: "uppercase", color: "#a6bbd5" },
  bodyCopy: { color: "#c6d7ea", fontSize: 21, lineHeight: 1.5, fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  metricGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 },
  metricTile: { padding: "14px 16px", borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" },
  metricValue: { marginTop: 8, fontSize: 20 },
  captureCard: { display: "grid", gap: 16, padding: 22, borderRadius: 34, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(8,14,27,0.82)" },
  captureGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 },
  captureTile: { padding: "14px 16px", borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" },
  captureLabel: { fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", color: "#8aa3c1" },
  captureValue: { marginTop: 8, fontSize: 19, lineHeight: 1.35, fontFamily: "\"DM Sans\", \"Segoe UI\", sans-serif" },
  summaryTile: { padding: "16px 18px", borderRadius: 22, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" },
  montageGrid: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 16 },
  montageCard: { position: "relative", overflow: "hidden", minHeight: 330, borderRadius: 26, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)" },
  montageImage: { width: "100%", height: "100%", objectFit: "cover" },
  montageTag: { position: "absolute", left: 16, bottom: 16, padding: "9px 14px", borderRadius: 999, background: "rgba(5,9,18,0.82)", fontSize: 18 },
  architectureCard: { padding: 16, borderRadius: 32, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)" },
  architectureImage: { width: "100%", height: 470, objectFit: "contain" },
  closeBanner: { padding: "20px 22px", borderRadius: 26, border: "1px solid rgba(244,114,182,0.2)", background: "rgba(244,114,182,0.1)" },
  closeLabel: { fontSize: 13, letterSpacing: "0.2em", textTransform: "uppercase", color: "#f9a8d4" },
  closeTitle: { marginTop: 8, fontSize: 28, lineHeight: 1.32 },
};
