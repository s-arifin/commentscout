/*
 * Turns a username + options into Google "advanced search" queries.
 */
window.Query = (() => {
  // Google stops reading a query after roughly 32 words, so combined
  // "site:a OR site:b" searches are split into chunks of this many sites.
  const SITES_PER_COMBINED_QUERY = 9;

  const TIME_RANGES = { any: "", d: "qdr:d", w: "qdr:w", m: "qdr:m", y: "qdr:y" };

  /** Strip a leading "@" or "u/" and any whitespace, the bits people paste in by habit. */
  function cleanUsername(raw) {
    return raw.trim().replace(/^@+/, "").replace(/^\/?u\//i, "").replace(/\s+/g, " ");
  }

  function quoted(u, opts) {
    return opts.exact ? `"${u}"` : u;
  }

  function tail(opts) {
    const parts = [];
    if (opts.keywords) parts.push(opts.keywords.trim());
    return parts.length ? " " + parts.join(" ") : "";
  }

  /** The query for one platform (or the UNIVERSAL entry). */
  function forPlatform(platform, u, opts) {
    let q = platform.query({ u, q: quoted(u, opts), opts });
    if (opts.hideProfiles && platform.profile) q += " " + platform.profile(u);
    return q + tail(opts);
  }

  /** One or more queries that cover several platforms at once. */
  function combined(platforms, u, opts) {
    const sites = platforms.flatMap((p) => p.sites);
    const chunks = [];
    for (let i = 0; i < sites.length; i += SITES_PER_COMBINED_QUERY) {
      chunks.push(sites.slice(i, i + SITES_PER_COMBINED_QUERY));
    }
    return chunks.map(
      (chunk) => `${quoted(u, opts)} (${chunk.map((s) => "site:" + s).join(" OR ")})${tail(opts)}`
    );
  }

  function googleUrl(query, opts) {
    const params = new URLSearchParams({ q: query });
    const tbs = TIME_RANGES[opts.time] || "";
    if (tbs) params.set("tbs", tbs);
    return "https://www.google.com/search?" + params.toString();
  }

  return { cleanUsername, forPlatform, combined, googleUrl };
})();
