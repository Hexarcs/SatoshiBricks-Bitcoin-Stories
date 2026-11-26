import type {Billboard, Box, SceneSpec, Sky, Vec3} from '../../engine/types';
import {bitcoinGlyph, box, place, tiles} from '../../engine/kit';
import {WOOD, shopFacade, tank, woodFloor} from './props';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wave = (t: number, cycles = 1, phase = 0) =>
	Math.sin((t * cycles + phase) * Math.PI * 2);

type Builder = (frame: number, duration: number) => SceneSpec;

const add = (boxes: Box[], local: Box[], x: number, y: number, z: number, scale = 1) => {
	for (const item of place(local, x, y, z, scale)) boxes.push(item);
};

type TagOpts = {
	size?: number;
	color?: string;
	bg?: string;
	border?: string;
	rotation?: number;
	alpha?: number;
};

const tag = (
	x: number,
	y: number,
	z: number,
	text: string,
	opts: TagOpts = {},
): Billboard => ({
	kind: 'tag',
	x,
	y,
	z,
	text,
	size: opts.size ?? 0.4,
	color: opts.color ?? '#fff3d6',
	background: opts.bg ?? 'rgba(20, 12, 8, 0.9)',
	border: opts.border ?? WOOD.gold,
	rotation: opts.rotation ?? 0,
	alpha: opts.alpha ?? 1,
});

const coin = (
	x: number,
	y: number,
	z: number,
	size: number,
	spin: number,
	tone: 'gold' | 'red' | 'dark' | 'green' = 'gold',
	alpha = 1,
): Billboard => ({kind: 'coin', x, y, z, size, spin, tone, alpha});

const line = (
	a: Vec3,
	b: Vec3,
	color: string,
	width = 2,
	alpha = 1,
	glow = true,
): Billboard => ({kind: 'line', a, b, color, width, alpha, glow});

const text = (
	x: number,
	y: number,
	z: number,
	value: string,
	size: number,
	color: string,
): Billboard => ({kind: 'text', x, y, z, text: value, size, color});

const STREET_SKY: Sky = {
	top: '#070708',
	mid: '#1a1717',
	bottom: '#3b2a22',
	stars: 18,
	clouds: 'none',
	sun: {x: 0.72, y: 0.16, radius: 0.28, color: '#f7931a', glow: '#6b3f22'},
};

const BOMB_SKY: Sky = {
	top: '#120607',
	mid: '#3a1014',
	bottom: '#7a2a1c',
	stars: 0,
	clouds: 'storm',
	sun: {x: 0.5, y: 0.16, radius: 0.3, color: '#ff6b5a', glow: '#8f1f1f'},
};

const PEACE_SKY: Sky = {
	top: '#0a1f2e',
	mid: '#2a4a3a',
	bottom: '#7ed957',
	stars: 8,
	clouds: 'soft',
	sun: {x: 0.3, y: 0.2, radius: 0.3, color: '#ffe9a8', glow: '#7ed957'},
};

const TECH_SKY: Sky = {
	top: '#050a10',
	mid: '#0c1420',
	bottom: '#1a2530',
	stars: 40,
	clouds: 'none',
	sun: {x: 0.5, y: 0.3, radius: 0.2, color: '#4ee0cf', glow: '#123a3e'},
};

const streetGround = (boxes: Box[]) => {
	for (let gx = -20; gx <= 20; gx += 4) {
		for (let gz = -16; gz <= 6; gz += 4) {
			boxes.push(
				box(gx, -0.06, gz, 4.04, 0.12, 4.04, '#2a2624', {
					faces: ['top'],
					noOutline: true,
					underlay: true,
				}),
			);
		}
	}
	boxes.push(...tiles(-7, 7, -6, 5, 1, ['#3a3a3f', '#2f2f34', '#4a4440']));
	boxes.push(box(0, 0.08, -2.6, 10, 0.16, 0.7, '#6b625c', {faces: ['top'], noOutline: true}));
};

