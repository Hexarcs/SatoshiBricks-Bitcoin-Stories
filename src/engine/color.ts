type RGB = [number, number, number];

const parseCache = new Map<string, RGB>();

export const parseHex = (hex: string): RGB => {
	const cached = parseCache.get(hex);
	if (cached) return cached;
	const raw = hex.replace('#', '');
	const value =
		raw.length === 3
			? raw
					.split('')
					.map((c) => c + c)
					.join('')
			: raw;
	const parsed: RGB = [
		Number.parseInt(value.slice(0, 2), 16),
		Number.parseInt(value.slice(2, 4), 16),
		Number.parseInt(value.slice(4, 6), 16),
	];
	parseCache.set(hex, parsed);
	return parsed;
};

const shadeCache = new Map<string, string>();

export const shadeColor = (hex: string, factor: number): string => {
	const key = `${hex}|${factor.toFixed(3)}`;
	const cached = shadeCache.get(key);
	if (cached) return cached;
	const [r, g, b] = parseHex(hex);
	const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
	const out = `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
	shadeCache.set(key, out);
	return out;
};

export const withAlpha = (hex: string, alpha: number): string => {
	const [r, g, b] = parseHex(hex);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const mix = (a: string, b: string, t: number): string => {
	const [ar, ag, ab] = parseHex(a);
	const [br, bg, bb] = parseHex(b);
	const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
	return `rgb(${clamp(ar + (br - ar) * t)}, ${clamp(ag + (bg - ag) * t)}, ${clamp(
		ab + (bb - ab) * t,
	)})`;
};
