import type {Box} from '../../engine/types';
import {
	bitcoinGlyph,
	box,
	PAL,
	tiles,
	worker,
} from '../../engine/kit';

export const WOOD = {
	deep: '#26160d',
	dark: '#3b2314',
	mid: '#4b2b17',
	light: '#6b3f22',
	glow: '#8a5a2b',
	paper: '#e6e1d1',
	paperShade: '#c9c2ad',
	ink: '#15100c',
	orange: '#f7931a',
	orangeLight: '#ffb340',
	green: '#7ed957',
	greenDark: '#3f7d2c',
	greenLight: '#b8f29a',
	red: '#d63b32',
	redDark: '#8f1f1f',
	teal: '#4ee0cf',
	gold: '#d5a43e',
	goldLight: '#ffd66b',
	metal: '#2b303a',
	metalLight: '#a8b1bd',
	stone: '#3e4556',
};

const underlay = (boxes: Box[], color: string) => {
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
};

export const woodFloor = (boxes: Box[]) => {
	underlay(boxes, WOOD.dark);
	boxes.push(...tiles(-6, 6, -5, 5, 1, [WOOD.mid, WOOD.dark, WOOD.light]));
	// Tapete central.
	boxes.push(
		box(0, 0.06, 0.1, 5.2, 0.03, 3.4, '#4a1e18', {
			faces: ['top'],
			noOutline: true,
		}),
		box(0, 0.075, 1.78, 5.2, 0.02, 0.12, WOOD.gold, {faces: ['top'], noOutline: true}),
		box(0, 0.075, -1.58, 5.2, 0.02, 0.12, WOOD.gold, {faces: ['top'], noOutline: true}),
		box(-2.54, 0.075, 0.1, 0.12, 0.02, 3.4, WOOD.gold, {faces: ['top'], noOutline: true}),
		box(2.54, 0.075, 0.1, 0.12, 0.02, 3.4, WOOD.gold, {faces: ['top'], noOutline: true}),
	);
};

export const woodWall = (boxes: Box[]) => {
	// Parede de tábuas ao fundo.
	for (let i = 0; i < 11; i++) {
		for (let j = 0; j < 8; j++) {
			const x = -5 + i;
			const y = 0.25 + j * 0.5;
			boxes.push(
				box(x, y, -3.8, 0.98, 0.48, 0.3, (i + j) % 3 === 0 ? WOOD.light : (i + j) % 3 === 1 ? WOOD.dark : WOOD.mid, {
					shade: 0.9 + ((i * 3 + j) % 4) * 0.03,
				}),
			);
		}
	}
	// Vigas horizontais.
	for (const y of [0.25, 1.5, 2.7, 3.9]) {
		boxes.push(box(0, y, -3.62, 10, 0.13, 0.2, WOOD.light));
	}
	// Prateleiras.
	const shelfYs = [1.55, 2.65, 3.65];
	for (const y of shelfYs) {
		boxes.push(box(0, y, -3.5, 9.5, 0.1, 0.55, WOOD.light));
	}
	const productColors = [WOOD.gold, WOOD.teal, WOOD.red, WOOD.paper, WOOD.green, WOOD.orange];
	for (let s = 0; s < shelfYs.length; s++) {
		for (let i = 0; i < 10; i++) {
			if ((i + s * 3) % 5 === 0) continue;
			const x = -4.2 + i * 0.92;
			const h = 0.28 + ((i + s) % 3) * 0.1;
			boxes.push(
				box(x, shelfYs[s] + 0.18 + h / 2, -3.22, 0.38, h, 0.3, productColors[(i + s) % productColors.length], {
					shade: 0.95 + ((i + s) % 3) * 0.05,
				}),
			);
			if ((i + s) % 4 === 0) {
				boxes.push(box(x, shelfYs[s] + 0.18 + h + 0.08, -3.22, 0.24, 0.12, 0.2, WOOD.goldLight));
			}
		}
	}
	// Placa grande com o símbolo ₿.
	boxes.push(
		box(0, 3.18, -3.55, 2.5, 1.0, 0.12, WOOD.ink),
		box(0, 3.72, -3.47, 2.6, 0.09, 0.12, WOOD.gold),
		box(0, 2.64, -3.47, 2.6, 0.09, 0.12, WOOD.gold),
		box(-1.28, 3.18, -3.47, 0.09, 1.1, 0.12, WOOD.gold),
		box(1.28, 3.18, -3.47, 0.09, 1.1, 0.12, WOOD.gold),
	);
	boxes.push(...bitcoinGlyph(0, 3.18, -3.47, 0.7, WOOD.orange, 0.025));
	// Luminárias pendentes.
	for (const x of [-2.75, 2.75]) {
		for (let k = 0; k < 5; k++) {
			boxes.push(box(x, 4.3 - k * 0.18, 0.7, 0.05, 0.16, 0.05, WOOD.metal));
		}
		boxes.push(
			box(x, 3.42, 0.7, 0.5, 0.3, 0.5, '#f4d38a', {shade: 1.25}),
			box(x, 3.4, 0.7, 0.32, 0.2, 0.32, '#fff2c4', {shade: 1.3}),
		);
	}
};

