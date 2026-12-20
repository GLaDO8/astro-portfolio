import { createRoot } from "react-dom/client";
import DevToolbars from "./DevToolbars";

const container = document.getElementById("dev-toolbars");
if (container) createRoot(container).render(<DevToolbars />);
