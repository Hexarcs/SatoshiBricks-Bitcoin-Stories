import type {
	Billboard,
	Box,
	Camera,
	CoinBillboard,
	FaceName,
	LineBillboard,
	ParticleKind,
	SceneSpec,
	Sky,
	TagBillboard,
	TextBillboard,
	Vec3,
} from './types';
import {shadeColor, withAlpha} from './color';

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: Vec3): Vec3 => {
	const l = length(a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const rand = (i: number, seed = 0) => {
	const x = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453;
	return x - Math.floor(x);
};

type CamBasis = {
	pos: Vec3;
	forward: Vec3;
	right: Vec3;
	up: Vec3;
	focal: number;
	cx: number;
	cy: number;
	viewDir: Vec3;
};

const makeCamera = (cam: Camera, width: number, height: number, frame: number): CamBasis => {
	const shake = cam.shake ?? 0;
	const jx = (Math.sin(frame * 2.1) + Math.sin(frame * 5.3) * 0.55) * shake;
	const jy = (Math.cos(frame * 1.7) + Math.sin(frame * 4.1) * 0.4) * shake * 0.7;
	const jz = Math.sin(frame * 3.1) * shake * 0.4;
	const target: Vec3 = [cam.target[0] + jx, cam.target[1] + jy, cam.target[2] + jz];
	const angle = cam.angle + Math.sin(frame * 0.7) * shake * 0.06;
	const elev = cam.elevation;
	const dist = cam.distance;
	const pos: Vec3 = [
		target[0] + Math.sin(angle) * Math.cos(elev) * dist,
		target[1] + Math.sin(elev) * dist,
		target[2] + Math.cos(angle) * Math.cos(elev) * dist,
	];
	const forward = normalize(sub(target, pos));
	let right = normalize(cross(forward, [0, 1, 0]));
	let up = cross(right, forward);
	const roll = (cam.roll ?? 0) + Math.sin(frame * 1.3) * shake * 0.05;
	if (roll !== 0) {
		const c = Math.cos(roll);
		const s = Math.sin(roll);
		const r2: Vec3 = [
			right[0] * c + up[0] * s,
			right[1] * c + up[1] * s,
			right[2] * c + up[2] * s,
		];
		const u2: Vec3 = [
			up[0] * c - right[0] * s,
			up[1] * c - right[1] * s,
			up[2] * c - right[2] * s,
		];
		right = r2;
		up = u2;
	}
	const fov = cam.fov ?? 50;
	const focal = height / (2 * Math.tan((fov * Math.PI) / 360));
	return {
		pos,
		forward,
		right,
		up,
		focal,
		cx: width / 2,
		cy: height * 0.55,
		viewDir: forward,
	};
};

type Projected = {x: number; y: number; depth: number};

const project = (cam: CamBasis, p: Vec3): Projected | null => {
	const rel = sub(p, cam.pos);
	const depth = dot(rel, cam.forward);
	if (depth < 0.35) return null;
	const inv = cam.focal / depth;
	return {
		x: cam.cx + dot(rel, cam.right) * inv,
		y: cam.cy - dot(rel, cam.up) * inv,
		depth,
	};
};

const FACE_DEFS: Record<
	FaceName,
	{normal: Vec3; shade: number; corners: Array<[number, number, number]>}
> = {
	top: {
		normal: [0, 1, 0],
		shade: 1,
		corners: [
			[-1, 1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[-1, 1, 1],
		],
	},
	bottom: {
		normal: [0, -1, 0],
		shade: 0.4,
		corners: [
			[-1, -1, 1],
			[1, -1, 1],
			[1, -1, -1],
			[-1, -1, -1],
		],
	},
	front: {
		normal: [0, 0, 1],
		shade: 0.9,
		corners: [
			[-1, -1, 1],
			[1, -1, 1],
			[1, 1, 1],
			[-1, 1, 1],
		],
	},
	back: {
		normal: [0, 0, -1],
		shade: 0.56,
		corners: [
			[1, -1, -1],
			[-1, -1, -1],
			[-1, 1, -1],
			[1, 1, -1],
		],
	},
	right: {
		normal: [1, 0, 0],
		shade: 0.72,
		corners: [
			[1, -1, 1],
			[1, -1, -1],
			[1, 1, -1],
			[1, 1, 1],
		],
	},
	left: {
		normal: [-1, 0, 0],
		shade: 0.55,
		corners: [
			[-1, -1, -1],
			[-1, -1, 1],
			[-1, 1, 1],
			[-1, 1, -1],
		],
	},
};

const ALL_FACES: FaceName[] = ['top', 'bottom', 'front', 'back', 'right', 'left'];

type FaceDraw = {
	points: Array<[number, number]>;
	depth: number;
	color: string;
	alpha: number;
	outline: boolean;
	area: number;
};

const polyArea = (pts: Array<[number, number]>) => {
	let a = 0;
	for (let i = 0; i < pts.length; i++) {
		const p = pts[i];
		const q = pts[(i + 1) % pts.length];
		a += p[0] * q[1] - q[0] * p[1];
	}
	return Math.abs(a) / 2;
};

const boxFaces = (cam: CamBasis, box: Box): FaceDraw[] => {
	const faces = box.faces ?? ALL_FACES;
	const out: FaceDraw[] = [];
	const hx = box.sx / 2;
	const hy = box.sy / 2;
	const hz = box.sz / 2;
	for (const faceName of faces) {
		const def = FACE_DEFS[faceName];
		const center: Vec3 = [
			box.x + def.normal[0] * hx,
			box.y + def.normal[1] * hy,
			box.z + def.normal[2] * hz,
		];
		if (dot(def.normal, sub(cam.pos, center)) <= 0.0001) continue;
		const pts: Array<[number, number]> = [];
		let depthSum = 0;
		let ok = true;
		for (const corner of def.corners) {
			const world: Vec3 = [
				box.x + corner[0] * hx,
				box.y + corner[1] * hy,
				box.z + corner[2] * hz,
			];
			const p = project(cam, world);
			if (!p) {
				ok = false;
				break;
			}
			pts.push([p.x, p.y]);
			depthSum += p.depth;
		}
		if (!ok) continue;
		const area = polyArea(pts);
		if (area < 0.4) continue;
		const depth = depthSum / pts.length;
		const fog = clamp(1 - (depth - 7) / 55, 0.82, 1);
		const color = shadeColor(
			box.color,
			def.shade * (box.shade ?? 1) * fog,
		);
		out.push({
			points: pts,
			depth,
			color,
			alpha: box.alpha ?? 1,
			outline: !box.noOutline && area > 45,
			area,
		});
	}
	return out;
};

const drawSky = (
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	sky: Sky,
	frame: number,
) => {
	const g = ctx.createLinearGradient(0, 0, 0, height);
	g.addColorStop(0, sky.top);
	g.addColorStop(0.56, sky.mid);
	g.addColorStop(1, sky.bottom);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, width, height);

	if (sky.sun) {
		const sx = sky.sun.x * width;
		const sy = sky.sun.y * height;
		const r = sky.sun.radius * height;
		const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
		glow.addColorStop(0, withAlpha(sky.sun.glow, 0.55));
		glow.addColorStop(0.55, withAlpha(sky.sun.glow, 0.16));
		glow.addColorStop(1, withAlpha(sky.sun.glow, 0));
		ctx.fillStyle = glow;
		ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
		ctx.beginPath();
		ctx.arc(sx, sy, r * 0.22, 0, Math.PI * 2);
		ctx.fillStyle = sky.sun.color;
		ctx.fill();
	}

	if (sky.stars && sky.stars > 0) {
		for (let i = 0; i < sky.stars; i++) {
			const x = rand(i, 41) * width;
			const y = rand(i, 77) * height * 0.62;
			const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.03 + i * 1.7));
			ctx.fillStyle = `rgba(255, 246, 220, ${0.18 + twinkle * 0.5})`;
			const size = 1 + rand(i, 12) * 2.2;
			ctx.fillRect(x, y, size, size);
		}
	}

	const clouds = sky.clouds ?? 'none';
	if (clouds !== 'none') {
		const count = clouds === 'storm' ? 7 : 5;
		for (let i = 0; i < count; i++) {
			const x = (rand(i, 19) * 1.15 - 0.07) * width + Math.sin(frame * 0.002 + i) * 18;
			const y = (0.08 + rand(i, 23) * 0.4) * height;
			const r = (clouds === 'storm' ? 0.2 : 0.14) * height * (0.6 + rand(i, 31) * 0.8);
			const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
			if (clouds === 'storm') {
				cloud.addColorStop(0, 'rgba(22, 10, 14, 0.62)');
				cloud.addColorStop(1, 'rgba(22, 10, 14, 0)');
			} else {
				cloud.addColorStop(0, 'rgba(255, 243, 222, 0.16)');
				cloud.addColorStop(1, 'rgba(255, 243, 222, 0)');
			}
			ctx.fillStyle = cloud;
			ctx.beginPath();
			ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
			ctx.fill();
		}
	}
};