export const woodRoom = (boxes: Box[]) => {
	woodFloor(boxes);
	woodWall(boxes);
};

type MerchantOptions = {
	armL?: number;
	armR?: number;
	phone?: boolean;
	cap?: boolean;
	apron?: boolean;
	shirt?: string;
};

export const merchant = (opts: MerchantOptions = {}): Box[] => {
	const {
		armL = 0.1,
		armR = 0.1,
		phone = false,
		cap = true,
		apron = true,
		shirt = WOOD.dark,
	} = opts;
	const base = worker({
		shirt,
		pants: WOOD.deep,
		cap,
		armL,
		armR,
	});
	const extras: Box[] = [];
	if (apron) {
		extras.push(
			box(0, 1.16, 0.285, 0.74, 0.64, 0.04, WOOD.light),
			box(0, 1.52, 0.285, 0.36, 0.24, 0.04, WOOD.glow),
			box(0, 1.0, 0.31, 0.3, 0.1, 0.02, WOOD.dark),
			box(-0.2, 1.38, 0.315, 0.16, 0.1, 0.02, WOOD.gold),
			box(-0.2, 1.38, 0.33, 0.1, 0.04, 0.01, WOOD.ink, {noOutline: true}),
		);
	}
	extras.push(box(0.34, 2.12, 0.02, 0.04, 0.2, 0.04, WOOD.gold));
	if (phone) {
		extras.push(
			box(0.58, 1.05, 0.34, 0.22, 0.36, 0.06, WOOD.ink),
			box(0.58, 1.05, 0.38, 0.17, 0.28, 0.01, WOOD.teal),
			box(0.58, 1.02, 0.395, 0.12, 0.04, 0.01, WOOD.ink, {noOutline: true}),
			box(0.58, 1.12, 0.395, 0.12, 0.04, 0.01, WOOD.ink, {noOutline: true}),
		);
	}
	return base.concat(extras);
};

export const accountant = (): Box[] => {
	const base = worker({
		shirt: '#2b3a5a',
		pants: '#1d2433',
		cap: false,
		armL: 0.18,
		armR: 0.32,
	});
	const extras: Box[] = [
		box(0, 1.5, 0.26, 0.36, 0.12, 0.02, WOOD.paper),
		box(0, 1.25, 0.27, 0.16, 0.5, 0.02, WOOD.redDark),
		box(0, 1.55, 0.28, 0.12, 0.1, 0.03, WOOD.red),
		box(-0.16, 2.08, 0.36, 0.2, 0.16, 0.02, WOOD.ink),
		box(0.16, 2.08, 0.36, 0.2, 0.16, 0.02, WOOD.ink),
		box(-0.16, 2.08, 0.37, 0.14, 0.1, 0.01, '#bfe9e2'),
		box(0.16, 2.08, 0.37, 0.14, 0.1, 0.01, '#bfe9e2'),
		box(0, 2.08, 0.37, 0.06, 0.04, 0.02, WOOD.ink),
		box(0, 1.98, 0.36, 0.26, 0.05, 0.02, WOOD.deep),
		box(-0.34, 2.05, 0.0, 0.04, 0.18, 0.04, WOOD.gold),
	];
	return base.concat(extras);
};

