/**
 * Atalho para gerar a narração do vídeo LojistaSemSplitPayment.
 * O trabalho real fica em scripts/generate-audio.mjs (por slug).
 *
 * Uso:
 *   node scripts/gerar-audios-lojista.mjs
 *   node scripts/gerar-audios-lojista.mjs --force
 */
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const result = spawnSync(
	process.execPath,
	[
		path.join(scriptsDir, 'generate-audio.mjs'),
		'--video=lojista-sem-split-payment',
		...process.argv.slice(2),
	],
	{stdio: 'inherit'},
);

process.exit(result.status ?? 1);
