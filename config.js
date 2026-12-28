/**
 * Portfolio Configuration
 * Edit values below to personalize your Marvel-style opening, galaxy, and project banners.
 */
window.PORTFOLIO_CONFIG = {
  brand: "PRAKHAR",
  headline: "Hi, I am Prakhar",
  roleLine: "Creative Engineer & Full-Stack Builder",
  status: "Available for opportunities · 2026",
  tagline:
    "I design and engineer high-craft digital products—combining resilient architecture with sharp, cinematic motion.",
  email: "hello@yourname.dev",
  primaryCta: { label: "Explore selected work", href: "#work" },
  secondaryCta: { label: "Replay intro", action: "replay" },

  // Borderless floating navigation bar
  nav: [
    { label: "Index", href: "#work" },
    { label: "Reel", href: "#reel" },
    { label: "Craft", href: "#about" },
    { label: "Contact", href: "#contact", accent: true },
  ],

  // Scroll-reactive capability stats (animated count-up on view)
  stats: [
    { value: 18, suffix: "+", label: "Shipped Builds" },
    { value: 99, suffix: "%", label: "Perf Target" },
    { value: 60, suffix: "fps", label: "Motion Budget" },
  ],

  // Three capability columns
  capabilities: [
    {
      index: "01",
      title: "Systems & Backend",
      copy: "APIs, event pipelines, and reliable cloud-native tooling built to stay fast under real load.",
      tags: ["Node.js", "Python", "PostgreSQL", "Docker"],
    },
    {
      index: "02",
      title: "Interactive Frontend",
      copy: "Editorial layouts, custom canvas/WebGL choreography, and tactile micro-interactions that feel effortless.",
      tags: ["TypeScript", "React", "Canvas 2D", "CSS Motion"],
    },
    {
      index: "03",
      title: "Product Polish",
      copy: "Sharp typography, disciplined contrast, and accessibility—sweating the details from the very first frame.",
      tags: ["Design Systems", "A11y", "Perf Tuning", "Prototyping"],
    },
  ],

  // Shared panels for BOTH the Marvel flipbook intro, stacked project banners, and Cinema Reel.
  // Banner themes match the crisp horizontal glass-gradient card aesthetic!
  panels: [
    {
      id: "redshot",
      code: "01",
      year: "2026",
      category: "Security",
      title: "Project One",
      subtitle: "A failing test your AI can’t talk its way out of",
      summary:
        "Policy-as-code verification engine checking artifacts, secrets, and runtime permissions continuously on every push.",
      tags: ["Rust", "OIDC", "CI/CD"],
      art: "lock",
      tone: "crimson",
      accent: "#ff6b4f",
      bannerBg: "linear-gradient(90deg, rgba(46,24,22,0.92) 0%, rgba(102,42,36,0.72) 55%, rgba(28,14,16,0.92) 100%)",
      bannerBorder: "rgba(255, 148, 130, 0.34)",
      titleColor: "#ff7a5c",
      subColor: "rgba(245, 224, 220, 0.88)",
    },
    {
      id: "clobber",
      code: "02",
      year: "2026",
      category: "AI Tooling",
      title: "Memory Sync",
      subtitle: "A memory that notices who overwrote whom",
      summary:
        "Conflict-aware state layer built for multi-agent workflows so concurrent edits merge cleanly with full audit trails.",
      tags: ["CRDTs", "Python", "Vector DB"],
      art: "chain",
      tone: "cool",
      accent: "#6ea8ff",
      bannerBg: "linear-gradient(90deg, rgba(24,34,56,0.94) 0%, rgba(56,74,112,0.74) 55%, rgba(16,22,38,0.94) 100%)",
      bannerBorder: "rgba(164, 198, 255, 0.34)",
      titleColor: "#7bb3ff",
      subColor: "rgba(220, 232, 255, 0.88)",
    },
    {
      id: "hunkledger",
      code: "03",
      year: "2025",
      category: "DevTools",
      title: "Stack Ledger",
      subtitle: "Finds the edits your AI never mentioned",
      summary:
        "Lightweight CLI and web diff viewer mapping config drift, schema changes, and bundle deltas per release.",
      tags: ["CLI", "React", "SQLite"],
      art: "layers",
      tone: "lime",
      accent: "#a8e06c",
      bannerBg: "linear-gradient(90deg, rgba(162,218,120,0.96) 0%, rgba(124,186,86,0.92) 55%, rgba(44,68,30,0.94) 100%)",
      bannerBorder: "rgba(218, 255, 180, 0.45)",
      titleColor: "#0c1409",
      subColor: "rgba(14, 24, 10, 0.86)",
    },
    {
      id: "ayuvox",
      code: "04",
      year: "2025",
      category: "Systems",
      title: "Signal Pulse",
      subtitle: "The visit lasts fifteen minutes. This is for the days after",
      summary:
        "Streaming diagnostics and recovery companion tracking trends, alerts, and actionable health insights automatically.",
      tags: ["Kafka", "TimescaleDB", "Canvas"],
      art: "bars",
      tone: "teal",
      accent: "#4de2c2",
      bannerBg: "linear-gradient(90deg, rgba(18,48,46,0.94) 0%, rgba(36,86,82,0.78) 55%, rgba(10,28,28,0.95) 100%)",
      bannerBorder: "rgba(110, 236, 208, 0.34)",
      titleColor: "#4de2c2",
      subColor: "rgba(214, 246, 240, 0.86)",
    },
    {
      id: "akte",
      code: "05",
      year: "2025",
      category: "Platform",
      title: "Apex Core",
      subtitle: "One paper, rewritten for whoever is reading it",
      summary:
        "Adaptive knowledge engine using a structured pipeline to transform dense material into tailored explanations.",
      tags: ["Node.js", "PostgreSQL", "LLMs"],
      art: "cube",
      tone: "warm",
      accent: "#ffc94d",
      bannerBg: "linear-gradient(90deg, rgba(48,38,18,0.94) 0%, rgba(92,70,28,0.78) 55%, rgba(28,20,8,0.94) 100%)",
      bannerBorder: "rgba(255, 206, 108, 0.36)",
      titleColor: "#ffc94d",
      subColor: "rgba(248, 236, 204, 0.86)",
    },
  ],
};
