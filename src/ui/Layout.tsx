import type { PropsWithChildren } from "hono/jsx";
import { raw } from "hono/html";

const BASE_STYLES = `
  :root {
    color-scheme: light dark;
    --paper: #f5f1e7;
    --surface: #fffdf7;
    --ink: #172e29;
    --muted: #52655d;
    --line: #c3cbbe;
    --accent: #24463e;
    --on-accent: #fffdf7;
    --gold: #a97c28;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body {
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font: 1rem/1.55 system-ui, -apple-system, sans-serif;
  }
  main {
    width: min(100% - 2.25rem, 64rem);
    margin: auto;
    padding: clamp(1.75rem, 5vw, 4rem) 0 3rem;
  }
  h1, h2, h3, legend, .serif {
    font-family: Georgia, "Times New Roman", serif;
    font-weight: 500;
  }
  h1 {
    font-size: clamp(2.2rem, 5.6vw, 4rem);
    line-height: 1.06;
    margin: .5rem 0 1.1rem;
    letter-spacing: -.035em;
    text-wrap: balance;
  }
  h2 {
    font-size: 1.45rem;
    line-height: 1.25;
    margin: 1.5rem 0 .5rem;
  }
  h3 {
    font-size: 1.1rem;
    margin: 0 0 .35rem;
  }
  a {
    color: inherit;
    text-underline-offset: .24em;
  }
  :focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 3px;
  }
  .site-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: .75rem 1.5rem;
    padding-bottom: 1.25rem;
    margin-bottom: 2rem;
    border-bottom: 1px solid var(--line);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: .6rem;
    text-decoration: none;
    font-family: Georgia, serif;
    font-size: 1.15rem;
    letter-spacing: -.01em;
  }
  .brand img {
    width: 1.75rem;
    height: 1.75rem;
    display: block;
    border-radius: 6px;
  }
  .nav-links {
    display: flex;
    flex-wrap: wrap;
    gap: .4rem 1.1rem;
    font-size: .92rem;
    color: var(--muted);
  }
  .nav-links a { text-decoration: none; }
  .nav-links a:hover { color: var(--ink); text-decoration: underline; }
  .back-link, .hint { color: var(--muted); font-size: .9rem; }
  .eyebrow {
    font-size: .78rem;
    letter-spacing: .12em;
    text-transform: uppercase;
    color: var(--gold);
    font-weight: 600;
    margin: 0;
  }
  .home-hero {
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    align-items: center;
    gap: clamp(1.5rem, 4vw, 3.5rem);
    padding: 1rem 0 2.5rem;
  }
  .lead {
    font-size: 1.08rem;
    color: var(--muted);
    max-width: 34rem;
    margin: 0 0 1.5rem;
  }
  .cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: .7rem;
    align-items: center;
  }
  .btn, button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: .4rem;
    font: inherit;
    font-weight: 600;
    font-size: .95rem;
    padding: .7rem 1.25rem;
    border: 1px solid var(--ink);
    background: var(--surface);
    color: var(--ink);
    text-decoration: none;
    cursor: pointer;
    border-radius: 4px;
    transition: background .15s ease, color .15s ease, border-color .15s ease;
  }
  .btn:hover, button:hover { background: var(--paper); }
  .btn--primary, button.primary {
    background: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
  }
  .btn--primary:hover, button.primary:hover {
    opacity: .92;
  }
  /* Live TRMNL e-ink preview card */
  .eink-bezel {
    background: var(--surface);
    border: 2px solid var(--ink);
    border-radius: 8px;
    padding: 1rem 1.25rem .85rem;
    box-shadow: 0 10px 28px rgba(23, 46, 41, .08);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: .75rem;
    min-height: 19rem;
    color: var(--ink);
  }
  .eink-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: .75rem;
    padding: .5rem .25rem;
    flex: 1;
  }
  .eink-calligraphy {
    display: block;
    width: auto;
    max-width: 100%;
    max-height: 6.5rem;
    height: auto;
    object-fit: contain;
    margin: 0 auto;
  }
  .eink-badge {
    display: inline-block;
    padding: .1rem .45rem;
    border-radius: 3px;
    background: var(--ink);
    color: var(--surface);
    font-size: .68rem;
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
  }
  .eink-frame-row {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: .3rem;
  }
  .script-sample {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 3.1rem;
    padding: .35rem .5rem;
    background: var(--paper);
    border-radius: 4px;
    margin-bottom: .25rem;
  }
  .script-sample img {
    display: block;
    max-width: 100%;
    max-height: 2.6rem;
    width: auto;
    height: auto;
    object-fit: contain;
  }
  .eink-qr-svg {
    width: 3rem;
    height: 3rem;
    display: block;
    background: #fff;
    border-radius: 3px;
  }
  .eink-arabic {
    font-family: "Amiri", "Noto Naskh Arabic", "Traditional Arabic", Georgia, serif;
    font-size: clamp(1.5rem, 3.2vw, 2.25rem);
    line-height: 1.75;
    direction: rtl;
    margin: 0;
  }
  .eink-translit {
    font-size: .88rem;
    color: var(--muted);
    font-style: italic;
    margin: 0;
  }
  .eink-translation {
    font-size: 1rem;
    line-height: 1.45;
    max-width: 34rem;
    margin: 0;
  }
  .eink-frame-svg {
    width: 100%;
    height: auto;
    max-height: 2.5rem;
    display: block;
    color: var(--ink);
  }
  .eink-divider-svg {
    width: 100%;
    height: auto;
    max-height: 1.15rem;
    display: block;
    color: var(--ink);
  }
  .eink-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    font-size: .82rem;
    border-top: 0;
    padding-top: .15rem;
  }
  .eink-ref {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: .1rem;
    text-align: left;
  }
  .eink-ref strong { font-size: .88rem; }
  .eink-ref span { color: var(--muted); direction: rtl; }
  .eink-qr {
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    font-size: .74rem;
    color: var(--muted);
  }
  .eink-qr-box {
    width: 2.5rem;
    height: 2.5rem;
    border: 1.5px solid var(--ink);
    border-radius: 3px;
    background: repeating-conic-gradient(var(--ink) 0% 25%, transparent 0% 50%) 0 0 / 8px 8px;
  }
  .eink-titlebar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .5rem;
    border-top: 1px solid var(--line);
    padding-top: .45rem;
    font-size: .74rem;
    color: var(--muted);
  }
  .eink-titlebar-left {
    display: inline-flex;
    align-items: center;
    gap: .4rem;
    font-weight: 600;
    color: var(--ink);
  }
  .feature-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin: 2rem 0;
  }
  .feature-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 1.1rem 1.2rem;
  }
  .feature-card p {
    margin: 0;
    font-size: .92rem;
    color: var(--muted);
  }
  .frame-showcase {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .9rem;
    margin: 1rem 0 2rem;
  }
  .frame-showcase-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: .5rem;
  }
  .frame-showcase-card svg {
    width: 100%;
    max-height: 2.6rem;
    color: var(--ink);
  }
  .frame-showcase-card span { font-weight: 600; font-size: .95rem; }
  .frame-showcase-card small { color: var(--muted); font-size: .84rem; }
  /* Configurator form */
  .notice {
    background: var(--surface);
    border: 1px solid var(--accent);
    border-left: 4px solid var(--accent);
    padding: .75rem 1rem;
    margin: 0 0 1.25rem;
    font-size: .94rem;
    border-radius: 4px;
  }
  fieldset {
    border: 0;
    border-top: 1px solid var(--line);
    padding: 1rem 0 0;
    margin: 1.75rem 0 0;
    min-width: 0;
  }
  legend {
    font-size: 1.3rem;
    padding: 0 .6rem 0 0;
  }
  .card-grid {
    display: grid;
    gap: .65rem;
    margin-top: .5rem;
  }
  .card-grid--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .card-grid--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .card-grid--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .option-card {
    display: flex;
    flex-direction: column;
    gap: .35rem;
    padding: .8rem .9rem;
    background: transparent;
    border: 1px solid var(--line);
    border-radius: 6px;
    cursor: pointer;
    position: relative;
    transition: border-color .15s ease, background .15s ease;
  }
  .option-card input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
  .option-card:has(> input:checked) {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--ink);
    background: var(--surface);
  }
  .option-card:has(> input:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  .option-card svg {
    width: 100%;
    height: auto;
    max-height: 2.3rem;
    color: var(--ink);
    margin-bottom: .15rem;
  }
  .option-title {
    font-weight: 600;
    font-size: .95rem;
  }
  .option-desc {
    color: var(--muted);
    font-size: .83rem;
    line-height: 1.35;
  }
  .select-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin-top: .6rem;
  }
  .field-label {
    display: flex;
    flex-direction: column;
    gap: .35rem;
    font-size: .92rem;
    font-weight: 600;
  }
  select {
    font: inherit;
    font-weight: 400;
    padding: .65rem .75rem;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: 4px;
  }
  .toggle-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .75rem;
    margin-top: .6rem;
  }
  .toggle-item {
    display: flex;
    align-items: flex-start;
    gap: .65rem;
    padding: .8rem .9rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 6px;
    cursor: pointer;
  }
  .toggle-item input {
    margin-top: .22rem;
    accent-color: var(--accent);
    width: 1.05rem;
    height: 1.05rem;
  }
  .actions-bar {
    display: flex;
    flex-wrap: wrap;
    gap: .75rem;
    align-items: center;
    margin-top: 2rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--line);
  }
  .card {
    max-width: 48rem;
    border-top: 1px solid var(--line);
    margin: 1.5rem 0;
    padding-top: .75rem;
  }
  .api-code {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 4px;
    padding: .75rem 1rem;
    overflow-x: auto;
    font-size: .85rem;
    line-height: 1.5;
  }
  .site-footer {
    border-top: 1px solid var(--line);
    margin-top: 3rem;
    padding-top: 1.15rem;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: .5rem 1rem;
    font-size: .85rem;
    color: var(--muted);
  }
  /* Debug inspector */
  .debug-inspector {
    margin-top: 2rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface);
    padding: .85rem 1rem;
  }
  .debug-inspector summary {
    cursor: pointer;
    font-weight: 600;
    font-size: .92rem;
  }
  .debug-inspector pre {
    background: var(--paper);
    border: 1px solid var(--line);
    padding: .65rem;
    overflow-x: auto;
    font-size: .8rem;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --paper: #111815;
      --surface: #18221e;
      --ink: #ebe7dc;
      --muted: #a6b2aa;
      --line: #2d3e37;
      --accent: #3d6f62;
      --on-accent: #f5f1e7;
      --gold: #d4a13b;
    }
    .eink-bezel {
      box-shadow: 0 12px 30px rgba(0, 0, 0, .35);
    }
    .eink-calligraphy,
    .script-sample img {
      filter: invert(1);
    }
  }
  @media (max-width: 52rem) {
    .home-hero,
    .feature-grid,
    .frame-showcase,
    .card-grid--3,
    .select-row,
    .toggle-list {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 36rem) {
    .card-grid--2,
    .card-grid--4 {
      grid-template-columns: 1fr;
    }
  }
`;

export function Layout({
  title,
  pluginName,
  children,
}: PropsWithChildren<{ title: string; pluginName: string }>) {
  return (
    <>
      {raw("<!doctype html>")}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{title}</title>
          <link rel="icon" type="image/svg+xml" href="/icon.svg" />
          <style>{raw(BASE_STYLES)}</style>
        </head>
        <body>
          <main>
            <header class="site-nav">
              <a class="brand" href="/">
                <img src="/icon.svg" alt="" width="28" height="28" />
                <span>{pluginName}</span>
              </a>
              <nav class="nav-links" aria-label="Primary">
                <a href="/">Overview</a>
                <a href="/docs">Setup Guide</a>
                <a href="/support">Support</a>
              </nav>
            </header>
            {children}
            <footer class="site-footer">
              <span>{pluginName} — TRMNL Third Party Plugin</span>
              <span>
                <a href="https://github.com/hossain-khan/trmnl-noor">GitHub</a>
                {" · "}
                <a href="/docs">Knowledge Base</a>
                {" · "}
                <a href="/support">Support</a>
              </span>
            </footer>
          </main>
        </body>
      </html>
    </>
  );
}
