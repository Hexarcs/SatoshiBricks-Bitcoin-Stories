import {AbsoluteFill, Audio, Series, staticFile} from 'remotion';
import {CaptionLayer} from './components/CaptionLayer';
import {HexarcsOutro} from './components/HexarcsOutro';
import {VoxelStage} from './components/VoxelStage';
import meta from './data/audios-meta.json';

export const ReiDaImpressora = () => {
	return (
		<AbsoluteFill style={{backgroundColor: '#05060a'}}>
			<Series>
				{meta.scenes.map((scene) => (
					<Series.Sequence
						key={scene.id}
						durationInFrames={scene.durationInFrames}
					>
						<VoxelStage sceneId={scene.id} duration={scene.durationInFrames} />
						<Audio src={staticFile(scene.file)} />
					</Series.Sequence>
				))}
				<Series.Sequence durationInFrames={meta.outroFrames}>
					<HexarcsOutro />
				</Series.Sequence>
			</Series>
			<CaptionLayer />
		</AbsoluteFill>
	);
};
