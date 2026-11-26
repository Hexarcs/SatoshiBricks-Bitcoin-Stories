import type {Billboard, Box, SceneSpec, Sky, Vec3} from '../../engine/types';
import {box, coinMonument, pedestal, place, worker} from '../../engine/kit';
import {WOOD, merchant, storeCounter, woodRoom} from './props';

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
	cracked = false,
): Billboard => ({kind: 'coin', x, y, z, size, spin, tone, alpha, cracked});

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

const SKY: Sky = {
	top: '#0b0704',
	mid: '#1d1009',
	bottom: '#3b2314',
	stars: 22,
	clouds: 'none',
	sun: {x: 0.5, y: 0.18, radius: 0.34, color: '#f7931a', glow: '#6b3f22'},
};

const RED_SKY: Sky = {
	top: '#0b0704',
	mid: '#1d1009',
	bottom: '#4a2414',
	stars: 12,
	clouds: 'storm',
	sun: {x: 0.5, y: 0.22, radius: 0.3, color: '#d63b32', glow: '#6b3f22'},
};

const GREEN_SKY: Sky = {
	top: '#07200f',
	mid: '#143c22',
	bottom: '#4a6b2f',
	stars: 24,
	clouds: 'soft',
	sun: {x: 0.5, y: 0.18, radius: 0.34, color: '#ffd66b', glow: '#7ed957'},
};

// ---------------------------------------------------------------------------
// CENA 1 — Estoque acumulado vs. fluxo chegando
// ---------------------------------------------------------------------------
export const buildEstoqueFluxo: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Plataforma do estoque (esquerda) + pilha alta de blocos acumulados.
	boxes.push(
		box(-1.9, 0.35, 0.1, 2.9, 0.7, 2.3, WOOD.dark),
		box(-1.9, 0.72, 0.1, 3.05, 0.14, 2.45, WOOD.light),
	);
	for (let layer = 0; layer < 5; layer++) {
		const y = 0.82 + layer * 0.34;
		const count = layer % 2 === 0 ? 4 : 3;
		for (let i = 0; i < count; i++) {
			boxes.push(
				box(
					-1.9 + (i - (count - 1) / 2) * 0.62,
					y,
					0.1 + (layer % 2) * 0.06,
					0.58,
					0.3,
					0.86,
					layer % 2 === 0 ? WOOD.orange : WOOD.gold,
					{shade: 1.0 + (layer % 3) * 0.04},
				),
			);
		}
	}

	// Fluxo (direita): blocos chegando em sequência, deslizando para o centro.
	for (let i = 0; i < 8; i++) {
		const p = (t * 1.25 + i / 8) % 1;
		const x = lerp(3.4, 0.2, p);
		const y = 0.9 + Math.sin(p * Math.PI) * 0.9;
		const z = 0.1 + (i % 3) * 0.14;
		boxes.push(
			box(x, y, z, 0.5, 0.24, 0.5, i % 2 === 0 ? WOOD.orangeLight : WOOD.goldLight, {
				shade: 1.05,
			}),
		);
	}

	// Pequena pilha que o fluxo vai formando à direita.
	for (let i = 0; i < 3; i++) {
		boxes.push(
			box(0.9 + (i % 2) * 0.2, 0.8 + Math.floor(i / 2) * 0.22, 0.1, 0.56, 0.2, 0.56, WOOD.gold),
		);
	}

	return {
		sky: SKY,
		camera: {
			angle: -0.35 + 0.35 * s,
			elevation: 0.2,
			distance: 11.8 - 0.9 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.9, 3.35, 0.1, 'ESTOQUE', {
				size: 0.5,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.gold,
				color: '#ffd66b',
			}),
			tag(-1.9, 2.72, 0.1, 'ACUMULADO', {
				size: 0.26,
				bg: 'rgba(20, 12, 8, 0.92)',
				border: WOOD.gold,
				color: '#ffd66b',
			}),
			tag(2.1, 2.5, 0.1, 'FLUXO', {
				size: 0.5,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.orange,
				color: '#ffd66b',
			}),
			tag(2.1, 1.95, 0.1, 'CHEGANDO', {
				size: 0.24,
				bg: 'rgba(20, 12, 8, 0.92)',
				border: WOOD.orange,
				color: '#ffe9c4',
			}),
			coin(-3.0 + 0.1 * wave(t, 0.8), 3.4, 0.3, 0.4, t * Math.PI * 4),
		],
		particles: [{kind: 'dust', count: 40, color: '#ffd66b', seed: 4, speed: 0.14, alpha: 0.5}],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 2 — Fluxo grande atingindo a pilha: valor dilui
