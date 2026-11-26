import type {Billboard, Box, Camera, SceneSpec, Vec3} from './types';
import {
	PAL,
	apple,
	bread,
	burger,
	coinMonument,
	crownPieces,
	discTiles,
	flag,
	house,
	king,
	place,
	printer,
	table,
	tiles,
	tool,
	tree,
	throne,
	worker,
	box,
	pedestal,
} from './kit';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = (t: number) => Math.pow(clamp01(t), 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wave = (t: number, cycles = 1, phase = 0) =>
	Math.sin((t * cycles + phase) * Math.PI * 2);

const push = (target: Box[], local: Box[], x: number, y: number, z: number, scale = 1) => {
	target.push(...place(local, x, y, z, scale));
};

const baseGround = (
	boxes: Box[],
	color: string,
	tileColors: [string, string, string?],
	x0 = -7,
	x1 = 7,
	z0 = -6,
	z1 = 6,
) => {
	// Piso-base em blocos de 4x4: nenhuma face gigante é descartada pelo
	// frustum quando a câmera orbita, e os vãos entre os tiles ficam preenchidos.
	for (let gx = -20; gx <= 20; gx += 4) {
		for (let gz = -16; gz <= 6; gz += 4) {
			boxes.push(
				box(gx, -0.06, gz, 4.04, 0.12, 4.04, color, {
					faces: ['top'],
					noOutline: true,
					underlay: true,
				}),
			);
		}
	}
	push(boxes, tiles(x0, x1, z0, z1, 1, tileColors), 0, 0, 0, 1);
};

const redTags = (t: number, baseY: number): Billboard[] => {
	const values = ['R$ 10', 'R$ 25', 'R$ 50', 'R$ 100', 'R$ 1.000'];
	return values.map((text, i) => ({
		kind: 'tag' as const,
		x: 1.15 + (i % 2) * 0.75,
		y: baseY + i * 0.55 + wave(t, 1.2, i * 0.17) * 0.08,
		z: 1.35 + (i % 3) * 0.22,
		text,
		size: 0.46,
		color: '#fff6df',
		background: i > 2 ? 'rgba(170, 26, 20, 0.92)' : 'rgba(35, 12, 10, 0.9)',
		border: i > 2 ? '#ff8a6a' : '#d5a43e',
		rotation: wave(t, 0.8, i) * 0.05,
	}));
};

// ---------------------------------------------------------------------------
// CENA 1 — O Trono / o lanche que encolhe
// ---------------------------------------------------------------------------
export const buildCena1 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#2a2238', ['#4b4159', '#443a51', '#5b4f68'], -6, 6, -5, 5);

	const carpet = 2.1;
	for (let z = -2; z <= 3; z++) {
		boxes.push(
			box(0, 0.055, z * 0.9, carpet, 0.05, 0.88, z % 2 === 0 ? PAL.royal : PAL.royalDark, {
				faces: ['top'],
				noOutline: true,
			}),
		);
	}

	push(boxes, throne(), -1.05, 0, -1.05, 0.95);
	push(
		boxes,
		king({armR: 0.42 + wave(t, 1.6) * 0.12, armL: 0.08, crown: true}),
		-1.05,
		0,
		0.15,
		0.94,
	);

	const printerLed = wave(t, 3) > 0 ? PAL.red : PAL.gold;
	push(boxes, printer({led: printerLed}), 1.2, 0, -0.3, 0.94);

	// Pilha de dinheiro saindo da impressora.
	for (let i = 0; i < 7; i++) {
		boxes.push(
			box(
				1.2 + (i % 2) * 0.12,
				0.06 + Math.floor(i / 2) * 0.09,
				0.62 + (i % 3) * 0.15,
				0.62,
				0.04,
				0.3,
				i % 2 === 0 ? '#9dc26d' : '#d8e3b0',
				{shade: 0.85 + (i % 3) * 0.05},
			),
		);
	}

	// Mesa e hambúrguer encolhendo sob uma moeda que desce.
	push(boxes, table(), 1.62, 0, 1.6, 1.04);
	boxes.push(
		box(1.62, 0.952, 1.6, 1.02, 0.03, 1.02, '#cfc7b4', {faces: ['top'], noOutline: true}),
		box(1.62, 0.97, 1.6, 0.94, 0.02, 0.94, '#efe9d8', {faces: ['top'], noOutline: true}),
	);
	const shrink = 1 - 0.72 * smooth(t);
	push(boxes, burger(), 1.62, 0.98, 1.6, 1.35 * shrink);
	const pressY = 3.45 - 1.5 * smooth(t);
	push(boxes, coinMonument(0.94, 0.18), 1.62, pressY, 1.6, 1);

	// Poeira dourada e brasas do trono.
	const goldDust = {
		kind: 'dust' as const,
		count: 54,
		color: PAL.goldLight,
		seed: 3,
		speed: 0.18,
		alpha: 0.75,
	};

	return {
		sky: {
			top: '#0b0a20',
			mid: '#29153b',
			bottom: '#6c2c44',
			stars: 70,
			clouds: 'soft',
			sun: {x: 0.52, y: 0.3, radius: 0.34, color: '#f4c542', glow: '#7e2437'},
		},
		camera: {
			angle: -0.34 + 0.4 * s,
			elevation: 0.2,
			distance: 11.6 - 0.7 * s,
			target: [0, 2.35, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			{
				kind: 'tag',
				x: 1.32,
				y: pressY + 0.88,
				z: 1.6,
				text: 'LANCHE -65%',
				size: 0.47,
				color: '#fff3d6',
				background: 'rgba(116, 16, 24, 0.92)',
				border: '#ff7a5c',
				rotation: wave(t, 1.4) * 0.04,
			},
			{
				kind: 'coin',
				x: -2.35 + 0.15 * wave(t, 0.7),
				y: 3.4 + 0.18 * wave(t, 1.1, 0.2),
				z: 0.2,
				size: 0.55,
				spin: t * Math.PI * 5,
			},
		],
		particles: [goldDust],
		vignette: 0.55,
	};
};

// ---------------------------------------------------------------------------
// CENA 2 — A impressora / monopólio e inflação
// ---------------------------------------------------------------------------
export const buildCena2 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#221a1b', ['#4a3d3c', '#413534', '#554544'], -7, 7, -6, 6);

	// Impressora central e pilha de dinheiro.
	push(boxes, printer({led: wave(t, 5) > 0 ? PAL.red : PAL.cyan, glitch: wave(t, 2.2) > 0.55 ? 1 : 0}), -0.55, 0, -0.3, 1.18);
	for (let i = 0; i < 16; i++) {
		const row = Math.floor(i / 4);
		const col = i % 4;
		boxes.push(
			box(
				-0.55 + (col - 1.5) * 0.52,
				0.08 + row * 0.11,
				0.55 + (row % 2) * 0.12,
				0.66,
				0.06,
				0.32,
				i % 3 === 0 ? '#d8e3b0' : '#9dc26d',
				{shade: 0.82 + (i % 4) * 0.05},
			),
		);
	}

	// Rei controlando a máquina.
	push(
		boxes,
		king({armL: 0.18, armR: 0.78 + wave(t, 2.1) * 0.08, crown: true}),
		-2.15,
		0,
		0.4,
		0.86,
	);

	// Trabalhador com o contracheque que encolhe.
	push(boxes, worker({shirt: '#3f8f9a', cap: true, armL: 0.35, armR: 0.35}), 1.8, 0, 0.5, 0.95);
	const paycheck = 1 - 0.58 * easeOut(clamp01(t * 1.1));
	push(
		boxes,
		[
			box(0, 0, 0, 0.46, 0.58, 0.03, PAL.paper),
			box(0, 0.12, 0.02, 0.3, 0.04, 0.02, PAL.royalDark),
			box(0, 0, 0.02, 0.3, 0.04, 0.02, PAL.royalDark),
			box(0, -0.12, 0.02, 0.24, 0.04, 0.02, PAL.royalDark),
		],
		1.8,
		1.38,
		0.97,
		0.98 * paycheck,
	);

	// Notas voando para fora da impressora.
	for (let i = 0; i < 26; i++) {
		const p = (t * 1.15 + i / 26) % 1;
		const x = -0.55 + Math.sin(i * 2.3 + p * 6.5) * 1.55;
		const y = 1.05 + p * 2.4;
		const z = -0.3 + Math.cos(i * 1.7 + p * 5.2) * 1.3;
		boxes.push(
			box(x, y, z, 0.42, 0.06, 0.26, i % 4 === 0 ? PAL.paper : '#9dc26d', {
				shade: 0.8 + (i % 5) * 0.04,
				faces: ['top', 'front', 'left', 'right'],
				noOutline: true,
			}),
		);
	}

	// Moeda gigante acima, pulsando com a inflação.
	const pulse = 1 + 0.03 * wave(t, 3);
	push(boxes, coinMonument(1.45 * pulse, 0.2), -0.55, 3.05 + 0.12 * wave(t, 1.3), -0.3, 1);

	const tags = redTags(t, 2.4).concat([
		{
			kind: 'tag',
			x: 1.75,
			y: 1.72 + 0.1 * wave(t, 1.5, 0.2),
			z: 1.55,
			text: `SALÁRIO -${Math.round(15 + 50 * s)}%`,
			size: 0.36,
			color: '#ffe9dd',
			background: 'rgba(90, 18, 16, 0.9)',
			border: '#ff6a55',
			rotation: 0.03 + wave(t, 1.1) * 0.02,
		},
	]);

	return {
		sky: {
			top: '#120607',
			mid: '#3a1014',
			bottom: '#7a2a1c',
			stars: 0,
			clouds: 'storm',
		},
		camera: {
			angle: -0.22 + 0.45 * s,
			elevation: 0.17,
			distance: 12.2 - 1.8 * s,
			target: [0, 2.2, 0],
			fov: 50,
		},
		boxes,
		billboards: tags,
		particles: [
			{kind: 'paper', count: 22, seed: 11, speed: 0.32, alpha: 0.75},
			{kind: 'ember', count: 14, seed: 4, speed: 0.12, alpha: 0.45},
		],
		vignette: 0.68,
	};
};

