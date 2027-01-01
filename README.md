# The Game at Carousel — Compendium & Cast Studio

A homebrew tabletop RPG wiki, trope compendium, and interactive Fate Core character builder inspired by Rob M. Lastrel's web novel ***The Game at Carousel***.

Designed to be **zero-dependency**, **friend-accessible via GitHub Pages**, and **easy to update** either in-browser or directly in GitHub.

---

## Features

- **Rules & Lore Wiki (`#/wiki`)** — Editable Markdown-lite reference covering the Carousel setting, the Five Stats & Plot Armor, Fate Core adaptation rules, Tropes & the Red Wallpaper, GM Storyline & Omen guidance, and a House Rules checklist.
- **Archetypes Directory (`#/archetypes`)** — Vintage theater-card gallery seeded with your confirmed tabletop cards (**The Scholar**, **The Hysteric**) plus novel reference templates (**Film Buff**, **Final Girl**, **Athlete**, **Comedian**, **Wallflower**, and draft Specialist archetypes).
- **Trope Compendium — "The Ticket Booth" (`#/tropes`)** — Filterable by all 7 canonical Ticket Types (`Insight`, `Buff`, `Action`, `Rule`, `Debuff`, `Perk`, `Healing`), Archetype, Aspect, Stat Used, and Confirmed/Draft status. Switch between Vintage Card View and Compact Table View, or print individual Art Deco Trope Cards.
- **Interactive Fate Core Character Sheets (`#/characters`)** — Pre-loaded with **Elisabeth Love** and **Caleb Love** from your paper sheets. Includes:
  - Live Fate Points, Refresh, and Narrative Momentum counters
  - Inline-editable High Concept (`= Archetype`), Trouble, and Other Aspects
  - Mettle, Moxie, Hustle, Savvy, Grit + auto-calculated **Plot Armor** + one-click **4dF Fate Rolls**
  - Clickable Physical & Mental Stress tracks (with lockable boxes 3 & 4) and Mild/Moderate/Severe/Mild Consequences
  - **The Red Wallpaper** tray for equipping, inspecting, and triggering Trope tickets (including d6 stat-drop helper for *Will Someone Shut Them Up?*)
  - Landscape print stylesheet for Fate Core sheets + printable Trope Cards
- **Guided Character Creator (`#/builder`)** — 5-step wizard to create or edit characters.
- **Built-in 4dF & d6 Dice Roller + Global Search (`Ctrl+K` or `/`)** — Always available from the top bar.
- **Dual Themes** — Toggle between **Matinee Velvet** (dark) and **Archival Playbill** (light).

---

## Running Locally

### Option 1: Local Auto-Save Server (Recommended for the GM)
Requires Node.js (no `npm install` needed):

```bash
node server.mjs
```

Open `http://127.0.0.1:4173`. Edits made in the wiki or character sheets can be written directly back to `./data/*.json` from the **Save & Share** tab, ready for `git commit && git push`.

### Option 2: Any Static Server
```bash
python3 -m http.server 4173
```

---

## Publishing to GitHub & Sharing With Friends (GitHub Pages)

This repository already includes `.github/workflows/pages.yml` for automated GitHub Pages deployment.

1. Authenticate with GitHub CLI (one-time):
   ```bash
   gh auth login
   ```
2. Create the repository and push:
   ```bash
   gh repo create carousel-ttrpg --public --source=. --remote=origin --push
   ```
   *(Use `--private` if you have GitHub Pro and want a private Pages site, or `--public` for free GitHub Pages.)*
3. Enable GitHub Pages in your repo:
   - Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
   - Within ~30 seconds, your live site will be available at `https://<your-github-username>.github.io/carousel-ttrpg/`.

---

## How Friends & the GM Keep Data Updated

- **Direct GM Live Publishing (Recommended):**
  1. The repository owner creates a **Fine-Grained Personal Access Token** at `https://github.com/settings/personal-access-tokens/new` scoped **only** to this repository with **Contents: Read and write**.
  2. On the live site, the GM clicks **GM Live Setup** in **The Ticket Booth** (`#/tropes`) or opens **Save & Share** (`#/sync`) and pastes the token once (saved only in the GM's browser `localStorage`, never committed to GitHub).
  3. Whenever the GM creates, edits, or deletes a Trope and clicks **Create & Publish Live** / **Save & Publish Live**, it adds the trope to the deck and commits `data/tropes.json` directly to GitHub.
  4. Other players automatically pull the latest live trope deck on page load (or anytime via **↻ Sync Live** in The Ticket Booth), and GitHub Pages also redeploys automatically within ~30 seconds.
- **Friends playing on the live site** can create/edit characters in their browser (saved automatically in `localStorage`) and click **Share Link** to send a URL-encoded copy of their character sheet straight to the GM or other players—no login or backend required.
- **Alternative ways to update canonical wiki content**:
  1. **Locally**: Run `node server.mjs`, edit in the browser, click **Save All to Disk** in **Save & Share**, then run `git add data/ && git commit -m "Update tropes" && git push`.
  2. **Manual JSON Upload**: Edit in the browser, click **Download JSON** for the modified collection(s) in **Save & Share**, and commit the updated file into `data/` on GitHub.

---

## Project Structure

```text
carousel-ttrpg/
├── index.html                   # App shell, search modal, dice drawer, print root
├── server.mjs                   # Optional zero-dependency local auto-save server
├── css/
│   ├── theme.css                # Matinee Velvet (dark) & Archival Playbill (light) tokens
│   ├── layout.css               # Components, Art Deco cinema cards, Fate character sheet
│   └── print.css                # Landscape Fate Core character sheet & Trope Card print layout
├── data/
│   ├── archetypes.json          # Archetype definitions & starting stats
│   ├── tropes.json              # Trope tickets & mechanics
│   ├── rules.json               # Markdown-lite wiki articles
│   └── characters.json          # Player character roster
└── js/
    ├── app.js                   # Router, Ctrl+K search, 4dF dice drawer, modals
    ├── github.js                # Direct GitHub Contents API live sync & publishing client
    ├── store.js                 # Data loader, localStorage overlay, GitHub live sync, JSON import/export
    ├── utils.js                 # Stats metadata, ticket colors, Fate ladder, Markdown renderer
    └── views/                   # Home, Wiki, Archetypes, Tropes, Characters, Builder, Sync
```
