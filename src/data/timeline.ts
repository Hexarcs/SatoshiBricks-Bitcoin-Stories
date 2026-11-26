import meta from '../data/audios-meta.json';

export type SceneMeta = {
	id: string;
	title: string;
	text: string;
	file: string;
	durationSeconds: number;
	durationInFrames: number;
	startFrame: number;
	startSeconds: number;
};

export const FPS: number = meta.fps;
export const SCENES: SceneMeta[] = meta.scenes;
export const OUTRO_FRAMES: number = meta.outroFrames;
export const NARRATION_FRAMES: number = meta.narrationFrames;
export const TOTAL_FRAMES: number = SCENES.reduce(
	(total, scene) => total + scene.durationInFrames,
	0,
) + OUTRO_FRAMES;

export const sceneAt = (frame: number): SceneMeta => {
	const found = SCENES.find(
		(scene) =>
			frame >= scene.startFrame &&
			frame < scene.startFrame + scene.durationInFrames,
	);
	return found ?? SCENES[0];
};
