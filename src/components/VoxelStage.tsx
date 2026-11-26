import {useLayoutEffect, useRef} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {drawScene} from '../engine/render';
import type {SceneSpec} from '../engine/types';

type VoxelStageProps = {
	builder: (frame: number, duration: number) => SceneSpec;
	duration: number;
};

export const VoxelStage = ({builder, duration}: VoxelStageProps) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useLayoutEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const spec = builder(frame, duration);
		drawScene(ctx, width, height, spec, frame);
	}, [builder, frame, duration, width, height]);

	return (
		<canvas
			ref={canvasRef}
			width={width}
			height={height}
			style={{width: '100%', height: '100%', display: 'block'}}
		/>
	);
};
