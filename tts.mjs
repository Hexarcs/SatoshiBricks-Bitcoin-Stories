import { mkdir } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Load the project's .env before the SDK is imported, so it can read
// ELEVENLABS_API_KEY from the environment.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(path.join(projectRoot, ".env"));
} catch (err) {
  if (err.code !== "ENOENT") throw err;
}

const { ElevenLabsClient } = await import("@elevenlabs/elevenlabs-js");

const TEXT = "Hi, I'm ElevenLabs and I'm working!";
const VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"; // George
const OUTPUT = path.join(projectRoot, "audio", "hi-im-elevenlabs.mp3");

const client = new ElevenLabsClient();

const audio = await client.textToSpeech.convert(VOICE_ID, {
  text: TEXT,
  modelId: "eleven_v4",
  outputFormat: "mp3_44100_128",
});

await mkdir(path.dirname(OUTPUT), { recursive: true });
await pipeline(Readable.fromWeb(audio), createWriteStream(OUTPUT));

console.log(`Wrote ${OUTPUT}`);
