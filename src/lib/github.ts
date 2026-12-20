export interface ContributionDay {
	count: number;
	level: number;
	date: string;
}

export interface PrivateRepo {
	name: string;
	totalCommits: number;
	pushedAt: string;
}

export interface GithubData {
	/** Last 40 days of contributions, sequential (filled column-wise in grid) */
	contributions: ContributionDay[];
	/** Up to 4 most recently active private repos */
	privateRepos: PrivateRepo[];
}

/** Format a date string as relative time (e.g. "2 hrs ago") */
export function relativeTime(dateStr: string): string {
	const diffMs = Date.now() - new Date(dateStr).getTime();
	const mins = Math.floor(diffMs / 60_000);
	const hrs = Math.floor(diffMs / 3_600_000);
	const days = Math.floor(diffMs / 86_400_000);

	if (mins < 60) return `${mins} min ago`;
	if (hrs < 24) return `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
	if (days === 1) return "1 day ago";
	return `${days} days ago`;
}