// ---------------------------------------------------------------------------
export const buildDiluicao: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Estoque original (pilha pequena de ouro) no centro.
	for (let i = 0; i < 4; i++) {
		boxes.push(
			box(
				(i % 2) * 0.2 - 0.1,
				0.8 + Math.floor(i / 2) * 0.24,
				0.1,
				0.7,
				0.22,
				0.7,
				WOOD.gold,
				{shade: 1.08},
			),
		);
	}

	// Calha / funil de onde desce o fluxo novo.
	boxes.push(
		box(0.3, 4.35, 0.1, 3.4, 0.4, 1.1, WOOD.metal),
		box(0.3, 4.05, 0.1, 2.6, 0.24, 0.9, WOOD.deep),
	);

	// Blocos novos (cinza/papel) descendo sobre o estoque, enterrando o valor.
	for (let i = 0; i < 16; i++) {
		const delay = i * 0.045;
		const p = smooth(clamp01((t - delay) / 0.55));
		const x = -1.2 + (i % 5) * 0.6;
		const z = 0.1 + ((i * 7) % 3) * 0.22 - 0.22;
		const targetY = 0.9 + Math.floor(i / 5) * 0.24;
		const y = lerp(4.6, targetY, p);
		boxes.push(
			box(x, y, z, 0.54, 0.22, 0.54, i % 3 === 0 ? WOOD.stone : WOOD.paperShade, {
				shade: 0.9 + (i % 3) * 0.05,
			}),
		);
	}

	return {
		sky: RED_SKY,
		camera: {
			angle: -0.25 + 0.5 * s,
			elevation: 0.2,
			distance: 11.6 - 0.8 * s,
			target: [0, 2.4, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0.3, 4.7, 0.1, 'FLUXO NOVO', {
				size: 0.42,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			tag(0, 3.3, 0.3, 'VALOR DILUI', {
				size: 0.54,
				bg: 'rgba(90, 18, 14, 0.95)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.2) * 0.03,
			}),
			tag(0, 1.75, 0.1, 'ESTOQUE', {
				size: 0.26,
				bg: 'rgba(40, 24, 6, 0.92)',
				border: WOOD.gold,
				color: '#ffd66b',
			}),
			coin(0.2 + 0.1 * wave(t, 0.9), 2.4, 0.2, 0.4, t * Math.PI * 5, 'dark'),
		],
		particles: [
			{kind: 'paper', count: 22, seed: 9, speed: 0.3, alpha: 0.55},
			{kind: 'ember', count: 10, seed: 7, speed: 0.16, alpha: 0.35},
		],
		vignette: 0.62,
	};
};

// ---------------------------------------------------------------------------
// CENA 3 — Preferência temporal: hoje (imediato) vs. amanhã (planejado)
// ---------------------------------------------------------------------------
export const buildPreferenciaTemporal: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Esquerda: apressado, braços estendidos para um bloco imediato.
	add(boxes, worker({shirt: WOOD.red, cap: false, armL: 0.72, armR: 0.72}), -1.9, 0, 0.55, 0.92);
	boxes.push(box(-1.05, 1.5, 0.7, 0.5, 0.4, 0.4, WOOD.orange, {shade: 1.08}));

	// Direita: calmo, construindo uma torre planejada.
	add(
		boxes,
		worker({shirt: '#2b5f8a', cap: true, armL: 0.12, armR: 0.3, carry: 'box'}),
		1.9,
		0,
		0.55,
		0.92,
	);
	for (let i = 0; i < 5; i++) {
		boxes.push(
			box(1.3, 0.8 + i * 0.26, 0.55, 0.72, 0.24, 0.72, i % 2 === 0 ? WOOD.green : WOOD.greenLight, {
				shade: 1.05,
			}),
		);
	}

	// Divisor central.
	boxes.push(box(0, 1.4, 0.1, 0.08, 2.8, 0.08, WOOD.gold));

	return {
		sky: SKY,
		camera: {
			angle: 0.1 - 0.15 * s,
			elevation: 0.22,
			distance: 12.0 - 0.7 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.9, 2.7, 0.6, 'HOJE', {
				size: 0.5,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: -0.03,
			}),
			tag(-1.05, 2.05, 0.7, 'IMEDIATO', {
				size: 0.24,
				bg: 'rgba(40, 8, 8, 0.92)',
				border: WOOD.red,
				color: '#ff9b8a',
			}),
			tag(1.9, 2.7, 0.6, 'AMANHÃ', {
				size: 0.5,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: 0.03,
			}),
			tag(1.3, 2.25, 0.55, 'CONSTRUIR', {
				size: 0.24,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.greenLight,
				color: '#eaffea',
			}),
			text(0, 2.7, 0.6, '?', 0.7, '#ffe9dd'),
		],
		particles: [{kind: 'dust', count: 36, color: '#ffd66b', seed: 21, speed: 0.12, alpha: 0.5}],
		vignette: 0.48,
	};
};

