/**
 * Valida um vídeo do template:
 * - confere config x meta;
 * - mede cada MP3 com ffprobe;
 * - recalcula frames e total;
 * - roda typecheck (opcional);
 * - renderiza os stills de validação da config.
 *
 * Uso:
 *   node scripts/validate-video.mjs <slug>
 *   node scripts/validate-video.mjs <slug> --skip-typecheck
 */
import {execFileSync} from 'node:child_process';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..');
const args = process.argv.slice(2);
const skipTypecheck = args.includes('--skip-typecheck');
const videoFlag = args.find((arg) => arg.startsWith('--video='));
const positional = args.find((arg) => !arg.startsWith('-'));
const slug = videoFlag ? videoFlag.slice('--video='.length) : positional;

if (!slug) {
	console.error('Uso: node scripts/validate-video.mjs <slug> [--skip-typecheck]');
	process.exit(1);
}

const configFile = path.join(projectRoot, 'src', 'videos', slug, 'video.config.json');
let config;
try {
	config = JSON.parse(await readFile(configFile, 'utf8'));
} catch (err) {
	console.error(`Não consegui ler ${path.relative(projectRoot, configFile)}: ${err.message}`);
	process.exit(1);
}

const metaFile = config.metaFile
	? path.join(projectRoot, config.metaFile)
	: path.join(projectRoot, 'src', 'videos', slug, 'meta.json');
let meta;
try {
	meta = JSON.parse(await readFile(metaFile, 'utf8'));
} catch (err) {
	console.error(`Não consegui ler ${path.relative(projectRoot, metaFile)}: ${err.message}`);
	console.error('Rode npm run audio -- <slug> primeiro.');
	process.exit(1);
}

const fps = config.fps ?? 30;
const paddingFrames = config.paddingFrames ?? 12;
const outroFrames = config.outro?.frames ?? 0;
const errors = [];
const check = (condition, message) => {
	if (!condition) errors.push(message);
};

check(meta.slug === slug, `meta.slug (${meta.slug}) !== ${slug}`);
check(meta.fps === fps, `meta.fps (${meta.fps}) !== config.fps (${fps})`);
check(meta.outroFrames === outroFrames, `meta.outroFrames (${meta.outroFrames}) !== config.outro.frames (${outroFrames})`);
check(meta.scenes.length === config.scenes.length, `meta tem ${meta.scenes.length} cenas; config tem ${config.scenes.length}`);
check(meta.paddingFrames === paddingFrames, `meta.paddingFrames (${meta.paddingFrames}) !== config (${paddingFrames})`);

const rows = [];
for (let i = 0; i < meta.scenes.length; i++) {
	const sceneMeta = meta.scenes[i];
	const sceneConfig = config.scenes[i];
	check(sceneMeta.id === sceneConfig?.id, `Cena ${i}: meta ${sceneMeta.id} !== config ${sceneConfig?.id}`);

	const audioPath = path.join(projectRoot, 'public', sceneMeta.file);
	let seconds;
	try {
		const stdout = execFileSync(
			'ffprobe',
			[
				'-v',
				'error',
				'-show_entries',
				'format=duration',
				'-of',
				'default=noprint_wrappers=1:nokey=1',
				audioPath,
			],
			{encoding: 'utf8'},
		);
		seconds = Number.parseFloat(stdout.trim());
	} catch {
		errors.push(`Áudio não encontrado/ilegível: ${sceneMeta.file}`);
		continue;
	}

	const expectedFrames = Math.ceil(seconds * fps) + paddingFrames;
	check(
		Math.abs(seconds - sceneMeta.durationSeconds) < 0.02,
		`${sceneMeta.id}: duração no meta ${sceneMeta.durationSeconds}s, ffprobe ${seconds.toFixed(3)}s`,
	);
	check(
		expectedFrames === sceneMeta.durationInFrames,
		`${sceneMeta.id}: frames no meta ${sceneMeta.durationInFrames}, recalculado ${expectedFrames}`,
	);
	rows.push({
		cena: sceneMeta.id,
		arquivo: sceneMeta.file,
		segundos: seconds.toFixed(2),
		frames: sceneMeta.durationInFrames,
		inicio: sceneMeta.startFrame,
	});
}

const narrationFrames = meta.scenes.reduce((total, scene) => total + scene.durationInFrames, 0);
check(narrationFrames === meta.narrationFrames, `Soma das cenas ${narrationFrames} !== meta.narrationFrames ${meta.narrationFrames}`);
check(meta.narrationFrames + meta.outroFrames === meta.totalFrames, `narração + outro !== totalFrames (${meta.totalFrames})`);
check(
	Math.abs(meta.totalSeconds - meta.totalFrames / fps) < 0.002,
	`meta.totalSeconds ${meta.totalSeconds} !== ${(meta.totalFrames / fps).toFixed(3)}`,
);

console.log(`\nVídeo: ${config.title ?? slug} (${config.id})`);
console.log(`Composição: ${meta.totalFrames} frames @ ${fps}fps = ${meta.totalSeconds}s`);
if (rows.length) console.table(rows);

if (!skipTypecheck) {
	console.log('\n▶ typecheck');
	try {
		execFileSync('npx', ['tsc', '--noEmit'], {cwd: projectRoot, stdio: 'inherit'});
	} catch {
		errors.push('Typecheck falhou');
	}
}

if (errors.length) {
	console.error('\n✗ Validação falhou:');
	for (const error of errors) console.error(`  - ${error}`);
	process.exit(1);
}
console.log('\n✓ Config, meta, áudio e frames OK');

const validation = config.validationFrames ?? [];
const stills = validation.length
	? validation
	: [
			{
				name: 'abertura',
				scene: meta.scenes[0]?.id,
				at: 0.3,
			},
			{name: 'meio', frame: Math.floor(meta.totalFrames * 0.55)},
			{
				name: 'encerramento',
				frame: meta.totalFrames - Math.max(1, Math.floor(meta.outroFrames / 2)),
			},
		];

const outputDir = path.join(projectRoot, 'out', slug, 'validation');
await mkdir(outputDir, {recursive: true});

for (const still of stills) {
	let frame = still.frame;
	if (frame == null) {
		const scene = meta.scenes.find((item) => item.id === still.scene);
		if (!scene) {
			console.error(`✗ Still ${still.name}: cena ${still.scene} não existe no meta`);
			process.exit(1);
		}
		frame = scene.startFrame + Math.floor(scene.durationInFrames * (still.at ?? 0.5));
	}
	const output = path.join(outputDir, `${still.name}.png`);
	console.log(`\n▶ still ${still.name} (frame ${frame})`);
	execFileSync(
		'npx',
		['remotion', 'still', 'src/index.ts', config.id, output, `--frame=${frame}`],
		{cwd: projectRoot, stdio: 'inherit'},
	);
}

console.log(`\n✓ Stills em ${path.relative(projectRoot, outputDir)}`);
