import SVGDropShadowEffect from "lottie-web/player/js/elements/svgElements/effects/SVGDropShadowEffect.js";
import SVGGaussianBlurEffect from "lottie-web/player/js/elements/svgElements/effects/SVGGaussianBlurEffect.js";
import { registerEffect } from "lottie-web/player/js/elements/svgElements/SVGEffects.js";
import lottie from "lottie-web/player/js/modules/svg_light.js";

// The light player omits expressions and filters. Restore the filters used in Labelling.
registerEffect(25, SVGDropShadowEffect, true);
registerEffect(29, SVGGaussianBlurEffect, true);

export async function getPlayer(renderer) {
	if (renderer === "canvas") await import("lottie-web/player/js/modules/canvas_light.js");
	if (renderer === "html") await import("lottie-web/player/js/modules/html_light.js");
	return lottie;
}
