/*
 * Live fetchers: pull a user's public comments straight from platforms whose
 * public APIs allow requests from a browser (CORS). No keys, no backend.
 *
 * createSource(platformId, username) returns an object with:
 *   load()  -> Promise<Comment[]>   next page of comments
 *   done    -> boolean              true once there is nothing more to load
 *
 * Every Comment has the same shape, whatever the platform:
 *   { platform, id, text, url, context, contextUrl, where, whereUrl, author, date, score }
 *
 * Comment bodies are always turned into plain text here and rendered with
 * textContent in the UI, so nothing fetched is ever injected as HTML.
 */
window.Fetchers = (() => {
  class FetchError extends Error {}

  async function getJson(url) {
    let res;
    try {
      res = await fetch(url, { headers: { Accept: "application/json" } });
    } catch {
      throw new FetchError("The request was blocked or the network is down.");
    }
    if (res.status === 404) throw new FetchError("No such user.");
    if (res.status === 403 || res.status === 429) {
      throw new FetchError("Rate-limited. Wait a few minutes and try again.");
    }
    if (!res.ok) {
      // Busy archives answer 422/5xx on slow queries; these usually pass on a retry.
      throw new FetchError(res.status === 422 || res.status >= 500
        ? "The service timed out."
        : `The API answered ${res.status}.`);
    }
    return res.json();
  }

  /** HTML from an API -> readable plain text, parsed in an inert document. */
  function htmlToText(html) {
    if (!html) return "";
    const withBreaks = html.replace(/<p>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n");
    const doc = new DOMParser().parseFromString(withBreaks, "text/html");
    return (doc.body.textContent || "").trim();
  }

  /* ---------------------------------------------------------------- Reddit */
  // Reddit's own JSON API sends no CORS headers, so a browser can't read it.
  // Instead we use the Arctic Shift archive
  // (https://github.com/ArthurHeitmann/arctic_shift), which mirrors public
  // Reddit comments and allows CORS. Archive data can lag a little behind Reddit.
  function reddit(username) {
    let before = null; // paging cursor (created_utc of the oldest comment so far)
    const seen = new Set();

    const toComment = (c) => ({
      platform: "reddit",
      id: c.id,
      text: c.body,
      url: "https://www.reddit.com" + c.permalink,
      context: c.link_title || "Reddit thread",
      contextUrl: c.link_permalink || "https://www.reddit.com" + c.permalink.replace(/[^/]+\/?$/, ""),
      where: "r/" + c.subreddit,
      whereUrl: `https://www.reddit.com/r/${c.subreddit}`,
      author: c.author,
      date: new Date(c.created_utc * 1000),
      score: c.score,
    });

    const src = {
      done: false,
      via: "archive",
      async load() {
        const params = new URLSearchParams({ author: username, limit: "50", sort: "desc" });
        if (before) params.set("before", String(before));
        const data = await getJson(`https://arctic-shift.photon-reddit.com/api/comments/search?${params}`);
        const rows = data.data || [];
        if (rows.length) before = rows[rows.length - 1].created_utc;
        src.done = rows.length < 50;
        return rows
          .filter((c) => c.body && !seen.has(c.id) && seen.add(c.id))
          .map(toComment);
      },
    };
    return src;
  }

  /* ----------------------------------------------------------- Hacker News */
  function hackernews(username) {
    let page = 0;
    const src = {
      done: false,
      async load() {
        const params = new URLSearchParams({
          tags: `comment,author_${username}`,
          hitsPerPage: "30",
          page: String(page),
        });
        const data = await getJson(`https://hn.algolia.com/api/v1/search_by_date?${params}`);
        page += 1;
        src.done = page >= data.nbPages;
        return data.hits.map((h) => ({
          platform: "hackernews",
          id: h.objectID,
          text: htmlToText(h.comment_text),
          url: `https://news.ycombinator.com/item?id=${h.objectID}`,
          context: h.story_title || "(untitled story)",
          contextUrl: h.story_id ? `https://news.ycombinator.com/item?id=${h.story_id}` : null,
          where: "Hacker News",
          whereUrl: "https://news.ycombinator.com",
          author: h.author,
          date: new Date(h.created_at_i * 1000),
          score: h.points,
        }));
      },
    };
    return src;
  }

  /* ---------------------------------------------------------------- GitHub */
  // The public events API only covers roughly the last 90 days / 300 events.
  function github(username) {
    let page = 1;
    const MAX_PAGES = 3;
    const src = {
      done: false,
      async load() {
        const url = `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100&page=${page}`;
        const events = await getJson(url);
        page += 1;
        src.done = page > MAX_PAGES || events.length < 100;
        return events.flatMap((e) => {
          const p = e.payload || {};
          const repo = e.repo.name;
          let comment, parent;
          if (e.type === "IssueCommentEvent") [comment, parent] = [p.comment, p.issue];
          else if (e.type === "PullRequestReviewCommentEvent") [comment, parent] = [p.comment, p.pull_request];
          else if (e.type === "PullRequestReviewEvent" && p.review && p.review.body)
            [comment, parent] = [p.review, p.pull_request];
          else if (e.type === "CommitCommentEvent") [comment, parent] = [p.comment, null];
          else return [];
          if (!comment || !comment.body) return [];
          return [{
            platform: "github",
            id: e.id,
            text: comment.body,
            url: comment.html_url,
            context: parent ? `#${parent.number} ${parent.title || ""}`.trim() : "Commit comment",
            contextUrl: parent ? parent.html_url : null,
            where: repo,
            whereUrl: `https://github.com/${repo}`,
            author: e.actor.login,
            date: new Date(comment.created_at || e.created_at),
            score: null,
          }];
        });
      },
    };
    return src;
  }

  /* -------------------------------------------------------- Stack Overflow */
  // Stack Overflow has no usernames, only display names, so we look up
  // users whose display name matches exactly and pull their comments.
  function stackoverflow(username) {
    const API = "https://api.stackexchange.com/2.3";
    let ids = null;
    let page = 1;
    const src = {
      done: false,
      async load() {
        if (!ids) {
          const users = await getJson(
            `${API}/users?inname=${encodeURIComponent(username)}&site=stackoverflow&pagesize=50&sort=reputation`
          );
          const want = username.toLowerCase();
          ids = users.items
            .filter((u) => htmlToText(u.display_name).toLowerCase() === want)
            .slice(0, 10)
            .map((u) => u.user_id);
          if (!ids.length) {
            src.done = true;
            throw new FetchError("No Stack Overflow user with that exact display name.");
          }
        }
        const data = await getJson(
          `${API}/users/${ids.join(";")}/comments?site=stackoverflow&filter=withbody&sort=creation&order=desc&pagesize=30&page=${page}`
        );
        page += 1;
        src.done = !data.has_more;
        return data.items.map((c) => ({
          platform: "stackoverflow",
          id: String(c.comment_id),
          text: htmlToText(c.body),
          url: `https://stackoverflow.com/posts/comments/${c.comment_id}`,
          context: `On post #${c.post_id}`,
          contextUrl: `https://stackoverflow.com/q/${c.post_id}`,
          where: htmlToText(c.owner.display_name),
          whereUrl: c.owner.link,
          author: htmlToText(c.owner.display_name),
          date: new Date(c.creation_date * 1000),
          score: c.score,
        }));
      },
    };
    return src;
  }

  const factories = { reddit, hackernews, github, stackoverflow };

  return {
    FetchError,
    supports: (id) => id in factories,
    createSource: (id, username) => factories[id](username),
  };
})();