export const customer = (): Box[] => {
	const person = merchant({
		shirt: '#2b5f8a',
		cap: true,
		apron: false,
		phone: true,
		armL: 0.1,
		armR: 0.48,
	});
	return person;
};

export const revenueBlock = (color = WOOD.green, scale = 1): Box[] => {
	return [
		box(0, 0, 0, 0.5 * scale, 0.16 * scale, 0.34 * scale, color),
		box(0, 0.07 * scale, 0, 0.5 * scale, 0.04 * scale, 0.34 * scale, WOOD.greenLight, {
			shade: 0.95,
		}),
		box(0, 0, 0.18 * scale, 0.28 * scale, 0.045 * scale, 0.01, WOOD.greenDark, {
			noOutline: true,
		}),
	];
};

export const chestLocked = (t: number): Box[] => {
	const shake = Math.sin(t * Math.PI * 2 * 7) * 0.012;
	const lockShake = Math.sin(t * Math.PI * 2 * 9) * 0.028;
	const out: Box[] = [
		box(0, 0.4, 0, 1.5, 0.8, 1.0, WOOD.light),
		box(0, 0.85, 0, 1.56, 0.26, 1.06, WOOD.mid),
		box(0, 0.94, 0, 1.4, 0.1, 0.9, WOOD.glow),
		box(0, 0.06, 0, 1.56, 0.12, 1.06, WOOD.deep),
		box(-0.55, 0.48, 0.51, 0.12, 0.78, 0.03, WOOD.gold),
		box(0.55, 0.48, 0.51, 0.12, 0.78, 0.03, WOOD.gold),
		box(0, 0.46, 0.51, 1.42, 0.08, 0.03, WOOD.gold),
		box(0, 0.62, 0.575, 0.34, 0.3, 0.12, WOOD.gold, {shade: 1.05}),
		box(0, 0.62, 0.64, 0.2, 0.16, 0.02, WOOD.deep, {noOutline: true}),
		box(-0.1 + lockShake, 0.85, 0.6, 0.06, 0.22, 0.06, WOOD.metalLight),
		box(0.1 + lockShake, 0.85, 0.6, 0.06, 0.22, 0.06, WOOD.metalLight),
		box(0 + lockShake, 0.97, 0.6, 0.26, 0.06, 0.06, WOOD.metalLight),
		box(0 + lockShake, 0.5, 0.64, 0.12, 0.05, 0.02, WOOD.red, {shade: 1.2, noOutline: true}),
	];
	// Correntes na frente e nas laterais.
	for (let i = -4; i <= 4; i++) {
		out.push(
			box(i * 0.18 + shake, 0.57, 0.535, 0.16, 0.075, 0.07, i % 2 === 0 ? WOOD.metal : WOOD.metalLight),
		);
	}
	for (const x of [-0.72, 0.72]) {
		for (let i = 0; i < 5; i++) {
			out.push(
				box(x + shake, 0.28 + i * 0.15, 0.54, 0.075, 0.15, 0.07, i % 2 === 0 ? WOOD.metalLight : WOOD.metal),
			);
		}
	}
	for (let i = -3; i <= 3; i++) {
		out.push(box(i * 0.22 + shake, 0.92, 0.535, 0.075, 0.16, 0.07, i % 2 === 0 ? WOOD.metal : WOOD.metalLight));
	}
	return out;
};

