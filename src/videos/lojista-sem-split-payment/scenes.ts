import type {Billboard, Box, SceneSpec, Vec3} from '../../engine/types';
import {box, place} from '../../engine/kit';
import {
	WOOD,
	accountant,
	booth,
	chestLocked,
	customer,
	ledgerDesk,
	merchant,
	revenueBlock,
	splitMachine,
	storeCounter,
	woodRoom,
} from './props';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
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

const text = (x: number, y: number, z: number, value: string, size: number, color: string): Billboard => ({
	kind: 'text',
	x,
	y,
	z,
	text: value,
	size,
	color,
});

const CAIXA = 'caixa';
const SHOP_SKY = {
	top: '#0b0704',
	mid: '#1d1009',
	bottom: '#3b2314',
	stars: 24,
	clouds: 'none' as const,
	sun: {x: 0.5, y: 0.18, radius: 0.34, color: '#f7931a', glow: '#6b3f22'},
};

const clock = (): Box[] => [
	box(-3.0, 2.85, -3.44, 0.82, 0.82, 0.1, WOOD.gold),
	box(-3.0, 2.85, -3.37, 0.66, 0.66, 0.02, '#15100c'),
	box(-3.0, 2.95, -3.35, 0.04, 0.24, 0.01, '#ffe9c4', {noOutline: true}),
	box(-2.91, 2.85, -3.35, 0.2, 0.04, 0.01, '#ffe9c4', {noOutline: true}),
];

// ---------------------------------------------------------------------------
// CENA 1 — Caixa travado
// ---------------------------------------------------------------------------
export const buildCaixaTravado: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, merchant({phone: true, armR: 0.46, armL: 0.08}), -1.4, 0, 0.85, 0.95);
	add(boxes, clock(), 0, 0, 0, 1);

	// Baú sobre um balcão baixo.
	boxes.push(
		box(0.95, 0.35, 0.55, 1.85, 0.7, 1.25, WOOD.dark),
		box(0.95, 0.72, 0.55, 1.95, 0.12, 1.35, WOOD.light),
		box(0.95, 0.79, 0.55, 1.7, 0.04, 1.15, WOOD.glow),
	);
	add(boxes, chestLocked(t), 0.95, 0.78, 0.55, 0.9);

	// Blocos de venda girando ao redor do baú, sem conseguir sair.
	for (let i = 0; i < 9; i++) {
		const angle = (i / 9) * Math.PI * 2;
		const x = 0.95 + Math.cos(angle) * (1.08 + 0.1 * wave(t, 1.3, i));
		const z = 0.55 + Math.sin(angle) * (0.82 + 0.08 * wave(t, 1.1, i));
		const y = 1.08 + Math.abs(Math.sin(frame * 0.09 + i)) * 0.28;
		add(boxes, revenueBlock(i % 3 === 0 ? WOOD.gold : WOOD.green, 0.78), x, y, z, 1);
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: -0.3 + 0.4 * s,
			elevation: 0.2,
			distance: 11.6 - 0.9 * s,
			target: [0, 2.25, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-0.45, 1.72, 1.12, 'VENDA PAGA', {
				size: 0.3,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: -0.03,
			}),
			tag(0.95, 2.38, 0.55, 'SALDO PRESO', {
				size: 0.5,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.3) * 0.04,
			}),
			coin(-2.45 + 0.12 * wave(t, 0.7), 3.15, 0.4, 0.45, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 42, color: '#ffd66b', seed: 4, speed: 0.14, alpha: 0.55},
			{kind: 'paper', count: 14, seed: 9, speed: 0.18, alpha: 0.4},
		],
		vignette: 0.56,
	};
};