// ---------------------------------------------------------------------------
// Objetos novos: avião e bomba
// ---------------------------------------------------------------------------
const plane = (): Box[] => {
	const out: Box[] = [];
	// Fuselagem (voa ao longo do eixo X) e nariz.
	out.push(box(0, 0, 0, 3.4, 0.5, 0.55, WOOD.metal));
	out.push(box(1.75, 0, 0, 0.5, 0.46, 0.5, '#5b6270'));
	out.push(box(2.05, 0, 0, 0.26, 0.36, 0.36, WOOD.metalLight));
	// Cabine.
	out.push(box(0.55, 0.33, 0, 0.8, 0.26, 0.4, WOOD.teal));
	// Asa principal e cauda.
	out.push(box(-0.3, -0.02, 0, 1.1, 0.1, 2.6, '#6b7280'));
	out.push(box(-1.6, 0.08, 0, 0.55, 0.12, 1.2, '#6b7280'));
	out.push(box(-1.55, 0.6, 0, 0.6, 0.95, 0.12, '#5b6270'));
	// Hélice no nariz (cruz, sem rotação).
	out.push(box(2.28, 0, 0, 0.06, 0.7, 0.08, '#20251f'));
	out.push(box(2.28, 0, 0, 0.06, 0.08, 0.7, '#20251f'));
	out.push(box(2.32, 0, 0, 0.12, 0.14, 0.14, '#3a4034'));
	return out;
};

const bomb = (): Box[] => [
	box(0, 0, 0, 0.34, 0.62, 0.34, '#1b1f26'),
	box(0, -0.4, 0, 0.26, 0.16, 0.26, WOOD.red),
	box(0, 0.34, 0, 0.5, 0.1, 0.5, '#3a4034'),
];

const flower = (color: string): Box[] => [
	box(0, 0.12, 0, 0.06, 0.24, 0.06, '#4b994f'),
	box(0, 0.27, 0, 0.18, 0.12, 0.18, color),
	box(0, 0.31, 0, 0.08, 0.05, 0.08, '#ffd66b', {noOutline: true}),
];

const taxVan = (): Box[] => {
	const out: Box[] = [
		box(0, 0.7, 0, 2.6, 1.0, 1.3, '#7ed957'),
		box(0, 1.25, 0, 2.2, 0.5, 1.15, '#b8f29a'),
		box(0, 0.85, 0.66, 2.4, 0.7, 0.04, '#eaffea'),
		// Olhos.
		box(-0.5, 1.05, 0.69, 0.22, 0.22, 0.02, '#15100c'),
		box(0.5, 1.05, 0.69, 0.22, 0.22, 0.02, '#15100c'),
		// Rodas.
		box(-0.9, 0.2, -0.55, 0.4, 0.4, 0.4, '#20251f'),
		box(0.9, 0.2, -0.55, 0.4, 0.4, 0.4, '#20251f'),
		box(-0.9, 0.2, 0.55, 0.4, 0.4, 0.4, '#20251f'),
		box(0.9, 0.2, 0.55, 0.4, 0.4, 0.4, '#20251f'),
		// Símbolo ₿ no teto.
		box(0, 1.55, 0, 0.6, 0.14, 0.5, '#f7931a', {shade: 1.1}),
	];
	// Sorriso (boca em arco, cantos para cima).
	for (let i = -2; i <= 2; i++) {
		out.push(box(i * 0.24, 0.66 + Math.abs(i) * 0.07, 0.69, 0.2, 0.08, 0.02, '#15100c'));
	}
	return out;
};

const computer = (): Box[] => [
	// Mesa.
	box(0, 0.72, 0, 3.4, 0.14, 1.7, WOOD.dark),
	box(0, 0.8, 0, 3.3, 0.04, 1.6, WOOD.light),
	box(-1.55, 0.36, -0.7, 0.12, 0.72, 0.12, WOOD.mid),
	box(1.55, 0.36, -0.7, 0.12, 0.72, 0.12, WOOD.mid),
	box(-1.55, 0.36, 0.7, 0.12, 0.72, 0.12, WOOD.mid),
	box(1.55, 0.36, 0.7, 0.12, 0.72, 0.12, WOOD.mid),
	// Monitor.
	box(0, 0.92, 0, 0.16, 0.3, 0.16, '#20251f'),
	box(0, 2.0, 0, 3.0, 1.9, 0.2, '#15181e'),
	box(0, 2.0, 0.11, 2.7, 1.6, 0.04, '#0d1117'),
];

