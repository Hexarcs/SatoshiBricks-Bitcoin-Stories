import type {Billboard, Box, SceneSpec} from '../../engine/types';
import {box, place, tiles} from '../../engine/kit';
import {
	WOOD,
	accountant,
	agent,
	barricade,
	coffeeCup,
	doorFrame,
	ledgerDesk,
	merchant,
	openChest,
	plant,
	revenueBlock,
	shopFacade,
	storeCounter,
	tank,
	woodRoom,
} from './props';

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

const text = (
	x: number,
	y: number,
	z: number,
	value: string,
	size: number,
	color: string,
	alpha = 1,
): Billboard => ({kind: 'text', x, y, z, text: value, size, color, alpha});

const SHOP_SKY = {
	top: '#0b0704',
	mid: '#1d1009',
	bottom: '#3b2314',
	stars: 24,
	clouds: 'none' as const,
	sun: {x: 0.5, y: 0.18, radius: 0.34, color: '#f7931a', glow: '#6b3f22'},
};

const STREET_SKY = {
	top: '#070708',
	mid: '#1a1717',
	bottom: '#3b2a22',
	stars: 18,
	clouds: 'none' as const,
	sun: {x: 0.72, y: 0.16, radius: 0.28, color: '#f7931a', glow: '#6b3f22'},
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
	boxes.push(
		box(0, 0.08, -2.6, 10, 0.16, 0.7, '#6b625c', {
			faces: ['top'],
			noOutline: true,
		}),
	);
};

const wallClock = (): Box[] => [
	box(2.65, 2.9, -3.44, 0.72, 0.72, 0.1, WOOD.gold),
	box(2.65, 2.9, -3.37, 0.58, 0.58, 0.02, '#15100c'),
	box(2.65, 2.98, -3.35, 0.04, 0.2, 0.01, '#ffe9c4', {noOutline: true}),
	box(2.56, 2.9, -3.35, 0.18, 0.04, 0.01, '#ffe9c4', {noOutline: true}),
];

