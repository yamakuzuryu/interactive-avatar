(() => {
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const EASE = 0.45;

	const pointer = {
		x: window.innerWidth / 2,
		y: window.innerHeight * 0.42,
		seen: false,
	};

	function clamp(value, min, max) {
		return Math.max(min, Math.min(max, value));
	}

	const avatars = [...document.querySelectorAll('.avatar')].map((el, index) => ({
		el,
		index,
		nx: 0,
		ny: 0,
		canvas: el.querySelector('canvas.prism'),
	}));

	function fitCanvas(avatar) {
		const canvas = avatar.canvas;
		if (!canvas) return;
		const rect = canvas.parentElement.getBoundingClientRect();
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const w = Math.max(1, Math.round(rect.width * dpr));
		const h = Math.max(1, Math.round(rect.height * dpr));
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
	}

	function drawPrism(avatar, time) {
		const canvas = avatar.canvas;
		const ctx = canvas.getContext('2d');
		const w = canvas.width;
		const h = canvas.height;
		if (!w || !h) return;

		const { nx, ny } = avatar;
		const t = reduced ? 0 : time;

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#05060d';
		ctx.fillRect(0, 0, w, h);

		// Red, green, blue and purple glows, each drifting on its own slow loop
		const glows = [
			{ rgb: [225, 29, 72], x: 0.28, y: 0.3, ax: 0.2, ay: 0.16, sx: 0.00021, sy: 0.00017, p: 0.0 },
			{ rgb: [16, 185, 129], x: 0.74, y: 0.34, ax: 0.18, ay: 0.2, sx: 0.00017, sy: 0.00023, p: 1.7 },
			{ rgb: [37, 99, 235], x: 0.7, y: 0.74, ax: 0.2, ay: 0.14, sx: 0.00019, sy: 0.00015, p: 3.1 },
			{ rgb: [147, 51, 234], x: 0.26, y: 0.72, ax: 0.18, ay: 0.18, sx: 0.00015, sy: 0.00021, p: 4.6 },
		];

		ctx.globalCompositeOperation = 'lighter';
		for (const g of glows) {
			const x = (g.x + Math.sin(t * g.sx + g.p) * g.ax - nx * 0.05) * w;
			const y = (g.y + Math.cos(t * g.sy + g.p) * g.ay - ny * 0.04) * h;
			const swell = 0.9 + 0.1 * Math.sin(t * 0.0004 + g.p);
			const gradient = ctx.createRadialGradient(x, y, 0, x, y, w * 0.55 * swell);
			gradient.addColorStop(0, `rgba(${g.rgb[0]}, ${g.rgb[1]}, ${g.rgb[2]}, 0.62)`);
			gradient.addColorStop(0.55, `rgba(${g.rgb[0]}, ${g.rgb[1]}, ${g.rgb[2]}, 0.18)`);
			gradient.addColorStop(1, `rgba(${g.rgb[0]}, ${g.rgb[1]}, ${g.rgb[2]}, 0)`);
			ctx.fillStyle = gradient;
			ctx.fillRect(0, 0, w, h);
		}

		// A soft sheen sweeping slowly across, like light catching a blade
		ctx.save();
		ctx.translate(w * 0.5, h * 0.5);
		ctx.rotate(-0.6);
		const sweep = (((t * 0.00006) % 1) * 2 - 1) * w * 0.9;
		const sheen = ctx.createLinearGradient(sweep - w * 0.25, 0, sweep + w * 0.25, 0);
		sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
		sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.09)');
		sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
		ctx.fillStyle = sheen;
		ctx.fillRect(-w, -h, w * 2, h * 2);
		ctx.restore();

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
	}

	function targetFor(avatar, now) {
		if (!pointer.seen) {
			if (reduced) return { nx: 0, ny: 0 };
			return {
				nx: Math.sin(now / 1800 + avatar.index) * 0.12,
				ny: Math.cos(now / 2300 + avatar.index) * 0.07,
			};
		}

		const rect = avatar.el.querySelector('.plate').getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height * 0.42;
		const reach = Math.max(rect.width * 1.45, 220);
		return {
			nx: clamp((pointer.x - cx) / reach, -1, 1),
			ny: clamp((pointer.y - cy) / reach, -1, 1),
		};
	}

	function track(event) {
		pointer.x = event.clientX;
		pointer.y = event.clientY;
		pointer.seen = true;
	}

	window.addEventListener('pointermove', track, { passive: true });
	window.addEventListener('pointerdown', track, { passive: true });
	window.addEventListener('pointerleave', () => {
		pointer.seen = false;
	});
	window.addEventListener('blur', () => {
		pointer.seen = false;
	});

	avatars.forEach(fitCanvas);
	window.addEventListener('resize', () => avatars.forEach(fitCanvas));

	function frame(now) {
		for (const avatar of avatars) {
			const target = targetFor(avatar, now);
			const ease = reduced ? 1 : EASE;
			avatar.nx += (target.nx - avatar.nx) * ease;
			avatar.ny += (target.ny - avatar.ny) * ease;

			avatar.el.style.setProperty('--nx', avatar.nx.toFixed(4));
			avatar.el.style.setProperty('--ny', avatar.ny.toFixed(4));

			if (avatar.canvas) drawPrism(avatar, now);
		}
		requestAnimationFrame(frame);
	}

	requestAnimationFrame(frame);
})();
