const vertex = `#version 300 es
in vec2 center;
in vec2 tangent;
uniform float diameter;
uniform float phase;
out vec2 direction;
out vec3 base;
out vec3 edge;

const vec3 colors[] = vec3[](
    vec3(0, 72, 183), vec3(0, 98, 222), vec3(193, 222, 227),
    vec3(245, 140, 190), vec3(241, 0, 58), vec3(255, 72, 0),
    vec3(255, 189, 0), vec3(255, 140, 161), vec3(240, 72, 150),
    vec3(31, 14, 76), vec3(0, 58, 137)
);

vec3 palette(float t) {
    float i = mod(t, 11.);
    return mix(colors[int(i)], colors[(int(i)+1)%11], fract(i)) / 255.;
}

void main() {
    gl_Position = vec4(center / vec2(370., -120.) + vec2(-1., 1.), 0., 1.);
    gl_PointSize = diameter;
    direction = tangent;
    float t = float(gl_VertexID) * .041 - phase;
    base = palette(t);
    edge = palette(t - 1.25);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 direction;
in vec3 base;
in vec3 edge;
out vec4 color;

void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float r = length(p);
    float aa = fwidth(r);
    float alpha = 1. - smoothstep(1. - aa, 1., r);
    float shade = dot(p, direction * .68 + vec2(0., .32));
    vec3 rgb = mix(edge, base, smoothstep(-1., -.19, shade));
    color = vec4(rgb * alpha, alpha);
}`;

export function mountSquiggle(host: HTMLElement) {
	const canvas = host.querySelector("canvas");
	const path = host.querySelector("path");
	const svg = path?.ownerSVGElement;
	if (!canvas || !path || !svg) return;
	const gl = canvas.getContext("webgl2", { antialias: false });
	if (!gl) return;

	const program = gl.createProgram();
	if (!program) return;
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) {
			gl.deleteProgram(program);
			return;
		}
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		gl.deleteShader(shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return;
	}
	// biome-ignore lint/correctness/useHookAtTopLevel: WebGL API, not a React hook.
	gl.useProgram(program);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

	// Sample by arc length so the ridges stay evenly spaced around the loop.
	const length = path.getTotalLength();
	const points = [];
	for (let s = 0; s < length; s += 5) {
		const p = path.getPointAtLength(s);
		const next = path.getPointAtLength(s + 1);
		points.push(p.x, p.y, next.x - p.x, next.y - p.y);
	}
	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
	for (const [offset, name] of ["center", "tangent"].entries()) {
		const location = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(location);
		gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset * 8);
	}
	const phase = gl.getUniformLocation(program, "phase");
	const diameter = gl.getUniformLocation(program, "diameter");
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	let frame = 0;
	let visible = false;
	let last = 0;
	let flow = 0;
	let scrub = 0;
	let target = 0;
	let influence = 0;
	let x = -1000,
		y = -1000;
	let pointer: PointerEvent | undefined;

	const draw = (now: number) => {
		frame = 0;
		const dt = Math.min((now - last) / 1000, 0.05);
		last = now;
		const ease = 1 - Math.exp(-dt * 10);
		influence += (target - influence) * ease;
		flow += 0.24 * (1 - influence) * dt + scrub * ease;
		scrub *= 1 - ease;
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.uniform1f(phase, reduced.matches ? 0 : flow);
		gl.drawArrays(gl.POINTS, 0, points.length / 4);
		svg.style.visibility = "hidden";
		if (!reduced.matches) schedule();
	};

	function schedule() {
		if (visible && !frame) frame = requestAnimationFrame(draw);
	}

	function track(event?: PointerEvent) {
		if (!event || event.pointerType === "touch" || reduced.matches) {
			pointer = undefined;
			target = 0;
			return;
		}
		const rect = host.getBoundingClientRect();
		const px = ((event.clientX - rect.left) * 740) / rect.width;
		const py = ((event.clientY - rect.top) * 240) / rect.height;
		let nearest = Infinity,
			index = 0;
		for (let i = 0; i < points.length; i += 4) {
			const d = (px - points[i]) ** 2 + (py - points[i + 1]) ** 2;
			if (d < nearest) {
				nearest = d;
				index = i;
			}
		}
		const proximity = Math.max(0, Math.min(1, (76 - Math.sqrt(nearest)) / 60));
		target = proximity ** 2 * (3 - 2 * proximity);
		if (pointer && target) {
			scrub +=
				Math.min(target, influence) *
				((px - x) * points[index + 2] + (py - y) * points[index + 3]) *
				0.0082;
		}
		pointer = event;
		x = px;
		y = py;
	}

	const leave = () => track();

	const resize = new ResizeObserver(() => {
		canvas.width = Math.min(3840, Math.round(host.clientWidth * devicePixelRatio));
		canvas.height = Math.round((canvas.width * 240) / 740);
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform1f(diameter, (canvas.width * 32) / 740);
		schedule();
	});
	const intersection = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		if (visible) schedule();
		else leave();
	});
	resize.observe(host);
	intersection.observe(host);
	const events = new AbortController();
	const options = { signal: events.signal };
	window.addEventListener(
		"pointermove",
		(e) => {
			if (visible) track(e);
		},
		options,
	);
	window.addEventListener(
		"scroll",
		() => {
			if (visible && pointer) track(pointer);
		},
		options,
	);
	document.addEventListener("pointerleave", leave, options);
	window.addEventListener("blur", leave, options);
	reduced.addEventListener("change", schedule, options);
	canvas.addEventListener(
		"webglcontextlost",
		() => {
			svg.style.visibility = "";
			cleanup();
		},
		options,
	);

	const cleanup = () => {
		events.abort();
		cancelAnimationFrame(frame);
		resize.disconnect();
		intersection.disconnect();
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
	};
	return cleanup;
}