// ---------------------------------------------------------------------------
// CENA 1 — Close na facilidade: lojista recusa a taxa
// ---------------------------------------------------------------------------
export const buildFacilidade: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	streetGround(boxes);
	add(boxes, shopFacade(), 0, 0, 0, 1);

	// Papel de taxa rejeitado voando para fora.
	for (let i = 0; i < 4; i++) {
		const p = (t * 0.8 + i / 4) % 1;
		boxes.push(
			box(
				-2 + p * 3,
				2.2 - p * 1.4 + 0.1 * Math.sin(frame * 0.2 + i),
				-2.8 + p * 1.2,
				0.4,
				0.05,
				0.28,
				WOOD.paper,
				{shade: 0.95, faces: ['top', 'front', 'left', 'right'], noOutline: true},
			),
		);
	}

	return {
		sky: STREET_SKY,
		camera: {
			angle: -0.12 + 0.12 * s,
			elevation: 0.12,
			distance: 7.6 - 0.4 * s,
			target: [0, 2.3, -1.4],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0, 4.0, -3.2, 'RECUSA A TAXA', {
				size: 0.5,
				bg: 'rgba(40, 24, 6, 0.95)',
				border: WOOD.orange,
				color: '#ffd66b',
				rotation: -0.02,
			}),
			tag(1.85, 1.7, -3.3, 'PORTA ABERTA', {
				size: 0.28,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			coin(2.6 + 0.1 * wave(t, 0.8), 3.3, -2.5, 0.4, t * Math.PI * 4),
		],
		particles: [
			{kind: 'paper', count: 14, seed: 6, speed: 0.16, alpha: 0.5},
			{kind: 'dust', count: 24, color: '#ffd66b', seed: 9, speed: 0.1, alpha: 0.4},
		],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 2 — Tanque repelido por um jato de água
// ---------------------------------------------------------------------------
export const buildTanqueRepelido: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	streetGround(boxes);
	add(boxes, shopFacade(), 0, 0, 0, 1);

	// Canhão de água no telhado.
	boxes.push(
		box(0, 3.98, -3.5, 0.8, 0.55, 0.55, '#3a6ea5'),
		box(0.42, 3.98, -3.3, 0.6, 0.24, 0.24, '#9fc2e0'),
	);

	// Tanque aproxima e depois recua com o jato.
	const approach = smooth(clamp01(t / 0.45));
	const recoil = smooth(clamp01((t - 0.55) / 0.45));
	const tankX = lerp(4.6, 1.3, approach) + recoil * 3.6;
	const tankZ = 0.6;
	add(boxes, tank(t), tankX, 0, tankZ, 1);

	const nozzle: Vec3 = [0.6, 3.85, -3.2];
	const target: Vec3 = [tankX, 1.5, tankZ];

	return {
		sky: STREET_SKY,
		camera: {
			angle: -0.25 + 0.5 * s,
			elevation: 0.1,
			distance: 12.6 - 1.0 * s,
			target: [1.5, 1.9, -0.3],
			fov: 52,
		},
		boxes,
		billboards: [
			line(nozzle, target, '#4ee0cf', 4, 0.8, true),
			line(nozzle, target, '#d7fff9', 1.6, 0.9, true),
			tag(tankX, 2.7, tankZ, 'TANQUE', {
				size: 0.44,
				bg: 'rgba(60, 16, 12, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			tag(2.0, 3.2, 0.2, 'ÁGUA', {
				size: 0.3,
				bg: 'rgba(18, 42, 48, 0.92)',
				border: WOOD.teal,
				color: '#e7fffb',
			}),
		],
		particles: [
			{kind: 'rain', count: 40, color: '#4ee0cf', seed: 21, speed: 0.5, alpha: 0.55},
			{kind: 'dust', count: 30, color: '#c9b8a0', seed: 15, speed: 0.22, alpha: 0.45},
		],
		vignette: 0.6,
	};
};

// ---------------------------------------------------------------------------
// CENA 3 — O avião bombardeia a facilidade
// ---------------------------------------------------------------------------
export const buildAviaoBombardeia: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	streetGround(boxes);

	// Fachada intacta até o impacto; depois os blocos se espalham.
	const impact = 0.62;
	const explode = smooth(clamp01((t - impact) / 0.35));
	const facade = shopFacade();
	facade.forEach((b, i) => {
		if (explode <= 0.001) {
			boxes.push({...b});
			return;
		}
		const ux = b.x >= 0 ? 1 : -1;
		const uy = 0.6 + Math.min(0.5, Math.abs(b.y - 1.9) / 3.8);
		const uz = 1;
		const rnd = 0.5 + (((i * 53 + 11) % 40) / 40) * 0.8;
		const push = explode * rnd * 2.0;
		boxes.push({
			...b,
			x: b.x + ux * push,
			y: b.y + uy * push + explode * 1.3 - explode * explode * 2.0,
			z: b.z + uz * push * 0.55,
		});
	});

	// Avião cruza o céu.
	const fly = smooth(clamp01(t / 0.9));
	const px = lerp(-9, 9, fly);
	const py = 3.6 + 0.1 * Math.sin(frame * 0.12);
	add(boxes, plane(), px, py, 0.2, 1);

	// Bomba cai do avião até o impacto.
	const dropStart = 0.4;
	const fallT = clamp01((t - dropStart) / (impact - dropStart));
	const dropX = lerp(-9, 9, smooth(clamp01(dropStart / 0.9)));
	const bombX = t < dropStart ? px : lerp(dropX, 0, fallT);
	const bombY = t < dropStart ? py - 0.55 : lerp(py - 0.55, 1.35, fallT);
	if (t < impact) {
		add(boxes, bomb(), bombX, bombY, 0.2, 1);
	}

	// Fumaça subindo após o impacto.
	for (let i = 0; i < 6; i++) {
		const p = clamp01((t - impact - i * 0.03) / 0.5);
		if (p <= 0 || p >= 1) continue;
		boxes.push(
			box(-0.6 + i * 0.25, 1.4 + p * 2.4, -3.2, 0.6 + p * 0.5, 0.6, 0.6, '#5b5b5b', {
				alpha: 0.4 * (1 - p),
				noOutline: true,
			}),
		);
	}

	const flash = t > impact && t < impact + 0.22 ? 0.85 * (1 - (t - impact) / 0.22) : 0;

	return {
		sky: {...BOMB_SKY, flash},
		camera: {
			angle: -0.35 + 0.7 * s,
			elevation: 0.12,
			distance: 13.2 - 1.0 * s,
			target: [0, 1.9, -0.5],
			fov: 52,
			roll: 0.025 * explode * wave(t, 4.5),
			shake: 0.06 + 0.3 * explode,
		},
		boxes,
		billboards: [
			tag(0, 2.6, -3.2, 'O ESTADO BOMBARDEIA', {
				size: 0.4,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.2) * 0.03,
			}),
			coin(-2.3, 3.0, 0.3, 0.36, t * Math.PI * 5, 'red'),
		],
		particles: [
			{kind: 'ember', count: explode > 0 ? 60 : 0, seed: 17, speed: 0.4, alpha: 0.8},
			{kind: 'paper', count: explode > 0 ? 24 : 0, seed: 23, speed: 0.45, alpha: 0.6},
			{kind: 'dust', count: 30, color: '#c9b8a0', seed: 31, speed: 0.2, alpha: 0.4},
		],
		vignette: 0.66,
	};
};