// ---------------------------------------------------------------------------
// CENA 4 — Personagem apressado diante de um bloco que encolhe
// ---------------------------------------------------------------------------
export const buildBlocoEncolhe: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Apressado à esquerda.
	add(boxes, worker({shirt: WOOD.red, cap: false, armL: 0.78, armR: 0.4}), -1.8, 0, 0.55, 0.94);

	// Pedestal com o bloco que encolhe ao longo do tempo.
	boxes.push(
		box(0.9, 0.35, 0.45, 1.3, 0.7, 1.3, WOOD.dark),
		box(0.9, 0.72, 0.45, 1.45, 0.12, 1.45, WOOD.light),
	);
	const scale = 1 - 0.78 * s;
	const blockSize = 0.92 * scale;
	boxes.push(
		box(0.9, 0.82 + blockSize / 2, 0.45, blockSize, blockSize, blockSize, WOOD.orange, {
			shade: 1.05,
		}),
	);

	return {
		sky: RED_SKY,
		camera: {
			angle: 0.25 - 0.1 * s,
			elevation: 0.18,
			distance: 11.6 - 1.4 * s,
			target: [0, 2.1, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0.9, 2.4, 0.45, 'VALOR DERRETE', {
				size: 0.5,
				bg: 'rgba(90, 18, 14, 0.95)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.5) * 0.04,
			}),
			tag(-1.8, 2.7, 0.6, 'GASTAR HOJE', {
				size: 0.34,
				bg: 'rgba(40, 8, 8, 0.92)',
				border: WOOD.red,
				color: '#ff9b8a',
			}),
			coin(
				0.9,
				0.82 + blockSize / 2 + 0.3,
				0.45,
				0.5 * (0.4 + 0.6 * scale),
				t * Math.PI * 6,
				'red',
				0.9,
				true,
			),
		],
		particles: [
			{kind: 'ember', count: 18, seed: 5, speed: 0.22, alpha: 0.55},
			{kind: 'dust', count: 24, color: '#ffd66b', seed: 3, speed: 0.1, alpha: 0.4},
		],
		vignette: 0.6,
	};
};