// ---------------------------------------------------------------------------
// CENA 2 — Split payment picotando o caixa
// ---------------------------------------------------------------------------
export const buildSplitPicotando: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, splitMachine(t), -0.4, 0, 0.1, 1);
	add(boxes, merchant({armL: 0.7, armR: 0.48, shirt: WOOD.dark}), 2.0, 0, 0.9, 0.92);
	add(boxes, customer(), -2.4, 0, 0.9, 0.8);

	const stations: Array<{x: number; z: number; label: string; color: string}> = [
		{x: -2.3, z: -0.6, label: 'TAXA', color: WOOD.gold},
		{x: 0.1, z: -1.9, label: 'RETENÇÃO', color: WOOD.red},
		{x: 2.3, z: -0.6, label: 'BLOQUEIO', color: WOOD.orange},
	];
	for (const station of stations) {
		add(boxes, booth(station.color), station.x, 0, station.z, 0.9);
		const stack = Math.min(4, 1 + Math.floor(t * 5));
		for (let i = 0; i < stack; i++) {
			add(
				boxes,
				revenueBlock(i % 2 === 0 ? WOOD.gold : WOOD.paper, 0.5),
				station.x + (i - 1) * 0.22,
				0.98 + (i % 2) * 0.06,
				station.z + 0.5,
				1,
			);
		}
	}

	// Ciclos de uma venda entrando, sendo fatiada e desviada.
	const cycles = 3;
	for (let c = 0; c < cycles; c++) {
		const p = (t * cycles + c / cycles) % 1;
		if (p < 0.42) {
			const q = smooth(p / 0.42);
			const x = lerp(-2.25, -0.4, q);
			const y = lerp(1.42, 2.16, q) + Math.sin(q * Math.PI) * 0.22;
			const z = lerp(0.9, 0.1, q);
			add(boxes, revenueBlock(WOOD.green, 0.9), x, y, z, 1);
		} else {
			const q = smooth((p - 0.42) / 0.58);
			stations.forEach((station, k) => {
				const x = lerp(-0.4, station.x, q);
				const y = lerp(1.55, 1.0, q) + Math.sin(q * Math.PI) * 0.3;
				const z = lerp(0.1, station.z, q);
				add(
					boxes,
					revenueBlock(k === 0 ? WOOD.gold : k === 1 ? WOOD.red : WOOD.orange, 0.5),
					x,
					y,
					z,
					1,
				);
			});
			const x = lerp(-0.4, 2.0, q);
			const y = lerp(1.55, 1.08, q);
			const z = lerp(0.1, 1.0, q);
			add(boxes, revenueBlock(WOOD.green, 0.5), x, y, z, 1);
		}
	}

	// Caixinha do lojista, recebendo só a sobra.
	boxes.push(
		box(2.0, 0.92, 0.95, 0.72, 0.28, 0.5, WOOD.dark),
		box(2.0, 1.08, 0.95, 0.62, 0.08, 0.4, WOOD.gold),
	);
	add(boxes, revenueBlock(WOOD.green, 0.5), 2.0, 1.14, 0.95, 1);

	return {
		sky: SHOP_SKY,
		camera: {
			angle: -0.3 + 0.55 * s,
			elevation: 0.22,
			distance: 12.4 - 1.1 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			line([-2.25, 1.4, 0.9], [-0.4, 1.9, 0.1], WOOD.green, 1.6, 0.2, false),
			line([-0.4, 1.45, 0.1], [2.0, 1.15, 0.9], WOOD.green, 1.6, 0.18, false),
			...stations.map((station) =>
				line(
					[-0.4, 1.45, 0.1],
					[station.x, 1.05, station.z],
					station.color,
					1.4,
					0.18,
					false,
				),
			),
			tag(-0.4, 2.72, 0.1, 'SPLIT PAYMENT', {
				size: 0.52,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: wave(t, 1.2) * 0.03,
			}),
			tag(-0.4, 1.62, 0.82, 'PICOTANDO', {
				size: 0.26,
				bg: 'rgba(20, 12, 8, 0.92)',
				border: WOOD.orange,
				color: '#ffd66b',
			}),
			...stations.map((station) =>
				tag(station.x, 1.62, station.z, station.label, {
					size: 0.32,
					bg: 'rgba(60, 16, 12, 0.94)',
					border: station.color,
					color: '#ffe9e0',
				}),
			),
			tag(2.0, 2.95, 0.9, `SALDO -${Math.round(25 + 55 * s)}%`, {
				size: 0.38,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: 0.04,
			}),
			tag(2.0, 1.85, 0.95, 'CAIXA', {
				size: 0.26,
				bg: 'rgba(20, 12, 8, 0.92)',
				border: WOOD.gold,
				color: '#ffd66b',
			}),
			coin(-2.9 + 0.15 * wave(t, 0.8), 2.9, 0.5, 0.4, t * Math.PI * 5, 'red'),
		],
		particles: [
			{kind: 'paper', count: 26, seed: 13, speed: 0.38, alpha: 0.65},
			{kind: 'ember', count: 12, seed: 7, speed: 0.22, alpha: 0.45},
		],
		vignette: 0.62,
	};
};

