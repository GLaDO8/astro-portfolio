import type { ComponentProps } from "react";
import type CurrentWeightWidget from "../components/health/CurrentWeightWidget";
import type SleepChart from "../components/health/SleepChart";
import type TrendChart from "../components/health/TrendChart";

// Fixed, synthetic observations; no access to the site's health data.
const day = (index: number) => `2025-12-${String(10 + index).padStart(2, "0")}`;
const changes = [0, 0.4, 0.1, 0.6, 0.3, 0.5, 0.2];

export function weight({
	start = 72,
	scenario = "gradual-drop",
}: { start?: number; scenario?: "gradual-drop" | "steady" | "empty" } = {}): ComponentProps<typeof CurrentWeightWidget>["data"] {
	if (scenario === "empty") return [];
	return Array.from({ length: 14 }, (_, i) => ({
		local_date: day(i),
		value: start + changes[i % changes.length] - (scenario === "gradual-drop" ? i * 0.12 : 0),
	}));
}

export function sleep(): ComponentProps<typeof SleepChart>["data"] {
	return changes.map((change, i) => {
		const core = 4.5 + change;
		const deep = 1 + change / 2;
		const rem = 1.4 - change / 2;
		return {
			local_date: day(i),
			total_sleep_hours: core + deep + rem,
			awake_hours: 0.4,
			core_hours: core,
			deep_hours: deep,
			rem_hours: rem,
		};
	});
}

export function trend({
	start = 60,
	scenario = "variable",
}: { start?: number; scenario?: "variable" | "rising" | "empty" } = {}): ComponentProps<typeof TrendChart>["data"] {
	if (scenario === "empty") return [];
	return changes.map((change, i) => ({
		date: day(i),
		value: start + change * 10 + (scenario === "rising" ? i * 2 : 0),
	}));
}
