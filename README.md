# CommentScout

Find where a username has commented across the public web.

**Live app: https://s-arifin.github.io/commentscout/**

Type a username, pick the platforms you care about (or none, to search everywhere), and CommentScout:

1. **Builds Google advanced searches** (`site:`, `inurl:`, exact match, time range) for each platform and opens the best one in a new tab.
2. **Pulls comments straight into the page** for platforms with open public APIs, with links to the comment, the thread and the community it was posted in.

No backend, no API keys, no build step, no tracking. It is three plain JavaScript files and runs entirely in your browser.

![CommentScout showing Google searches and fetched comments](docs/screenshot.jpg)

## Platforms

| Platform | Google search | Comments in the app | Source |
| --- | :---: | :---: | --- |
| Reddit | ✅ | ✅ | [Arctic Shift](https://github.com/ArthurHeitmann/arctic_shift) archive (Reddit's own API blocks browser requests) |
| Hacker News | ✅ | ✅ | [HN Algolia API](https://hn.algolia.com/api) |
| GitHub | ✅ | ✅ | [Public events API](https://docs.github.com/en/rest/activity/events) (last ~90 days) |
| Stack Overflow | ✅ | ✅ | [Stack Exchange API](https://api.stackexchange.com/docs) (matches exact display name) |
| X / Twitter, YouTube, Instagram, TikTok, Facebook, Threads, Bluesky, LinkedIn, Quora, Medium, DEV, Tumblr, Pinterest, Twitch, Steam, Disqus, Product Hunt | ✅ | – | Google only |
| Everywhere (whole web) | ✅ | – | Google only |

Why not fetch Google results into the page too? Google doesn't allow browser pages to read its results, and scraping them breaks its terms. So Google searches open in a new tab, and in-app results come from APIs that are open to browsers.

## Search options

- **Exact match**: wraps the username in quotes.
- **Hide profile pages**: adds `-inurl:` filters so you get comments, not the user's bio page.
- **Also containing**: extra Google terms, e.g. `"climbing" -sale`.
- **Time range**: past day, week, month or year.
- **Copy** any query to tweak it by hand.

Picking several platforms also produces a combined `site:a OR site:b …` search. Google only reads about 32 words of a query, so long lists are split into parts.

## Run it locally

Open `index.html` in a browser, or serve the folder (some browsers restrict requests from `file://` pages):

```bash
npx serve .
```

## Deploy to GitHub Pages

Push the repository, then in **Settings → Pages** choose **Deploy from a branch**, branch `main`, folder `/ (root)`.

## Project layout

```
index.html        page markup
css/style.css     styles
js/platforms.js   platform list and their Google query templates
js/query.js       turns a username + options into Google queries and URLs
js/fetchers.js    live comment fetchers (Reddit, HN, GitHub, Stack Overflow)
js/app.js         UI wiring
```

## Contributing

Ideas and pull requests are welcome. Good first contributions:

- **Add a platform**: add an entry to `js/platforms.js` with its domain and query template.
- **Add a live source**: add a fetcher to `js/fetchers.js` for any platform whose public API allows CORS (Lemmy, Mastodon instances, Bluesky's public AppView, DEV's API…). Return objects in the shared comment shape described at the top of the file.
- **Better queries**: if you know a Google operator combo that finds comments more reliably on some site, change its template.

Fetched comment text is always rendered as plain text (`textContent`), never as HTML. Keep it that way.

## Responsible use

CommentScout only reads content that is already public. Use it to audit your own digital footprint, for moderation, or for legitimate research. Don't use it to stalk, dox or harass anyone.

## License

[MIT](LICENSE)
