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

export const KICKER = 'O REI DA IMPRESSORA';

export const OVERLAYS: Record<string, SceneOverlay> = {
	cena1: {
		lines: [{text: 'QUEM MANDA'}, {text: 'NO SEU DINHEIRO?', accent: true}],
		sub: 'seu lanche encolhe e você nem vê',
		accent: '#f4c542',
	},
	cena2: {
		lines: [{text: 'DINHEIRO'}, {text: 'DO NADA', accent: true}],
		sub: 'impressora ligada • seu suor vira papel',
		accent: '#ff6a55',
	},
	cena3: {
		lines: [{text: 'CÍRCULO'}, {text: 'FECHADO', accent: true}],
		sub: 'pão por maçã • serviço por ferramenta',
		accent: '#ffb340',
	},
	cena4: {
		lines: [{text: 'REGRA CLARA.'}, {text: 'AUTONOMIA.'}, {text: 'DIGNIDADE.', accent: true}],
		sub: 'liberdade na prática, sem pedir licença',
		accent: '#ffd66b',
	},
	cena5: {
		lines: [{text: 'MONTE O SEU'}, {text: 'CÍRCULO BITCOIN', accent: true}],
		sub: 'SALVA O VÍDEO • MANDA PRA QUEM PRECISA',
		accent: '#f7931a',
		variant: 'cta',
	},
	cena6: {
		lines: [{text: 'CAOS NO', accent: true}, {text: 'REINADO'}],
		sub: 'preços fora de controle • confiança quebrada',
		accent: '#ff3b30',
		variant: 'chaos',
	},
};
