(() => {
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const S = window.AVATAR_SETTINGS.values;

	const configs = {
		classic: { yaw: 0, pitch: 0, roll: 0 },
		aurora: { yaw: 0, pitch: 0, roll: 0 },
		sabers: { yaw: 0, pitch: 0, roll: 0 },
		nebula: { yaw: 0, pitch: 0, roll: 0 },
		gaze: { yaw: 0, pitch: 0, roll: 0 },
		prism: { yaw: 0, pitch: 0, roll: 0 },
		pulse: { yaw: 0, pitch: 0, roll: 0 },
	};

	const pointer = {
		x: window.innerWidth / 2,
		y: window.innerHeight * 0.42,
		seen: false,
	};

	let introUntil = reduced ? 0 : performance.now() + 2800;

	function clamp(value, min, max) {
		return Math.max(min, Math.min(max, value));
	}

	function mulberry32(seed) {
		let a = seed;
		return () => {
			a |= 0;
			a = (a + 0x6d2b79f5) | 0;
			let t = Math.imul(a ^ (a >>> 15), 1 | a);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	function makeStars(count) {
		const rand = mulberry32(20220316);
		const colors = ['#ffffff', '#e0f2fe', '#fde68a', '#bfdbfe'];
		const stars = [];
		for (let i = 0; i < count; i += 1) {
			const roll = rand();
			stars.push({
				x: rand(),
				y: rand(),
				r: roll > 0.92 ? 1.7 + rand() * 0.8 : 0.35 + rand() * 0.9,
				a: 0.45 + rand() * 0.55,
				speed: 0.6 + rand() * 1.8,
				phase: rand() * Math.PI * 2,
				color: colors[Math.floor(rand() * colors.length)],
			});
		}
		return stars;
	}

	const avatars = [...document.querySelectorAll('.avatar')].map((el, index) => {
		const canvas = el.querySelector('canvas.stars, canvas.prism, canvas.pulse');
		const isPrism = canvas?.classList.contains('prism');
		const isPulse = canvas?.classList.contains('pulse');
		return {
			el,
			index,
			cfg: configs[el.dataset.variant],
			nx: 0,
			ny: 0,
			canvas,
			isPrism,
			isPulse,
			stars: canvas && !isPrism && !isPulse ? makeStars(120) : null,
			dpr: 1,
			// Prism accumulates its own clocks so changing a speed slider never makes the light jump
			lastTime: null,
			driftClock: 0,
			sheenClock: 0.5 / 0.00006,
		};
	});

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
		avatar.dpr = dpr;
	}

	function drawNebula(avatar, time) {
		const canvas = avatar.canvas;
		const ctx = canvas.getContext('2d');
		const w = canvas.width;
		const h = canvas.height;
		if (!w || !h) return;

		const { nx, ny, dpr } = avatar;
		ctx.clearRect(0, 0, w, h);
		ctx.fillStyle = '#05060e';
		ctx.fillRect(0, 0, w, h);

		const clouds = [
			{
				x: 0.32 + nx * 0.07,
				y: 0.34 + ny * 0.04,
				r: 0.46,
				inner: 'rgba(109, 40, 217, 0.62)',
				outer: 'rgba(109, 40, 217, 0)',
			},
			{
				x: 0.74 - nx * 0.05,
				y: 0.64 + ny * 0.03,
				r: 0.4,
				inner: 'rgba(14, 165, 233, 0.48)',
				outer: 'rgba(14, 165, 233, 0)',
			},
			{
				x: 0.5 + nx * 0.1,
				y: 0.42 + ny * 0.08,
				r: 0.3,
				inner: 'rgba(244, 114, 182, 0.3)',
				outer: 'rgba(244, 114, 182, 0)',
			},
			{
				x: 0.6 - nx * 0.04,
				y: 0.2 + ny * 0.02,
				r: 0.2,
				inner: 'rgba(251, 191, 36, 0.2)',
				outer: 'rgba(251, 191, 36, 0)',
			},
		];

		for (const cloud of clouds) {
			const gradient = ctx.createRadialGradient(
				cloud.x * w,
				cloud.y * h,
				0,
				cloud.x * w,
				cloud.y * h,
				cloud.r * w,
			);
			gradient.addColorStop(0, cloud.inner);
			gradient.addColorStop(1, cloud.outer);
			ctx.fillStyle = gradient;
			ctx.fillRect(0, 0, w, h);
		}

		ctx.save();
		ctx.translate(w * 0.5, h * 0.48);
		ctx.rotate(-0.45 + nx * 0.1);
		const band = ctx.createLinearGradient(-w, 0, w, 0);
		band.addColorStop(0, 'rgba(255,255,255,0)');
		band.addColorStop(0.5, 'rgba(191, 219, 254, 0.09)');
		band.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = band;
		ctx.fillRect(-w, -h * 0.07, w * 2, h * 0.14);
		ctx.restore();

		for (const star of avatar.stars) {
			const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 0.001 * star.speed + star.phase));
			const x = star.x * w;
			const y = ((star.y + time * 0.000012 * star.speed) % 1) * h;
			const radius = star.r * dpr;
			ctx.globalAlpha = twinkle * star.a;
			ctx.fillStyle = star.color;
			ctx.beginPath();
			ctx.arc(x, y, radius, 0, Math.PI * 2);
			ctx.fill();
			if (star.r > 1.6) {
				ctx.globalAlpha = twinkle * 0.4;
				ctx.strokeStyle = star.color;
				ctx.lineWidth = dpr * 0.7;
				ctx.beginPath();
				ctx.moveTo(x - radius * 3.4, y);
				ctx.lineTo(x + radius * 3.4, y);
				ctx.moveTo(x, y - radius * 3.4);
				ctx.lineTo(x, y + radius * 3.4);
				ctx.stroke();
			}
		}
		ctx.globalAlpha = 1;

		const light = ctx.createRadialGradient(
			w * (0.5 + nx * 0.22),
			h * (0.44 + ny * 0.16),
			0,
			w * (0.5 + nx * 0.22),
			h * (0.44 + ny * 0.16),
			w * 0.3,
		);
		light.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
		light.addColorStop(1, 'rgba(224, 242, 254, 0)');
		ctx.fillStyle = light;
		ctx.fillRect(0, 0, w, h);
	}

	function drawPrism(avatar, time) {
		const canvas = avatar.canvas;
		const ctx = canvas.getContext('2d');
		const w = canvas.width;
		const h = canvas.height;
		if (!w || !h) return;

		const { nx, ny } = avatar;
		const dt = avatar.lastTime === null ? 0 : Math.min(time - avatar.lastTime, 100);
		avatar.lastTime = time;
		if (!reduced) {
			avatar.driftClock += dt * S.driftSpeed;
			avatar.sheenClock += dt * S.sheenSpeed;
		}
		const t = avatar.driftClock;

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#05060d';
		ctx.fillRect(0, 0, w, h);

		// Red, green, blue and purple glows, each drifting on its own slow loop
		const glows = [
			{ rgb: [225, 29, 72], gain: S.glowRed, x: 0.28, y: 0.3, ax: 0.2, ay: 0.16, sx: 0.00021, sy: 0.00017, p: 0.0 },
			{ rgb: [16, 185, 129], gain: S.glowGreen, x: 0.74, y: 0.34, ax: 0.18, ay: 0.2, sx: 0.00017, sy: 0.00023, p: 1.7 },
			{ rgb: [37, 99, 235], gain: S.glowBlue, x: 0.7, y: 0.74, ax: 0.2, ay: 0.14, sx: 0.00019, sy: 0.00015, p: 3.1 },
			{ rgb: [147, 51, 234], gain: S.glowPurple, x: 0.26, y: 0.72, ax: 0.18, ay: 0.18, sx: 0.00015, sy: 0.00021, p: 4.6 },
		];

		ctx.globalCompositeOperation = 'lighter';
		for (const g of glows) {
			const x = (g.x + Math.sin(t * g.sx + g.p) * g.ax * S.driftRange - nx * S.parallax) * w;
			const y = (g.y + Math.cos(t * g.sy + g.p) * g.ay * S.driftRange - ny * S.parallax * 0.8) * h;
			const swell = 1 - S.swell + S.swell * Math.sin(t * 0.0004 + g.p);
			const gain = g.gain * S.glowIntensity;
			const rgb = g.rgb.join(', ');
			const gradient = ctx.createRadialGradient(x, y, 0, x, y, w * S.glowSize * swell);
			gradient.addColorStop(0, `rgba(${rgb}, ${Math.min(1, 0.62 * gain)})`);
			gradient.addColorStop(0.55, `rgba(${rgb}, ${Math.min(1, 0.18 * gain)})`);
			gradient.addColorStop(1, `rgba(${rgb}, 0)`);
			ctx.fillStyle = gradient;
			ctx.fillRect(0, 0, w, h);
		}

		// A soft sheen sweeping slowly across, like light catching a blade
		ctx.save();
		ctx.translate(w * 0.5, h * 0.5);
		ctx.rotate((S.sheenAngle * Math.PI) / 180);
		const sweep = (((avatar.sheenClock * 0.00006) % 1) * 2 - 1) * w * 0.9;
		const half = w * S.sheenWidth * 0.5;
		const sheen = ctx.createLinearGradient(sweep - half, 0, sweep + half, 0);
		sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
		sheen.addColorStop(0.5, `rgba(255, 255, 255, ${S.sheenOpacity})`);
		sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
		ctx.fillStyle = sheen;
		ctx.fillRect(-w, -h, w * 2, h * 2);
		ctx.restore();

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
	}

	function drawPulse(avatar, time) {
		const canvas = avatar.canvas;
		const ctx = canvas.getContext('2d');
		const w = canvas.width;
		const h = canvas.height;
		if (!w || !h) return;

		const { nx, ny } = avatar;
		const t = reduced ? 0 : time;
		const cx = w * (0.5 + nx * 0.02);
		const cy = h * (0.5 + ny * 0.015);
		// Red, green, blue, purple — in order, moving outward
		const colors = [
			[225, 29, 72],
			[16, 185, 129],
			[37, 99, 235],
			[147, 51, 234],
		];

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#05060d';
		ctx.fillRect(0, 0, w, h);

		ctx.globalCompositeOperation = 'lighter';

		// A slow breath of light behind his head
		const breath = 0.5 + 0.5 * Math.sin(t * 0.0004);
		const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * (0.3 + breath * 0.04));
		core.addColorStop(0, `rgba(255, 255, 255, ${0.1 + breath * 0.06})`);
		core.addColorStop(0.5, 'rgba(147, 51, 234, 0.08)');
		core.addColorStop(1, 'rgba(147, 51, 234, 0)');
		ctx.fillStyle = core;
		ctx.fillRect(0, 0, w, h);

		// Rings ease outward from behind him, each in the next saber color
		const rings = 8;
		const period = 36000;
		for (let k = 0; k < rings; k += 1) {
			const u = (t / period + k / rings) % 1;
			const radius = w * (0.06 + Math.pow(u, 0.85) * 0.82);
			const fade = Math.min(1, u * 4) * Math.pow(1 - u, 1.2);
			const [r, g, b] = colors[k % colors.length];
			const layers = [
				[0.42, 0.06, `${r}, ${g}, ${b}`],
				[0.26, 0.1, `${r}, ${g}, ${b}`],
				[0.13, 0.15, `${r}, ${g}, ${b}`],
				[0.05, 0.1, '255, 255, 255'],
			];
			for (const [width, alpha, rgb] of layers) {
				ctx.strokeStyle = `rgba(${rgb}, ${alpha * fade})`;
				ctx.lineWidth = w * width;
				ctx.beginPath();
				ctx.arc(cx, cy, radius, 0, Math.PI * 2);
				ctx.stroke();
			}
		}

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
	}

	function targetFor(avatar, now) {
		if (!reduced && now < introUntil) {
			const t = 1 - (introUntil - now) / 2800;
			const phase = avatar.index * 0.35;
			return {
				nx: Math.sin(t * Math.PI * 2 + phase) * 0.82,
				ny: Math.sin(t * Math.PI * 1.35 + phase) * -0.28,
			};
		}

		if (!pointer.seen) {
			if (reduced) return { nx: 0, ny: 0 };
			return {
				nx: Math.sin(now / 1800 + avatar.index) * 0.12 * S.idleSway,
				ny: Math.cos(now / 2300 + avatar.index) * 0.07 * S.idleSway,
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
		introUntil = 0;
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
			const ease = reduced ? 1 : S.pointerEase;
			avatar.nx += (target.nx - avatar.nx) * ease;
			avatar.ny += (target.ny - avatar.ny) * ease;

			const yaw = -avatar.nx * avatar.cfg.yaw;
			const pitch = avatar.ny * avatar.cfg.pitch;
			const roll = -avatar.nx * avatar.cfg.roll;
			const look = Math.min(1, Math.hypot(avatar.nx, avatar.ny));

			avatar.el.style.setProperty('--nx', avatar.nx.toFixed(4));
			avatar.el.style.setProperty('--ny', avatar.ny.toFixed(4));
			avatar.el.style.setProperty('--yaw', `${yaw.toFixed(3)}deg`);
			avatar.el.style.setProperty('--pitch', `${pitch.toFixed(3)}deg`);
			avatar.el.style.setProperty('--roll', `${roll.toFixed(3)}deg`);
			avatar.el.style.setProperty('--look', look.toFixed(4));

			if (avatar.canvas) {
				const draw = avatar.isPrism ? drawPrism : avatar.isPulse ? drawPulse : drawNebula;
				draw(avatar, now);
			}
		}
		requestAnimationFrame(frame);
	}

	requestAnimationFrame(frame);
})();