// ---------------------------------------------------------------------------
// CENA 4 — Pague o imposto e aceite bitcoin (flores + veículo feliz)
// ---------------------------------------------------------------------------
export const buildImpostosBitcoin: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	streetGround(boxes);
	add(boxes, shopFacade(), 0, 0, 0, 1);

	// Flores na frente da loja.
	const flowerColors = ['#ff6b5a', '#ffb340', '#7ed957', '#4ee0cf', '#ff8ac2'];
	for (let i = 0; i < 10; i++) {
		const fx = -3.2 + i * 0.7;
		const fz = 0.7 + (i % 3) * 0.45;
		add(boxes, flower(flowerColors[i % flowerColors.length]), fx, 0, fz, 1);
	}

	// Veículo do coletor, feliz e sem motorista, chegando.
	const vanT = smooth(clamp01(t / 0.5));
	const vanX = lerp(7.5, 1.9, vanT);
	const vanBob = Math.abs(Math.sin(frame * 0.12)) * 0.05;
	add(boxes, taxVan(), vanX, vanBob, 0.6, 1);

	return {
		sky: PEACE_SKY,
		camera: {
			angle: 0.08 - 0.1 * s,
			elevation: 0.14,
			distance: 12.4 - 1.0 * s,
			target: [0.4, 1.9, -0.3],
			fov: 52,
		},
		boxes,
		billboards: [
			tag(0, 3.9, -3.2, 'PAGUE O IMPOSTO', {
				size: 0.4,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(1.85, 3.2, -3.3, 'ACEITE BITCOIN', {
				size: 0.34,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.orange,
				color: '#ffd66b',
				rotation: 0.02,
			}),
			text(vanX + 0.1, 1.85, 0.72, '✓', 0.5, '#7ed957'),
			coin(vanX - 1.4, 2.6, 0.6, 0.5, t * Math.PI * 5),
		],
		particles: [
			{kind: 'confetti', count: 26, seed: 12, speed: 0.2, alpha: 0.55},
			{kind: 'dust', count: 34, color: '#ffd66b', seed: 21, speed: 0.12, alpha: 0.5},
			{kind: 'leaf', count: 16, seed: 8, speed: 0.1, alpha: 0.5},
		],
		vignette: 0.44,
	};
};

// ---------------------------------------------------------------------------
// CENA 5 — Código aberto ajuda (close no computador)
// ---------------------------------------------------------------------------
export const buildCodigoAberto: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodFloor(boxes);

	add(boxes, computer(), 0, 0, 0, 1);

	// Conteúdo da tela: terminal + código + ₿.
	boxes.push(box(0, 2.72, 0.14, 2.5, 0.24, 0.02, '#123a3e'));
	for (let i = 0; i < 7; i++) {
		boxes.push(
			box(
				-0.95 + (i % 2) * 0.5,
				2.28 - i * 0.26,
				0.145,
				0.7 + ((i * 7) % 4) * 0.28,
				0.06,
				0.01,
				i % 3 === 0 ? '#4ee0cf' : '#7ed957',
				{noOutline: true},
			),
		);
	}
	boxes.push(...bitcoinGlyph(0.85, 1.55, 0.15, 0.5, WOOD.orange, 0.02));

	return {
		sky: TECH_SKY,
		camera: {
			angle: 0.0,
			elevation: 0.1,
			distance: lerp(9.0, 5.4, s),
			target: [0, 1.9, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			text(-0.8, 1.55, 0.16, '✓', 0.5, '#7ed957'),
			tag(0, 3.35, 0.1, 'CÓDIGO ABERTO', {
				size: 0.34,
				bg: 'rgba(18, 42, 48, 0.92)',
				border: WOOD.teal,
				color: '#e7fffb',
			}),
			coin(-2.2 + 0.1 * wave(t, 0.8), 3.0, 0.2, 0.36, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 30, color: '#4ee0cf', seed: 27, speed: 0.1, alpha: 0.4},
		],
		vignette: 0.5,
	};
};

export const taxaOuBombaBuilders: Record<string, Builder> = {
	facilidade: buildFacilidade,
	tanqueRepelido: buildTanqueRepelido,
	aviaoBombardeia: buildAviaoBombardeia,
	impostosBitcoin: buildImpostosBitcoin,
	codigoAberto: buildCodigoAberto,
};