// ---------------------------------------------------------------------------
// CENA 3 — O círculo fechado
// ---------------------------------------------------------------------------
export const buildCena3 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#2f6c36', ['#5d9f33', '#6cae3b', '#7a5534'], -7, 7, -6, 6);

	// Floresta ao fundo: esconde a linha do horizonte e fecha a vila.
	for (let i = 0; i < 28; i++) {
		const x = -7.6 + i * 0.56;
		const h = 0.75 + ((i * 7) % 9) * 0.085;
		boxes.push(
			box(x, h / 2, -9.1 - (i % 3) * 0.45, 0.92, h, 1.4, i % 2 === 0 ? '#2f5b2e' : '#3a6b35', {
				noOutline: true,
			}),
		);
		if (i % 3 === 0) {
			boxes.push(
				box(x, h + 0.35, -9.1 - (i % 3) * 0.45, 0.72, 0.62, 1.05, '#3f7d2c', {
					noOutline: true,
				}),
			);
		}
	}

	// Caminho de terra e hortas.
	for (let z = -2.3; z <= 1.4; z += 0.55) {
		boxes.push(
			box(0, 0.065, z, 0.82, 0.03, 0.5, '#7a5534', {
				faces: ['top'],
				noOutline: true,
			}),
		);
	}
	for (let i = 0; i < 16; i++) {
		const a = (i / 16) * Math.PI * 2 + 0.3;
		const r = 1.65 + ((i * 5) % 7) * 0.16;
		const x = Math.cos(a) * r;
		const z = Math.sin(a) * r * 0.75 + 0.15;
		const petal = ['#f4c542', '#ff7a5c', '#efe9d8', '#4ee0cf'][i % 4];
		boxes.push(
			box(x, 0.12, z, 0.05, 0.18, 0.05, '#3f7d2c', {noOutline: true}),
			box(x, 0.23, z, 0.14, 0.12, 0.14, petal, {noOutline: true}),
		);
	}
	for (let i = 0; i < 12; i++) {
		const x = -2.9 + ((i * 11) % 23) * 0.26;
		const z = 1.3 + ((i * 7) % 9) * 0.12;
		boxes.push(box(x, 0.1, z, 0.2, 0.16, 0.16, '#4b994f', {noOutline: true}));
	}

	// Casas da vila.
	push(boxes, house('#c7b48f', '#a3382e'), -2.25, 0, -1.85, 0.95);
	push(boxes, house('#9fb7a3', '#7e2437'), 0.15, 0, -2.2, 0.9);
	push(boxes, house('#d8c6a1', '#b56a2c'), 2.35, 0, -1.7, 0.98);

	// Árvores.
	push(boxes, tree(PAL.earth, PAL.leaf), -2.8, 0, 0.25, 1.0);
	push(boxes, tree(PAL.earth, PAL.leaf), 2.7, 0, 0.05, 0.9);
	push(boxes, tree(PAL.earth, PAL.leaf), -1.85, 0, 1.65, 0.75);
	push(boxes, tree(PAL.earth, PAL.leaf), 1.9, 0, 1.55, 0.7);

	// Mesa de troca no centro.
	push(boxes, table(), 0, 0, 0.55, 0.95);
	push(boxes, bread(), -0.38, 0.93, 0.55, 1.0);
	push(boxes, apple(), 0.02, 0.93, 0.55, 1.0);
	push(boxes, tool(), 0.42, 0.93, 0.55, 1.0);

	// Vizinhos.
	push(boxes, worker({shirt: '#b56a2c', cap: false, armL: 0.45, armR: 0.12}), -1.35, 0, 0.95, 0.84);
	push(boxes, worker({shirt: '#3f8f9a', cap: true, armL: 0.12, armR: 0.45}), 1.4, 0, 0.95, 0.84);
	push(boxes, worker({shirt: '#74528e', cap: false, armL: 0.35, armR: 0.35}), 0.45, 0, -1.0, 0.8);

	// Cerca / horta.
	push(
		boxes,
		[
			box(0, 0.1, 0, 0.5, 0.2, 0.5, '#6b482b'),
			box(0, 0.26, 0, 0.4, 0.12, 0.4, PAL.leaf),
		],
		-2.15,
		0,
		1.15,
		1,
	);

	// Anel fechado de Bitcoin.
	const ringCount = 22;
	for (let i = 0; i < ringCount; i++) {
		const a = (i / ringCount) * Math.PI * 2;
		const pulse = 0.85 + 0.25 * wave(t, 1.5, i / ringCount);
		const r = 3.25;
		boxes.push(
			box(
				Math.cos(a) * r,
				0.26 + 0.04 * wave(t, 1.5, i / ringCount),
				Math.sin(a) * r,
				0.34 * pulse,
				0.5 * pulse,
				0.34 * pulse,
				i % 2 === 0 ? PAL.orange : PAL.orangeLight,
				{shade: 1.08, noOutline: true},
			),
		);
	}
	for (let i = 0; i < 4; i++) {
		const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
		const x = Math.cos(a) * 3.3;
		const z = Math.sin(a) * 3.3;
		boxes.push(
			box(x, 0.95, z, 0.26, 1.9, 0.26, PAL.orange, {shade: 1.1}),
			box(x, 1.95, z, 0.42, 0.42, 0.42, PAL.orangeLight, {shade: 1.15}),
		);
	}

	// O inflador orbita a borda da frente, visível, sem entrar no círculo.
	const threatX = 1.32 + 0.1 * Math.sin(t * Math.PI * 2);
	const threatZ = 3.38 + 0.08 * Math.cos(t * Math.PI * 2);

	const network = [
		[-1.35, 0.95],
		[1.4, 0.95],
		[0, -1.0],
	].map(([x, z]) => ({
		kind: 'line' as const,
		a: [x, 1.45, z] as Vec3,
		b: [0, 1.4, 0.55] as Vec3,
		color: PAL.orangeLight,
		width: 2.4,
		alpha: 0.62,
		glow: true,
	}));

	const ringLines: Billboard[] = [];
	for (let i = 0; i < 36; i++) {
		const a0 = (i / 36) * Math.PI * 2;
		const a1 = ((i + 1) / 36) * Math.PI * 2;
		ringLines.push({
			kind: 'line',
			a: [Math.cos(a0) * 3.25, 0.5, Math.sin(a0) * 3.25],
			b: [Math.cos(a1) * 3.25, 0.5, Math.sin(a1) * 3.25],
			color: PAL.orangeLight,
			width: 2.2,
			alpha: 0.42,
			glow: true,
		});
	}

	return {
		sky: {
			top: '#08202a',
			mid: '#25645c',
			bottom: '#a8d8ae',
			stars: 0,
			clouds: 'soft',
			sun: {x: 0.18, y: 0.3, radius: 0.22, color: '#ffe9a8', glow: '#f7931a'},
		},
		camera: {
			angle: -0.5 + 1.0 * s,
			elevation: 0.27,
			distance: 13.2 - 1.2 * s,
			target: [0, 1.95, 0],
			fov: 51,
		},
		boxes,
		billboards: [
			...network,
			...ringLines,
			{
				kind: 'coin',
				x: threatX,
				y: 1.8 + 0.1 * wave(t, 1.2),
				z: threatZ,
				size: 0.82,
				spin: t * Math.PI * 4,
				tone: 'red',
			},
			{
				kind: 'tag',
				x: threatX,
				y: 2.78,
				z: threatZ,
				text: 'INFLADOR',
				size: 0.34,
				color: '#ffe4dc',
				background: 'rgba(90, 16, 18, 0.9)',
				border: '#ff6a55',
				rotation: wave(t, 1.4) * 0.06,
			},
		],
		particles: [
			{kind: 'leaf', count: 26, seed: 7, speed: 0.14, alpha: 0.7},
			{kind: 'dust', count: 26, color: '#ffe08a', seed: 15, speed: 0.12, alpha: 0.55},
		],
		vignette: 0.42,
	};
};