const drawLightning = (ctx: CanvasRenderingContext2D, width: number, height: number, frame: number, intensity: number) => {
	if (intensity <= 0.01) return;
	const baseX = (0.16 + rand(frame, 3) * 0.68) * width;
	ctx.save();
	ctx.strokeStyle = `rgba(255, 232, 205, ${0.35 + intensity * 0.55})`;
	ctx.lineWidth = 3 + intensity * 6;
	ctx.shadowColor = '#ffd9a8';
	ctx.shadowBlur = 30;
	ctx.beginPath();
	ctx.moveTo(baseX, 0);
	let x = baseX;
	let y = 0;
	let step = 0;
	while (y < height * 0.56) {
		x += Math.sin(step * 2.3 + frame) * 32;
		y += 42 + rand(step, 7) * 46;
		ctx.lineTo(x, y);
		step++;
	}
	ctx.stroke();
	ctx.lineWidth = 1.5 + intensity * 2;
	ctx.beginPath();
	ctx.moveTo(baseX + 10, height * 0.2);
	ctx.lineTo(baseX - 60, height * 0.3);
	ctx.lineTo(baseX - 100, height * 0.38);
	ctx.stroke();
	ctx.restore();
};

const roundRect = (
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) => {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
};

const bitcoinPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
	// B em blocos, a mesma linguagem do logotipo/engrenagem.
	const u = s / 256;
	const rect = (px: number, py: number, w: number, h: number) => {
		ctx.fillRect(cx + (px + w / 2 - 128) * u, cy - (128 - (py + h / 2)) * u, w * u, h * u);
	};
	rect(88, 72, 24, 112);
	rect(112, 72, 55, 22);
	rect(145, 94, 22, 34);
	rect(112, 117, 55, 22);
	rect(145, 139, 22, 32);
	rect(112, 160, 55, 24);
	rect(108, 46, 16, 26);
	rect(136, 46, 16, 26);
	rect(108, 184, 16, 26);
	rect(136, 184, 16, 26);
};

