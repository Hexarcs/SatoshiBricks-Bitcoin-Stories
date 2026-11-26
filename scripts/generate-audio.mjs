/**
 * Gera a narração PT-BR de um vídeo com ElevenLabs, mede os MP3 com ffprobe
 * e escreve `src/videos/<slug>/meta.json`.
 *
 * Uso:
 *   node scripts/generate-audio.mjs --video=rei-da-impressora
 *   node scripts/generate-audio.mjs rei-da-impressora --force
 *
 * A fonte do roteiro é `src/videos/<slug>/video.config.json`.
 * Lê ELEVENLABS_API_KEY e ELEVENLABS_VOICE_ID do ambiente ou de `.env`.
 * Sem voice id, usa a voz definida na config ou George como padrão.
 */
import {createWriteStream} from 'node:fs';
import {mkdir, readFile, rename, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const execFileAsync = promisify(execFile);
const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..');
const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // George - storyteller
const DEFAULT_MODEL_ID = 'eleven_multilingual_v2';

const args = process.argv.slice(2);
const force = args.includes('--force');
const videoFlag = args.find((arg) => arg.startsWith('--video='));
const positional = args.find((arg) => !arg.startsWith('-'));
const slug = videoFlag ? videoFlag.slice('--video='.length) : positional ?? 'rei-da-impressora';

const configFile = path.join(projectRoot, 'src', 'videos', slug, 'video.config.json');

const loadEnv = async () => {
	const envPath = path.join(projectRoot, '.env');
	try {
		process.loadEnvFile(envPath);
	} catch (err) {
		if (err.code !== 'ENOENT') throw err;
	}
	try {
		// Permite reutilizar o .env da pasta pai, se existir.
		const raw = await readFile(path.resolve(projectRoot, '..', '.env'), 'utf8');
		for (const line of raw.split('\n')) {
			const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
			if (!match) continue;
			const key = match[1];
			let value = match[2].trim();
			if (
				(value.startsWith('"') && value.endsWith('"')) ||
				(value.startsWith("'") && value.endsWith("'"))
			) {
				value = value.slice(1, -1);
			}
			if (process.env[key] === undefined) process.env[key] = value;
		}
	} catch (err) {
		if (err.code !== 'ENOENT') throw err;
	}
};

const probeDuration = async (file) => {
	const {stdout} = await execFileAsync('ffprobe', [
		'-v',
		'error',
		'-show_entries',
		'format=duration',
		'-of',
		'default=noprint_wrappers=1:nokey=1',
		file,
	]);
	const seconds = Number.parseFloat(stdout.trim());
	if (!Number.isFinite(seconds) || seconds <= 0) {
		throw new Error(`ffprobe não conseguiu medir ${file}: ${JSON.stringify(stdout)}`);
	}
	return seconds;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const main = async () => {
	await loadEnv();

	let config;
	try {
		const raw = await readFile(configFile, 'utf8');
		config = JSON.parse(raw);
	} catch (err) {
		throw new Error(`Não consegui ler ${path.relative(projectRoot, configFile)}: ${err.message}`);
	}

	if (!Array.isArray(config.scenes) || config.scenes.length === 0) {
		throw new Error(`A config de ${slug} não tem cenas.`);
	}

	const fps = config.fps ?? 30;
	const paddingFrames = config.paddingFrames ?? 12;
	const outroFrames = config.outro?.frames ?? 0;
	const modelId = config.voice?.model ?? DEFAULT_MODEL_ID;
	const voiceId =
		process.env.ELEVENLABS_VOICE_ID?.trim() || config.voice?.id || DEFAULT_VOICE_ID;
	const audioRel = (config.audioDir ?? `videos/${slug}/audio`).replace(
		/^\/+|\/+$/g,
		'');
	const audioDir = path.join(projectRoot, 'public', audioRel);
	const metaFile = config.metaFile
		? path.join(projectRoot, config.metaFile)
		: path.join(projectRoot, 'src', 'videos', slug, 'meta.json');
	const metaDir = path.dirname(metaFile);

	await mkdir(audioDir, {recursive: true});
	await mkdir(metaDir, {recursive: true});

	console.log(`Vídeo: ${config.title ?? slug} (${slug})`);
	console.log(`Voz: ${voiceId} | modelo: ${modelId} | ${fps} fps`);

	let clientPromise;
	const getClient = async () => {
		if (clientPromise) return clientPromise;
		const apiKey = process.env.ELEVENLABS_API_KEY;
		if (!apiKey) {
			throw new Error('ELEVENLABS_API_KEY não encontrada no ambiente nem em .env');
		}
		clientPromise = import('@elevenlabs/elevenlabs-js').then(
			({ElevenLabsClient}) => new ElevenLabsClient({apiKey}),
		);
		return clientPromise;
	};

	const results = [];

	for (const scene of config.scenes) {
		if (!scene.id) {
			throw new Error('Toda cena da config precisa de um id.');
		}
		if (!scene.narration || !scene.narration.trim()) {
			throw new Error(`A cena ${scene.id} não tem narração.`);
		}

		const fileName = `${scene.id}.mp3`;
		const outputPath = path.join(audioDir, fileName);
		const partPath = `${outputPath}.part`;

		let shouldGenerate = force;
		if (!shouldGenerate) {
			try {
				const info = await stat(outputPath);
				shouldGenerate = info.size < 4096;
			} catch {
				shouldGenerate = true;
			}
		}

		if (shouldGenerate) {
			console.log(`\n▶ Gerando ${fileName} ...`);
			const client = await getClient();
			let lastError;
			for (let attempt = 1; attempt <= 4; attempt++) {
				try {
					const audio = await client.textToSpeech.convert(voiceId, {
						text: scene.narration,
						modelId,
						outputFormat: 'mp3_44100_128',
						voiceSettings: {
							stability: 0.45,
							similarityBoost: 0.8,
							style: 0.12,
							useSpeakerBoost: true,
							speed: 1.0,
						},
					});
					await pipeline(Readable.fromWeb(audio), createWriteStream(partPath));
					const info = await stat(partPath);
					if (info.size < 4096) {
						throw new Error(`arquivo gerado suspeito (${info.size} bytes)`);
					}
					await rename(partPath, outputPath);
					console.log(`  ✓ ${fileName} (${(info.size / 1024).toFixed(1)} KB)`);
					lastError = undefined;
					break;
				} catch (err) {
					lastError = err;
					await rm(partPath, {force: true});
					const status = err?.statusCode ?? err?.status ?? '?';
					console.error(
						`  tentativa ${attempt}/4 falhou (status ${status}): ${err.message}`,
					);
					if (attempt < 4) await sleep(1500 * attempt);
				}
			}
			if (lastError) throw lastError;
		} else {
			console.log(`\n✓ ${fileName} já existe, mantendo.`);
		}

		const seconds = await probeDuration(outputPath);
		const durationInFrames = Math.ceil(seconds * fps) + paddingFrames;
		results.push({
			id: scene.id,
			file: `${audioRel}/${fileName}`,
			durationSeconds: Number(seconds.toFixed(3)),
			durationInFrames,
		});
		console.log(
			`  ⏱ ${seconds.toFixed(2)}s -> ${durationInFrames} frames @ ${fps}fps (+${paddingFrames})`,
		);
	}

	let cursor = 0;
	for (const scene of results) {
		scene.startFrame = cursor;
		scene.startSeconds = Number((cursor / fps).toFixed(3));
		cursor += scene.durationInFrames;
	}
	const narrationFrames = cursor;
	const totalFrames = narrationFrames + outroFrames;

	const meta = {
		schemaVersion: 2,
		slug,
		title: config.title ?? slug,
		fps,
		paddingFrames,
		outroFrames,
		modelId,
		voiceId,
		generatedAt: new Date().toISOString(),
		narrationFrames,
		totalFrames,
		totalSeconds: Number((totalFrames / fps).toFixed(3)),
		scenes: results,
	};

	await writeFile(metaFile, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

	console.log('\nResumo:');
	for (const scene of results) {
		console.log(
			`  ${scene.id}: ${scene.durationSeconds}s -> ${scene.durationInFrames}f (início ${scene.startFrame})`,
		);
	}
	console.log(
		`  narração: ${narrationFrames}f | outro: ${outroFrames}f | total: ${totalFrames}f (${meta.totalSeconds}s)`,
	);
	console.log(`\n✓ ${path.relative(projectRoot, metaFile)} atualizado`);
};

main().catch((err) => {
	console.error('\nFALHOU:', err);
	process.exit(1);
});
