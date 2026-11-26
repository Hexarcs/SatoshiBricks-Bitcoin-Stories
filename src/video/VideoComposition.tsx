import {AbsoluteFill, Audio, Series, staticFile} from 'remotion';
import {BrandOutro} from '../components/BrandOutro';
import {CaptionLayer} from '../components/CaptionLayer';
import {VoxelStage} from '../components/VoxelStage';
import {getBuilder} from '../engine/scenes';
import {getVideo} from '../videos';

type VideoCompositionProps = {
	slug: string;
};

export const VideoComposition = ({slug}: VideoCompositionProps) => {
	const video = getVideo(slug);
	const {config, meta} = video;
	const scenesById = new Map(config.scenes.map((scene) => [scene.id, scene]));

	return (
		<AbsoluteFill style={{backgroundColor: '#05060a'}}>
			<Series>
				{meta.scenes.map((sceneMeta) => {
					const sceneConfig = scenesById.get(sceneMeta.id);
					if (!sceneConfig) {
						throw new Error(
							`Config de ${config.slug} não tem a cena ${sceneMeta.id}`,
						);
					}
					return (
						<Series.Sequence
							key={sceneMeta.id}
							durationInFrames={sceneMeta.durationInFrames}
						>
							<VoxelStage
								builder={getBuilder(sceneConfig.builder, video.builders)}
								duration={sceneMeta.durationInFrames}
							/>
							<Audio src={staticFile(sceneMeta.file)} />
						</Series.Sequence>
					);
				})}
				{meta.outroFrames > 0 ? (
					<Series.Sequence durationInFrames={meta.outroFrames}>
						<BrandOutro
							logo={config.outro.logo}
							tagline={config.outro.tagline}
							frames={meta.outroFrames}
						/>
					</Series.Sequence>
				) : null}
			</Series>
			<CaptionLayer config={config} meta={meta} />
		</AbsoluteFill>
	);
};
