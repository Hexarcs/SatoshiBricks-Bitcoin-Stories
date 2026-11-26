import {Composition} from 'remotion';
import {ElisaoVsSonegacao} from './compositions/ElisaoVsSonegacao';
import {LojistaSemSplitPayment} from './compositions/LojistaSemSplitPayment';
import {VideoComposition} from './video/VideoComposition';
import {getVideo, VIDEOS} from './videos';

export const RemotionRoot = () => {
	const lojista = getVideo('lojista-sem-split-payment');
	const elisao = getVideo('elisao-vs-sonegacao');
	return (
		<>
			{VIDEOS.filter(
				({config}) =>
					config.slug !== lojista.config.slug &&
					config.slug !== elisao.config.slug,
			).map(({config, meta}) => (
				<Composition
					key={config.slug}
					id={config.id}
					component={VideoComposition}
					defaultProps={{slug: config.slug}}
					durationInFrames={meta.totalFrames}
					fps={meta.fps}
					width={config.width}
					height={config.height}
				/>
			))}
			<Composition
				id={lojista.config.id}
				component={LojistaSemSplitPayment}
				durationInFrames={lojista.meta.totalFrames}
				fps={lojista.meta.fps}
				width={lojista.config.width}
				height={lojista.config.height}
			/>
			<Composition
				id={elisao.config.id}
				component={ElisaoVsSonegacao}
				durationInFrames={elisao.meta.totalFrames}
				fps={elisao.meta.fps}
				width={elisao.config.width}
				height={elisao.config.height}
			/>
		</>
	);
};
