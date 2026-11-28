// Tunable values shared by avatar.js, gaze.js and controls.js.
// Each def is either read live by a script (JS) or written to a CSS custom property on <html> (css/apply).
// Defaults match the original look; the CSS fallbacks in styles.css use the same numbers.
(() => {
	const defs = [
		// Backdrop light — the four drifting glows (avatar.js, drawPrism)
		{ group: 'Backdrop light', key: 'glowIntensity', label: 'Overall intensity', min: 0, max: 2, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'glowRed', label: 'Red', min: 0, max: 2, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'glowGreen', label: 'Green', min: 0, max: 2, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'glowBlue', label: 'Blue', min: 0, max: 2, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'glowPurple', label: 'Purple', min: 0, max: 2, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'glowSize', label: 'Glow size', min: 0.2, max: 1.2, step: 0.01, value: 0.55 },
		{ group: 'Backdrop light', key: 'driftRange', label: 'Drift distance', min: 0, max: 2.5, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'driftSpeed', label: 'Drift speed', min: 0, max: 4, step: 0.01, value: 1 },
		{ group: 'Backdrop light', key: 'swell', label: 'Breathing', min: 0, max: 0.4, step: 0.01, value: 0.1 },
		{ group: 'Backdrop light', key: 'parallax', label: 'Pointer parallax', min: 0, max: 0.3, step: 0.005, value: 0.05 },

		// Backdrop tint — filters over the whole backdrop canvas
		{ group: 'Backdrop tint', key: 'bgHue', label: 'Hue rotate', min: 0, max: 360, step: 1, value: 0, css: '--fx-hue', unit: 'deg' },
		{ group: 'Backdrop tint', key: 'bgSat', label: 'Saturation', min: 0, max: 2, step: 0.01, value: 1, css: '--fx-sat' },
		{ group: 'Backdrop tint', key: 'bgBlur', label: 'Blur', min: 0, max: 40, step: 1, value: 0, css: '--fx-blur', unit: 'px' },
		{ group: 'Backdrop tint', key: 'bgShift', label: 'Backdrop shift', min: 0, max: 4, step: 0.05, value: 1, css: '--fx-bg-shift' },

		// Sheen — the soft band that sweeps across the backdrop
		{ group: 'Sheen', key: 'sheenOpacity', label: 'Opacity', min: 0, max: 0.6, step: 0.01, value: 0.09 },
		{ group: 'Sheen', key: 'sheenSpeed', label: 'Speed', min: 0, max: 5, step: 0.05, value: 1 },
		{ group: 'Sheen', key: 'sheenAngle', label: 'Angle', min: -90, max: 90, step: 1, value: -34 },
		{ group: 'Sheen', key: 'sheenWidth', label: 'Width', min: 0.1, max: 1.5, step: 0.01, value: 0.5 },

		// Glare & lighting — highlights layered over the portrait
		{ group: 'Glare & lighting', key: 'spot', label: 'Light behind head', min: 0, max: 3, step: 0.01, value: 1, css: '--fx-spot' },
		{ group: 'Glare & lighting', key: 'spotFollow', label: 'Light follow', min: 0, max: 3, step: 0.05, value: 1, css: '--fx-spot-follow' },
		{ group: 'Glare & lighting', key: 'catch', label: 'Highlight intensity', min: 0, max: 2, step: 0.01, value: 1, css: '--fx-catch' },
		{ group: 'Glare & lighting', key: 'catchSize', label: 'Highlight size', min: 5, max: 90, step: 1, value: 34, css: '--fx-catch-size', unit: '%' },
		{ group: 'Glare & lighting', key: 'catchFollow', label: 'Highlight follow', min: 0, max: 3, step: 0.05, value: 1, css: '--fx-catch-follow' },
		{ group: 'Glare & lighting', key: 'shade', label: 'Edge shading', min: 0, max: 1, step: 0.01, value: 0.42, css: '--fx-shade' },
		{ group: 'Glare & lighting', key: 'glassGlare', label: 'Glass glare', min: 0, max: 1, step: 0.01, value: 0.4, css: '--fx-glare' },
		{ group: 'Glare & lighting', key: 'glassRim', label: 'Glass rim', min: 0, max: 1, step: 0.01, value: 0.28, css: '--fx-rim' },
		{ group: 'Glare & lighting', key: 'glassDepth', label: 'Glass depth', min: 0, max: 1, step: 0.01, value: 0.28, css: '--fx-depth' },

		// Glow & shadow — what sits around and under the portrait
		{ group: 'Glow & shadow', key: 'halo', label: 'Halo', min: 0, max: 3, step: 0.01, value: 1, css: '--fx-halo' },
		{ group: 'Glow & shadow', key: 'ringGlow', label: 'Ring glow', min: 0, max: 3, step: 0.01, value: 1, css: '--fx-ring-glow' },
		{
			group: 'Glow & shadow',
			key: 'ringSpin',
			label: 'Ring rotation (turns/min)',
			min: 0,
			max: 12,
			step: 0.1,
			value: 0,
			apply: (v) => ({
				'--fx-ring-dur': `${v > 0 ? 60 / v : 60}s`,
				'--fx-ring-play': v > 0 ? 'running' : 'paused',
			}),
		},
		{ group: 'Glow & shadow', key: 'faceGlow', label: 'Face glow', min: 0, max: 3, step: 0.01, value: 1, css: '--fx-face-glow' },
		{ group: 'Glow & shadow', key: 'faceShadow', label: 'Face shadow', min: 0, max: 2, step: 0.01, value: 1, css: '--fx-face-shadow' },
		{ group: 'Glow & shadow', key: 'groundShadow', label: 'Ground shadow', min: 0, max: 1.3, step: 0.01, value: 1, css: '--fx-ground' },

		// Gaze & motion — how the face follows the pointer (gaze.js, avatar.js)
		{ group: 'Gaze & motion', key: 'eyeTravel', label: 'Eye travel', min: 0, max: 0.5, step: 0.005, value: 0.22 },
		{ group: 'Gaze & motion', key: 'eyeEase', label: 'Eye response', min: 0.02, max: 1, step: 0.01, value: 0.38 },
		{ group: 'Gaze & motion', key: 'headEase', label: 'Head response', min: 0.01, max: 0.5, step: 0.005, value: 0.075 },
		{ group: 'Gaze & motion', key: 'pointerEase', label: 'Pointer smoothing', min: 0.02, max: 1, step: 0.01, value: 0.45 },
		{ group: 'Gaze & motion', key: 'idleSway', label: 'Idle sway', min: 0, max: 4, step: 0.05, value: 1 },
		{ group: 'Gaze & motion', key: 'headYaw', label: 'Head turn', min: 0, max: 0.5, step: 0.005, value: 0 },
		{ group: 'Gaze & motion', key: 'headPitch', label: 'Head nod', min: 0, max: 0.5, step: 0.005, value: 0 },
		{ group: 'Gaze & motion', key: 'headRoll', label: 'Head tilt', min: 0, max: 0.3, step: 0.005, value: 0 },
		{ group: 'Gaze & motion', key: 'leanX', label: 'Lean sideways', min: 0, max: 0.15, step: 0.005, value: 0 },
		{ group: 'Gaze & motion', key: 'leanY', label: 'Lean up / down', min: 0, max: 0.15, step: 0.005, value: 0 },
	];

	window.AVATAR_SETTINGS = {
		defs,
		values: Object.fromEntries(defs.map((def) => [def.key, def.value])),
		// Bumped on every change so gaze.js knows to redraw even when the pointer is still
		version: 0,
	};
})();
