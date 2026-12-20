// A single triangle covers the canvas. CSS cuts out the hub and outer rim.
const vertex = `#version 300 es
out vec2 point;
void main() {
    point = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(point, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 point;
uniform vec2 tilt;
out vec4 color;

// Project a light onto the local track direction. Separate the wavelengths
// along the tangent and keep only the side facing this light.
vec3 fan(vec2 radial, float angle, float spread, float blur) {
    vec2 light = vec2(cos(angle), -sin(angle));
    float offset = dot(radial, vec2(light.y, -light.x));
    vec3 distanceToBand = (offset - spread * vec3(-1., 0., 1.)) / blur;
    return exp(-distanceToBand * distanceToBand) * smoothstep(0., .55, dot(radial, light));
}

void main() {
    float r = length(point);
    vec2 radial = point / max(r, .01);
    float x = tilt.x, y = tilt.y;
    float shift = .42 * (y - x);
    float depth = r - .65;

    // A broad reflection below the disc and a darker patch of room above.
    float bounce = smoothstep(-.5, .85, dot(point, vec2(-.62,-.88)) + .36 * y);
    vec3 surface = mix(vec3(.13,.15,.18), vec3(.66,.63,.56), bounce);
    surface += .055 * (1. - r) + .08 * x;

    // The two orders move apart as the incident light gets more oblique.
    float key = -2.17 + shift + .16 * x + depth * (.07 + .12 * y);
    float opposite = .62 + shift - .24 * x - .07 * depth;
    float glare = smoothstep(-.65, .48, y - .55 * x + depth);
    surface += fan(radial, key, .29 + .1 * y, .31) * vec3(.88, .78, .98);
    surface += fan(radial, key - .12, .075, .12) * (.44 + .63 * glare);
    surface += fan(radial, key - .4, .06, .034) * .36;
    surface += fan(radial, opposite, -.145, .104) * (.88 - .56 * glare);
    surface += fan(radial, opposite + .28, -.07, .045) * .26;

    // Softer sources have different widths and fade independently with tilt.
    float fill = 1.89 + .16 * x + .52 * y - .12 * depth;
    surface += fan(radial, fill, .54 - .15 * x, .41) * vec3(.71,.56,.72);
    surface += fan(radial, fill - .28, .13, .085) * (.32 + .21 * y);
    surface += fan(radial, 3.13 - .4 * x + .08 * depth, .16, .105) * (.45 - .3 * y);

    // A softer reflection between the two bright bands on the upper right.
    float sky = -.76 + .65 * shift - .12 * depth;
    surface += fan(radial, sky, -.21, .74) * vec3(.4,.45,.56);
    surface += fan(radial, sky + .33 + .21 * x, .22, .2) * (.24 + .22 * glare);
    surface += .007 * sin(370. * r);
    color = vec4(surface, 1.);
}`;

function createReflection(canvas: HTMLCanvasElement) {
	const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
	if (!gl) return;
	const program = gl.createProgram();
	if (!program) return;
	for (const source of [vertex, fragment]) {
		const shader = gl.createShader(source === vertex ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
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
	// biome-ignore lint/correctness/useHookAtTopLevel: WebGL API
	gl.useProgram(program);
	const tilt = gl.getUniformLocation(program, "tilt");
	return {
		draw(x: number, y: number) {
			gl.uniform2f(tilt, x, y);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		dispose() {
			// biome-ignore lint/correctness/useHookAtTopLevel: WebGL API
			gl.useProgram(null);
			gl.deleteProgram(program);
		},
	};
}

export function mountDisc(widget: HTMLElement) {
	const canvas = widget.querySelector("canvas");
	if (!canvas) return;
	const motion = matchMedia("(prefers-reduced-motion: reduce)");
	const events = new AbortController();
	const options = { signal: events.signal };
	let reflection = createReflection(canvas);
	let visible = false;
	let tracking = false;
	let x = 0;
	let y = 0;
	let targetX = 0;
	let targetY = 0;
	let frame = 0;
	let timer = 0;
	let lastTime = 0;

	function draw() {
		widget.style.setProperty("--pitch", `${8 - y * 14}deg`);
		widget.style.setProperty("--yaw", `${-8 + x * 14}deg`);
		if (reflection) reflection.draw(x, y);
		else widget.style.setProperty("--glint", `${(y - x) * 24}deg`);
	}

	function tick(time: number) {
		const step = 1 - Math.exp(-Math.min(50, Math.max(0, time - lastTime)) / (tracking ? 85 : 430));
		lastTime = time;
		x += (targetX - x) * step;
		y += (targetY - y) * step;
		draw();
		frame = Math.hypot(targetX - x, targetY - y) > 0.002 ? requestAnimationFrame(tick) : 0;
	}

	function aim(horizontal: number, vertical: number) {
		targetX = horizontal;
		targetY = vertical;
		if (!frame) {
			lastTime = performance.now();
			frame = requestAnimationFrame(tick);
		}
	}

	function drift() {
		const angle = Math.random() * Math.PI * 2;
		aim(0.64 * Math.cos(angle), 0.64 * Math.sin(angle));
		timer = window.setTimeout(drift, 1600 + Math.random() * 1300);
	}

	function idle() {
		tracking = false;
		clearTimeout(timer);
		cancelAnimationFrame(frame);
		frame = 0;
		if (motion.matches) {
			x = y = 0;
			draw();
		} else if (visible && !document.hidden) {
			drift();
		}
	}

	function follow(event: PointerEvent) {
		if (motion.matches || !visible) return;
		tracking = true;
		clearTimeout(timer);
		const rect = widget.getBoundingClientRect();
		aim(
			(2 * (event.clientX - rect.left)) / rect.width - 1,
			1 - (2 * (event.clientY - rect.top)) / rect.height,
		);
	}

	draw();
	const observer = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		idle();
	});
	observer.observe(widget);
	widget.addEventListener("pointermove", follow, options);
	widget.addEventListener("pointerdown", follow, options);
	widget.addEventListener("pointerleave", idle, options);
	widget.addEventListener("pointercancel", idle, options);
	document.addEventListener("visibilitychange", idle, options);
	motion.addEventListener("change", idle, options);
	canvas.addEventListener(
		"webglcontextlost",
		(event) => {
			event.preventDefault();
			reflection = undefined;
		},
		options,
	);
	canvas.addEventListener(
		"webglcontextrestored",
		() => {
			reflection = createReflection(canvas);
			draw();
		},
		options,
	);
	return () => {
		events.abort();
		observer.disconnect();
		clearTimeout(timer);
		cancelAnimationFrame(frame);
		reflection?.dispose();
	};
}