// ---------------------------------------------------------------------------
// CENA 4 — Regra clara, autonomia e dignidade
// ---------------------------------------------------------------------------
export const buildCena4 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#2b2734', ['#4b4655', '#413c4b', '#5a5264'], -6, 6, -5, 5);
	for (const tile of discTiles(2.4, 0.4, ['#8a5a16', '#a8721d'], 0.04)) {
		boxes.push(tile);
	}

	// Monumento central, alto o bastante para o símbolo passar acima da roda.
	push(boxes, pedestal(1.55), 0, 0, 0, 1.05);
	push(boxes, coinMonument(1.75, 0.22), 0, 2.55 + 0.05 * wave(t, 1.2), 0, 1);

	// Círculo de pessoas.
	const people = [
		{x: -2.15, z: -1.5, shirt: '#b56a2c', cap: false},
		{x: 2.02, z: -1.63, shirt: '#3f8f9a', cap: true},
		{x: 2.4, z: 0.98, shirt: '#74528e', cap: false},
		{x: -2.3, z: 1.11, shirt: '#8a5a16', cap: false},
		{x: -0.72, z: 2.34, shirt: '#3f8f9a', cap: false},
		{x: 0.98, z: 2.41, shirt: '#b56a2c', cap: true},
	];
	for (const p of people) {
		push(
			boxes,
			worker({
				shirt: p.shirt,
				cap: p.cap,
				armL: 0.28 + 0.08 * wave(t, 1.4, p.x),
				armR: 0.28 + 0.08 * wave(t, 1.4, p.z),
			}),
			p.x,
			0,
			p.z,
			0.82,
		);
	}

	// O rei entrega a coroa ao círculo (sem coroa na cabeça).
	push(
		boxes,
		king({armL: 0.12, armR: 0.58, crown: false, palette: {robe: PAL.royal, trim: PAL.gold}}),
		-1.45,
		0,
		0.55,
		0.96,
	);
	push(boxes, worker({shirt: '#c98a3c', cap: false, armL: 0.62, armR: 0.2, carry: 'coin'}), 0.25, 0, 1.3, 0.86);

	// Coroa depositada num pedestal.
	push(boxes, pedestal(0.8, PAL.stoneLight), 1.85, 0, 1.45, 1);
	push(boxes, crownPieces(), 1.85, 0.98, 1.45, 0.8);

	// Anel de blocos e barreira luminosa.
	const ringCount = 26;
	for (let i = 0; i < ringCount; i++) {
		const a = (i / ringCount) * Math.PI * 2;
		const pulse = 0.9 + 0.2 * wave(t, 1.3, i / ringCount);
		boxes.push(
			box(
				Math.cos(a) * 3.45,
				0.2,
				Math.sin(a) * 3.45,
				0.32 * pulse,
				0.42 * pulse,
				0.32 * pulse,
				PAL.orange,
				{shade: 1.05, noOutline: true},
			),
		);
	}

	const lines: Billboard[] = [];
	for (const p of people) {
		lines.push({
			kind: 'line',
			a: [p.x, 1.3, p.z],
			b: [0, 1.6, 0],
			color: PAL.orangeLight,
			width: 2.6,
			alpha: 0.45 + 0.12 * wave(t, 1.1, p.x),
			glow: true,
		});
	}
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		lines.push({
			kind: 'line',
			a: [Math.cos(a) * 3.45, 0.4, Math.sin(a) * 3.45],
			b: [Math.cos(a) * 3.45, 3.6, Math.sin(a) * 3.45],
			color: PAL.orange,
			width: 1.6,
			alpha: 0.14,
		});
	}
	lines.push({
		kind: 'line',
		a: [-1.45, 1.9, 0.55],
		b: [0, 1.6, 0],
		color: PAL.goldLight,
		width: 2.8,
		alpha: 0.65,
		glow: true,
	});

	return {
		sky: {
			top: '#0b1020',
			mid: '#3a2450',
			bottom: '#d9843f',
			stars: 40,
			clouds: 'soft',
			sun: {x: 0.8, y: 0.36, radius: 0.25, color: '#ffd27a', glow: '#f7931a'},
		},
		camera: {
			angle: 0.6 - 0.75 * s,
			elevation: 0.29,
			distance: 12.0 - 1.0 * s,
			target: [0, 2.25, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			...lines,
			{
				kind: 'coin',
				x: 2.15 + 0.1 * wave(t, 1.1),
				y: 3.75,
				z: -0.5,
				size: 0.5,
				spin: t * Math.PI * 4,
			},
			{
				kind: 'coin',
				x: -2.15 + 0.1 * wave(t, 1.3, 0.4),
				y: 3.95,
				z: -0.7,
				size: 0.42,
				spin: t * Math.PI * 5,
			},
		],
		particles: [
			{kind: 'dust', count: 55, color: '#ffd27a', seed: 21, speed: 0.16, alpha: 0.7},
			{kind: 'ember', count: 16, seed: 9, speed: 0.1, alpha: 0.4},
		],
		vignette: 0.5,
	};
};

