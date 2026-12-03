(() => {
  const $ = (sel) => document.querySelector(sel);
  const byId = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));

  const form = $("#search-form");
  const usernameInput = $("#username");
  const chipsEl = $("#platforms");

  /* ------------------------------------------------------------ chips */
  for (const p of PLATFORMS) {
    const label = document.createElement("label");
    label.className = "chip";
    label.style.setProperty("--c", p.color);
    label.innerHTML = `<input type="checkbox" value="${p.id}" /><span class="dot"></span>`;
    label.append(p.name);
    if (p.live) {
      const tag = document.createElement("span");
      tag.className = "live-tag";
      tag.textContent = "LIVE";
      label.append(tag);
    }
    chipsEl.append(label);
  }

  document.querySelectorAll("[data-select]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const mode = btn.dataset.select;
      chipsEl.querySelectorAll("input").forEach((box) => {
        box.checked = mode === "all" || (mode === "live" && byId[box.value].live);
      });
    })
  );

  /* ------------------------------------------------------------ search */
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = Query.cleanUsername(usernameInput.value);
    $("#username-error").hidden = !!username;
    if (!username) {
      usernameInput.focus();
      return;
    }
    usernameInput.value = username;

    const opts = {
      exact: $("#opt-exact").checked,
      hideProfiles: $("#opt-hide-profiles").checked,
      keywords: $("#opt-keywords").value,
      time: $("#opt-time").value,
    };
    const selected = [...chipsEl.querySelectorAll("input:checked")].map((b) => byId[b.value]);

    const searches = buildSearches(username, selected, opts);

    // Must happen synchronously inside the submit handler, or popup blockers step in.
    if ($("#opt-open-tab").checked) window.open(searches[0].url, "_blank", "noopener");

    renderSearches(searches);
    $("#results").hidden = false;
    startLive(username, selected);
  });

  function buildSearches(u, selected, opts) {
    const make = (label, color, query, note) => ({
      label, color, query, note, url: Query.googleUrl(query, opts),
    });
    const list = [];
    if (selected.length > 1) {
      const parts = Query.combined(selected, u, opts);
      parts.forEach((q, i) =>
        list.push(make(parts.length > 1 ? `All picked (part ${i + 1})` : "All picked platforms", UNIVERSAL.color, q))
      );
    }
    const everywhere = make(UNIVERSAL.name + " (whole web)", UNIVERSAL.color, Query.forPlatform(UNIVERSAL, u, opts));
    // With nothing picked, the whole-web search opens and every platform is listed below it.
    if (!selected.length) list.push(everywhere);
    for (const p of selected.length ? selected : PLATFORMS) {
      list.push(make(p.name, p.color, Query.forPlatform(p, u, opts), p.note));
    }
    if (selected.length) list.push(everywhere);
    return list;
  }

  function renderSearches(searches) {
    const ul = $("#search-list");
    ul.replaceChildren();
    for (const s of searches) {
      const li = document.createElement("li");
      li.style.setProperty("--c", s.color);

      const head = document.createElement("div");
      head.className = "search-head";
      const name = document.createElement("span");
      name.className = "search-name";
      name.textContent = s.label;

      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "btn btn-ghost";
      copy.textContent = "Copy";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(s.query);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Copy failed";
        }
        setTimeout(() => (copy.textContent = "Copy"), 1500);
      });

      const open = document.createElement("a");
      open.className = "btn btn-small";
      open.href = s.url;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.textContent = "Open in Google ↗";

      head.append(name, copy, open);

      const code = document.createElement("code");
      code.textContent = s.query;
      li.append(head, code);

      if (s.note) {
        const note = document.createElement("p");
        note.className = "note";
        note.textContent = s.note;
        li.append(note);
      }
      ul.append(li);
    }
  }

  /* -------------------------------------------------------------- live */
  let run = 0; // bumps on every search so late answers from an old search are dropped
  let comments = [];
  let sources = [];

  const feed = $("#live-feed");
  const filterInput = $("#live-filter");
  filterInput.addEventListener("input", renderFeed);

  function startLive(username, selected) {
    run += 1;
    comments = [];
    filterInput.value = "";
    const livePicked = selected.filter((p) => p.live && Fetchers.supports(p.id));
    // Nothing picked means "everywhere", so fetch from every live platform.
    const targets = selected.length ? livePicked : PLATFORMS.filter((p) => p.live);

    $("#live-empty").hidden = targets.length > 0;
    filterInput.hidden = true;

    sources = targets.map((p) => ({
      platform: p,
      api: Fetchers.createSource(p.id, username),
      status: "idle",
      message: "",
      count: 0,
    }));
    renderSources();
    renderFeed();
    loadMore();
  }

  function loadMore() {
    const thisRun = run;
    const pending = sources.filter((s) => !s.api.done && s.status !== "error" && s.status !== "loading");
    for (const s of pending) {
      s.status = "loading";
      s.api
        .load()
        .then((items) => {
          if (thisRun !== run) return;
          s.count += items.length;
          s.status = "ok";
          comments.push(...items);
        })
        .catch((err) => {
          if (thisRun !== run) return;
          s.status = "error";
          if (err instanceof Fetchers.FetchError) {
            s.message = err.message;
          } else {
            s.message = "Something went wrong.";
            console.error(s.platform.name, err);
          }
        })
        .finally(() => {
          if (thisRun !== run) return;
          renderSources();
          renderFeed();
        });
    }
    renderSources();
    renderFeed();
  }

  function renderSources() {
    const wrap = $("#live-sources");
    wrap.replaceChildren(
      ...sources.map((s) => {
        const retryable = s.status === "error" && !s.api.done;
        const el = document.createElement(retryable ? "button" : "span");
        el.className = `source source-${s.status}`;
        if (retryable) {
          el.type = "button";
          el.addEventListener("click", () => {
            s.status = "ok";
            loadMore();
          });
        }
        el.style.setProperty("--c", s.platform.color);
        el.title = s.api.via === "archive"
          ? "Reddit doesn't allow browser requests, so these come from the Arctic Shift archive of public Reddit comments."
          : s.message;
        const text =
          s.status === "loading" ? "loading…" :
          s.status === "error" ? s.message + (retryable ? " Retry ↻" : "") :
          `${s.count}${s.api.done ? "" : "+"} comment${s.count === 1 ? "" : "s"}`;
        el.textContent = `${s.platform.name}${s.api.via ? ` (${s.api.via})` : ""}: ${text}`;
        return el;
      })
    );
  }

  function renderFeed() {
    const term = filterInput.value.trim().toLowerCase();
    const shown = comments
      .filter((c) => !term || `${c.text} ${c.context} ${c.where}`.toLowerCase().includes(term))
      .sort((a, b) => b.date - a.date);

    filterInput.hidden = comments.length === 0;
    $("#live-count").textContent = comments.length
      ? term ? `${shown.length} of ${comments.length}` : String(comments.length)
      : "";

    feed.replaceChildren(...shown.map(renderComment));

    const anyLoading = sources.some((s) => s.status === "loading");
    const canLoadMore = sources.some((s) => !s.api.done && s.status === "ok");
    if (anyLoading && !comments.length) {
      feed.append(Object.assign(document.createElement("p"), { className: "empty", textContent: "Fetching comments…" }));
    } else if (!anyLoading && sources.length && !comments.length) {
      feed.append(Object.assign(document.createElement("p"), { className: "empty", textContent: "No comments found on the live platforms." }));
    }
    if (canLoadMore && !anyLoading) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "btn btn-ghost load-more";
      more.textContent = "Load more";
      more.addEventListener("click", loadMore);
      feed.append(more);
    }
  }

  const template = $("#comment-template");

  function renderComment(c) {
    const node = template.content.firstElementChild.cloneNode(true);
    const p = byId[c.platform];
    node.style.setProperty("--c", p.color);
    node.querySelector(".badge").textContent = p.name;
    setLink(node.querySelector(".where"), c.where, c.whereUrl);
    const time = node.querySelector("time");
    time.dateTime = c.date.toISOString();
    time.textContent = relativeTime(c.date);
    time.title = c.date.toLocaleString();
    node.querySelector(".score").textContent = c.score == null ? "" : `${c.score} pts`;
    setLink(node.querySelector(".context"), c.context, c.contextUrl);
    setLink(node.querySelector(".open"), "Open comment ↗", c.url);

    const body = node.querySelector(".body");
    body.textContent = c.text;
    if (c.text.length > 420) {
      body.classList.add("clamped");
      const more = node.querySelector(".more");
      more.hidden = false;
      more.addEventListener("click", () => {
        const clamped = body.classList.toggle("clamped");
        more.textContent = clamped ? "Show more" : "Show less";
      });
    }
    return node;
  }

  /** Only ever link to http(s) URLs coming back from an API. */
  function setLink(a, text, url) {
    a.textContent = text || "";
    if (url && /^https?:\/\//i.test(url)) a.href = url;
    else a.removeAttribute("href");
    if (!text) a.hidden = true;
  }

  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  function relativeTime(date) {
    const secs = (date - Date.now()) / 1000;
    const steps = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [unit, size] of steps) {
      if (Math.abs(secs) >= size) return rtf.format(Math.round(secs / size), unit);
    }
    return "just now";
  }
})();
