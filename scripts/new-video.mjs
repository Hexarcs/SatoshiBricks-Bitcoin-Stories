/**
 * Cria o esqueleto de um novo vídeo a partir de outro vídeo do template.
 *
 * Uso:
 *   node scripts/new-video.mjs <slug> --from=rei-da-impressora --title="Meu Vídeo"
 *
 * O scaffold:
 * - cria src/videos/<slug>/video.config.json com id/slug/paths novos;
 * - copia scenes.ts/props.ts do vídeo de origem, se existirem;
 * - cria public/videos/<slug>/audio/;
 * - imprime os imports/entradas para src/videos/index.ts.
 *
 * Narração, overlays e cenas herdadas precisam ser editados depois.
 */
import {access, copyFile, mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..');
const args = process.argv.slice(2);
const positional = args.find((arg) => !arg.startsWith('-'));
const fromFlag = args.find((arg) => arg.startsWith('--from='));
const titleFlag = args.find((arg) => arg.startsWith('--title='));
const from = fromFlag ? fromFlag.slice('--from='.length) : 'rei-da-impressora';
const slug = positional;

const option = (name) => {
	const flag = args.find((arg) => arg.startsWith(`--${name}=`));
	return flag ? flag.slice(name.length + 3) : undefined;
};

if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
	console.error('Uso: node scripts/new-video.mjs <slug> --from=rei-da-impressora --title="Meu Vídeo"');
	console.error('O slug deve usar apenas a-z, 0-9 e hífen.');
	process.exit(1);
}

const titleFromSlug = slug
	.split('-')
	.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
	.join(' ');
const title = option('title') ?? titleFlag?.slice('--title='.length) ?? titleFromSlug;
const id = slug
	.split('-')
	.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
	.join('');
const camel = slug
	.split('-')
	.map((part, index) =>
		index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1),
	)
	.join('');

const sourceDir = path.join(projectRoot, 'src', 'videos', from);
const targetDir = path.join(projectRoot, 'src', 'videos', slug);
const sourceConfigFile = path.join(sourceDir, 'video.config.json');

try {
	await access(targetDir);
	console.error(`Já existe ${path.relative(projectRoot, targetDir)}. Abortando para não sobrescrever.`);
	process.exit(1);
} catch (err) {
	if (err.code !== 'ENOENT') throw err;
}

let sourceConfig;
try {
	sourceConfig = JSON.parse(await readFile(sourceConfigFile, 'utf8'));
} catch (err) {
	console.error(`Não consegui ler ${path.relative(projectRoot, sourceConfigFile)}: ${err.message}`);
	process.exit(1);
}

const config = structuredClone(sourceConfig);
config.id = id;
config.slug = slug;
config.title = title;
config.kicker = title.toUpperCase();
config.audioDir = `videos/${slug}/audio`;
config.metaFile = `src/videos/${slug}/meta.json`;
config.output = `out/${slug}.mp4`;
config.validationFrames = (sourceConfig.validationFrames ?? [])
	.filter((item) => item.scene)
	.map((item) => ({...item}));
delete config.templateOf;

await mkdir(targetDir, {recursive: true});
await mkdir(path.join(projectRoot, 'public', 'videos', slug, 'audio'), {recursive: true});
await writeFile(
	path.join(targetDir, 'video.config.json'),
	`${JSON.stringify(config, null, '\t')}\n`,
	'utf8',
);

// Copia arquivos TS auxiliares (scenes.ts, props.ts etc.), se existirem.
let buildersExport;
let copiedTs = [];
try {
	const entries = await readdir(sourceDir, {withFileTypes: true});
	for (const entry of entries) {
		if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
		const source = path.join(sourceDir, entry.name);
		const target = path.join(targetDir, entry.name);
		await copyFile(source, target);
		copiedTs.push(entry.name);
	}
	const scenesFile = path.join(targetDir, 'scenes.ts');
	try {
		let text = await readFile(scenesFile, 'utf8');
		const match = text.match(/export const (\w*Builders)\b/);
		if (match) {
			buildersExport = `${camel}Builders`;
			text = text.replaceAll(match[1], buildersExport);
			await writeFile(scenesFile, text, 'utf8');
		}
	} catch {
		// Sem scenes.ts custom: usa os presets do motor.
	}
} catch {
	// Sem arquivos TS auxiliares.
}

const indexFile = path.join(projectRoot, 'src', 'videos', 'index.ts');
const metaImport = `./${slug}/meta.json`;
const configImport = `./${slug}/video.config.json`;

console.log(`\n✓ Criado src/videos/${slug}/`);
console.log(`  título: ${title}`);
console.log(`  composição: ${id}`);
console.log(`  áudio: public/videos/${slug}/audio/`);
console.log(`  meta: ${config.metaFile}`);
console.log(`  output: ${config.output}`);
if (copiedTs.length) console.log(`  copiados: ${copiedTs.join(', ')}`);

let step = 1;
console.log('\nPróximos passos:');
console.log(`\n${step++}. Edite src/videos/${slug}/video.config.json (narração, overlays, builders).`);
if (copiedTs.includes('scenes.ts')) {
	console.log(`${step++}. Edite src/videos/${slug}/scenes.ts se quiser mudar as cenas.`);
}
console.log(`\n${step++}. Gere o áudio:   npm run audio -- ${slug}`);
console.log('   (isso cria o meta.json necessário para o registry)');
console.log(`\n${step++}. Adicione ao topo de src/videos/index.ts:`);
console.log(`import ${camel}Config from './${slug}/video.config.json';`);
console.log(`import ${camel}Meta from './${slug}/meta.json';`);
if (buildersExport) {
	console.log(`import {${buildersExport}} from './${slug}/scenes';`);
}
console.log(`\n${step++}. Adicione ao array VIDEOS em src/videos/index.ts:`);
console.log('\t{');
console.log(`\t\tconfig: ${camel}Config as unknown as VideoConfig,`);
console.log(`\t\tmeta: ${camel}Meta as unknown as VideoMeta,`);
if (buildersExport) {
	console.log(`\t\tbuilders: ${buildersExport},`);
}
console.log('\t},');
console.log(`\nO Root registra automaticamente todo vídeo de VIDEOS (a não ser que você queira um componente próprio).`);
console.log(`\n${step++}. Valide:         node scripts/validate-video.mjs ${slug}`);
console.log(`${step++}. Renderize:      node scripts/render-video.mjs ${slug}`);
console.log('\nAtenção: narração, overlays e cenas foram herdados de ' + from + '; edite antes de renderizar.');
