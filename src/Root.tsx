import {Composition} from 'remotion';
import {ReiDaImpressora} from './ReiDaImpressora';
import meta from './data/audios-meta.json';

// Soma exata das 6 cenas (duração do MP3 medida com ffprobe + 12 frames
// de respiro em cada uma) + os 60 frames (2 s) finais da Hexarcs.
const narrationFrames = meta.scenes.reduce(
	(total, scene) => total + scene.durationInFrames,
	0,
);
export const COMPOSITION_DURATION = narrationFrames + meta.outroFrames;

export const RemotionRoot = () => {
	return (
		<Composition
			id="ReiDaImpressora"
			component={ReiDaImpressora}
			durationInFrames={COMPOSITION_DURATION}
			fps={meta.fps}
			width={1080}
			height={1920}
		/>
	);
};
