import { isValidElement, type ReactNode } from "react";
import GlobalSoundProvider from "../components/GlobalSoundProvider";
import LocationTape from "../components/widgets/helper/LocationTape";
import { ErrorMessage, Photo } from "../features/garage/components/ui";
import "./dist/preview.css";
import "./preview.css";

export function RenderRoot({ children }: { children: ReactNode }) {
	let content = children;
	if (isValidElement(children)) {
		if (children.type === Photo || children.type === ErrorMessage) {
			content = <div className="elyx-garage font-sans text-primary">{children}</div>;
		} else if (children.type === LocationTape) {
			content = <div className="elyx-location-tape">{children}</div>;
		}
	}
	return <GlobalSoundProvider>{content}</GlobalSoundProvider>;
}