export const splitMachine = (t: number): Box[] => {
	const blade = 1.55 + Math.sin(t * Math.PI * 2 * 3.5) * 0.28;
	const out: Box[] = [
		box(0, 0.15, 0, 2.4, 0.3, 1.6, '#1b1f26'),
		box(0, 0.78, 0, 2.2, 1.05, 1.4, WOOD.metal),
		box(0, 1.4, 0, 1.9, 0.3, 1.2, WOOD.metalLight),
		box(0, 1.64, 0, 1.4, 0.3, 0.9, '#30363f'),
		box(0, 1.88, 0, 0.85, 0.3, 0.62, '#3a414c'),
		box(0, 1.98, 0, 0.5, 0.12, 0.42, '#0b0e12'),
		box(-0.52, 1.0, 0.71, 0.72, 0.46, 0.06, '#0b0e12'),
		box(-0.52, 1.0, 0.75, 0.58, 0.32, 0.02, WOOD.red, {shade: 1.12}),
		box(-0.62, 1.08, 0.77, 0.3, 0.04, 0.01, '#ffd2c8', {noOutline: true}),
		box(-0.62, 0.97, 0.77, 0.2, 0.04, 0.01, '#ffd2c8', {noOutline: true}),
		box(0, blade, 0.1, 1.05, 0.06, 0.82, '#c4c9d2', {shade: 1.1}),
		box(-1.15, 0.9, 0, 0.42, 0.2, 0.8, '#30363f'),
		box(1.15, 0.9, 0, 0.42, 0.2, 0.8, '#30363f'),
		box(0, 0.9, -0.85, 0.85, 0.2, 0.4, '#30363f'),
		box(0.82, 1.48, 0.71, 0.12, 0.12, 0.06, WOOD.red, {shade: 1.2}),
		box(-0.82, 1.48, 0.71, 0.12, 0.12, 0.06, WOOD.gold, {shade: 1.15}),
		box(0, 2.05, 0, 0.6, 0.05, 0.45, WOOD.orange, {shade: 1.1}),
	];
	// Dentes da engrenagem na lateral.
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2;
		out.push(
			box(-1.02 + Math.cos(a) * 0.18, 1.05 + Math.sin(a) * 0.18, 0.72, 0.12, 0.12, 0.05, WOOD.gold, {
				noOutline: true,
			}),
		);
	}
	return out;
};

export const booth = (accent = WOOD.red): Box[] => {
	return [
		box(0, 0.4, 0, 1.0, 0.8, 0.9, WOOD.deep),
		box(0, 0.86, 0, 1.1, 0.12, 1.0, WOOD.mid),
		box(0, 0.55, 0.46, 0.5, 0.14, 0.04, '#0b0e12'),
		box(0.35, 0.66, 0.47, 0.08, 0.08, 0.03, accent, {shade: 1.2, noOutline: true}),
		box(0, 0.95, 0, 0.9, 0.1, 0.8, accent),
		box(0, 1.05, 0, 0.24, 0.1, 0.24, WOOD.gold),
	];
};

export const ledgerDesk = (): Box[] => {
	const out: Box[] = [
		box(0, 0.88, 0, 2.8, 0.14, 1.2, WOOD.light),
		box(0, 0.96, 0, 2.7, 0.03, 1.1, WOOD.glow),
		box(-1.15, 0.42, -0.45, 0.12, 0.84, 0.12, WOOD.dark),
		box(1.15, 0.42, -0.45, 0.12, 0.84, 0.12, WOOD.dark),
		box(-1.15, 0.42, 0.45, 0.12, 0.84, 0.12, WOOD.dark),
		box(1.15, 0.42, 0.45, 0.12, 0.84, 0.12, WOOD.dark),
		// Livro-caixa aberto.
		box(-0.48, 1.01, 0.12, 0.9, 0.05, 0.7, WOOD.paper),
		box(0.48, 1.01, 0.12, 0.9, 0.05, 0.7, WOOD.paper),
		box(0, 1.03, 0.12, 0.08, 0.07, 0.72, WOOD.redDark),
		box(-0.48, 1.04, 0.12, 0.74, 0.02, 0.03, WOOD.paperShade, {noOutline: true}),
		box(0.48, 1.04, 0.12, 0.74, 0.02, 0.03, WOOD.paperShade, {noOutline: true}),
		// Calculadora.
		box(1.18, 1.0, 0.15, 0.62, 0.08, 0.8, WOOD.metal),
		box(1.18, 1.05, 0.15, 0.5, 0.02, 0.66, '#0f2024', {noOutline: true}),
		// Pastas e carimbo.
		box(-1.28, 1.0, 0.12, 0.5, 0.06, 0.72, WOOD.gold),
		box(-1.28, 1.05, 0.12, 0.5, 0.05, 0.72, WOOD.paper),
		box(0.92, 1.12, -0.18, 0.2, 0.2, 0.2, WOOD.deep),
		box(0.92, 1.26, -0.18, 0.1, 0.08, 0.1, WOOD.gold),
	];
	// Linhas do livro.
	for (const side of [-1, 1]) {
		for (let row = 0; row < 4; row++) {
			out.push(
				box(side * 0.48, 1.045, 0.38 - row * 0.16, 0.62, 0.012, 0.025, WOOD.stone, {
					noOutline: true,
				}),
				box(side * 0.56, 1.045, 0.38 - row * 0.16, 0.16, 0.012, 0.025, WOOD.ink, {
					noOutline: true,
				}),
			);
		}
	}
	// Botões da calculadora.
	for (let i = 0; i < 3; i++) {
		for (let j = 0; j < 3; j++) {
			out.push(
				box(1.02 + i * 0.16, 1.07, 0.0 + j * 0.18, 0.1, 0.02, 0.1, j === 2 ? WOOD.orange : WOOD.metalLight, {
					noOutline: true,
				}),
			);
		}
	}
	return out;
};

