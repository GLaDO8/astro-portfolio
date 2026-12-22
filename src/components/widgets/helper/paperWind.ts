// The loose corner behaves like a damped spring. Wind shifts its resting curl.
const step = 1 / 120;

export function createPaperWind(random = Math.random) {
	let lift = 0;
	let velocity = 0;
	let rebounding = false;
	let time = 0;
	let pending = 0;
	let nextGust = 0.4 + random() * 0.6;
	let gustEnd = 0;
	let nextRipple = 0;
	let hoverEnd = 0;
	let pressure = 0;
	let ripple = 0;
	let releaseDrag = 26;

	function tick() {
		time += step;
		if (time >= nextGust) {
			const sustained = random() < 0.28;
			pressure = sustained ? 0.55 + random() * 0.27 : 0.28 + random() * 0.68;
			gustEnd = time + (sustained ? 1.8 + random() * 1.6 : 0.08 + random() * 0.1);
			// Some gusts arrive in clusters, with longer lulls between them.
			nextGust = gustEnd + (random() < 0.23 ? 0.08 + random() * 0.14 : 0.65 + random() * 2);
			nextRipple = sustained ? time + 0.12 : gustEnd;
			ripple = 0;
			releaseDrag = 14 + random() * 31;
		}
		if (time >= nextRipple && time < gustEnd) {
			const amplitude = 0.06 + random() * 0.11;
			ripple = ripple > 0 ? -amplitude : amplitude;
			nextRipple = time + 0.065 + random() * 0.1;
		}

		const wind = time < gustEnd ? pressure + ripple : 0;
		const target = time < hoverEnd ? Math.max(wind, 0.94) : wind;
		// Let the loose edge flex back more slowly after contact, until the wind catches it again.
		if (target > 0) rebounding = false;
		const stiffness = rebounding ? 320 : 900;
		const drag = rebounding ? 9 : target > 0 ? 40 : releaseDrag;
		velocity += (stiffness * (target - lift) - drag * velocity) * step;
		lift += velocity * step;
		if (lift <= 0) {
			lift = 0;
			rebounding = !rebounding && velocity < -3.5;
			velocity = rebounding ? Math.min(8, -velocity * 0.85) : 0;
		}
	}

	return {
		hover() {
			hoverEnd = time + 0.14;
		},
		advance(seconds: number) {
			// Keep the spring stable across refresh rates and skip time spent in background tabs.
			pending += Math.min(seconds, 0.05);
			while (pending >= step) {
				tick();
				pending -= step;
			}
			return Math.min(lift, 1);
		},
	};
}
