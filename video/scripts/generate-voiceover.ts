import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import textToSpeech from "@google-cloud/text-to-speech";
import { SCENES } from "../src/data/scenes";
import type { VoiceoverManifest } from "../src/types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VIDEO_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(VIDEO_ROOT, "..");
const OUTPUT_DIR = path.join(VIDEO_ROOT, "public", "audio", "voiceover");
const MANIFEST_PATH = path.join(VIDEO_ROOT, "src", "data", "voiceover-manifest.json");

loadEnv({ path: path.join(REPO_ROOT, "backend", ".env") });
loadEnv({ path: path.join(VIDEO_ROOT, ".env"), override: true });

const resolveCredentialPath = async () => {
  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentialPath) {
    return null;
  }

  const resolved = path.isAbsolute(credentialPath)
    ? credentialPath
    : path.resolve(VIDEO_ROOT, credentialPath);

  try {
    await stat(resolved);
    process.env.GOOGLE_APPLICATION_CREDENTIALS = resolved;
    return resolved;
  } catch {
    return null;
  }
};

const writeManifest = async (manifest: VoiceoverManifest) => {
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
};

const buildFallbackManifest = (
  languageCode: string,
  voiceName: string
): VoiceoverManifest => ({
  generatedAt: new Date().toISOString(),
  languageCode,
  voiceName,
  scenes: Object.fromEntries(
    SCENES.map((scene) => [
      scene.id,
      {
        id: scene.id,
        durationSeconds: scene.fallbackDurationInFrames / 30,
        audioFile: null,
        transcript: scene.narration,
        updatedAt: new Date().toISOString(),
      },
    ])
  ),
});

const main = async () => {
  const languageCode = process.env.VOICEOVER_LANGUAGE_CODE || "en-US";
  const voiceName = process.env.VOICEOVER_NAME || "en-US-Neural2-J";
  const speakingRate = Number(process.env.VOICEOVER_SPEAKING_RATE || "1.02");

  await mkdir(OUTPUT_DIR, { recursive: true });

  const credentialPath = await resolveCredentialPath();
  if (!credentialPath) {
    const fallbackManifest = buildFallbackManifest(languageCode, `${voiceName} (skipped)`);
    await writeManifest(fallbackManifest);
    console.log(
      "Google Cloud credentials not found. Wrote fallback timing manifest and skipped narration generation."
    );
    return;
  }

  const client = new textToSpeech.TextToSpeechClient({
    projectId: process.env.GOOGLE_CLOUD_PROJECT,
  });

  const manifest: VoiceoverManifest = {
    generatedAt: new Date().toISOString(),
    languageCode,
    voiceName,
    scenes: {},
  };

  for (const scene of SCENES) {
    const fileName = `${scene.id}.mp3`;
    const filePath = path.join(OUTPUT_DIR, fileName);
    const [response] = await client.synthesizeSpeech({
      input: { text: scene.narration },
      voice: { languageCode, name: voiceName },
      audioConfig: { audioEncoding: "MP3", speakingRate },
    });

    if (!response.audioContent) {
      throw new Error(`Empty TTS response for scene "${scene.id}".`);
    }

    const buffer =
      typeof response.audioContent === "string"
        ? Buffer.from(response.audioContent, "base64")
        : Buffer.from(response.audioContent);

    await writeFile(filePath, buffer);
    const estimatedDurationSeconds = Math.max(
      scene.fallbackDurationInFrames / 30,
      scene.narration.split(/\s+/).filter(Boolean).length / 2.5
    );

    manifest.scenes[scene.id] = {
      id: scene.id,
      durationSeconds: estimatedDurationSeconds,
      audioFile: `audio/voiceover/${fileName}`,
      transcript: scene.narration,
      updatedAt: new Date().toISOString(),
    };
  }

  await writeManifest(manifest);
  console.log(`Generated narration for ${SCENES.length} scenes.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