export const storeCounter = (): Box[] => {
	const out: Box[] = [
		box(0, 0.45, 0, 3.2, 0.9, 1.1, WOOD.dark),
		box(0, 0.95, 0, 3.3, 0.12, 1.2, WOOD.light),
		box(0, 0.95, 0.61, 3.3, 0.06, 0.04, WOOD.gold),
		box(0, 0.5, 0.56, 2.8, 0.5, 0.04, WOOD.mid),
		box(-0.9, 0.5, 0.58, 0.5, 0.34, 0.02, WOOD.deep),
		box(0.9, 0.5, 0.58, 0.5, 0.34, 0.02, WOOD.deep),
		// Estante de fundo.
		box(0, 1.35, -0.82, 3.0, 1.8, 0.26, WOOD.mid),
		box(0, 2.25, -0.82, 3.1, 0.12, 0.32, WOOD.light),
		box(0, 0.5, -0.82, 3.1, 0.12, 0.32, WOOD.light),
		// Vitrine de vidro com moedas.
		box(-0.92, 1.02, 0.2, 1.16, 0.08, 0.62, WOOD.metal),
		box(-0.92, 1.28, 0.2, 1.1, 0.44, 0.56, '#8ee6ee', {
			alpha: 0.24,
			noOutline: true,
		}),
		box(-0.92, 1.2, 0.2, 0.9, 0.05, 0.42, WOOD.gold),
		box(-1.12, 1.14, 0.2, 0.24, 0.08, 0.24, WOOD.orange, {shade: 1.1}),
		box(-0.78, 1.14, 0.2, 0.24, 0.08, 0.24, WOOD.orange, {shade: 1.1}),
		box(-0.95, 1.14, 0.38, 0.22, 0.06, 0.2, WOOD.goldLight),
		// Notebook com a loja.
		box(0.78, 1.02, 0.16, 0.94, 0.06, 0.62, WOOD.metal),
		box(0.78, 1.35, -0.02, 0.94, 0.64, 0.05, '#0b0e12'),
		box(0.78, 1.36, 0.015, 0.84, 0.54, 0.02, '#123a3e'),
		box(0.78, 1.6, 0.03, 0.8, 0.06, 0.01, '#1b2a2e'),
		box(0.5, 1.46, 0.03, 0.16, 0.12, 0.01, WOOD.orange),
		box(0.72, 1.46, 0.03, 0.16, 0.12, 0.01, WOOD.teal),
		box(0.94, 1.46, 0.03, 0.16, 0.12, 0.01, WOOD.gold),
		box(0.5, 1.3, 0.03, 0.16, 0.12, 0.01, WOOD.green),
		box(0.72, 1.3, 0.03, 0.16, 0.12, 0.01, WOOD.red),
		box(0.94, 1.3, 0.03, 0.16, 0.12, 0.01, WOOD.paper),
		box(0.78, 1.15, 0.03, 0.64, 0.06, 0.01, WOOD.orange, {shade: 1.1}),
		// Registradora e celular.
		box(1.55, 1.12, 0.2, 0.46, 0.26, 0.34, WOOD.metal),
		box(1.55, 1.28, 0.22, 0.3, 0.08, 0.22, '#4ee0cf', {noOutline: true}),
		box(1.55, 1.0, 0.48, 0.28, 0.42, 0.04, WOOD.ink),
		box(1.55, 1.0, 0.51, 0.22, 0.34, 0.01, '#d7fff9'),
	];
	// QR code estilizado no celular.
	for (let i = 0; i < 3; i++) {
		for (let j = 0; j < 3; j++) {
			if ((i + j) % 2 === 0) {
				out.push(box(1.49 + i * 0.06, 1.09 + j * 0.06, 0.52, 0.04, 0.04, 0.01, WOOD.ink, {noOutline: true}));
			}
		}
	}
	// Produtos na estante.
	const colors = [WOOD.gold, WOOD.teal, WOOD.red, WOOD.paper, WOOD.green, WOOD.orange];
	for (let i = 0; i < 7; i++) {
		const x = -1.1 + i * 0.38;
		const h = 0.22 + (i % 3) * 0.1;
		out.push(
			box(x, 1.0 + h / 2, -0.62, 0.28, h, 0.22, colors[i % colors.length], {
				shade: 0.95 + (i % 3) * 0.05,
			}),
		);
		out.push(
			box(x, 1.9 + h / 2, -0.62, 0.28, h, 0.22, colors[(i + 2) % colors.length], {
				shade: 0.95 + (i % 3) * 0.05,
			}),
		);
	}
	return out;
};

