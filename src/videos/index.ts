import reiConfig from './rei-da-impressora/video.config.json';
import reiMeta from './rei-da-impressora/meta.json';
import lojistaConfig from './lojista-sem-split-payment/video.config.json';
import lojistaMeta from '../data/lojista-audios-meta.json';
import {lojistaBuilders} from './lojista-sem-split-payment/scenes';
import elisaoConfig from './elisao-vs-sonegacao/video.config.json';
import elisaoMeta from '../data/elisao-audios-meta.json';
import {elisaoVsSonegacaoBuilders} from './elisao-vs-sonegacao/scenes';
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
];

export const getVideo = (slug: string): RegisteredVideo => {
	const video = VIDEOS.find((item) => item.config.slug === slug);
	if (!video) {
		throw new Error(`Vídeo não registrado: ${slug}`);
	}
	return video;
};
