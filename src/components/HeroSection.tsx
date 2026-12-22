import { motion } from "motion/react";

const socialLinks = [
	{
		name: "GitHub",
		username: "GLaDO8",
		href: "https://github.com/GLaDO8",
		path: "M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z",
	},
	{
		name: "LinkedIn",
		username: "shreyas-gupta",
		href: "https://www.linkedin.com/in/shreyas-gupta/",
		path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.063 2.063 0 0 1-2.064-2.065 2.063 2.063 0 0 1 2.064-2.064 2.064 2.064 0 0 1 0 4.129zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.728v20.543C0 23.226.792 24 1.771 24h20.451C23.2 24 24 23.226 24 22.271V1.728C24 .774 23.2 0 22.225 0z",
	},
	{
		name: "X",
		username: "wutamelonshrey",
		href: "https://x.com/wutamelonshrey",
		path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
	},
];

export default function HeroSection() {
	return (
		<section className="col-span-full mx-auto w-full max-w-310 flex-col items-start gap-6 px-2 text-primary max-md:contents md:flex lg:px-8 lg:flex-row lg:items-end lg:justify-between">
			<div className="col-span-full flex flex-col gap-2.5 max-md:order-first max-md:px-2">
				<h1 className="text-balance font-sans text-2xl leading-[1.22] font-semibold tracking-[-0.03125em] md:text-32">
					Shreyas is a design engineer and a serial hobbyist.
				</h1>
				<p className="max-w-148 font-sans text-lg leading-normal font-normal md:text-xl">
					Current rabbit holes - mycology, Jungian psychology, contemporary jazz and muscle
					building.
				</p>
			</div>

			<div className="col-span-full flex shrink-0 gap-5 max-md:px-2">
				{socialLinks.map(({ name, username, href, path }) => (
					<span key={name} className="group relative">
						<motion.a
							transition={{ type: "spring", visualDuration: 0.2, bounce: 0.5 }}
							whileHover={{ scale: 1.2 }}
							href={href}
							target="_blank"
							rel="noopener noreferrer"
							aria-describedby={`social-${name}`}
							className="peer block p-px text-primary/60 hover:text-primary focus-visible:text-primary"
						>
							<span className="sr-only">{name}</span>
							<svg
								className="size-4.5 md:size-5.5"
								viewBox="0 0 24 24"
								fill="currentColor"
								aria-hidden="true"
							>
								<path d={path} />
							</svg>
						</motion.a>
						<span
							id={`social-${name}`}
							role="tooltip"
							className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-3 -translate-x-1/2 opacity-0 transition-opacity duration-150 peer-hover:opacity-100 peer-focus-visible:opacity-100 motion-reduce:transition-none"
						>
							<span className="relative block rounded-md bg-black px-2.5 py-1.5 text-13 leading-4 font-medium whitespace-nowrap text-white max-lg:group-first:left-3 lg:group-last:right-3">
								@{username}
							</span>
							<span className="absolute top-full left-1/2 -translate-x-1/2 border-x-5 border-t-5 border-x-transparent border-t-black" />
						</span>
					</span>
				))}
			</div>
		</section>
	);
}
