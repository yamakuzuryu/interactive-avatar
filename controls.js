// Builds the slider panel from AVATAR_SETTINGS.defs.
// JS-read values only need updating in place; CSS values are also written to <html> as custom properties.
(() => {
	const settings = window.AVATAR_SETTINGS;
	const root = document.documentElement;
	const openGroups = new Set(['Backdrop light', 'Glare & lighting']);
	const rows = [];

	function decimals(step) {
		const text = String(step);
		return text.includes('.') ? text.split('.')[1].length : 0;
	}

	function setValue(def, value) {
		settings.values[def.key] = value;
		settings.version += 1;
		if (def.apply) {
			for (const [name, css] of Object.entries(def.apply(value))) root.style.setProperty(name, css);
		} else if (def.css) {
			root.style.setProperty(def.css, `${value}${def.unit ?? ''}`);
		}
	}

	function makeRow(def) {
		const label = document.createElement('label');
		label.className = 'control';
		const name = document.createElement('span');
		name.textContent = def.label;
		const output = document.createElement('output');
		const input = document.createElement('input');
		input.type = 'range';
		input.min = def.min;
		input.max = def.max;
		input.step = def.step;
		input.value = def.value;
		input.title = 'Double-click to reset';
		const show = () => {
			output.textContent = Number(input.value).toFixed(decimals(def.step));
		};
		input.addEventListener('input', () => {
			setValue(def, Number(input.value));
			show();
		});
		input.addEventListener('dblclick', () => {
			input.value = def.value;
			setValue(def, def.value);
			show();
		});
		show();
		label.append(name, output, input);
		rows.push({ def, input, show });
		return label;
	}

	const panel = document.createElement('aside');
	panel.className = 'controls';
	panel.setAttribute('aria-label', 'Effect controls');

	const head = document.createElement('div');
	head.className = 'controls-head';
	const title = document.createElement('h2');
	title.textContent = 'Controls';
	const actions = document.createElement('div');
	actions.className = 'controls-actions';

	const copy = document.createElement('button');
	copy.type = 'button';
	copy.textContent = 'Copy';
	copy.title = 'Copy the current values as JSON';
	copy.addEventListener('click', async () => {
		let label = 'Copied';
		try {
			await navigator.clipboard.writeText(JSON.stringify(settings.values, null, '\t'));
		} catch {
			label = 'Failed';
		}
		copy.textContent = label;
		setTimeout(() => {
			copy.textContent = 'Copy';
		}, 1200);
	});

	const reset = document.createElement('button');
	reset.type = 'button';
	reset.textContent = 'Reset';
	reset.addEventListener('click', () => {
		for (const { def, input, show } of rows) {
			input.value = def.value;
			setValue(def, def.value);
			show();
		}
	});

	actions.append(copy, reset);
	head.append(title, actions);
	panel.append(head);

	const groups = new Map();
	for (const def of settings.defs) {
		if (!groups.has(def.group)) {
			const details = document.createElement('details');
			details.open = openGroups.has(def.group);
			const summary = document.createElement('summary');
			summary.textContent = def.group;
			details.append(summary);
			panel.append(details);
			groups.set(def.group, details);
		}
		groups.get(def.group).append(makeRow(def));
	}

	document.body.append(panel);
})();
