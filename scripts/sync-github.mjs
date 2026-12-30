/**
 * Syncs public GitHub profile data for @prakharsahup into ./github-data.js
 * Zero external dependencies — runs on Node 20+ built-in fetch.
 *
 * Uses GITHUB_TOKEN (automatically provided in GitHub Actions) for GraphQL
 * contribution calendars and 5,000 req/hr rate limits. Falls back cleanly to
 * the public contributions HTML fragment when run locally without a token.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USERNAME = process.env.GITHUB_USERNAME || "prakharsahup";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const UPSTREAM_REPOS = [
  "llm-d/llm-d-router",
  "llm-d-incubation/llm-d-validate",
  "bold-lab-ai/JaxMARL",
  "froth-labs/Avents",
];
const EXCLUDED_LANG_REPOS = new Set([`${USERNAME}.github.io`]);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, "..", "github-data.js");

function authHeaders(accept = "application/vnd.github+json") {
  const h = {
    "User-Agent": "prakharsahup-portfolio-sync",
    Accept: accept,
  };
  if (TOKEN) h.Authorization = `Bearer ${TOKEN}`;
  return h;
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { ...authHeaders(), ...(opts.headers || {}) },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function fetchContributions() {
  // 1) Preferred: official GraphQL API when a token is available
  if (TOKEN) {
    const query = `
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              totalContributions
              weeks {
                contributionDays {
                  date
                  contributionCount
                  contributionLevel
                }
              }
            }
          }
        }
      }
    `;
    const levelMap = {
      NONE: 0,
      FIRST_QUARTILE: 1,
      SECOND_QUARTILE: 2,
      THIRD_QUARTILE: 3,
      FOURTH_QUARTILE: 4,
    };
    try {
      const json = await fetchJson("https://api.github.com/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { login: USERNAME } }),
      });
      const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
      if (cal?.weeks?.length) {
        const days = cal.weeks.flatMap((w) => w.contributionDays || []);
        const levels = days.map((d) => levelMap[d.contributionLevel] ?? 0).join("");
        const counts = days.map((d) => d.contributionCount ?? 0);
        const activeDays = counts.filter((c) => c > 0).length;
        return {
          total: cal.totalContributions ?? counts.reduce((a, b) => a + b, 0),
          activeDays,
          startDate: days[0]?.date || "",
          endDate: days[days.length - 1]?.date || "",
          levels,
          counts,
        };
      }
    } catch (err) {
      console.warn("GraphQL contributions failed, falling back to HTML:", err.message);
    }
  }

  // 2) Fallback: public contributions calendar HTML
  const res = await fetch(`https://github.com/users/${USERNAME}/contributions`, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for contributions HTML`);
  const html = await res.text();

  const matches = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g)]
    .map((m) => ({ date: m[1], level: Number(m[2]) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : 0;
  const activeDays = matches.filter((d) => d.level > 0).length;

  return {
    total,
    activeDays,
    startDate: matches[0]?.date || "",
    endDate: matches[matches.length - 1]?.date || "",
    levels: matches.map((d) => d.level).join(""),
  };
}

function summarizeLanguages(rawTotals) {
  const entries = Object.entries(rawTotals).sort((a, b) => b[1] - a[1]);
  const totalBytes = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
  const short = (name) => {
    if (name === "TypeScript") return "TS";
    if (name === "JavaScript") return "JS";
    if (name === "Python") return "PY";
    if (name === "Jupyter Notebook") return "NB";
    if (name === "PLpgSQL") return "SQL";
    return name.slice(0, 4).toUpperCase();
  };

  const top = entries.slice(0, 2).map(([name, bytes]) => ({
    name,
    label: short(name),
    pct: Math.round((bytes / totalBytes) * 100),
  }));
  const restBytes = entries.slice(2).reduce((sum, [, n]) => sum + n, 0);
  if (restBytes > 0) {
    const usedPct = top.reduce((s, x) => s + x.pct, 0);
    const restLabel = entries
      .slice(2, 4)
      .map(([n]) => short(n))
      .join("/");
    top.push({
      name: entries.slice(2, 4).map(([n]) => n).join(" & "),
      label: restLabel || "OTHER",
      pct: Math.max(1, 100 - usedPct),
    });
  }
  return top;
}

function mapPrItem(it, stateLabel) {
  const repo = it.repository_url.split("repos/")[1];
  const [owner, name] = repo.split("/");
  return {
    repo,
    owner,
    name,
    number: it.number,
    title: it.title,
    url: it.html_url,
    state: stateLabel,
    date: (it.closed_at || it.updated_at || it.created_at || "").slice(0, 10),
  };
}

function isExternalRepo(fullName) {
  return !fullName.toLowerCase().startsWith(`${USERNAME.toLowerCase()}/`);
}

function isShowcaseExternal(pr) {
  // Exclude noisy automated/personal experiment spam from the curated merged ledger
  const lower = pr.repo.toLowerCase();
  return isExternalRepo(pr.repo) && !lower.includes("pyschic-vla") && !lower.includes("law-mate");
}

async function main() {
  console.log(`Syncing GitHub data for @${USERNAME} (${TOKEN ? "authenticated" : "unauthenticated"})...`);

  const [user, repos, mergedSearch, openSearch, contributions] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`),
    fetchJson(`https://api.github.com/search/issues?q=author:${USERNAME}+is:pr+is:merged&sort=updated&order=desc&per_page=30`),
    fetchJson(`https://api.github.com/search/issues?q=author:${USERNAME}+is:pr+is:open&sort=updated&order=desc&per_page=20`),
    fetchContributions(),
  ]);

  // Language bytes across own non-fork repos
  const ownRepos = repos.filter((r) => !r.fork && !EXCLUDED_LANG_REPOS.has(r.name));
  const langTotals = {};
  for (const r of ownRepos) {
    try {
      const langs = await fetchJson(r.languages_url);
      for (const [k, v] of Object.entries(langs)) {
        langTotals[k] = (langTotals[k] || 0) + v;
      }
    } catch (err) {
      console.warn(`Skipped languages for ${r.name}:`, err.message);
    }
  }

  // Live upstream star counts
  const upstreamStars = {};
  await Promise.all(
    UPSTREAM_REPOS.map(async (slug) => {
      try {
        const info = await fetchJson(`https://api.github.com/repos/${slug}`);
        upstreamStars[slug] = info.stargazers_count;
      } catch (err) {
        console.warn(`Skipped stars for ${slug}:`, err.message);
      }
    })
  );

  const openPrs = (openSearch.items || []).map((it) => mapPrItem(it, "OPEN"));
  const mergedPrsAll = (mergedSearch.items || []).map((it) => mapPrItem(it, "MERGED"));

  // Top band: up to 5 open + most recent merged external PRs (prioritizing llm-d)
  const llmdMerged = mergedPrsAll.filter((p) => p.owner.startsWith("llm-d")).slice(0, 2);
  const recentPrs = [...openPrs, ...llmdMerged].slice(0, 5);

  // Bottom ledger: up to 5 curated merged upstream PRs
  const mergedUpstream = mergedPrsAll.filter(isShowcaseExternal).slice(0, 5);

  const syncedDate = contributions.endDate || new Date().toISOString().slice(0, 10);
  const monthLabel = new Date(`${syncedDate}T00:00:00Z`)
    .toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
    .toUpperCase();

  const payload = {
    username: USERNAME,
    syncedLabel: monthLabel,
    stats: {
      publicRepos: user.public_repos,
      followers: user.followers,
      mergedPrs: mergedSearch.total_count ?? mergedPrsAll.length,
      openPrs: openSearch.total_count ?? openPrs.length,
      contributionsYear: contributions.total,
    },
    contributions,
    languages: summarizeLanguages(langTotals),
    upstreamStars,
    recentPrs,
    mergedUpstream,
  };

  const out = `/* Auto-generated by scripts/sync-github.mjs — do not edit manually. */\nwindow.GITHUB_DATA = ${JSON.stringify(payload, null, 2)};\n`;

  let prev = "";
  try {
    prev = await fs.readFile(OUT_FILE, "utf8");
  } catch {}

  if (prev === out) {
    console.log("github-data.js is already up to date (no diff).");
  } else {
    await fs.writeFile(OUT_FILE, out, "utf8");
    console.log(`Updated github-data.js (${out.length} bytes).`);
  }
}

main().catch((err) => {
  console.error("GitHub sync failed:", err);
  process.exit(1);
});
