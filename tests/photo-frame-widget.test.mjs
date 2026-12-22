import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createPaperWind } from "../src/components/widgets/helper/paperWind.ts";

const source = readFileSync("src/components/widgets/PhotoFrameWidget.tsx", "utf8");

test("a sustained breeze ripples above the frame and survives a hover gust", () => {
	const wind = createPaperWind(() => 0.15);
	const sample = () => wind.advance(1 / 60);
	Array.from({ length: 60 }, sample);
	const flutter = Array.from({ length: 30 }, sample);
	assert.ok(Math.min(...flutter) > 0.3);
	assert.ok(Math.max(...flutter) - Math.min(...flutter) > 0.06);
	wind.hover();
	const after = Array.from({ length: 36 }, sample);
	assert.ok(Math.max(...after) > Math.max(...flutter));
	assert.ok(Math.min(...after) > 0.3);
});

test("short gusts settle quickly and only hard landings bounce", () => {
	for (const [release, bounces] of [
		[0.1, true],
		[0.9, false],
	]) {
		// Give both gusts the same timing and pressure, then vary how abruptly they die down.
		const gust = [0.5, 0.5, 0.75, 0.5, 0.5, 0.5];
		const wind = createPaperWind(() => gust.shift() ?? release);
		// Sample every physics step so the instant of contact cannot fall between frames.
		const samples = Array.from({ length: 240 }, () => wind.advance(1 / 120));
		const peak = samples.indexOf(Math.max(...samples));
		const landing = samples.indexOf(0, peak);
		assert.ok(samples[peak] > 0.25);
		assert.ok(landing > peak && landing - peak < 24);
		assert.equal(samples[landing + 2] > 0.02, bounces);
		assert.equal(samples[landing + 24], 0);
	}
});

test("the same breeze moves the paper equally at 30 and 120 fps", () => {
	const slow = createPaperWind(() => 0.2);
	const fast = createPaperWind(() => 0.2);
	for (let i = 0; i < 180; i++) {
		for (let frame = 0; frame < 3; frame++) fast.advance(1 / 120);
		assert.equal(slow.advance(1 / 30), fast.advance(1 / 120));
	}
});

test("the reflection is clipped with the photo inside the shared white frame", () => {
	assert.match(
		source,
		/widget-frame[^>]*>\s*<div className="relative size-full widget-art">\s*<img[^>]*>\s*<div\s+aria-hidden="true"\s+className="pointer-events-none absolute inset-0/s,
	);
});
