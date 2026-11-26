import type {CSSProperties} from 'react';
import {
	AbsoluteFill,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {sceneAt} from '../video/timeline';
import type {VideoConfig, VideoMeta} from '../video/types';

const FONT =
	"'Liberation Sans Narrow', 'DejaVu Sans Condensed', 'DejaVu Sans', sans-serif";
const BODY_FONT = "'DejaVu Sans', 'Liberation Sans', sans-serif";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const textShadow =
	'0 7px 0 rgba(0, 0, 0, 0.24), 0 12px 34px rgba(0, 0, 0, 0.68)';

type CaptionLayerProps = {
	config: VideoConfig;
	meta: VideoMeta;
};

export const CaptionLayer = ({config, meta}: CaptionLayerProps) => {
	const frame = useCurrentFrame();
	const {fps, width} = useVideoConfig();

	if (frame >= meta.narrationFrames) {
		return null;
	}

	const scene = sceneAt(meta, frame);
	const sceneConfig = config.scenes.find((item) => item.id === scene.id);
	if (!sceneConfig) return null;
	const overlay = sceneConfig.overlay;
	const local = frame - scene.startFrame;
	const duration = scene.durationInFrames;
	const sceneIndex = meta.scenes.findIndex((item) => item.id === scene.id);

	const enter = spring({
		frame: local,
		fps,
		config: {damping: 17, stiffness: 120, mass: 0.7},
	});
	const subEnter = spring({
		frame: Math.max(0, local - 7),
		fps,
		config: {damping: 19, stiffness: 110, mass: 0.8},
	});
	const exit = interpolate(
		local,
		[Math.max(0, duration - 15), Math.max(1, duration - 2)],
		[1, 0],
		{extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
	);
	const opacity = clamp(enter, 0, 1) * exit;
	const translateY = interpolate(enter, [0, 1], [36, 0]);
	const subOpacity = clamp(subEnter, 0, 1) * exit;
	const subTranslate = interpolate(subEnter, [0, 1], [20, 0]);

	const globalProgress = clamp(frame / meta.totalFrames, 0, 1);

	const chaos = overlay.variant === 'chaos';
	const cta = overlay.variant === 'cta';
	const flicker = chaos ? (Math.sin(frame * 2.7) + Math.sin(frame * 5.1)) * 0.012 : 0;
	const trust = chaos
		? clamp(1 - local / Math.max(1, duration * 0.62) + flicker, 0, 1)
		: 1;

	const headlineSize = Math.min(98, width * 0.092);
	const subSize = chaos ? 32 : cta ? 33 : 35;

	const container: CSSProperties = {
		position: 'absolute',
		top: 176,
		left: 76,
		right: 76,
		opacity,
		transform: `translateY(${translateY}px)`,
	};

	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background:
						'linear-gradient(180deg, rgba(3,5,10,0.84) 0%, rgba(3,5,10,0.6) 15%, rgba(3,5,10,0.12) 33%, rgba(3,5,10,0) 46%, rgba(3,5,10,0) 76%, rgba(3,5,10,0.36) 92%, rgba(3,5,10,0.6) 100%)',
				}}
			/>

			<div
				style={{
					position: 'absolute',
					top: 0,
					left: 0,
					right: 0,
					height: 5,
					background: 'rgba(255,255,255,0.12)',
				}}
			>
				<div
					style={{
						width: `${globalProgress * 100}%`,
						height: '100%',
						background: 'linear-gradient(90deg, #f7931a 0%, #ffd66b 100%)',
						boxShadow: '0 0 18px rgba(247,147,26,0.65)',
					}}
				/>
			</div>

			<div style={container}>
				<div style={{display: 'flex', alignItems: 'center', gap: 16}}>
					<div
						style={{
							width: 62,
							height: 7,
							background: overlay.accent,
							boxShadow: `0 0 22px ${overlay.accent}`,
						}}
					/>
					<div
						style={{
							fontFamily: BODY_FONT,
							fontSize: 24,
							fontWeight: 800,
							letterSpacing: 5.5,
							color: '#f4e6c8',
							textShadow: '0 2px 12px rgba(0,0,0,0.8)',
							whiteSpace: 'nowrap',
						}}
					>
						{config.kicker}
					</div>
					<div
						style={{
							marginLeft: 'auto',
							fontFamily: BODY_FONT,
							fontSize: 21,
							fontWeight: 700,
							letterSpacing: 3,
							color: 'rgba(255,247,230,0.58)',
						}}
					>
						{`${String(sceneIndex + 1).padStart(2, '0')} / ${String(
							meta.scenes.length,
						).padStart(2, '0')}`}
					</div>
				</div>

				<div style={{marginTop: 24}}>
					{overlay.lines.map((line, index) => (
						<div
							key={`${scene.id}-${index}`}
							style={{
								fontFamily: FONT,
								fontWeight: 900,
								fontSize: headlineSize,
								lineHeight: 0.92,
								letterSpacing: 0.6,
								textTransform: 'uppercase',
								color: line.accent ? overlay.accent : '#fff7e6',
								textShadow,
								whiteSpace: 'nowrap',
							}}
						>
							{line.text}
						</div>
					))}
				</div>

				<div
					style={{
						marginTop: 22,
						width: 132,
						height: 7,
						background: overlay.accent,
						boxShadow: `0 0 26px ${overlay.accent}`,
					}}
				/>

				<div
					style={{
						marginTop: 20,
						opacity: subOpacity,
						transform: `translateY(${subTranslate}px)`,
					}}
				>
					{cta ? (
						<div
							style={{
								display: 'inline-block',
								padding: '17px 26px 18px',
								borderRadius: 8,
								background:
									'linear-gradient(100deg, #f7931a 0%, #ffb340 62%, #ffd66b 100%)',
								color: '#1b0c01',
								fontFamily: FONT,
								fontWeight: 900,
								fontSize: subSize,
								letterSpacing: 1.6,
								textTransform: 'uppercase',
								boxShadow:
									'0 16px 50px rgba(247,147,26,0.32), inset 0 -4px 0 rgba(120,55,0,0.28)',
								transform: `scale(${0.985 + 0.015 * Math.sin(frame * 0.12)})`,
								transformOrigin: 'left center',
							}}
						>
							{overlay.sub}
						</div>
					) : (
						<div
							style={{
								display: 'inline-block',
								maxWidth: 890,
								padding: '10px 18px 11px',
								borderLeft: `4px solid ${overlay.accent}`,
								borderRadius: 4,
								background:
									'linear-gradient(90deg, rgba(6,8,14,0.78) 0%, rgba(6,8,14,0.28) 72%, rgba(6,8,14,0) 100%)',
								fontFamily: BODY_FONT,
								fontWeight: 700,
								fontSize: subSize,
								lineHeight: 1.18,
								letterSpacing: 0.2,
								color: 'rgba(255,247,230,0.94)',
								textShadow: '0 3px 16px rgba(0,0,0,0.85)',
							}}
						>
							{overlay.sub}
						</div>
					)}
				</div>

				{chaos ? (
					<div
						style={{
							marginTop: 26,
							width: 640,
							padding: '14px 18px 16px',
							borderRadius: 7,
							background: 'rgba(6,8,14,0.62)',
							border: '1px solid rgba(255,255,255,0.13)',
							boxShadow: '0 14px 40px rgba(0,0,0,0.35)',
						}}
					>
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'space-between',
								marginBottom: 9,
							}}
						>
							<div
								style={{
									fontFamily: BODY_FONT,
									fontSize: 19,
									fontWeight: 800,
									letterSpacing: 3.5,
									color: 'rgba(255,240,226,0.78)',
								}}
							>
								CONFIANÇA NO REINADO
							</div>
							<div
								style={{
									fontFamily: FONT,
									fontSize: 30,
									fontWeight: 900,
									letterSpacing: 1,
									color: trust < 0.2 ? '#ff3b30' : '#ffd66b',
									textShadow: '0 2px 10px rgba(0,0,0,0.8)',
								}}
							>
								{`${Math.round(trust * 100)}%`}
							</div>
						</div>
						<div
							style={{
								height: 17,
								borderRadius: 3,
								background: 'rgba(255,255,255,0.12)',
								border: '1px solid rgba(255,255,255,0.2)',
								overflow: 'hidden',
								boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.55)',
							}}
						>
							<div
								style={{
									width: `${trust * 100}%`,
									height: '100%',
									background:
										trust < 0.25
											? 'linear-gradient(90deg, #d63b32, #ff3b30)'
											: 'linear-gradient(90deg, #ffd66b, #f7931a 55%, #ff3b30)',
									boxShadow: '0 0 20px rgba(255,59,48,0.55)',
									transition: 'none',
								}}
							/>
						</div>
						{trust < 0.16 ? (
							<div
								style={{
									marginTop: 12,
									display: 'inline-block',
									padding: '5px 12px 6px',
									border: '2px solid #ff3b30',
									borderRadius: 4,
									fontFamily: FONT,
									fontWeight: 900,
									fontSize: 26,
									letterSpacing: 3,
									color: '#ff6b5a',
									textShadow: '0 0 18px rgba(255,59,48,0.65)',
									transform: `rotate(${Math.sin(frame * 0.2) * 1.6}deg)`,
									opacity: 0.7 + 0.3 * Math.abs(Math.sin(frame * 0.18)),
								}}
							>
								CONFIANÇA QUEBRADA
							</div>
						) : null}
					</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};