// ---------------------------------------------------------------------------
// CENA 3 — Pagamento direto em Bitcoin
// ---------------------------------------------------------------------------
export const buildPagamentoDireto: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, customer(), -2.3, 0, 0.9, 0.82);
	boxes.push(
		box(1.45, 0.42, 0.7, 1.5, 0.84, 0.9, WOOD.dark),
		box(1.45, 0.9, 0.7, 1.62, 0.12, 1.0, WOOD.light),
		box(1.45, 0.9, 1.2, 1.62, 0.05, 0.04, WOOD.gold),
	);
	add(boxes, merchant({armR: 0.38, armL: 0.1, phone: true}), 1.5, 0, 0.02, 0.9);

	// Pilha que chegou inteira.
	for (let i = 0; i < 5; i++) {
		add(
			boxes,
			revenueBlock(i % 2 === 0 ? WOOD.orange : WOOD.gold, 0.55),
			1.12 + (i % 2) * 0.18,
			1.02 + Math.floor(i / 2) * 0.08,
			0.35,
			1,
		);
	}

	// Blocos e moedas percorrendo um caminho limpo e único.
	const from: Vec3 = [-1.65, 1.5, 0.95];
	const to: Vec3 = [0.95, 1.5, 0.95];
	const billboards: Billboard[] = [
		line(from, to, WOOD.orange, 3.2, 0.7, true),
		line(from, to, WOOD.goldLight, 1.2, 0.5, true),
	];
	for (let i = 0; i < 8; i++) {
		const p = (t * 1.6 + i / 8) % 1;
		const x = lerp(from[0], to[0], p);
		const y = 1.42 + Math.sin(p * Math.PI) * 0.26;
		const z = 0.95;
		add(boxes, revenueBlock(WOOD.orange, 0.5), x, y, z, 1);
	}
	for (let i = 0; i < 4; i++) {
		const p = (t * 1.2 + i / 4) % 1;
		billboards.push(
			coin(
				lerp(-1.55, 0.85, p),
				2.02 + Math.sin(p * Math.PI) * 0.18,
				0.95,
				0.62,
				t * Math.PI * 5 + i,
				'gold',
			),
		);
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.1 - 0.05 * s,
			elevation: 0.2,
			distance: 12.2 - 0.8 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			...billboards,
			tag(-0.45, 3.0, 0.95, 'PAGAMENTO DIRETO', {
				size: 0.4,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.orange,
				color: '#fff3d6',
			}),
			tag(-0.35, 2.55, 0.95, 'SEM ATRAVESSADOR', {
				size: 0.3,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(1.4, 3.12, 0.8, 'CAIU NA CONTA', {
				size: 0.32,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: 0.03,
			}),
			tag(1.4, 1.55, 0.95, 'SALDO LIVRE', {
				size: 0.24,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.greenLight,
				color: '#eaffea',
			}),
			coin(-2.45 + 0.08 * wave(t, 0.8), 3.05, 0.4, 0.4, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 50, color: '#ffd66b', seed: 21, speed: 0.16, alpha: 0.65},
			{kind: 'confetti', count: 18, seed: 12, speed: 0.2, alpha: 0.5},
		],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 4 — Clareza e contador
// ---------------------------------------------------------------------------
export const buildContadorClareza: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, ledgerDesk(), 0.5, 0, 0.35, 1);
	add(boxes, accountant(), 0.7, 0, -0.55, 0.92);
	add(boxes, merchant({armR: 0.38, armL: 0.08}), -1.7, 0, 0.9, 0.92);

	// Recibos saindo da pilha bagunçada para uma pilha organizada.
	for (let i = 0; i < 6; i++) {
		const p = smooth(clamp01((t - 0.08 - i * 0.055) / 0.48));
		const x = lerp(-2.35, -1.12, p);
		const y = 1.04 + i * 0.06;
		const z = lerp(0.78, 0.7, p);
		boxes.push(box(x, y, z, 0.48, 0.045, 0.32, WOOD.paper, {shade: 0.94 + (i % 3) * 0.03}));
		boxes.push(box(x, y + 0.025, z + 0.16, 0.32, 0.012, 0.02, WOOD.ink, {noOutline: true}));
	}

	// Selo verde no livro.
	boxes.push(
		box(0.98, 1.04, 0.3, 0.28, 0.06, 0.28, WOOD.green, {shade: 1.05}),
		box(0.98, 1.08, 0.3, 0.14, 0.02, 0.14, WOOD.greenDark, {noOutline: true}),
	);

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.45 - 0.55 * s,
			elevation: 0.24,
			distance: 11.2 - 1.0 * s,
			target: [0, 2.1, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.55, 2.3, 0.9, 'REGISTRO LIMPO', {
				size: 0.36,
				bg: 'rgba(22, 60, 30, 0.92)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(0.55, 2.4, 0.35, 'IMPOSTO CERTO', {
				size: 0.4,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: 0.02,
			}),
			tag(0.7, 2.8, -0.4, 'CONTADOR', {
				size: 0.3,
				bg: 'rgba(18, 42, 48, 0.92)',
				border: WOOD.teal,
				color: '#e7fffb',
			}),
			coin(-2.5 + 0.1 * wave(t, 0.9), 3.1, 0.4, 0.38, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 42, color: '#ffd66b', seed: 23, speed: 0.14, alpha: 0.55},
			{kind: 'paper', count: 10, seed: 6, speed: 0.14, alpha: 0.35},
		],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 5 — Elisão legal vs. sonegação