// ---------------------------------------------------------------------------
// CENA 1 — Elisão ≠ sonegação
// ---------------------------------------------------------------------------
export const buildElisaoConfusao: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Lado organizado: livro-caixa e blocos alinhados.
	add(boxes, ledgerDesk(), -1.6, 0, 0.4, 0.85);
	for (let i = 0; i < 6; i++) {
		boxes.push(
			box(
				-2.2 + (i % 3) * 0.36,
				0.9 + Math.floor(i / 3) * 0.08,
				0.55,
				0.3,
				0.1,
				0.24,
				i % 2 === 0 ? WOOD.green : WOOD.gold,
			),
		);
	}

	// Lado escondido: cortina escura com blocos aparecendo nas frestas.
	boxes.push(
		box(1.5, 0.6, 0.4, 1.4, 1.2, 0.9, WOOD.deep),
		box(1.5, 1.22, 0.4, 1.5, 0.12, 1.0, WOOD.redDark),
		box(1.5, 0.9, 0.4, 1.2, 0.06, 0.8, '#15100c', {faces: ['top'], noOutline: true}),
	);
	for (let i = 0; i < 5; i++) {
		boxes.push(
			box(1.05 + i * 0.28, 1.1, 0.94, 0.22, 1.5, 0.04, i % 2 === 0 ? WOOD.redDark : '#6d1a16'),
		);
	}
	for (let i = 0; i < 4; i++) {
		add(
			boxes,
			revenueBlock(i % 2 === 0 ? WOOD.paper : WOOD.green, 0.62),
			1.12 + i * 0.24,
			0.68 + (i % 2) * 0.08,
			0.9,
			1,
		);
	}

	add(boxes, merchant({armL: 0.55, armR: 0.55}), 0, 0, 1.0, 0.95);

	return {
		sky: SHOP_SKY,
		camera: {
			angle: -0.25 + 0.45 * s,
			elevation: 0.2,
			distance: 11.8 - 0.8 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.6, 2.48, 0.4, 'ORGANIZADO', {
				size: 0.34,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(1.5, 2.48, 0.4, 'ESCONDIDO', {
				size: 0.34,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			text(0.1, 2.95, 1.0, '≠', 0.8, '#ffe9dd'),
			coin(-2.65 + 0.1 * wave(t, 0.8), 3.05, 0.4, 0.4, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 38, color: '#ffd66b', seed: 8, speed: 0.14, alpha: 0.55},
		],
		vignette: 0.52,
	};
};

// ---------------------------------------------------------------------------
// CENA 2 — Elisão legal / contador alinhado
// ---------------------------------------------------------------------------
export const buildElisaoContador: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, ledgerDesk(), 0.4, 0, 0.4, 1);
	add(boxes, accountant(), 0.6, 0, -0.55, 0.92);
	add(boxes, merchant({armR: 0.36, armL: 0.08}), -1.6, 0, 0.9, 0.92);

	// Blocos alinhados na mesa.
	for (let i = 0; i < 6; i++) {
		boxes.push(
			box(
				-0.1 + (i % 3) * 0.3,
				1.06 + Math.floor(i / 3) * 0.07,
				0.7,
				0.26,
				0.08,
				0.22,
				i % 2 === 0 ? WOOD.green : WOOD.gold,
			),
		);
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.4 - 0.5 * s,
			elevation: 0.24,
			distance: 11.2 - 1.0 * s,
			target: [0, 2.1, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.5, 2.4, 0.9, 'ELISÃO LEGAL', {
				size: 0.4,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(0.4, 2.38, 0.4, 'IMPOSTO CERTO', {
				size: 0.36,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(0.6, 2.8, -0.4, 'CONTADOR', {
				size: 0.3,
				bg: 'rgba(18, 42, 48, 0.92)',
				border: WOOD.teal,
				color: '#e7fffb',
			}),
			coin(1.0, 2.15, 0.6, 0.55, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 44, color: '#ffd66b', seed: 12, speed: 0.14, alpha: 0.6},
		],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 3 — Sonegação: escondendo blocos no baú
// ---------------------------------------------------------------------------
export const buildSonegacaoBau: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	boxes.push(
		box(1.0, 0.35, 0.5, 1.95, 0.7, 1.35, WOOD.dark),
		box(1.0, 0.72, 0.5, 2.0, 0.12, 1.4, WOOD.light),
	);
	add(boxes, openChest(), 1.0, 0.72, 0.5, 1);
	add(boxes, merchant({armL: 0.9, armR: 0.9}), -1.0, 0, 0.9, 0.95);

	// Blocos entrando no baú às pressas.
	for (let i = 0; i < 9; i++) {
		const p = (t * 1.3 + i / 9) % 1;
		if (p > 0.9) continue;
		const x = lerp(-2.0, 1.0, p);
		const y = lerp(1.0, 1.35, p) + Math.sin(p * Math.PI) * 0.35;
		const z = lerp(0.6, 0.5, p);
		add(boxes, revenueBlock(i % 3 === 0 ? WOOD.paper : WOOD.green, 0.7), x, y, z, 1);
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.35 - 0.15 * s,
			elevation: 0.22,
			distance: 11.2 - 1.0 * s,
			target: [0, 2.15, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(1.0, 2.55, 0.5, 'SONEGAÇÃO', {
				size: 0.42,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.4) * 0.03,
			}),
			tag(-1.0, 2.45, 0.9, 'PASSIVO', {
				size: 0.32,
				bg: 'rgba(90, 18, 14, 0.92)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			tag(1.0, 2.05, 1.0, 'BLOQUEIO', {
				size: 0.28,
				bg: 'rgba(40, 8, 8, 0.94)',
				border: WOOD.red,
				color: '#ff9b8a',
			}),
			coin(-2.4, 3.0, 0.4, 0.38, t * Math.PI * 5, 'red'),
		],
		particles: [
			{kind: 'paper', count: 22, seed: 19, speed: 0.32, alpha: 0.55},
			{kind: 'ember', count: 10, seed: 5, speed: 0.18, alpha: 0.4},
		],
		vignette: 0.62,
	};
};

// ---------------------------------------------------------------------------
// CENA 4 — Agente dormindo (Zzz)
// ---------------------------------------------------------------------------
export const buildAgenteZzz: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, storeCounter(), 0.4, 0, 0.5, 0.9);
	add(boxes, merchant({armR: 0.32, armL: 0.08}), -0.3, 0, -0.25, 0.95);
	add(boxes, coffeeCup(), 0.25, 0.87, 0.95, 0.85);
	add(boxes, doorFrame(), -3.0, 0, -0.8, 0.9);
	add(boxes, wallClock(), 0, 0, 0, 1);

	const walk = smooth(clamp01(t / 0.32));
	const agentX = lerp(-2.7, 1.35, walk);
	const walking = t < 0.32;
	const bob = walking ? Math.abs(Math.sin(frame * 0.28)) * 0.06 : 0;
	add(
		boxes,
		agent({
			clipboard: true,
			eyesClosed: !walking,
			armL: walking ? 0.35 : 0.08,
			armR: walking ? 0.45 : 0.08,
		}),
		agentX,
		bob,
		1.3,
		0.9,
	);

	const billboards: Billboard[] = [
		tag(0.2, 2.92, 0.5, 'LOJA ABERTA', {
			size: 0.34,
			bg: 'rgba(22, 60, 30, 0.94)',
			border: WOOD.green,
			color: '#eaffea',
		}),
		tag(-3.0, 2.85, -0.8, 'LOJA', {
			size: 0.24,
			bg: 'rgba(20, 12, 8, 0.92)',
			border: WOOD.gold,
			color: '#ffd66b',
		}),
	];
	if (t > 0.35) {
		for (let i = 0; i < 3; i++) {
			const p = ((t - 0.35) * 1.8 + i / 3) % 1;
			billboards.push(
				text(
					agentX + 0.35 + p * 0.45,
					2.75 + p * 1.15,
					1.3,
					'Z',
					0.3 + p * 0.24,
					'#ffe9dd',
					1 - p,
				),
			);
		}
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: -0.15 + 0.3 * s,
			elevation: 0.2,
			distance: 11.5 - 1.0 * s,
			target: [0, 2.15, 0],
			fov: 50,
		},
		boxes,
		billboards,
		particles: [
			{kind: 'dust', count: 36, color: '#ffd66b', seed: 27, speed: 0.12, alpha: 0.5},
		],
		vignette: 0.52,
	};
};

