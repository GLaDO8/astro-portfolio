import sax from "sax";
import sharp from "sharp";

/** Read only the place names. Never pass the full camera metadata to the client. */
export async function readLocation(file) {
	const { xmpAsString } = await sharp(file).metadata();
	const location = { city: "", country: "" };
	if (!xmpAsString) return location;

	const parser = sax.parser(true);
	let tag = "";
	parser.onopentag = ({ name }) => {
		tag = name;
	};
	parser.ontext = (text) => {
		if (tag === "photoshop:City") location.city += text;
		if (tag === "photoshop:Country") location.country += text;
	};
	parser.onclosetag = () => {
		tag = "";
	};
	parser.write(xmpAsString).close();
	return location;
}
