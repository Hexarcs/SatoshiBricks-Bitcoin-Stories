/**
 * Gera a narração PT-BR das 6 cenas com ElevenLabs, mede os MP3 com ffprobe
 * e escreve src/data/audios-meta.json (fonte das durações no Remotion).
 *
 * Uso:
 *   node scripts/generate-audio.mjs            # gera o que faltar
 *   node scripts/generate-audio.mjs --force    # regera tudo
 *
 * Lê ELEVENLABS_API_KEY e ELEVENLABS_VOICE_ID do ambiente ou de `.env`.
 * Sem voice id definido, usa George (voz narrativa já usada no tts.mjs).
 */
import {createWriteStream} from 'node:fs';
import {copyFile, mkdir, readFile, rename, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const execFileAsync = promisify(execFile);
const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..');
const audioDir = path.join(projectRoot, 'public', 'audio');
const metaDir = path.join(projectRoot, 'src', 'data');
const metaFile = path.join(metaDir, 'audios-meta.json');

const FPS = 30;
const PADDING_FRAMES = 12;
const OUTRO_FRAMES = 60;
const MODEL_ID = 'eleven_multilingual_v2';
const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // George - storyteller

const SCENES = [
	{
		id: 'cena1',
		title: 'O Trono',
		text: 'Sabia que tem gente que manda no dinheiro de todo mundo e faz o seu lanche encolher sem você nem ver?',
	},
	{
		id: 'cena2',
		title: 'A Impressora',
		text: 'Quando o governo tem o monopólio da moeda, ele cria dinheiro do nada e tira valor do trabalho de quem rala. É uma humilhação disfarçada: você trabalha mais, ganha menos poder de compra e ainda precisa pedir licença pra usar o que é seu.',
	},
	{
		id: 'cena3',
		title: 'O Círculo',
		text: 'Mas dá pra virar o jogo criando um círculo fechado com Bitcoin. Quando os vizinhos trocam direto entre si — pão por maçã, serviço por ferramenta —, ninguém de fora consegue inflar a moeda nem chantagear a vila.',
	},
	{
		id: 'cena4',
		title: 'Dignidade',
		text: 'Paralela a essa humilhação do dinheiro estatal, uma rede fechada em Bitcoin devolve o que pertence a quem trabalha: regra clara, autonomia e dignidade de verdade. Não é só mágica de bloquinho — é liberdade na prática.',
	},
	{
		id: 'cena5',
		title: 'O Chamado',
		text: 'Quem controla a moeda manda no seu dia. Bora montar seu círculo fechado? Salva o vídeo e manda pra quem precisa ver isso!',
	},
	{
		id: 'cena6',
		title: 'Caos no Reinado',
		text: 'Enquanto isso, onde a moeda é manipulada à força, o caos toma conta: preços fora de controle, confiança quebrada e o reinado afundando na própria confusão.',
	},
];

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
	const apiKey = process.env.ELEVENLABS_API_KEY;
	if (!apiKey) {
		throw new Error('ELEVENLABS_API_KEY não encontrada no ambiente nem em .env');
	}
	const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
	const force = process.argv.includes('--force');

	const {ElevenLabsClient} = await import('@elevenlabs/elevenlabs-js');
	const client = new ElevenLabsClient({apiKey});

	await mkdir(audioDir, {recursive: true});
	await mkdir(metaDir, {recursive: true});

	console.log(`Voz: ${voiceId} | modelo: ${MODEL_ID}`);
	const results = [];

	for (const scene of SCENES) {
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
			let lastError;
			for (let attempt = 1; attempt <= 4; attempt++) {
				try {
					const audio = await client.textToSpeech.convert(voiceId, {
						text: scene.text,
						modelId: MODEL_ID,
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
					console.error(`  tentativa ${attempt}/4 falhou (status ${status}): ${err.message}`);
					if (attempt < 4) await sleep(1500 * attempt);
				}
			}
			if (lastError) throw lastError;
		} else {
			console.log(`\n✓ ${fileName} já existe, mantendo.`);
		}

		const seconds = await probeDuration(outputPath);
		const durationInFrames = Math.ceil(seconds * FPS) + PADDING_FRAMES;
		results.push({
			id: scene.id,
			title: scene.title,
			text: scene.text,
			file: `audio/${fileName}`,
			durationSeconds: Number(seconds.toFixed(3)),
			durationInFrames,
		});
		console.log(
			`  ⏱ ${seconds.toFixed(2)}s -> ${durationInFrames} frames @ ${FPS}fps (+${PADDING_FRAMES})`,
		);
	}

	let cursor = 0;
	for (const scene of results) {
		scene.startFrame = cursor;
		scene.startSeconds = Number((cursor / FPS).toFixed(3));
		cursor += scene.durationInFrames;
	}
	const narrationFrames = cursor;
	const totalFrames = narrationFrames + OUTRO_FRAMES;

	const meta = {
		schemaVersion: 1,
		fps: FPS,
		paddingFrames: PADDING_FRAMES,
		outroFrames: OUTRO_FRAMES,
		modelId: MODEL_ID,
		voiceId,
		generatedAt: new Date().toISOString(),
		narrationFrames,
		totalFrames,
		totalSeconds: Number((totalFrames / FPS).toFixed(3)),
		scenes: results,
	};

	await writeFile(metaFile, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

	// Cópia de conveniência para quem acompanha o áudio fora do projeto.
	try {
		await copyFile(path.join(projectRoot, 'rei-da-impressora', 'assets', 'brand', 'hexarcs.png'), path.join(projectRoot, 'public', 'brand', 'hexarcs.png'));
	} catch {
		// A cópia do logo é feita separadamente; não bloqueia o áudio.
	}

	console.log('\nResumo:');
	for (const scene of results) {
		console.log(
			`  ${scene.id}: ${scene.durationSeconds}s -> ${scene.durationInFrames}f (início ${scene.startFrame})`,
		);
	}
	console.log(`  narração: ${narrationFrames}f | Hexarcs: ${OUTRO_FRAMES}f | total: ${totalFrames}f (${meta.totalSeconds}s)`);
	console.log(`\n✓ ${path.relative(projectRoot, metaFile)} atualizado`);
};

main().catch((err) => {
	console.error('\nFALHOU:', err);
	process.exit(1);
});
