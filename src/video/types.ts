export type OverlayLine = {
	text: string;
	accent?: boolean;
};

export type SceneOverlay = {
	lines: OverlayLine[];
	sub: string;
	accent: string;
	variant?: 'cta' | 'chaos';
};

export type SceneConfig = {
	id: string;
	builder: string;
	title: string;
	narration: string;
	overlay: SceneOverlay;
};

export type OutroConfig = {
	frames: number;
	logo: string;
	tagline: string;
};

export type VideoConfig = {
	schemaVersion: number;
	id: string;
	slug: string;
	title: string;
	kicker: string;
	width: number;
	height: number;
	fps: number;
	paddingFrames: number;
	/** Pasta pública de áudio, relativa a `public/`. Padrão: videos/<slug>/audio */
	audioDir?: string;
	/** Caminho do meta, relativo à raiz do projeto. Padrão: src/videos/<slug>/meta.json */
	metaFile?: string;
	/** Caminho do MP4 final, relativo à raiz. Padrão: out/<slug>.mp4 */
	output?: string;
	/** Stills de validação. `frame` absoluto ou `scene` + `at` (0..1). */
	validationFrames?: Array<{
		name: string;
		scene?: string;
		at?: number;
		frame?: number;
	}>;
	voice?: {
		id?: string;
		model?: string;
	};
	outro: OutroConfig;
	scenes: SceneConfig[];
};

export type MetaScene = {
	id: string;
	file: string;
	durationSeconds: number;
	durationInFrames: number;
	startFrame: number;
	startSeconds: number;
};

export type VideoMeta = {
	schemaVersion: number;
	slug: string;
	title: string;
	fps: number;
	paddingFrames: number;
	outroFrames: number;
	narrationFrames: number;
	totalFrames: number;
	totalSeconds: number;
	scenes: MetaScene[];
};