// ---------------------------------------------------------------------------
// CENA 5 — Chamada para ação
// ---------------------------------------------------------------------------
export const buildCena5 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#1a1426', ['#2e2740', '#2a2339', '#3a3050'], -6, 6, -5, 5);
	for (const tile of discTiles(2.7, 0.42, ['#8a5a16', '#a8721d'], 0.045)) {
		boxes.push(tile);
	}

	// Moeda central gigante.
	push(boxes, coinMonument(2.05, 0.24), 0, 1.85 + 0.08 * wave(t, 1.3), 0, 1);
	for (let i = 0; i < 14; i++) {
		const a = (i / 14) * Math.PI * 2;
		boxes.push(
			box(
				Math.cos(a) * 2.95,
				0.2,
				Math.sin(a) * 2.95,
				0.3,
				0.4,
				0.3,
				i % 2 === 0 ? PAL.gold : PAL.orange,
				{shade: 1.1, noOutline: true},
			),
		);
	}

	// Rei apontando para a moeda.
	push(
		boxes,
		king({armR: 0.8, armL: 0.15, crown: true}),
		-1.95,
		0,
		0.55,
		0.92,
	);

	// Celular com o vídeo / CTA.
	const phoneX = 1.75;
	const phoneY = 1.0;
	const phoneZ = 0.9;
	boxes.push(
		box(phoneX, phoneY, phoneZ, 0.98, 1.78, 0.14, '#15181e'),
		box(phoneX, phoneY, phoneZ + 0.075, 0.84, 1.56, 0.02, '#0f2024'),
		box(phoneX, phoneY, phoneZ + 0.09, 0.74, 1.42, 0.01, '#123a3e'),
		box(phoneX, phoneY + 0.2, phoneZ + 0.1, 0.5, 0.5, 0.01, PAL.orange, {shade: 1.05}),
		box(phoneX, phoneY - 0.5, phoneZ + 0.1, 0.42, 0.16, 0.01, '#ff6b5a', {
			noOutline: true,
		}),
		box(phoneX + 0.28, phoneY - 0.78, phoneZ + 0.09, 0.1, 0.1, 0.02, '#4ee0cf'),
		box(phoneX + 0.1, phoneY - 0.78, phoneZ + 0.09, 0.1, 0.1, 0.02, '#ffd66b'),
		box(phoneX - 0.08, phoneY - 0.78, phoneZ + 0.09, 0.1, 0.1, 0.02, '#ff6b5a'),
	);

	const orbitCoins: Billboard[] = [];
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2 + t * 0.8;
		const x = Math.cos(a) * 2.55;
		const y = 1.3 + (i % 3) * 0.75 + 0.12 * wave(t, 1.5, i);
		const z = Math.sin(a) * 2.1;
		// Não deixa moeda flutuante cobrir a coroa do rei.
		if (x < -1.2 && y < 3.15) continue;
		orbitCoins.push({
			kind: 'coin',
			x,
			y,
			z,
			size: 0.38 + (i % 2) * 0.12,
			spin: t * Math.PI * 6 + i,
			tone: i % 4 === 0 ? 'red' : 'gold',
		});
	}

	return {
		sky: {
			top: '#0b0818',
			mid: '#2a1436',
			bottom: '#6a2b1e',
			stars: 90,
			clouds: 'none',
			sun: {x: 0.5, y: 0.48, radius: 0.42, color: '#f7931a', glow: '#7e2437'},
		},
		camera: {
			angle: 0.32 - 0.18 * s,
			elevation: 0.17,
			distance: 11.4 - 2.2 * s,
			target: [0, 2.15, 0],
			fov: 50,
		},
		boxes,
		billboards: [
			...orbitCoins,
			{
				kind: 'text',
				x: phoneX - 0.01,
				y: phoneY + 0.2,
				z: phoneZ + 0.13,
				text: '▶',
				size: 0.5,
				color: '#2b1200',
			},
			{
				kind: 'text',
				x: phoneX,
				y: phoneY - 0.5,
				z: phoneZ + 0.12,
				text: '♥',
				size: 0.27,
				color: '#ffe9e4',
			},
			{
				kind: 'tag',
				x: phoneX,
				y: 2.42,
				z: phoneZ,
				text: 'SALVAR',
				size: 0.36,
				color: '#0f2024',
				background: 'rgba(255, 214, 107, 0.95)',
				border: '#fff3c4',
			},
			{
				kind: 'tag',
				x: phoneX,
				y: 2.06,
				z: phoneZ + 0.04,
				text: 'ENVIAR',
				size: 0.3,
				color: '#0f2024',
				background: 'rgba(78, 224, 207, 0.95)',
				border: '#d7fff9',
				rotation: -0.03,
			},
		],
		particles: [
			{kind: 'dust', count: 60, color: '#ffd66b', seed: 31, speed: 0.2, alpha: 0.75},
			{kind: 'confetti', count: 28, seed: 12, speed: 0.22, alpha: 0.6},
		],
		vignette: 0.56,
	};
};

