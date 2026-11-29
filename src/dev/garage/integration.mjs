export function garageDevIntegration() {
	return {
		name: "garage-dev",
		hooks: {
			"astro:server:done": async () => {
				const { closeLocalGarage } = await import("./local-env.mjs");
				await closeLocalGarage();
			},
		},
	};
}
