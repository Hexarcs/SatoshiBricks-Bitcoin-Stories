/**
 * Renderiza um vídeo do template para o caminho definido em config.output.
 *
 * Uso:
 *   node scripts/render-video.mjs <slug>
 *   node scripts/render-video.mjs <slug> --crf=18 --concurrency=1
 */
import {execFileSync} from 'node:child_process';
import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..');
const args = process.argv.slice(2);
const positional = args.find((arg) => !arg.startsWith('-'));
const videoFlag = args.find((arg) => arg.startsWith('--video='));
const slug = videoFlag ? videoFlag.slice('--video='.length) : positional;
const option = (name, fallback) => {
	const flag = args.find((arg) => arg.startsWith(`--${name}=`));
	return flag ? flag.slice(name.length + 3) : fallback;
};

if (!slug) {
	console.error('Uso: node scripts/render-video.mjs <slug> [--crf=17] [--concurrency=2] [--scale=1]');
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

const output = option('output', config.output ?? `out/${slug}.mp4`);
const crf = option('crf', '17');
const concurrency = option('concurrency', '2');
const scale = option('scale', '1');
const renderArgs = [
	'remotion',
	'render',
	'src/index.ts',
	config.id,
	output,
	'--codec=h264',
	`--crf=${crf}`,
	'--pixel-format=yuv420p',
	'--audio-codec=aac',
	`--concurrency=${concurrency}`,
];
if (scale !== '1') renderArgs.push(`--scale=${scale}`);
const frames = option('frames', null);
if (frames) renderArgs.push(`--frames=${frames}`);

console.log(`▶ ${config.title ?? slug} (${config.id}) -> ${output}`);
try {
	execFileSync('npx', renderArgs, {cwd: projectRoot, stdio: 'inherit'});
} catch {
	console.error('\n✗ Render falhou');
	process.exit(1);
}

const finalPath = path.resolve(projectRoot, output);
const info = await stat(finalPath);
console.log(`\n✓ ${output} (${(info.size / 1024 / 1024).toFixed(1)} MB)`);