const coinTone = (tone: CoinBillboard['tone']) => {
	switch (tone) {
		case 'red':
			return {rim: '#7c140f', face: '#d63b32', light: '#ff8a6a', glyph: '#2d0705'};
		case 'dark':
			return {rim: '#2a2528', face: '#5c5357', light: '#94888a', glyph: '#171215'};
		case 'green':
			return {rim: '#1c5a35', face: '#4b994f', light: '#a8e6a8', glyph: '#0f2d18'};
		default:
			return {rim: '#9a6208', face: '#f7931a', light: '#ffd66b', glyph: '#3b2314'};
	}
};

const drawCoin = (ctx: CanvasRenderingContext2D, cam: CamBasis, coin: CoinBillboard) => {
	const p = project(cam, [coin.x, coin.y, coin.z]);
	if (!p) return;
	const px = clamp((coin.size * cam.focal) / p.depth, 8, 520);
	if (px < 9) return;
	const tone = coinTone(coin.tone);
	const sx = Math.max(0.16, Math.abs(Math.cos(coin.spin)));
	ctx.save();
	ctx.globalAlpha = coin.alpha ?? 1;
	ctx.translate(p.x, p.y);
	ctx.scale(sx, 1);
	ctx.shadowColor = withAlpha(tone.light, 0.5);
	ctx.shadowBlur = px * 0.28;

	ctx.beginPath();
	ctx.arc(0, 0, px * 0.5, 0, Math.PI * 2);
	ctx.fillStyle = tone.rim;
	ctx.fill();

	ctx.shadowBlur = 0;
	ctx.beginPath();
	ctx.arc(0, 0, px * 0.42, 0, Math.PI * 2);
	const grad = ctx.createRadialGradient(-px * 0.12, -px * 0.16, 0, 0, 0, px * 0.46);
	grad.addColorStop(0, tone.light);
	grad.addColorStop(0.6, tone.face);
	grad.addColorStop(1, tone.rim);
	ctx.fillStyle = grad;
	ctx.fill();

	ctx.lineWidth = Math.max(1.5, px * 0.025);
	ctx.strokeStyle = withAlpha(tone.light, 0.75);
	ctx.beginPath();
	ctx.arc(0, 0, px * 0.36, 0, Math.PI * 2);
	ctx.stroke();

	ctx.fillStyle = tone.glyph;
	bitcoinPath(ctx, 0, 0, px * 0.5);

	if (coin.cracked) {
		ctx.strokeStyle = 'rgba(20, 8, 8, 0.85)';
		ctx.lineWidth = Math.max(1.5, px * 0.03);
		ctx.beginPath();
		ctx.moveTo(-px * 0.28, -px * 0.42);
		ctx.lineTo(-px * 0.08, -px * 0.12);
		ctx.lineTo(-px * 0.18, px * 0.06);
		ctx.lineTo(px * 0.04, px * 0.36);
		ctx.stroke();
	}

	ctx.restore();
};

