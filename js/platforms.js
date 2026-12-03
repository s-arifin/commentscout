/*
 * Platform definitions.
 *
 * Each platform describes:
 *   id       – short key used in the UI and by the live fetchers
 *   name     – display name
 *   color    – accent colour for the chip / badge
 *   sites    – domains used for the combined "site:" search
 *   query    – builds the platform-specific Google query.
 *              Receives { q, u, opts } where q is the (optionally quoted)
 *              username, u is the raw username and opts are the form options.
 *   profile  – optional "-inurl:" fragment that removes the user's own
 *              profile page, used when "Hide profile pages" is on
 *   live     – true when js/fetchers.js can pull comments straight into the app
 *   note     – optional hint shown next to the search row
 */
window.PLATFORMS = [
  {
    id: "reddit",
    name: "Reddit",
    color: "#ff4500",
    sites: ["reddit.com"],
    query: ({ q }) => `site:reddit.com inurl:comments ${q}`,
    profile: (u) => `-inurl:"user/${u}"`,
    live: true,
  },
  {
    id: "x",
    name: "X / Twitter",
    color: "#9aa4b2",
    sites: ["x.com", "twitter.com"],
    // Replies live at x.com/<user>/status/<id>, so match the URL directly.
    query: ({ u, q }) => `(site:x.com OR site:twitter.com) (inurl:"${u}/status" OR ${q})`,
  },
  {
    id: "youtube",
    name: "YouTube",
    color: "#ff0033",
    sites: ["youtube.com"],
    query: ({ u }) => `site:youtube.com "@${u}"`,
    profile: (u) => `-inurl:"@${u}"`,
    note: "Google indexes very few YouTube comments, so expect thin results.",
  },
  {
    id: "instagram",
    name: "Instagram",
    color: "#e1306c",
    sites: ["instagram.com"],
    query: ({ q }) => `site:instagram.com ${q}`,
    profile: (u) => `-inurl:"instagram.com/${u}"`,
  },
  {
    id: "tiktok",
    name: "TikTok",
    color: "#25f4ee",
    sites: ["tiktok.com"],
    query: ({ q }) => `site:tiktok.com ${q}`,
    profile: (u) => `-inurl:"@${u}"`,
  },
  {
    id: "facebook",
    name: "Facebook",
    color: "#1877f2",
    sites: ["facebook.com"],
    query: ({ q }) => `site:facebook.com ${q}`,
    profile: (u) => `-inurl:"facebook.com/${u}"`,
  },
  {
    id: "threads",
    name: "Threads",
    color: "#c7c7c7",
    sites: ["threads.net", "threads.com"],
    query: ({ u }) => `(site:threads.net OR site:threads.com) "@${u}"`,
  },
  {
    id: "bluesky",
    name: "Bluesky",
    color: "#1185fe",
    sites: ["bsky.app"],
    query: ({ q }) => `site:bsky.app ${q}`,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    color: "#0a66c2",
    sites: ["linkedin.com"],
    query: ({ q }) => `site:linkedin.com (inurl:posts OR inurl:feed OR inurl:pulse) ${q}`,
  },
  {
    id: "github",
    name: "GitHub",
    color: "#8b949e",
    sites: ["github.com"],
    query: ({ q }) => `site:github.com (inurl:issues OR inurl:pull OR inurl:discussions) ${q} commented`,
    live: true,
  },
  {
    id: "hackernews",
    name: "Hacker News",
    color: "#ff6600",
    sites: ["news.ycombinator.com"],
    query: ({ q }) => `site:news.ycombinator.com inurl:item ${q}`,
    live: true,
  },
  {
    id: "stackoverflow",
    name: "Stack Overflow",
    color: "#f48024",
    sites: ["stackoverflow.com", "stackexchange.com"],
    query: ({ q }) => `(site:stackoverflow.com OR site:stackexchange.com) ${q}`,
    profile: () => `-inurl:users`,
    live: true,
    note: "Live results match Stack Overflow display names, which aren't unique.",
  },
  {
    id: "quora",
    name: "Quora",
    color: "#b92b27",
    sites: ["quora.com"],
    query: ({ q }) => `site:quora.com ${q}`,
    profile: () => `-inurl:profile`,
  },
  {
    id: "medium",
    name: "Medium",
    color: "#e6e6e6",
    sites: ["medium.com"],
    query: ({ q }) => `site:medium.com ${q}`,
  },
  {
    id: "devto",
    name: "DEV",
    color: "#a3a3ff",
    sites: ["dev.to"],
    query: ({ q }) => `site:dev.to ${q} (inurl:comments OR "comment")`,
  },
  {
    id: "tumblr",
    name: "Tumblr",
    color: "#7a8cff",
    sites: ["tumblr.com"],
    query: ({ q }) => `site:tumblr.com ${q}`,
  },
  {
    id: "pinterest",
    name: "Pinterest",
    color: "#e60023",
    sites: ["pinterest.com"],
    query: ({ q }) => `site:pinterest.com ${q}`,
    profile: (u) => `-inurl:"pinterest.com/${u}"`,
  },
  {
    id: "twitch",
    name: "Twitch",
    color: "#9146ff",
    sites: ["twitch.tv"],
    query: ({ q }) => `site:twitch.tv ${q}`,
    profile: (u) => `-inurl:"twitch.tv/${u}"`,
  },
  {
    id: "steam",
    name: "Steam",
    color: "#66c0f4",
    sites: ["steamcommunity.com"],
    query: ({ q }) => `site:steamcommunity.com ${q}`,
    profile: () => `-inurl:id`,
  },
  {
    id: "disqus",
    name: "Disqus",
    color: "#2e9fff",
    sites: ["disqus.com"],
    query: ({ q }) => `site:disqus.com ${q}`,
  },
  {
    id: "producthunt",
    name: "Product Hunt",
    color: "#da552f",
    sites: ["producthunt.com"],
    query: ({ q }) => `site:producthunt.com ${q}`,
  },
];

/* The "Everywhere" search: the whole web, nudged toward comment-ish pages. */
window.UNIVERSAL = {
  id: "web",
  name: "Everywhere",
  color: "#7c5cff",
  query: ({ q }) =>
    `${q} (inurl:comment OR inurl:comments OR inurl:thread OR inurl:forum OR "replied" OR "commented")`,
};
