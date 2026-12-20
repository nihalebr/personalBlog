import type { CollectionEntry } from "astro:content";

// Scheduled posts: a post whose pubDatetime is in the future stays hidden on
// the live site until a build runs on or after that time. Local dev and Vercel
// preview deployments show every non-draft post so drafts can be reviewed.
const showScheduled =
  import.meta.env.DEV || process.env.VERCEL_ENV === "preview";

const isPublished = ({ data }: CollectionEntry<"blog">) =>
  !data.draft &&
  (showScheduled || new Date(data.pubDatetime).getTime() <= Date.now());

export default isPublished;
