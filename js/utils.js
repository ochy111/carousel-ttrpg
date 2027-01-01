/**
 * Shared utility helpers for The Game at Carousel Compendium & Character Studio.
 */

export const STATS = [
  {
    key: 'mettle',
    label: 'Mettle',
    short: 'MET',
    description: 'For Feats of Strength and Offensive ability',
  },
  {
    key: 'moxie',
    label: 'Moxie',
    short: 'MOX',
    description: 'To make your performance convincing',
  },
  {
    key: 'hustle',
    label: 'Hustle',
    short: 'HUS',
    description: 'To be Quick, Nimble, Evasive, and to always hit your Mark',
  },
  {
    key: 'savvy',
    label: 'Savvy',
    short: 'SAV',
    description: 'For Perception, Planning, and Deduction',
  },
  {
    key: 'grit',
    label: 'Grit',
    short: 'GRI',
    description: 'For Willpower, Toughness, and Endurance',
  },
];

export const TICKET_TYPES = {
  Insight: { color: 'insight', ticket: 'Blue Ticket', desc: 'Information, omens, clues, and hidden weaknesses' },
  Buff: { color: 'buff', ticket: 'Green Ticket', desc: 'Conditional stat boosts and narrative advantages' },
  Action: { color: 'action', ticket: 'Red Ticket', desc: 'Active dramatic moves triggered during a scene' },
  Rule: { color: 'rule', ticket: 'Purple Ticket', desc: 'Alters system or storyline rules passively' },
  Debuff: { color: 'debuff', ticket: 'Orange Ticket', desc: 'Weakens monsters, hazards, or enemy plot armor' },
  Perk: { color: 'perk', ticket: 'Pink Ticket', desc: 'Quality-of-life or situational narrative perks' },
  Healing: { color: 'healing', ticket: 'White Ticket', desc: 'Recovery from stress, injuries, or conditions' },
};

export const FATE_LADDER = [
  { value: 8, label: 'Legendary' },
  { value: 7, label: 'Epic' },
  { value: 6, label: 'Fantastic' },
  { value: 5, label: 'Superb' },
  { value: 4, label: 'Great' },
  { value: 3, label: 'Good' },
  { value: 2, label: 'Fair' },
  { value: 1, label: 'Average' },
  { value: 0, label: 'Mediocre' },
  { value: -1, label: 'Poor' },
  { value: -2, label: 'Terrible' },
];

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugify(text) {
  return String(text || 'item')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function computePlotArmor(stats = {}) {
  return STATS.reduce((sum, s) => sum + (Number(stats[s.key]) || 0), 0);
}

export function getTicketClass(type) {
  const meta = TICKET_TYPES[type];
  return meta ? `ticket-${meta.color}` : 'ticket-neutral';
}

export function getFateLadderLabel(total) {
  if (total >= 8) return 'Legendary';
  if (total <= -2) return 'Terrible';
  const found = FATE_LADDER.find((row) => row.value === total);
  return found ? found.label : '';
}

export function rollFateDice(modifier = 0, label = 'Fate Roll', bonus = 0) {
  const faces = [-1, 0, 1];
  const dice = Array.from({ length: 4 }, () => faces[Math.floor(Math.random() * 3)]);
  const diceSum = dice.reduce((a, b) => a + b, 0);
  const total = diceSum + Number(modifier || 0) + Number(bonus || 0);
  return {
    id: uid('roll'),
    kind: 'fate',
    label,
    dice,
    diceSum,
    modifier: Number(modifier || 0),
    bonus: Number(bonus || 0),
    total,
    ladder: getFateLadderLabel(total),
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

export function rollD6(label = 'd6 Roll') {
  const value = Math.floor(Math.random() * 6) + 1;
  const statMap = ['Mettle', 'Moxie', 'Hustle', 'Savvy', 'Grit', 'Player Choice'];
  return {
    id: uid('roll'),
    kind: 'd6',
    label,
    value,
    statAffected: statMap[value - 1],
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

export function formatSigned(n) {
  const num = Number(n) || 0;
  return num >= 0 ? `+${num}` : `${num}`;
}

/**
 * Clean, safe Markdown-lite renderer for wiki articles and trope descriptions.
 * Supports headings (##, ###), bold, italic, inline code, blockquotes,
 * horizontal rules, tables, and bullet/numbered lists.
 */
export function renderMarkdown(md) {
  if (!md) return '';
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inUl = false;
  let inOl = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };
  const closeTable = () => {
    if (inTable) { out.push('</tbody></table></div>'); inTable = false; tableHeaderDone = false; }
  };

  const inline = (text) => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      closeLists();
      closeTable();
      continue;
    }

    // Markdown table row
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      closeLists();
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      // Separator row (|---|---|)
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) {
        continue;
      }
      if (!inTable) {
        inTable = true;
        tableHeaderDone = true;
        out.push('<div class="md-table-wrap"><table class="md-table"><thead><tr>');
        cells.forEach((c) => out.push(`<th>${inline(c)}</th>`));
        out.push('</tr></thead><tbody>');
      } else {
        out.push('<tr>');
        cells.forEach((c) => out.push(`<td>${inline(c)}</td>`));
        out.push('</tr>');
      }
      continue;
    } else if (inTable) {
      closeTable();
    }

    if (/^---+$/.test(trimmed)) {
      closeLists();
      out.push('<hr class="md-hr" />');
      continue;
    }

    if (trimmed.startsWith('### ')) {
      closeLists();
      out.push(`<h3>${inline(trimmed.slice(4))}</h3>`);
      continue;
    }
    if (trimmed.startsWith('## ')) {
      closeLists();
      out.push(`<h2>${inline(trimmed.slice(3))}</h2>`);
      continue;
    }
    if (trimmed.startsWith('# ')) {
      closeLists();
      out.push(`<h1>${inline(trimmed.slice(2))}</h1>`);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      closeLists();
      out.push(`<blockquote>${inline(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${inline(trimmed.replace(/^[-*]\s+/, ''))}</li>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li>${inline(trimmed.replace(/^\d+\.\s+/, ''))}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${inline(trimmed)}</p>`);
  }

  closeLists();
  closeTable();
  return out.join('\n');
}

/**
 * Renders the vintage silent-film / cinema ticket header ornament seen on the prototype cards.
 */
export function renderTicketOrnament() {
  return `<span class="ticket-ornament" aria-hidden="true">❖</span>`;
}

export function renderCardDivider() {
  return `<div class="cinema-divider" aria-hidden="true"><span></span><span></span><span class="sq"></span><span></span><span></span></div>`;
}

export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
