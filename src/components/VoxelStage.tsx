import {useLayoutEffect, useRef} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {drawScene} from '../engine/render';
import {getBuilder} from '../engine/scenes';

type VoxelStageProps = {
	sceneId: string;
	duration: number;
};

export const VoxelStage = ({sceneId, duration}: VoxelStageProps) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useLayoutEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const spec = getBuilder(sceneId)(frame, duration);
		drawScene(ctx, width, height, spec, frame);
	}, [sceneId, frame, duration, width, height]);

	return (
		<canvas
			ref={canvasRef}
			width={width}
			height={height}
			style={{width: '100%', height: '100%', display: 'block'}}
		/>
	);
};