const drawTag = (ctx: CanvasRenderingContext2D, cam: CamBasis, tag: TagBillboard) => {
	const p = project(cam, [tag.x, tag.y, tag.z]);
	if (!p) return;
	const worldPx = (tag.size * cam.focal) / p.depth;
	const fontSize = clamp(worldPx * 0.52, 16, 74);
	const padX = fontSize * 0.45;
	const padY = fontSize * 0.26;
	ctx.save();
	ctx.globalAlpha = tag.alpha ?? 1;
	ctx.translate(p.x, p.y);
	ctx.rotate(tag.rotation ?? 0);
	ctx.font = `900 ${fontSize}px "Liberation Sans Narrow", "DejaVu Sans", sans-serif`;
	const textWidth = ctx.measureText(tag.text).width;
	const w = textWidth + padX * 2;
	const h = fontSize + padY * 2;
	ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
	ctx.shadowBlur = fontSize * 0.5;
	ctx.shadowOffsetY = fontSize * 0.16;

	roundRect(ctx, -w / 2, -h / 2, w, h, fontSize * 0.2);
	ctx.fillStyle = tag.background ?? 'rgba(12, 10, 16, 0.9)';
	ctx.fill();
	ctx.shadowBlur = 0;
	ctx.shadowOffsetY = 0;
	ctx.lineWidth = Math.max(1.5, fontSize * 0.05);
	ctx.strokeStyle = tag.border ?? '#d5a43e';
	ctx.stroke();

	ctx.fillStyle = tag.color ?? '#fff3d6';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillText(tag.text, 0, fontSize * 0.03);
	ctx.restore();
};

