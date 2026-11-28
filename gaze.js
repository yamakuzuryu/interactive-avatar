(() => {
	const landmarks = window.GAZE_LANDMARKS;
	if (!landmarks) return;

	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const HEAD_YAW = 0;
	const HEAD_PITCH = 0;
	const HEAD_ROLL = 0;
	const LEAN_X = 0;
	const LEAN_Y = 0;
	const EYE_TRAVEL = 0.22;
	const GRID = 88;

	const UPPER_LIDS = new Set([
		246, 161, 160, 159, 158, 157, 173, 133, 398, 384, 385, 386, 387, 388, 466, 263,
	]);
	const LOWER_LIDS = new Set([
		7, 163, 144, 145, 153, 154, 155, 33, 382, 381, 380, 374, 373, 390, 249, 362,
	]);
	const NOSE = new Set([1, 2, 4, 5, 6, 19, 94, 98, 97, 168, 195, 5]);

	function clamp(value, min, max) {
		return Math.max(min, Math.min(max, value));
	}

	function loadImage(src) {
		return new Promise((resolve, reject) => {
			const image = new Image();
			image.onload = () => {
				const norm = document.createElement('canvas');
				norm.width = landmarks.width;
				norm.height = landmarks.height;
				norm.getContext('2d').drawImage(image, 0, 0, norm.width, norm.height);
				resolve(norm);
			};
			image.onerror = () => reject(new Error(src));
			image.src = src;
		});
	}

	function buildControls(image) {
		const w = image.width;
		const h = image.height;
		const pts = landmarks.landmarks.map(([x, y]) => ({ x: x * w, y: y * h }));
		const irisL = pts[468];
		const irisR = pts[473];
		const mid = { x: (irisL.x + irisR.x) / 2, y: (irisL.y + irisR.y) / 2 };
		const chin = pts[152];
		const forehead = pts[10];
		const faceL = pts[234];
		const faceR = pts[454];
		const frame = {
			pts,
			irisL,
			irisR,
			mid,
			chin,
			forehead,
			cx: mid.x,
			cy: mid.y,
			faceW: faceR.x - faceL.x,
			faceH: chin.y - forehead.y,
			radiusL: Math.hypot(pts[469].x - irisL.x, pts[469].y - irisL.y),
			radiusR: Math.hypot(pts[474].x - irisR.x, pts[474].y - irisR.y),
			eyeL: { outer: pts[33], inner: pts[133], top: pts[159], bot: pts[145] },
			eyeR: { outer: pts[263], inner: pts[362], top: pts[386], bot: pts[374] },
		};

		const sample = document.createElement('canvas');
		sample.width = w;
		sample.height = h;
		const ctx = sample.getContext('2d', { willReadFrequently: true });
		ctx.drawImage(image, 0, 0);
		const alpha = ctx.getImageData(0, 0, w, h).data;
		const opaque = (x, y) => {
			if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return false;
			return alpha[((y | 0) * w + (x | 0)) * 4 + 3] > 90;
		};
		const nearIris = (x, y) =>
			Math.hypot(x - irisL.x, y - irisL.y) < 78 || Math.hypot(x - irisR.x, y - irisR.y) < 78;

		const cap = [];
		const body = [];
		for (let y = 40; y < h; y += 36) {
			for (let x = 24; x < w; x += 36) {
				if (!opaque(x, y) || nearIris(x, y)) continue;
				if (y < mid.y + 36) cap.push({ x, y });
				else if (y > chin.y - 24) body.push({ x, y });
			}
		}
		frame.cap = cap;
		frame.body = body;
		return frame;
	}

	function headPoint(p, frame, pose, weight) {
		const { cx, cy, faceW, faceH, chin } = frame;
		const rx = (p.x - cx) / (faceW * 0.5);
		const ry = (p.y - cy) / (faceH * 0.5);
		let x;
		let y;
		if (Math.abs(rx) <= 1.08 && ry > -1.25 && ry < 1.2) {
			const yaw = pose.yaw * weight;
			const pitch = pose.pitch * weight;
			const a = Math.asin(clamp(rx, -0.98, 0.98));
			const b = Math.asin(clamp(ry * 0.8, -0.98, 0.98));
			const nx = Math.sin(clamp(a + yaw, -1.2, 1.2));
			const ny = Math.sin(clamp(b + pitch, -1.15, 1.15)) / 0.8;
			x = cx + nx * faceW * 0.5 + pose.leanX * weight;
			y = cy + ny * faceH * 0.5 + pose.leanY * weight;
		} else {
			x = p.x + pose.leanX * weight * 0.8 + pose.yaw * weight * faceW * 0.07;
			y = p.y + pose.leanY * weight * 0.55;
		}
		const neckY = chin.y + 36;
		const dx = x - cx;
		const dy = y - neckY;
		const roll = pose.roll * weight;
		const c = Math.cos(roll);
		const s = Math.sin(roll);
		return { x: cx + dx * c - dy * s, y: neckY + dx * s + dy * c };
	}

	function eyeDelta(eye, radius, eyeX, eyeY) {
		const outer = Math.hypot(eye.outer.x - eye.inner.x, eye.outer.y - eye.inner.y);
		const opening = Math.max(18, Math.abs(eye.bot.y - eye.top.y));
		const room = Math.max(10, outer * 0.5 - radius * 0.7);
		return {
			x: clamp(eyeX * outer * EYE_TRAVEL, -room, room),
			y: clamp(eyeY * opening * 0.42, -opening * 0.28, opening * 0.34),
		};
	}

	function makeField(frame, headX, headY, eyeX, eyeY) {
		const pose = {
			yaw: headX * HEAD_YAW,
			pitch: headY * HEAD_PITCH,
			roll: -headX * HEAD_ROLL,
			leanX: headX * frame.faceW * LEAN_X,
			leanY: headY * frame.faceH * LEAN_Y,
		};
		const controls = [];
		const { pts } = frame;
		for (let i = 0; i < pts.length; i += 1) {
			const p = pts[i];
			const rx = Math.abs(p.x - frame.cx) / (frame.faceW * 0.5);
			let weight = 0.62 + 0.38 * (1 - clamp(rx, 0, 1));
			if (NOSE.has(i)) weight = 1.14;
			const moved = headPoint(p, frame, pose, weight);
			if (UPPER_LIDS.has(i)) {
				moved.y += eyeY * 9;
				moved.x += eyeX * 5;
			} else if (LOWER_LIDS.has(i)) {
				moved.y += eyeY * 4;
				moved.x += eyeX * 2.5;
			}
			controls.push({ x: p.x, y: p.y, dx: moved.x - p.x, dy: moved.y - p.y, r: 168 });
		}

		const chinMoved = headPoint(frame.chin, frame, pose, 1);
		const chinDx = chinMoved.x - frame.chin.x;
		const chinDy = chinMoved.y - frame.chin.y;
		for (const p of frame.body) {
			const t = clamp((p.y - frame.chin.y) / 220, 0, 1);
			const follow = 0.72 - t * 0.55;
			controls.push({
				x: p.x,
				y: p.y,
				dx: chinDx * follow,
				dy: chinDy * follow,
				r: 150,
			});
		}
		for (const p of frame.cap) {
			const moved = headPoint(p, frame, pose, 0.78);
			controls.push({ x: p.x, y: p.y, dx: moved.x - p.x, dy: moved.y - p.y, r: 150 });
		}
		const pins = [
			[0, 0],
			[frame.faceW, 0],
			[landmarks.width, 0],
			[0, landmarks.height],
			[landmarks.width, landmarks.height],
			[landmarks.width / 2, 0],
			[0, landmarks.height / 2],
			[landmarks.width, landmarks.height / 2],
		];
		for (const [x, y] of pins) {
			controls.push({ x, y, dx: 0, dy: 0, r: 200 });
		}

		const left = eyeDelta(frame.eyeL, frame.radiusL, eyeX, eyeY);
		const right = eyeDelta(frame.eyeR, frame.radiusR, eyeX, eyeY);
		return { controls, left, right };
	}

	function hashControls(controls) {
		const cell = 72;
		const map = new Map();
		for (let i = 0; i < controls.length; i += 1) {
			const c = controls[i];
			const key = `${Math.floor(c.x / cell)},${Math.floor(c.y / cell)}`;
			let bucket = map.get(key);
			if (!bucket) map.set(key, (bucket = []));
			bucket.push(i);
		}
		return { map, cell };
	}

	function displace(x, y, field, hash) {
		const { controls } = field;
		const reach = 3;
		const ix = Math.floor(x / hash.cell);
		const iy = Math.floor(y / hash.cell);
		let sx = 0;
		let sy = 0;
		let sw = 0;
		for (let gy = iy - reach; gy <= iy + reach; gy += 1) {
			for (let gx = ix - reach; gx <= ix + reach; gx += 1) {
				const bucket = hash.map.get(`${gx},${gy}`);
				if (!bucket) continue;
				for (const index of bucket) {
					const c = controls[index];
					const dx = x - c.x;
					const dy = y - c.y;
					const d2 = dx * dx + dy * dy;
					if (d2 > c.r * c.r) continue;
					const d = Math.sqrt(d2);
					const fall = 1 - d / c.r;
					const w = (fall * fall) / (d2 + 40);
					sx += w * c.dx;
					sy += w * c.dy;
					sw += w;
				}
			}
		}
		let ox = sw ? sx / sw : 0;
		let oy = sw ? sy / sw : 0;
		const left = bumpBoth(x, y, field.irisL, field.left, field.radiusL);
		const right = bumpBoth(x, y, field.irisR, field.right, field.radiusR);
		return { x: x + ox + left.x + right.x, y: y + oy + left.y + right.y };
	}

	function bumpBoth(x, y, iris, delta, radius) {
		const d = Math.hypot(x - iris.x, y - iris.y);
		const inner = radius * 0.92;
		const outer = radius + 42;
		if (d >= outer) return { x: 0, y: 0 };
		let w = 1;
		if (d > inner) {
			const t = (d - inner) / (outer - inner);
			const s = t * t * (3 - 2 * t);
			w = 1 - s;
		}
		return { x: delta.x * w, y: delta.y * w };
	}

	function setup(el, src) {
		const canvas = el.querySelector('.gaze-face');
		if (!canvas) return;
		const state = { headX: 0, headY: 0, eyeX: 0, eyeY: 0 };

		function setupGL(image) {
			const gl = canvas.getContext('webgl', {
				alpha: true,
				premultipliedAlpha: false,
				antialias: true,
			});
			if (!gl) return null;
			const compile = (type, source) => {
				const shader = gl.createShader(type);
				gl.shaderSource(shader, source);
				gl.compileShader(shader);
				return shader;
			};
			const program = gl.createProgram();
			gl.attachShader(
				program,
				compile(
					gl.VERTEX_SHADER,
					`
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      varying vec2 v_uv;
      void main() {
        v_uv = a_uv;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `,
				),
			);
			gl.attachShader(
				program,
				compile(
					gl.FRAGMENT_SHADER,
					`
      precision mediump float;
      varying vec2 v_uv;
      uniform sampler2D u_tex;
      void main() {
        gl_FragColor = texture2D(u_tex, v_uv);
      }
    `,
				),
			);
			gl.linkProgram(program);
			gl.useProgram(program);
			const tex = gl.createTexture();
			gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
			const position = gl.createBuffer();
			const index = gl.createBuffer();
			const cells = GRID - 1;
			const indices = new Uint16Array(cells * cells * 6);
			let k = 0;
			for (let y = 0; y < cells; y += 1) {
				for (let x = 0; x < cells; x += 1) {
					const i = y * GRID + x;
					indices[k++] = i;
					indices[k++] = i + 1;
					indices[k++] = i + GRID;
					indices[k++] = i + 1;
					indices[k++] = i + GRID + 1;
					indices[k++] = i + GRID;
				}
			}
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
			gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			return {
				gl,
				program,
				position,
				count: indices.length,
				verts: new Float32Array(GRID * GRID * 4),
			};
		}

		function resize(gl) {
			const rect = canvas.getBoundingClientRect();
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const w = Math.max(2, Math.round(rect.width * dpr));
			const h = Math.max(2, Math.round(rect.height * dpr));
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w;
				canvas.height = h;
				if (gl) gl.viewport(0, 0, w, h);
			}
		}

		function render(gpu, frame, field, hash, imgW, imgH) {
			const { gl } = gpu;
			resize(gl);
			const verts = gpu.verts;
			let p = 0;
			for (let j = 0; j < GRID; j += 1) {
				const sy = (j / (GRID - 1)) * imgH;
				for (let i = 0; i < GRID; i += 1) {
					const sx = (i / (GRID - 1)) * imgW;
					const dest = displace(sx, sy, field, hash);
					verts[p++] = (dest.x / imgW) * 2 - 1;
					verts[p++] = 1 - (dest.y / imgH) * 2;
					verts[p++] = sx / imgW;
					verts[p++] = 1 - sy / imgH;
				}
			}
			gl.useProgram(gpu.program);
			gl.bindBuffer(gl.ARRAY_BUFFER, gpu.position);
			gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
			const stride = 16;
			const loc = gl.getAttribLocation(gpu.program, 'a_pos');
			const uv = gl.getAttribLocation(gpu.program, 'a_uv');
			gl.enableVertexAttribArray(loc);
			gl.enableVertexAttribArray(uv);
			gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, stride, 0);
			gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, stride, 8);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_SHORT, 0);
		}

		function fallback(image) {
			const ctx = canvas.getContext('2d');
			const draw = () => {
				resize(null);
				ctx.clearRect(0, 0, canvas.width, canvas.height);
				ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
			};
			draw();
			window.addEventListener('resize', draw);
		}

		loadImage(src)
			.then((image) => {
				const frame = buildControls(image);
				const gpu = setupGL(image);
				if (!gpu) {
					fallback(image);
					return;
				}
				const imgW = image.width;
				const imgH = image.height;
				let last = '';

				function tick() {
					const nx = parseFloat(el.style.getPropertyValue('--nx'));
					const ny = parseFloat(el.style.getPropertyValue('--ny'));
					const targetX = Number.isFinite(nx) ? nx : 0;
					const targetY = Number.isFinite(ny) ? ny : 0;
					const headEase = reduced ? 1 : 0.075;
					const eyeEase = reduced ? 1 : 0.38;
					state.headX += (targetX - state.headX) * headEase;
					state.headY += (targetY - state.headY) * headEase;
					state.eyeX += (targetX - state.eyeX) * eyeEase;
					state.eyeY += (targetY - state.eyeY) * eyeEase;

					const key = `${state.headX.toFixed(3)}|${state.headY.toFixed(3)}|${state.eyeX.toFixed(3)}|${state.eyeY.toFixed(3)}|${canvas.clientWidth}`;
					if (key !== last) {
						last = key;
						const field = makeField(frame, state.headX, state.headY, state.eyeX, state.eyeY);
						field.irisL = frame.irisL;
						field.irisR = frame.irisR;
						field.radiusL = frame.radiusL;
						field.radiusR = frame.radiusR;
						render(gpu, frame, field, hashControls(field.controls), imgW, imgH);
					}
					requestAnimationFrame(tick);
				}

				requestAnimationFrame(tick);
			})
			.catch(() => {});
	}

	document.querySelectorAll('.avatar').forEach((el) => {
		setup(el, el.dataset.src);
	});
})();
