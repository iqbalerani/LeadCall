import { execFile } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import textToSpeech from "@google-cloud/text-to-speech";
import { parseBuffer } from "music-metadata";
import { SCENES } from "../src/data/scenes";
import type { SceneSpec, VoiceoverManifest } from "../src/types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VIDEO_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(VIDEO_ROOT, "..");
const OUTPUT_DIR = path.join(VIDEO_ROOT, "public", "audio", "voiceover");
const MANIFEST_PATH = path.join(VIDEO_ROOT, "src", "data", "voiceover-manifest.json");
const execFileAsync = promisify(execFile);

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

const buildTimingOnlyManifest = (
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

const getDurationSeconds = async (filePath: string, scene: SceneSpec) => {
  const audioBuffer = await readFile(filePath);
  const mimeType = filePath.endsWith(".wav") ? "audio/wav" : "audio/mpeg";
  const metadata = await parseBuffer(audioBuffer, mimeType);
  return (
    metadata.format.duration ??
    Math.max(scene.fallbackDurationInFrames / 30, scene.narration.split(/\s+/).filter(Boolean).length / 2.7)
  );
};

const toManifestEntry = async ({
  scene,
  fileName,
  filePath,
  languageCode,
  voiceName,
}: {
  scene: SceneSpec;
  fileName: string;
  filePath: string;
  languageCode: string;
  voiceName: string;
}) => {
  const durationSeconds = await getDurationSeconds(filePath, scene);

  return {
    id: scene.id,
    durationSeconds,
    audioFile: `audio/voiceover/${fileName}`,
    transcript: scene.narration,
    updatedAt: new Date().toISOString(),
    languageCode,
    voiceName,
  };
};

const generateGoogleVoiceover = async ({
  languageCode,
  voiceName,
  speakingRate,
}: {
  languageCode: string;
  voiceName: string;
  speakingRate: number;
}) => {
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
      throw new Error(`Empty Google TTS response for scene "${scene.id}".`);
    }

    const buffer =
      typeof response.audioContent === "string"
        ? Buffer.from(response.audioContent, "base64")
        : Buffer.from(response.audioContent);

    await writeFile(filePath, buffer);
    const entry = await toManifestEntry({
      scene,
      fileName,
      filePath,
      languageCode,
      voiceName,
    });

    manifest.scenes[scene.id] = {
      id: entry.id,
      durationSeconds: entry.durationSeconds,
      audioFile: entry.audioFile,
      transcript: entry.transcript,
      updatedAt: entry.updatedAt,
    };
  }

  return manifest;
};

const escapePowerShellLiteral = (value: string) => value.replace(/'/g, "''");

const generateWindowsVoiceover = async ({
  languageCode,
  voiceName,
}: {
  languageCode: string;
  voiceName: string;
}) => {
  const manifest: VoiceoverManifest = {
    generatedAt: new Date().toISOString(),
    languageCode,
    voiceName,
    scenes: {},
  };

  const fallbackRate = Number(process.env.VOICEOVER_FALLBACK_RATE || "-1");

  for (const scene of SCENES) {
    const fileName = `${scene.id}.wav`;
    const filePath = path.join(OUTPUT_DIR, fileName);
    const narration = scene.narration.replace(/\r\n/g, "\n");
    const script = [
      "Add-Type -AssemblyName System.Speech",
      "$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer",
      `$voice = '${escapePowerShellLiteral(voiceName)}'`,
      `$target = '${escapePowerShellLiteral(filePath)}'`,
      `$rate = ${Number.isFinite(fallbackRate) ? fallbackRate : -1}`,
      "$voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }",
      "if ($voices -contains $voice) { $synth.SelectVoice($voice) }",
      "$synth.Rate = $rate",
      "$synth.SetOutputToWaveFile($target)",
      "$text = @'",
      narration,
      "'@",
      "$synth.Speak($text)",
      "$synth.Dispose()",
    ].join("\n");

    const encodedCommand = Buffer.from(script, "utf16le").toString("base64");
    await execFileAsync(
      "powershell",
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", encodedCommand],
      { maxBuffer: 1024 * 1024 * 4 }
    );

    const entry = await toManifestEntry({
      scene,
      fileName,
      filePath,
      languageCode,
      voiceName,
    });

    manifest.scenes[scene.id] = {
      id: entry.id,
      durationSeconds: entry.durationSeconds,
      audioFile: entry.audioFile,
      transcript: entry.transcript,
      updatedAt: entry.updatedAt,
    };
  }

  return manifest;
};

const main = async () => {
  const languageCode = process.env.VOICEOVER_LANGUAGE_CODE || "en-US";
  const googleVoiceName = process.env.VOICEOVER_NAME || "en-US-Neural2-J";
  const fallbackVoiceName =
    process.env.VOICEOVER_FALLBACK_NAME || "Microsoft Zira Desktop";
  const speakingRate = Number(process.env.VOICEOVER_SPEAKING_RATE || "1.02");

  await mkdir(OUTPUT_DIR, { recursive: true });

  const credentialPath = await resolveCredentialPath();
  if (credentialPath) {
    try {
      const googleManifest = await generateGoogleVoiceover({
        languageCode,
        voiceName: googleVoiceName,
        speakingRate,
      });
      await writeManifest(googleManifest);
      console.log(`Generated Google narration for ${SCENES.length} scenes.`);
      return;
    } catch (error) {
      console.warn(
        `Google voiceover generation failed. Falling back to Windows TTS. ${error instanceof Error ? error.message : error}`
      );
    }
  }

  try {
    const fallbackManifest = await generateWindowsVoiceover({
      languageCode,
      voiceName: fallbackVoiceName,
    });
    await writeManifest(fallbackManifest);
    console.log(`Generated Windows narration for ${SCENES.length} scenes using ${fallbackVoiceName}.`);
    return;
  } catch (error) {
    console.warn(
      `Windows voiceover generation failed. Writing timing-only manifest instead. ${error instanceof Error ? error.message : error}`
    );
  }

  const timingOnlyManifest = buildTimingOnlyManifest(
    languageCode,
    `${googleVoiceName} (timing only)`
  );
  await writeManifest(timingOnlyManifest);
  console.log("Generated timing-only manifest with no audio files.");
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