// ---------------------------------------------------------------------------
// CENA 5 — Moeda escassa ₿ com estrutura estável
// ---------------------------------------------------------------------------
export const buildMoedaEscassa: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Moeda ₿ sobre pedestal.
	add(boxes, pedestal(1.1), 0, 0, 0.25, 1);
	add(boxes, coinMonument(1.5, 0.22), 0, 1.95 + 0.05 * wave(t, 1.2), 0.25, 1);

	// Estrutura estável: colunas + viga.
	boxes.push(
		box(-2.0, 1.3, -0.4, 0.5, 2.6, 0.5, WOOD.mid),
		box(2.0, 1.3, -0.4, 0.5, 2.6, 0.5, WOOD.mid),
		box(0, 2.72, -0.4, 4.7, 0.28, 0.55, WOOD.light),
		box(-1.55, 2.2, -0.4, 0.9, 0.2, 0.55, WOOD.gold),
		box(1.55, 2.2, -0.4, 0.9, 0.2, 0.55, WOOD.gold),
	);

	// Pessoa calma construindo.
	add(boxes, worker({shirt: '#2b5f8a', cap: true, armL: 0.1, armR: 0.32, carry: 'box'}), -2.4, 0, 1.15, 0.9);

	return {
		sky: GREEN_SKY,
		camera: {
			angle: 0.3 - 0.15 * s,
			elevation: 0.22,
			distance: 11.8 - 1.0 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0, 3.15, 0.25, 'OFERTA ESCASSA', {
				size: 0.44,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(0, 2.6, 0.25, 'LONGO PRAZO', {
				size: 0.34,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.greenLight,
				color: '#eaffea',
			}),
			coin(-2.3 + 0.08 * wave(t, 0.8), 3.0, 1.15, 0.4, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 44, color: '#ffd66b', seed: 17, speed: 0.14, alpha: 0.6},
			{kind: 'confetti', count: 12, seed: 11, speed: 0.14, alpha: 0.4},
		],
		vignette: 0.46,
	};
};

// ---------------------------------------------------------------------------
// CENA 6 — Balcão organizado com destaque em ₿
// ---------------------------------------------------------------------------
export const buildDecisoesSolidas: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, storeCounter(), 0, 0, 0.5, 1);
	add(boxes, merchant({armR: 0.52, armL: 0.08}), 0.0, 0, -0.25, 0.95);

	return {
		sky: SKY,
		camera: {
			angle: 0.28 - 0.14 * s,
			elevation: 0.18,
			distance: 11.6 - 2.2 * s,
			target: [0, 2.1, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0, 3.05, 0.14, 'DECISÕES SÓLIDAS', {
				size: 0.4,
				bg: 'rgba(40, 24, 6, 0.95)',
				border: WOOD.orange,
				color: '#ffd66b',
			}),
			tag(-1.3, 2.35, 0.72, 'GUARDAR', {
				size: 0.3,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.gold,
				color: '#ffd66b',
				rotation: -0.03,
			}),
			tag(1.3, 2.35, 0.72, 'CONSTRUIR', {
				size: 0.3,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: 0.03,
			}),
			coin(0, 2.6, 0.2, 0.72, t * Math.PI * 4),
			coin(-2.45 + 0.1 * wave(t, 0.8), 3.05, 0.5, 0.4, t * Math.PI * 5),
			coin(2.4 + 0.1 * wave(t, 0.9, 0.3), 3.15, 0.4, 0.34, t * Math.PI * 6),
		],
		particles: [
			{kind: 'dust', count: 48, color: '#ffd66b', seed: 37, speed: 0.18, alpha: 0.65},
			{kind: 'confetti', count: 18, seed: 14, speed: 0.2, alpha: 0.5},
		],
		vignette: 0.48,
	};
};

export const padraoBitcoinEstoqueFluxoBuilders: Record<string, Builder> = {
	estoqueFluxo: buildEstoqueFluxo,
	diluicao: buildDiluicao,
	preferenciaTemporal: buildPreferenciaTemporal,
	blocoEncolhe: buildBlocoEncolhe,
	moedaEscassa: buildMoedaEscassa,
	decisoesSolidas: buildDecisoesSolidas,
};
