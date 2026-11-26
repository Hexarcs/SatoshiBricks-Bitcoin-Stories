import type {MetaScene, VideoMeta} from './types';

export const sceneAt = (meta: VideoMeta, frame: number): MetaScene => {
	const found = meta.scenes.find(
		(scene) =>
			frame >= scene.startFrame &&
			frame < scene.startFrame + scene.durationInFrames,
	);
	if (found) return found;
	return frame < 0 ? meta.scenes[0] : meta.scenes[meta.scenes.length - 1];
};