// ---------------------------------------------------------------------------
// CENA 5 — Reforços e tanque em blocos
// ---------------------------------------------------------------------------
export const buildReforcoTanque: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	streetGround(boxes);
	add(boxes, shopFacade(), 0, 0, 0, 1);

	const tankX = 2.2 - 0.8 * s;
	add(boxes, tank(t), tankX, 0, 0.4, 1);

	// Reforços em fila, à esquerda do canhão.
	for (let i = 0; i < 3; i++) {
		const x = -3.0 + i * 0.8;
		const z = -1.2 + 0.25 * s;
		const bob = Math.abs(Math.sin(frame * 0.22 + i)) * 0.04;
		add(
			boxes,
			agent({clipboard: true, armL: 0.2 + 0.05 * wave(t, 1.2, i), armR: 0.2}),
			x,
			bob,
			z,
			0.78,
		);
	}

	// Lojista pequeno diante da loja, para marcar a desproporção.
	add(boxes, merchant({armL: 0.1, armR: 0.1}), -2.6, 0, 0.9, 0.68);
	add(boxes, barricade(), -1.4, 0, 1.7, 1);

	// Fumaça do escapamento.
	for (let i = 0; i < 6; i++) {
		const p = (t * 1.4 + i / 6) % 1;
		boxes.push(
			box(
				tankX + 1.5,
				1.0 + p * 1.1,
				0.4,
				0.35 + p * 0.3,
				0.3,
				0.35,
				'#6b6b6b',
				{alpha: 0.4 * (1 - p), noOutline: true},
			),
		);
	}

	return {
		sky: STREET_SKY,
		camera: {
			angle: -0.35 + 0.6 * s,
			elevation: 0.08,
			distance: 13.5 - 1.5 * s,
			target: [0, 1.7, 0],
			fov: 52,
			roll: 0.01 * wave(t, 3.2),
			shake: 0.08,
		},
		boxes,
		billboards: [
			tag(-1.5, 2.65, -1.1, 'REFORÇOS', {
				size: 0.4,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			tag(0.4, 3.0, 0.3, 'CERCO', {
				size: 0.42,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.2) * 0.03,
			}),
			tag(2.0, 2.55, 0.5, 'MÁQUINA PESADA', {
				size: 0.36,
				bg: 'rgba(60, 16, 12, 0.94)',
				border: WOOD.orange,
				color: '#ffd66b',
			}),
		],
		particles: [
			{kind: 'dust', count: 46, color: '#c9b8a0', seed: 33, speed: 0.28, alpha: 0.55},
			{kind: 'ember', count: 18, seed: 11, speed: 0.25, alpha: 0.5},
		],
		vignette: 0.7,
	};
};

// ---------------------------------------------------------------------------
// CENA 6 — Cabeça fria / caixa livre
// ---------------------------------------------------------------------------
export const buildCabecaFria: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, storeCounter(), 0, 0, 0.5, 1);
	add(boxes, merchant({armL: 0.1, armR: 0.1}), 0, 0, -0.25, 0.95);
	add(boxes, coffeeCup(), 0.5, 1.03, 0.8, 0.9);
	add(boxes, plant(), -1.3, 0, 0.8, 1);
	boxes.push(box(-0.4, 1.04, 0.7, 0.6, 0.04, 0.4, WOOD.paper));

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.25 - 0.12 * s,
			elevation: 0.18,
			distance: 11.5 - 1.8 * s,
			target: [0, 2.05, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.3, 2.3, 0.7, 'REGISTRO CLARO', {
				size: 0.36,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(1.3, 2.3, 0.7, 'CONTADOR ALINHADO', {
				size: 0.34,
				bg: 'rgba(18, 42, 48, 0.92)',
				border: WOOD.teal,
				color: '#e7fffb',
			}),
			tag(0, 2.8, 0.8, 'SEM INTERMEDIÁRIO', {
				size: 0.36,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.gold,
				color: '#ffd66b',
			}),
			coin(1.4, 2.0, 0.9, 0.5, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 44, color: '#ffd66b', seed: 41, speed: 0.16, alpha: 0.6},
			{kind: 'confetti', count: 16, seed: 14, speed: 0.2, alpha: 0.45},
		],
		vignette: 0.48,
	};
};

export const elisaoVsSonegacaoBuilders: Record<string, Builder> = {
	elisaoConfusao: buildElisaoConfusao,
	elisaoContador: buildElisaoContador,
	sonegacaoBau: buildSonegacaoBau,
	agenteZzz: buildAgenteZzz,
	reforcoTanque: buildReforcoTanque,
	cabecaFria: buildCabecaFria,
};