// ---------------------------------------------------------------------------
// CENA 6 — Caos no reinado
// ---------------------------------------------------------------------------
export const buildCena6 = (frame: number, duration: number): SceneSpec => {
	const t = clamp01(frame / Math.max(1, duration - 1));
	const s = smooth(t);
	const boxes: Box[] = [];

	baseGround(boxes, '#1b1214', ['#3d3033', '#352a2d', '#4a3535'], -7, 7, -6, 6);

	// Muralha e torreão ao fundo: dá silhueta de castelo ao caos.
	for (let i = 0; i < 13; i++) {
		if (i === 6 || i === 7) continue; // brecha na muralha
		const x = -6 + i * 1.0;
		const h = 1.45 + (i % 3) * 0.1;
		boxes.push(
			box(x, h / 2, -4.4, 0.98, h, 0.9, i % 2 === 0 ? '#3f3a47' : '#474150', {
				shade: 0.9,
			}),
		);
		if (i % 2 === 0) {
			boxes.push(box(x, h + 0.14, -4.4, 0.4, 0.28, 0.9, '#4a4452'));
		}
	}
	boxes.push(
		box(0.1, 1.3, -4.9, 2.6, 2.6, 1.0, '#4a4452', {shade: 0.92}),
		box(0.1, 2.68, -4.9, 2.85, 0.24, 1.1, '#3f3a47'),
		box(0.1, 0.62, -4.38, 0.72, 1.24, 0.08, '#160c11', {noOutline: true}),
	);
	for (let i = 0; i < 4; i++) {
		boxes.push(box(-1.1 + i * 0.75, 2.95, -4.9, 0.38, 0.32, 0.8, '#4a4452'));
	}

	// Rachaduras de lava.
	for (let i = 0; i < 9; i++) {
		const x = -3.2 + i * 0.8 + 0.2 * wave(t, 2, i);
		const z = -0.4 + Math.sin(i * 1.7) * 1.8;
		boxes.push(
			box(x, 0.06, z, 0.5, 0.02, 0.14, i % 2 === 0 ? '#ff5a1f' : '#d63b32', {
				faces: ['top'],
				noOutline: true,
				shade: 1.1,
			}),
		);
	}

	// Torres do castelo desabando.
	const leanOffset = (lean: number) => lean * 7.5 * 0.09;
	const tower = (x: number, z: number, lean: number, phase: number, scale: number) => {
		const count = 8;
		for (let i = 0; i < count; i++) {
			const y = 0.35 + i * 0.52;
			const delay = phase + i * 0.035;
			// A base do castelo resiste; o topo desmorona.
			const fall = i >= 3 ? clamp01((t - delay) * 1.6) : 0;
			if (fall >= 0.98) continue;
			const ox = lean * i * 0.09 + Math.sin(t * 9 + phase * 10) * 0.015 * i;
			const oy = -fall * fall * 2.4;
			const oz = Math.sin(i * 1.1 + phase) * 0.04 - fall * 0.5;
			boxes.push(
				box(
					x + ox * scale,
					y + oy,
					z + oz,
					1.15 * scale,
					0.46 * scale,
					1.1 * scale,
					i % 3 === 0 ? '#5a5262' : '#4a4452',
					{shade: 0.85 + (i % 3) * 0.05},
				),
			);
		}
		// Janela e porta: dá leitura de castelo aos blocos.
		boxes.push(
			box(x + leanOffset(lean) * scale, 1.35, z + 0.56 * scale, 0.26 * scale, 0.42, 0.03, '#160c11', {
				noOutline: true,
			}),
			box(x + leanOffset(lean) * scale, 0.42, z + 0.56 * scale, 0.34 * scale, 0.7, 0.03, '#160c11', {
				noOutline: true,
			}),
		);
		const topFall = easeIn(clamp01((t - phase - 0.25) * 1.6));
		// Ameias e bandeira.
		for (let i = 0; i < 3; i++) {
			const ox = lean * 7.5 * 0.09;
			boxes.push(
				box(
					x + ox * scale + (i - 1) * 0.36 * scale,
					4.75 - topFall * 3.4,
					z - topFall * 0.7,
					0.24 * scale,
					0.34,
					0.24 * scale,
					'#5a5262',
				),
			);
		}
		push(
			boxes,
			flag(phase > 0.4 ? PAL.red : '#8f1f1f'),
			x + leanOffset(lean) * scale,
			4.4 - topFall * 3.2,
			z - topFall * 0.7,
			0.9 * scale,
		);
	};

	tower(-2.6, -3.0, -0.9, 0.36, 0.85);
	tower(0.25, -3.2, 0.45, 0.44, 0.82);
	tower(2.65, -2.9, 1.1, 0.32, 0.84);

	// Impressora no centro, em glitch.
	const glitch = wave(t, 3.5) > 0.2 ? 1 : 0;
	push(boxes, printer({led: PAL.red, glitch, scale: 1.05}), 0.15, 0, -0.1, 1);

	// Jatos de papel e dinheiro para todo lado.
	for (let i = 0; i < 30; i++) {
		const p = (t * 1.5 + i / 30) % 1;
		const a = i * 1.9;
		const x = 0.05 + Math.cos(a) * (0.6 + p * 2.6);
		const y = 1.25 + p * 2.7 + Math.sin(p * 9 + i) * 0.2;
		const z = 0.15 + Math.sin(a) * (0.6 + p * 2.1);
		boxes.push(
			box(x, y, z, 0.4 + (i % 3) * 0.06, 0.05, 0.26, i % 4 === 0 ? PAL.paper : '#9dc26d', {
				shade: 0.8 + (i % 4) * 0.05,
				noOutline: true,
			}),
		);
	}

	// Rei em pânico, sem coroa.
	push(
		boxes,
		king({armL: 0.92 + 0.06 * wave(t, 3), armR: 0.92 + 0.06 * wave(t, 3, 0.3), crown: false}),
		-1.5,
		0,
		1.1,
		0.86,
	);
	// Coroa voando.
	const crownX = -1.5 + 1.2 * easeOut(clamp01(t * 1.4)) + 0.12 * wave(t, 2);
	const crownY = 3.6 + 1.15 * easeIn(clamp01(t * 1.2)) + 0.12 * wave(t, 2.4);
	const crownZ = 1.1 + 0.9 * easeOut(clamp01(t * 1.1));
	push(boxes, crownPieces(), crownX, crownY, crownZ, 0.86);

	// Selo de preços e moedas caindo.
	const tags: Billboard[] = [
		{text: 'R$ 10', x: 1.05, y: 2.45, z: 1.9, bg: 'rgba(35,12,10,0.92)', border: '#ff8a6a', rot: -0.12},
		{text: 'R$ 100', x: 1.62, y: 3.0, z: 1.35, bg: 'rgba(120,16,12,0.92)', border: '#ff8a6a', rot: 0.16},
		{text: 'R$ 1.000', x: -0.8, y: 3.05, z: 1.7, bg: 'rgba(120,16,12,0.92)', border: '#ff8a6a', rot: -0.08},
		{text: 'R$ 1.000.000', x: 0.7, y: 3.85, z: 1.2, bg: 'rgba(170,26,20,0.95)', border: '#ffd66b', rot: 0.1},
	].map((tag) => ({
		kind: 'tag' as const,
		x: tag.x + 0.12 * wave(t, 2.2, tag.x),
		y: tag.y + 0.14 * wave(t, 1.8, tag.y * 0.3),
		z: tag.z,
		text: tag.text,
		size: tag.text.length > 9 ? 0.32 : 0.42,
		color: '#fff1de',
		background: tag.bg,
		border: tag.border,
		rotation: tag.rot + 0.06 * wave(t, 2.5, tag.rot),
	}));

	const coins: Billboard[] = [];
	for (let i = 0; i < 10; i++) {
		const p = (t * 0.9 + i / 10) % 1;
		coins.push({
			kind: 'coin',
			x: -2.9 + (i % 5) * 1.35 + 0.2 * wave(t, 1.5, i),
			y: 0.4 + (1 - p) * 3.6,
			z: 1.6 + (i % 3) * 0.35,
			size: 0.34 + (i % 3) * 0.08,
			spin: t * Math.PI * 8 + i * 0.7,
			tone: i % 4 === 0 ? 'red' : i % 5 === 0 ? 'dark' : 'gold',
			alpha: 0.9,
			cracked: i % 4 === 0,
		});
	}

	const flashCycle = (frame % 53) / 53;
	const flash = flashCycle < 0.07 ? 0.65 * (1 - flashCycle / 0.07) : 0;

	return {
		sky: {
			top: '#140203',
			mid: '#4a0a0c',
			bottom: '#a83812',
			stars: 0,
			clouds: 'storm',
			flash,
		},
		camera: {
			angle: -0.45 + 0.7 * s,
			elevation: 0.14,
			distance: 11.9 - 1.3 * s,
			target: [0, 2.5, 0],
			fov: 51,
			roll: 0.018 * wave(t, 3.2),
			shake: 0.1,
		},
		boxes,
		// As placas de preço por cima das moedas, para não perder o texto.
		billboards: [...coins, ...tags],
		particles: [
			{kind: 'ember', count: 55, seed: 17, speed: 0.36, alpha: 0.8},
			{kind: 'paper', count: 20, seed: 23, speed: 0.42, alpha: 0.55},
			{kind: 'rain', count: 40, seed: 5, speed: 0.6, alpha: 0.22},
		],
		vignette: 0.78,
	};
};

const BUILDERS: Record<string, (frame: number, duration: number) => SceneSpec> = {
	// Nomes legados, mantidos para compatibilidade.
	cena1: buildCena1,
	cena2: buildCena2,
	cena3: buildCena3,
	cena4: buildCena4,
	cena5: buildCena5,
	cena6: buildCena6,
	// Nomes semânticos usados pela config dos vídeos.
	trono: buildCena1,
	inflacao: buildCena2,
	circulo: buildCena3,
	dignidade: buildCena4,
	cta: buildCena5,
	caos: buildCena6,
};

type Builder = (frame: number, duration: number) => SceneSpec;

export const getBuilder = (
	id: string,
	customBuilders?: Record<string, Builder>,
): Builder => {
	const builder = customBuilders?.[id] ?? BUILDERS[id];
	if (!builder) throw new Error(`Cena desconhecida: ${id}`);
	return builder;
};