export const woodSign = (text = 'ABERTO'): Box[] => {
	return [
		box(0, 2.7, -0.2, 1.4, 0.6, 0.12, WOOD.deep),
		box(0, 2.7, -0.13, 1.5, 0.08, 0.1, WOOD.gold),
		box(0, 2.4, -0.13, 1.5, 0.08, 0.1, WOOD.gold),
	];
};

export const openChest = (): Box[] => {
	return [
		box(0, 0.36, 0, 1.6, 0.72, 1.1, WOOD.light),
		box(0, 0.73, 0, 1.66, 0.1, 1.16, WOOD.mid),
		box(0, 0.8, 0, 1.4, 0.06, 0.9, '#15100c', {
			faces: ['top'],
			noOutline: true,
		}),
		// Tampa aberta, de pé atrás do baú.
		box(0, 1.2, -0.48, 1.6, 0.95, 0.14, WOOD.light),
		box(0, 1.2, -0.4, 1.42, 0.72, 0.02, WOOD.glow),
		box(-0.55, 0.5, 0.56, 0.12, 0.8, 0.03, WOOD.gold),
		box(0.55, 0.5, 0.56, 0.12, 0.8, 0.03, WOOD.gold),
		box(0, 0.45, 0.56, 1.45, 0.08, 0.03, WOOD.gold),
		box(0, 0.06, 0, 1.66, 0.12, 1.16, WOOD.deep),
	];
};

type AgentOptions = {
	armL?: number;
	armR?: number;
	clipboard?: boolean;
	eyesClosed?: boolean;
	cap?: boolean;
};