// ---------------------------------------------------------------------------
export const buildElisaoSonegacao: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	// Lado legal: livro-caixa organizado.
	add(boxes, ledgerDesk(), -1.55, 0, 0.35, 0.72);
	add(boxes, merchant({armL: 0.55, armR: 0.16}), -0.8, 0, 0.95, 0.9);
	boxes.push(
		box(-1.55, 0.92, 0.35, 2.02, 0.04, 0.9, WOOD.green, {faces: ['top'], noOutline: true}),
	);

	// Lado do risco: cortina escura escondendo blocos.
	boxes.push(
		box(1.6, 1.1, 0.35, 1.8, 2.2, 1.0, WOOD.deep),
		box(1.6, 2.22, 0.35, 1.92, 0.12, 1.1, WOOD.redDark),
		box(1.6, 1.0, 0.87, 1.2, 0.2, 0.04, WOOD.ink),
		box(1.6, 2.43, 0.35, 0.24, 0.2, 0.24, WOOD.gold),
		box(1.6, 2.5, 0.35, 0.14, 0.1, 0.14, WOOD.red, {shade: 1.3, noOutline: true}),
	);
	for (let i = 0; i < 5; i++) {
		boxes.push(
			box(1.05 + i * 0.28, 1.18, 0.91, 0.24, 1.7, 0.04, i % 2 === 0 ? WOOD.redDark : '#6d1a16'),
		);
	}
	// Blocos escondidos atrás da cortina.
	for (let i = 0; i < 5; i++) {
		add(
			boxes,
			revenueBlock(i % 2 === 0 ? WOOD.paper : WOOD.green, 0.62),
			1.12 + i * 0.24,
			0.72 + (i % 2) * 0.08,
			0.86,
			1,
		);
	}

	return {
		sky: SHOP_SKY,
		camera: {
			angle: -0.25 + 0.5 * s,
			elevation: 0.2,
			distance: 11.8 - 1.0 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(-1.55, 2.72, 0.35, 'ELISÃO LEGAL', {
				size: 0.46,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: -0.02,
			}),
			tag(-1.55, 2.2, 0.35, 'PLANEJAMENTO', {
				size: 0.3,
				bg: 'rgba(22, 60, 30, 0.9)',
				border: WOOD.greenLight,
				color: '#eaffea',
			}),
			tag(1.6, 2.72, 0.35, 'SONEGAÇÃO', {
				size: 0.46,
				bg: 'rgba(90, 18, 14, 0.94)',
				border: WOOD.red,
				color: '#ffe9e0',
				rotation: 0.02,
			}),
			tag(1.6, 2.2, 0.35, 'RISCO', {
				size: 0.3,
				bg: 'rgba(90, 18, 14, 0.92)',
				border: WOOD.red,
				color: '#ffe9e0',
			}),
			tag(1.6, 1.72, 0.92, 'MULTA', {
				size: 0.28,
				bg: 'rgba(40, 8, 8, 0.94)',
				border: WOOD.red,
				color: '#ff9b8a',
			}),
			text(0, 2.48, 0.95, '≠', 0.9, '#ffe9dd'),
			coin(-0.9 + 0.08 * wave(t, 0.9), 3.25, 0.8, 0.36, t * Math.PI * 4),
		],
		particles: [
			{kind: 'dust', count: 34, color: '#ffd66b', seed: 31, speed: 0.12, alpha: 0.5},
			{kind: 'ember', count: 12, seed: 17, speed: 0.2, alpha: 0.4},
		],
		vignette: 0.6,
	};
};

