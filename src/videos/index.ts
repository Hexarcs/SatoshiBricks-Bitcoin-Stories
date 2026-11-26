import reiConfig from './rei-da-impressora/video.config.json';
import reiMeta from './rei-da-impressora/meta.json';
import lojistaConfig from './lojista-sem-split-payment/video.config.json';
import lojistaMeta from '../data/lojista-audios-meta.json';
import {lojistaBuilders} from './lojista-sem-split-payment/scenes';
import elisaoConfig from './elisao-vs-sonegacao/video.config.json';
import elisaoMeta from '../data/elisao-audios-meta.json';
import {elisaoVsSonegacaoBuilders} from './elisao-vs-sonegacao/scenes';
import padraoBitcoinConfig from './padrao-bitcoin-estoque-fluxo/video.config.json';
import padraoBitcoinMeta from '../data/pb1-audios-meta.json';
import {padraoBitcoinEstoqueFluxoBuilders} from './padrao-bitcoin-estoque-fluxo/scenes';
import taxaConfig from './taxa-ou-bomba/video.config.json';
import taxaMeta from '../data/taxa-audios-meta.json';
import {taxaOuBombaBuilders} from './taxa-ou-bomba/scenes';
import type {SceneSpec} from '../engine/types';
import type {VideoConfig, VideoMeta} from '../video/types';

type Builder = (frame: number, duration: number) => SceneSpec;

export type RegisteredVideo = {
	config: VideoConfig;
	meta: VideoMeta;
	builders?: Record<string, Builder>;
};

export const VIDEOS: RegisteredVideo[] = [
	{
		config: reiConfig as unknown as VideoConfig,
		meta: reiMeta as unknown as VideoMeta,
	},
	{
		config: lojistaConfig as unknown as VideoConfig,
		meta: lojistaMeta as unknown as VideoMeta,
		builders: lojistaBuilders,
	},
	{
		config: elisaoConfig as unknown as VideoConfig,
		meta: elisaoMeta as unknown as VideoMeta,
		builders: elisaoVsSonegacaoBuilders,
	},
	{
		config: padraoBitcoinConfig as unknown as VideoConfig,
		meta: padraoBitcoinMeta as unknown as VideoMeta,
		builders: padraoBitcoinEstoqueFluxoBuilders,
	},
	{
		config: taxaConfig as unknown as VideoConfig,
		meta: taxaMeta as unknown as VideoMeta,
		builders: taxaOuBombaBuilders,
	},
];

export const getVideo = (slug: string): RegisteredVideo => {
	const video = VIDEOS.find((item) => item.config.slug === slug);
	if (!video) {
		throw new Error(`Vídeo não registrado: ${slug}`);
	}
	return video;
};
