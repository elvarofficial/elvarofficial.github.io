(() => {
  "use strict";
  const { topics, articles } = window.ARTICLE_LIBRARY;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  let selected = topics.some(t => t.id === params.get("topic")) ? params.get("topic") : "all";
  $("search").value = params.get("q") || "";
  const normalize = text => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const topicName = id => topics.find(t => t.id === id)?.name || id;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const dateFormat = new Intl.DateTimeFormat("en-GB", {day:"numeric", month:"short", year:"numeric", timeZone:"UTC"});
  const sorted = [...articles].sort((a, b) => b.date.localeCompare(a.date));
  function setTopic(id) { selected = id; render(); }
  function drawNav() {
    const frag = document.createDocumentFragment();
    [{id:"all", name:"All articles"}, ...topics].forEach(topic => {
      const count = topic.id === "all" ? articles.length : articles.filter(a => a.topics.includes(topic.id)).length;
      const button = make("button", "topic-button");
      button.type = "button";
      button.dataset.topic = topic.id;
      button.setAttribute("aria-pressed", String(selected === topic.id));
      button.append(make("span", "", topic.name), make("span", "count", String(count)));
      button.addEventListener("click", () => setTopic(topic.id));
      frag.append(button);
    });
    // Preserve the focused filter when updating its state.
    if (!$("topics").children.length) $("topics").append(frag);
    else Array.from($("topics").children).forEach(button => button.setAttribute("aria-pressed", String(button.dataset.topic === selected)));
  }
  function articleRow(article, groupId) {
    const row = make("article", "article");
    row.dataset.articleId = article.id;
    const meta = make("div", "article-meta");
    const date = make("time", "", dateFormat.format(new Date(article.date + "T12:00:00Z")));
    date.dateTime = article.date;
    meta.append(date);
    if (!article.linkVerified) {
      const warning = make("span", "flag unverified", "Link unverified");
      warning.title = "Status ID inferred from mirror order; not confirmed on X.";
      meta.append(warning);
    }
    const link = make("a", "article-link");
    link.href = `https://x.com/elvar_official/status/${article.id}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const heading = make("h4", "", article.title);
    const arrow = make("span", "arrow", "↗");
    arrow.setAttribute("aria-hidden", "true");
    link.append(heading, arrow, make("span", "sr-only", " (opens on X in a new tab)"));
    row.append(meta, link, make("p", "", article.summary));
    const otherTopics = article.topics.filter(id => id !== groupId);
    if (otherTopics.length) {
      const also = make("div", "also", "Also in");
      otherTopics.forEach(id => {
        const button = make("button", "", topicName(id));
        button.type = "button";
        button.addEventListener("click", () => {
          setTopic(id);
          const target = Array.from($("topics").children).find(b => b.dataset.topic === id);
          target?.focus({preventScroll:true});
          $("results-title").scrollIntoView({block:"start", behavior:"auto"});
        });
        also.append(button);
      });
      row.append(also);
    }
    return row;
  }
  function render(updateUrl = true) {
    const query = $("search").value.trim();
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const matches = sorted.filter(article => {
      const haystack = normalize([article.title, article.summary, ...article.topics.map(topicName), ...(article.keywords || [])].join(" "));
      return (selected === "all" || article.topics.includes(selected)) && words.every(word => haystack.includes(word));
    });
    drawNav();
    $("total-count").textContent = `${articles.length} articles`;
    $("results-title").textContent = query ? `Search${selected === "all" ? "" : " in " + topicName(selected)}` : selected === "all" ? "All articles" : topicName(selected);
    $("results-count").textContent = `${matches.length} article${matches.length === 1 ? "" : "s"}${query || selected !== "all" ? " found" : " · newest per topic"}`;
    $("clear-search").hidden = !query;
    $("empty").hidden = matches.length !== 0;
    const fragment = document.createDocumentFragment();
    (selected === "all" ? topics : topics.filter(t => t.id === selected)).forEach(topic => {
      const items = matches.filter(article => article.topics.includes(topic.id));
      if (!items.length) return;
      const group = make("section", "article-group");
      group.setAttribute("aria-labelledby", "heading-" + topic.id);
      const head = make("div", "group-heading");
      const title = make("h3", "", topic.name);
      title.id = "heading-" + topic.id;
      head.append(title, make("span", "", String(items.length).padStart(2,"0")));
      group.append(head, ...items.map(article => articleRow(article, topic.id)));
      fragment.append(group);
    });
    $("results").replaceChildren(fragment);
    if (updateUrl) {
      const url = new URL(location.href);
      query ? url.searchParams.set("q", query) : url.searchParams.delete("q");
      selected !== "all" ? url.searchParams.set("topic", selected) : url.searchParams.delete("topic");
      try { history.replaceState(null, "", url); } catch { /* file:// may restrict history. */ }
    }
  }
  $("search-form").addEventListener("submit", event => event.preventDefault());
  $("search").addEventListener("input", () => render());
  $("clear-search").addEventListener("click", () => { $("search").value = ""; render(); $("search").focus(); });
  $("reset").addEventListener("click", () => { $("search").value = ""; selected = "all"; render(); $("search").focus(); });
  document.addEventListener("keydown", event => {
    const target = event.target;
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !target.isContentEditable && !["INPUT","TEXTAREA","SELECT"].includes(target.tagName)) {
      event.preventDefault(); $("search").focus();
    }
    if (event.key === "Escape" && target === $("search")) { $("search").value = ""; render(); }
  });
  window.addEventListener("popstate", () => {
    const p = new URLSearchParams(location.search);
    selected = topics.some(t => t.id === p.get("topic")) ? p.get("topic") : "all";
    $("search").value = p.get("q") || "";
    render(false);
  });
  render(false);
})();
