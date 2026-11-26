export type Vec3 = [number, number, number];

export type FaceName = 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right';

export type Box = {
	x: number;
	y: number;
	z: number;
	sx: number;
	sy: number;
	sz: number;
	color: string;
	/** Extra brightness multiplier. */
	shade?: number;
	/** Draw only these faces (defaults to all camera-facing faces). */
	faces?: FaceName[];
	noOutline?: boolean;
	alpha?: number;
	/** Draw this box before the sorted scene (used for the ground base). */
	underlay?: boolean;
};

export type Camera = {
	angle: number;
	elevation: number;
	distance: number;
	target: Vec3;
	fov?: number;
	roll?: number;
	shake?: number;
};

export type Sky = {
	top: string;
	mid: string;
	bottom: string;
	stars?: number;
	clouds?: 'none' | 'soft' | 'storm';
	sun?: {
		x: number; // 0..1
		y: number; // 0..1
		radius: number; // fraction of height
		color: string;
		glow: string;
	};
	flash?: number; // 0..1 white/red pulse
};

export type CoinBillboard = {
	kind: 'coin';
	x: number;
	y: number;
	z: number;
	size: number;
	spin: number;
	tone?: 'gold' | 'red' | 'dark' | 'green';
	alpha?: number;
	cracked?: boolean;
};

export type TagBillboard = {
	kind: 'tag';
	x: number;
	y: number;
	z: number;
	text: string;
	size: number;
	color?: string;
	background?: string;
	border?: string;
	rotation?: number;
	alpha?: number;
	mono?: boolean;
};

export type TextBillboard = {
	kind: 'text';
	x: number;
	y: number;
	z: number;
	text: string;
	size: number;
	color: string;
	alpha?: number;
	mono?: boolean;
};

export type LineBillboard = {
	kind: 'line';
	a: Vec3;
	b: Vec3;
	color: string;
	width?: number;
	alpha?: number;
	dashed?: boolean;
	glow?: boolean;
};

export type Billboard = CoinBillboard | TagBillboard | TextBillboard | LineBillboard;

export type ParticleKind = {
	kind: 'dust' | 'paper' | 'ember' | 'rain' | 'confetti' | 'leaf';
	count: number;
	color?: string;
	seed?: number;
	speed?: number;
	alpha?: number;
};

export type SceneSpec = {
	sky: Sky;
	camera: Camera;
	boxes: Box[];
	billboards?: Billboard[];
	particles?: ParticleKind[];
	vignette?: number;
	scanlines?: number;
};