export const agent = (opts: AgentOptions = {}): Box[] => {
	const {
		armL = 0.08,
		armR = 0.08,
		clipboard = false,
		eyesClosed = false,
		cap = true,
	} = opts;
	const base = worker({
		shirt: '#1f2a44',
		pants: '#151b2b',
		cap: false,
		armL,
		armR,
	});
	const extras: Box[] = [
		box(0, 1.25, 0.26, 0.16, 0.4, 0.02, '#111827'),
		box(0, 1.4, 0.27, 0.14, 0.14, 0.03, WOOD.gold),
		box(0, 0.95, 0.26, 0.9, 0.08, 0.03, '#111827'),
		box(-0.55, 1.45, 0.22, 0.12, 0.08, 0.2, WOOD.gold),
		box(0.55, 1.45, 0.22, 0.12, 0.08, 0.2, WOOD.gold),
	];
	if (cap) {
		extras.push(
			box(0, 2.46, 0, 0.82, 0.14, 0.78, '#1f2a44'),
			box(0, 2.4, 0.42, 0.64, 0.06, 0.26, '#111827'),
			box(0, 2.46, 0.4, 0.12, 0.08, 0.02, WOOD.gold),
		);
	}
	if (eyesClosed) {
		extras.push(
			box(-0.15, 2.08, 0.356, 0.13, 0.09, 0.012, PAL.skin, {noOutline: true}),
			box(0.15, 2.08, 0.356, 0.13, 0.09, 0.012, PAL.skin, {noOutline: true}),
			box(-0.15, 2.07, 0.364, 0.12, 0.022, 0.01, '#1d1712', {noOutline: true}),
			box(0.15, 2.07, 0.364, 0.12, 0.022, 0.01, '#1d1712', {noOutline: true}),
		);
	}
	if (clipboard) {
		extras.push(
			box(0.56, 1.05, 0.36, 0.38, 0.5, 0.04, WOOD.paper),
			box(0.56, 1.3, 0.38, 0.3, 0.05, 0.02, WOOD.gold),
			box(0.56, 1.08, 0.385, 0.28, 0.02, 0.01, WOOD.ink, {noOutline: true}),
			box(0.56, 0.98, 0.385, 0.2, 0.02, 0.01, WOOD.ink, {noOutline: true}),
			box(0.56, 1.2, 0.38, 0.05, 0.28, 0.01, WOOD.red, {noOutline: true}),
		);
	}
	return base.concat(extras);
};

export const tank = (t: number): Box[] => {
	const tread = (t * 3) % 1;
	const out: Box[] = [];
	for (const z of [-0.78, 0.78]) {
		out.push(box(0, 0.38, z, 3.6, 0.55, 0.62, '#20251f'));
		for (let i = -3; i <= 3; i++) {
			out.push(
				box(i * 0.46, 0.38, z, 0.34, 0.34, 0.66, i % 2 === 0 ? '#3a4034' : '#2a2f26'),
			);
		}
		for (let i = -6; i <= 6; i++) {
			out.push(
				box(i * 0.27 + tread * 0.27, 0.68, z, 0.18, 0.08, 0.66, '#151a14', {
					noOutline: true,
				}),
			);
		}
	}
	out.push(
		box(0, 0.95, 0, 3.1, 0.7, 1.5, '#4b5d3a'),
		box(-1.65, 0.95, 0, 0.5, 0.7, 1.35, '#3f4e31'),
		box(1.65, 0.95, 0, 0.5, 0.7, 1.35, '#3f4e31'),
		box(-1.9, 0.95, 0, 0.3, 0.55, 1.2, '#2f3a2a'),
		box(-0.1, 1.55, 0, 1.5, 0.58, 1.1, '#5c6b44'),
		box(-0.5, 1.9, 0, 0.6, 0.22, 0.5, '#3f4e31'),
		// Canhão apontando para a esquerda; sem disparo.
		box(-1.45, 1.62, 0, 1.2, 0.16, 0.16, '#2a2f26'),
		box(-2.15, 1.62, 0, 0.22, 0.22, 0.22, '#3a4034'),
		box(-1.4, 1.35, 0.58, 0.18, 0.18, 0.12, WOOD.orangeLight, {shade: 1.2}),
		box(0.6, 1.0, 0.76, 1.0, 0.18, 0.02, WOOD.orange),
		box(0.6, 1.0, -0.76, 1.0, 0.18, 0.02, WOOD.orange),
		box(0.9, 2.2, 0, 0.05, 0.5, 0.05, '#20251f'),
		box(0.9, 2.48, 0, 0.12, 0.12, 0.12, WOOD.orangeLight, {shade: 1.2}),
	);
	return out;
};