const drawText = (ctx: CanvasRenderingContext2D, cam: CamBasis, text: TextBillboard) => {
	const p = project(cam, [text.x, text.y, text.z]);
	if (!p) return;
	const fontSize = clamp((text.size * cam.focal) / p.depth, 12, 140);
	ctx.save();
	ctx.globalAlpha = text.alpha ?? 1;
	ctx.font = `900 ${fontSize}px "Liberation Sans Narrow", "DejaVu Sans", sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
	ctx.shadowBlur = fontSize * 0.4;
	ctx.fillStyle = text.color;
	ctx.fillText(text.text, p.x, p.y);
	ctx.restore();
};

const drawLine = (ctx: CanvasRenderingContext2D, cam: CamBasis, line: LineBillboard) => {
	const a = project(cam, line.a);
	const b = project(cam, line.b);
	if (!a || !b) return;
	const avg = (a.depth + b.depth) / 2;
	ctx.save();
	ctx.globalAlpha = line.alpha ?? 1;
	ctx.strokeStyle = line.color;
	ctx.lineWidth = clamp(((line.width ?? 2) * cam.focal) / avg / 150, 1, 10);
	if (line.glow) {
		ctx.shadowColor = line.color;
		ctx.shadowBlur = 16;
	}
	if (line.dashed) ctx.setLineDash([8, 10]);
	ctx.beginPath();
	ctx.moveTo(a.x, a.y);
	ctx.lineTo(b.x, b.y);
	ctx.stroke();
	ctx.restore();
};

const drawBillboard = (ctx: CanvasRenderingContext2D, cam: CamBasis, b: Billboard) => {
	switch (b.kind) {
		case 'coin':
			drawCoin(ctx, cam, b);
			break;
		case 'tag':
			drawTag(ctx, cam, b);
			break;
		case 'text':
			drawText(ctx, cam, b);
			break;
		case 'line':
			drawLine(ctx, cam, b);
			break;
	}
};

const drawParticleField = (
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	field: ParticleKind,
	frame: number,
) => {
	const seed = field.seed ?? 1;
	const speed = field.speed ?? 0.2;
	const alpha = field.alpha ?? 0.7;
	const u = width / 1080;
	const color = field.color ?? '#ffd66b';

	for (let i = 0; i < field.count; i++) {
		const bx = rand(i, seed);
		const by = rand(i + 91, seed + 5);
		const wobble = Math.sin(frame * 0.035 + i * 1.9) * 0.016;

		if (field.kind === 'dust') {
			const p = (by + frame * speed * 0.016 + i * 0.013) % 1;
			const x = (bx + wobble) * width;
			const y = (1 - p) * height;
			const size = (1.6 + rand(i, seed + 9) * 4.2) * u;
			ctx.globalAlpha = alpha * (0.35 + rand(i, seed + 13) * 0.65);
			ctx.fillStyle = color;
			ctx.fillRect(x, y, size, size);
		} else if (field.kind === 'ember') {
			const p = (by + frame * speed * 0.02 + i * 0.009) % 1;
			const x = (bx + wobble * 1.8) * width;
			const y = (1 - p) * height;
			const size = (2 + rand(i, seed + 3) * 4) * u;
			ctx.globalAlpha = alpha * (0.3 + rand(i, seed + 7) * 0.7);
			ctx.fillStyle = i % 3 === 0 ? '#ffd66b' : i % 3 === 1 ? '#ff7a3c' : '#d63b32';
			ctx.fillRect(x, y, size, size);
			ctx.fillRect(x + size * 1.5, y + size * 0.8, size * 0.7, size * 0.7);
		} else if (field.kind === 'paper') {
			const p = (by + frame * speed * 0.016 + i * 0.011) % 1;
			const x = (bx + Math.sin(frame * 0.03 + i) * 0.04) * width;
			const y = p * height;
			const w = 9 * u;
			const h = 13 * u;
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(Math.sin(frame * 0.04 + i * 2.1) * 0.8);
			ctx.globalAlpha = alpha * (0.45 + rand(i, seed + 3) * 0.55);
			ctx.fillStyle = i % 6 === 0 ? '#9dc26d' : '#efe9d8';
			ctx.fillRect(-w / 2, -h / 2, w, h);
			ctx.fillStyle = 'rgba(80, 70, 60, 0.45)';
			ctx.fillRect(-w / 2, -h / 6, w, 1.2 * u);
			ctx.fillRect(-w / 2, h / 6, w * 0.7, 1.2 * u);
			ctx.restore();
		} else if (field.kind === 'rain') {
			const p = (by + frame * speed * 0.045 + i * 0.02) % 1;
			const x = (bx + wobble * 0.5) * width;
			const y = p * height;
			ctx.globalAlpha = alpha;
			ctx.strokeStyle = '#cfd8ff';
			ctx.lineWidth = 1.2 * u;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x - 4 * u, y + 18 * u);
			ctx.stroke();
		} else if (field.kind === 'confetti') {
			const p = (by + frame * speed * 0.018 + i * 0.014) % 1;
			const x = (bx + Math.sin(frame * 0.04 + i) * 0.03) * width;
			const y = p * height;
			const size = (4 + rand(i, seed + 4) * 5) * u;
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(frame * 0.05 + i);
			ctx.globalAlpha = alpha * (0.55 + rand(i, seed + 8) * 0.45);
			ctx.fillStyle = ['#f7931a', '#ffd66b', '#4ee0cf', '#ff6b5a'][i % 4];
			ctx.fillRect(-size / 2, -size / 4, size, size / 2);
			ctx.restore();
		} else if (field.kind === 'leaf') {
			const p = (by + frame * speed * 0.014 + i * 0.012) % 1;
			const x = (bx + Math.sin(frame * 0.03 + i * 1.7) * 0.05) * width;
			const y = p * height;
			const size = (4 + rand(i, seed + 5) * 4) * u;
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(Math.sin(frame * 0.05 + i) * 1.2);
			ctx.globalAlpha = alpha * (0.4 + rand(i, seed + 10) * 0.6);
			ctx.fillStyle = i % 3 === 0 ? '#a8e6a8' : i % 3 === 1 ? '#6cae3b' : '#4b994f';
			ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
			ctx.restore();
		}
	}
	ctx.globalAlpha = 1;
};

export const drawScene = (
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	spec: SceneSpec,
	frame: number,
) => {
	ctx.clearRect(0, 0, width, height);
	ctx.imageSmoothingEnabled = false;
	drawSky(ctx, width, height, spec.sky, frame);
	drawLightning(ctx, width, height, frame, spec.sky.flash ?? 0);

	const cam = makeCamera(spec.camera, width, height, frame);

	const underlay: FaceDraw[] = [];
	const normal: FaceDraw[] = [];
	for (const box of spec.boxes) {
		const faces = boxFaces(cam, box);
		if (box.underlay) {
			underlay.push(...faces);
		} else {
			normal.push(...faces);
		}
	}
	underlay.sort((a, b) => b.depth - a.depth);
	normal.sort((a, b) => b.depth - a.depth);

	const paintFaces = (list: FaceDraw[]) => {
		for (const face of list) {
			ctx.globalAlpha = face.alpha;
			ctx.beginPath();
			ctx.moveTo(face.points[0][0], face.points[0][1]);
			for (let i = 1; i < face.points.length; i++) {
				ctx.lineTo(face.points[i][0], face.points[i][1]);
			}
			ctx.closePath();
			ctx.fillStyle = face.color;
			ctx.fill();
			if (face.outline) {
				ctx.lineWidth = 1.15;
				ctx.strokeStyle = 'rgba(8, 9, 14, 0.34)';
				ctx.stroke();
			}
		}
		ctx.globalAlpha = 1;
	};
	paintFaces(underlay);
	paintFaces(normal);

	for (const b of spec.billboards ?? []) {
		drawBillboard(ctx, cam, b);
	}

	for (const field of spec.particles ?? []) {
		drawParticleField(ctx, width, height, field, frame);
	}

	// Vinheta.
	const vignette = spec.vignette ?? 0.45;
	if (vignette > 0) {
		const vg = ctx.createRadialGradient(
			width / 2,
			height * 0.47,
			height * 0.18,
			width / 2,
			height * 0.47,
			height * 0.72,
		);
		vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
		vg.addColorStop(1, `rgba(0, 0, 0, ${vignette})`);
		ctx.fillStyle = vg;
		ctx.fillRect(0, 0, width, height);
	}

	if (spec.scanlines && spec.scanlines > 0) {
		ctx.fillStyle = `rgba(0, 0, 0, ${spec.scanlines})`;
		for (let y = 0; y < height; y += 4) {
			ctx.fillRect(0, y, width, 1);
		}
	}

	if (spec.sky.flash && spec.sky.flash > 0) {
		ctx.fillStyle = `rgba(255, 224, 196, ${clamp(spec.sky.flash * 0.55, 0, 0.8)})`;
		ctx.fillRect(0, 0, width, height);
	}
};