// ---------------------------------------------------------------------------
// CENA 6 — CTA da loja em Bitcoin
// ---------------------------------------------------------------------------
export const buildCtaLoja: Builder = (frame, duration) => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];
	woodRoom(boxes);

	add(boxes, storeCounter(), 0, 0, 0.5, 1);
	add(boxes, merchant({armR: 0.52, armL: 0.08}), 0.0, 0, -0.25, 0.95);

	// Placa "ABERTO" acima do balcão.
	boxes.push(
		box(0, 3.05, 0.05, 1.5, 0.56, 0.12, WOOD.deep),
		box(0, 3.36, 0.12, 1.6, 0.08, 0.1, WOOD.gold),
		box(0, 2.74, 0.12, 1.6, 0.08, 0.1, WOOD.gold),
	);

	return {
		sky: SHOP_SKY,
		camera: {
			angle: 0.28 - 0.14 * s,
			elevation: 0.18,
			distance: 11.6 - 2.2 * s,
			target: [0, 2.1, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			tag(0, 3.05, 0.14, 'ABERTO', {
				size: 0.4,
				bg: 'rgba(22, 60, 30, 0.95)',
				border: WOOD.green,
				color: '#eaffea',
			}),
			tag(-1.35, 2.35, 0.72, '50 PRODUTOS', {
				size: 0.32,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.gold,
				color: '#ffd66b',
				rotation: -0.03,
			}),
			tag(1.35, 2.35, 0.72, '7 DIAS', {
				size: 0.32,
				bg: 'rgba(22, 60, 30, 0.94)',
				border: WOOD.green,
				color: '#eaffea',
				rotation: 0.03,
			}),
			tag(0.78, 1.55, 0.58, 'CHECKOUT', {
				size: 0.24,
				bg: 'rgba(40, 24, 6, 0.94)',
				border: WOOD.orange,
				color: '#ffd66b',
			}),
			coin(0, 2.98, -2.9, 0.72, t * Math.PI * 4),
			coin(-2.45 + 0.1 * wave(t, 0.8), 3.05, 0.5, 0.4, t * Math.PI * 5),
			coin(2.4 + 0.1 * wave(t, 0.9, 0.3), 3.15, 0.4, 0.34, t * Math.PI * 6),
		],
		particles: [
			{kind: 'dust', count: 48, color: '#ffd66b', seed: 37, speed: 0.18, alpha: 0.65},
			{kind: 'confetti', count: 26, seed: 14, speed: 0.24, alpha: 0.55},
		],
		vignette: 0.48,
	};
};

export const lojistaBuilders: Record<string, Builder> = {
	caixaTravado: buildCaixaTravado,
	splitPicotando: buildSplitPicotando,
	pagamentoDireto: buildPagamentoDireto,
	contadorClareza: buildContadorClareza,
	elisaoSonegacao: buildElisaoSonegacao,
	ctaLoja: buildCtaLoja,
};