export const shopFacade = (): Box[] => {
	const out: Box[] = [box(0, 1.9, -3.85, 9.5, 3.8, 0.4, WOOD.dark)];
	for (let i = 0; i < 10; i++) {
		out.push(
			box(-4.5 + i, 1.9, -3.62, 0.95, 3.7, 0.12, i % 2 === 0 ? WOOD.mid : WOOD.light, {
				shade: 0.9,
			}),
		);
	}
	// Porta com moldura dourada.
	out.push(
		box(0, 1.15, -3.6, 1.6, 2.3, 0.14, WOOD.deep),
		box(-0.86, 1.15, -3.58, 0.12, 2.4, 0.18, WOOD.gold),
		box(0.86, 1.15, -3.58, 0.12, 2.4, 0.18, WOOD.gold),
		box(0, 2.35, -3.58, 1.84, 0.12, 0.18, WOOD.gold),
		box(0.42, 1.05, -3.5, 0.1, 0.1, 0.04, WOOD.gold),
	);
	// Vitrines.
	for (const x of [-2.6, 2.6]) {
		out.push(
			box(x, 1.9, -3.6, 1.7, 1.0, 0.06, '#4ee0cf', {alpha: 0.7, shade: 1.05}),
			box(x, 1.35, -3.55, 1.86, 0.1, 0.1, WOOD.gold),
			box(x, 2.45, -3.55, 1.86, 0.1, 0.1, WOOD.gold),
		);
	}
	// Placa com ₿.
	out.push(
		box(0, 3.15, -3.56, 3.1, 0.8, 0.12, WOOD.ink),
		box(0, 3.6, -3.5, 3.2, 0.08, 0.12, WOOD.gold),
		box(0, 2.7, -3.5, 3.2, 0.08, 0.12, WOOD.gold),
		box(-1.6, 3.15, -3.5, 0.08, 0.9, 0.12, WOOD.gold),
		box(1.6, 3.15, -3.5, 0.08, 0.9, 0.12, WOOD.gold),
	);
	out.push(...bitcoinGlyph(0, 3.15, -3.48, 0.62, WOOD.orange, 0.02));
	return out;
};

export const barricade = (): Box[] => {
	const out: Box[] = [];
	for (let i = 0; i < 7; i++) {
		out.push(
			box(-0.9 + i * 0.3, 0.5, 0, 0.3, 0.3, 0.14, i % 2 === 0 ? WOOD.orange : WOOD.paper),
		);
	}
	out.push(
		box(-1.0, 0.2, 0, 0.1, 0.4, 0.1, WOOD.dark),
		box(1.0, 0.2, 0, 0.1, 0.4, 0.1, WOOD.dark),
		box(-1.0, 0.02, 0, 0.3, 0.06, 0.3, WOOD.dark),
		box(1.0, 0.02, 0, 0.3, 0.06, 0.3, WOOD.dark),
	);
	return out;
};

export const coffeeCup = (): Box[] => {
	return [
		box(0, 0.1, 0, 0.2, 0.2, 0.2, '#efe9d8'),
		box(0, 0.21, 0, 0.16, 0.02, 0.16, '#6b3f22'),
		box(0.12, 0.1, 0, 0.04, 0.1, 0.06, '#efe9d8'),
		box(0, 0.18, 0, 0.14, 0.03, 0.14, '#8a5a2b', {noOutline: true}),
	];
};

export const plant = (): Box[] => {
	return [
		box(0, 0.15, 0, 0.3, 0.3, 0.3, '#b56a2c'),
		box(0, 0.32, 0, 0.36, 0.06, 0.36, '#8a5a2b'),
		box(0, 0.5, 0, 0.4, 0.28, 0.4, WOOD.green),
		box(-0.14, 0.68, 0, 0.24, 0.18, 0.24, WOOD.greenDark),
		box(0.14, 0.66, 0.05, 0.2, 0.16, 0.2, WOOD.green),
		box(0, 0.72, -0.12, 0.18, 0.14, 0.18, WOOD.greenLight),
	];
};

export const doorFrame = (): Box[] => {
	return [
		box(-0.7, 1.25, 0, 0.16, 2.5, 0.2, WOOD.light),
		box(0.7, 1.25, 0, 0.16, 2.5, 0.2, WOOD.light),
		box(0, 2.52, 0, 1.56, 0.16, 0.2, WOOD.gold),
		box(0, 2.8, 0, 1.2, 0.34, 0.1, WOOD.deep),
		box(0, 2.8, 0.06, 0.7, 0.16, 0.02, WOOD.green, {noOutline: true}),
	];
};
