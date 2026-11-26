import type {CSSProperties} from 'react';
import {
	AbsoluteFill,
	Img,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

const rand = (i: number, seed = 0) => {
	const x = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453;
	return x - Math.floor(x);
};

const PARTICLES = Array.from({length: 46}, (_, i) => ({
	x: rand(i, 2) * 100,
	y: rand(i, 7) * 100,
	size: 2 + rand(i, 11) * 5,
	color: ['#f4c542', '#4ee0cf', '#e000a0', '#4968ff'][i % 4],
	delay: rand(i, 17) * 40,
	speed: 0.12 + rand(i, 23) * 0.3,
}));

type BrandOutroProps = {
	logo: string;
	tagline: string;
	frames: number;
};

export const BrandOutro = ({logo, tagline, frames}: BrandOutroProps) => {
	const frame = useCurrentFrame();
	const {fps, width} = useVideoConfig();

	const enter = spring({
		frame,
		fps,
		config: {damping: 15, stiffness: 90, mass: 0.8},
	});
	const logoScale = interpolate(enter, [0, 1], [0.78, 1]);
	const fadeStart = Math.max(10, frames - 8);
	const logoOpacity = interpolate(frame, [0, 9, fadeStart, frames], [0, 1, 1, 0.94], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const tagStart = Math.max(8, Math.round(frames * 0.17));
	const tagFade = Math.max(tagStart + 13, frames - 6);
	const taglineOpacity = interpolate(
		frame,
		[tagStart, tagStart + 12, tagFade, frames],
		[0, 1, 1, 0.85],
		{extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
	);
	const halo = interpolate(enter, [0, 1], [0.15, 0.55]);

	const logoSize = Math.min(700, width * 0.64);

	const wordmark: CSSProperties = {
		fontFamily: "'Liberation Sans Narrow', 'DejaVu Sans', sans-serif",
		fontWeight: 900,
		fontSize: 24,
		letterSpacing: 10,
		textTransform: 'uppercase',
		color: 'rgba(255,247,230,0.62)',
	};

	return (
		<AbsoluteFill
			style={{
				background:
					'radial-gradient(circle at 50% 44%, #1b1028 0%, #0b0a16 45%, #030407 100%)',
				justifyContent: 'center',
				alignItems: 'center',
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					position: 'absolute',
					width: 860,
					height: 860,
					borderRadius: '50%',
					background:
						'conic-gradient(from 40deg, rgba(247,147,26,0.6), rgba(0,64,224,0.45), rgba(224,0,160,0.45), rgba(255,214,107,0.55), rgba(247,147,26,0.6))',
					filter: 'blur(90px)',
					opacity: halo * 0.5,
					transform: `scale(${0.9 + 0.1 * enter})`,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					width: logoSize * 1.18,
					height: logoSize * 1.18,
					border: '1px solid rgba(255,247,230,0.12)',
					borderRadius: '50%',
					boxShadow: '0 0 80px rgba(247,147,26,0.12) inset',
				}}
			/>
			<div
				style={{
					width: logoSize,
					height: logoSize,
					display: 'flex',
					justifyContent: 'center',
					alignItems: 'center',
					opacity: logoOpacity,
					transform: `scale(${logoScale})`,
					filter: 'drop-shadow(0 26px 60px rgba(0,0,0,0.55))',
				}}
			>
				<Img
					src={staticFile(logo)}
					style={{width: '100%', height: '100%', objectFit: 'contain'}}
				/>
			</div>

			<div
				style={{
					position: 'absolute',
					bottom: 342,
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					gap: 18,
					opacity: taglineOpacity,
				}}
			>
				<div
					style={{
						width: 96,
						height: 3,
						background: 'linear-gradient(90deg, transparent, #f4c542, transparent)',
					}}
				/>
				<div style={wordmark}>{tagline}</div>
			</div>

			{PARTICLES.map((particle, i) => {
				const active = frame > particle.delay;
				const drift = (frame - particle.delay) * particle.speed;
				const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(frame * 0.11 + i));
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: `${particle.x}%`,
							top: `${(particle.y - drift * 2 + 200) % 100}%`,
							width: particle.size,
							height: particle.size,
							borderRadius: '50%',
							background: particle.color,
							boxShadow: `0 0 ${particle.size * 2.4}px ${particle.color}`,
							opacity: active ? twinkle * 0.55 : 0,
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};
