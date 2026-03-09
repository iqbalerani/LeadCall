export type TransitionKind = "fade" | "slide-left" | "slide-up" | "wipe";

export type SceneTone =
  | "problem"
  | "product"
  | "live"
  | "analysis"
  | "inbound"
  | "montage"
  | "architecture";

export type SceneCapture = {
  still: string;
  video?: string;
  fallbackStill?: string;
};

export type SceneStat = {
  label: string;
  value: string;
};

export type SceneSpec = {
  id: string;
  label: string;
  title: string;
  caption: string;
  narration: string;
  fallbackDurationInFrames: number;
  accent: string;
  tone: SceneTone;
  transition: TransitionKind;
  capture?: SceneCapture;
  stats?: SceneStat[];
  callAudio?: string;
};

export type VoiceoverManifestEntry = {
  id: string;
  durationSeconds: number;
  audioFile: string | null;
  transcript: string;
  updatedAt: string;
};

export type VoiceoverManifest = {
  generatedAt: string;
  voiceName: string;
  languageCode: string;
  scenes: Record<string, VoiceoverManifestEntry>;
};
