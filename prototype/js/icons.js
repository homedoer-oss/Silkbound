// Silkbound icon system: crisp inline SVG icons instead of system emoji.
// Translations and UI code keep using emoji as semantic markers (e.g. "🏆 Leaderboard");
// this module renders every such marker as a themed SVG icon everywhere in the DOM.
(function (global) {
  'use strict';

  // 24x24 icons. Stroke icons use currentColor; "fill" marks solid icons.
  const ICONS = {
    trophy: { d: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5.5h2.5v1.5a3 3 0 0 1-3 3M7 5.5H4.5v1.5a3 3 0 0 0 3 3' },
    gear: {
      d: 'M10.37 4.58L10.75 2.08L13.25 2.08L13.63 4.58L16.1 5.6L18.13 4.1L19.9 5.87L18.4 7.9L19.42 10.37L21.92 10.75L21.92 13.25L19.42 13.63L18.4 16.1L19.9 18.13L18.13 19.9L16.1 18.4L13.63 19.42L13.25 21.92L10.75 21.92L10.37 19.42L7.9 18.4L5.87 19.9L4.1 18.13L5.6 16.1L4.58 13.63L2.08 13.25L2.08 10.75L4.58 10.37L5.6 7.9L4.1 5.87L5.87 4.1L7.9 5.6Z',
      extra: '<circle cx="12" cy="12" r="3.2"/>'
    },
    web: {
      d: 'M12 12L12 2M12 12L20.66 7M12 12L20.66 17M12 12L12 22M12 12L3.34 17M12 12L3.34 7M12 8L15.46 10L15.46 14L12 16L8.54 14L8.54 10ZM12 4.5L18.5 8.25L18.5 15.75L12 19.5L5.5 15.75L5.5 8.25Z'
    },
    spider: {
      d: 'M9.5 9.5L6 6.5L3 7.5M9 11.5L5 11L2.5 13M9.3 13.6L6 16L5 19.5M10.5 15.2L9 19L9.5 22M14.5 9.5L18 6.5L21 7.5M15 11.5L19 11L21.5 13M14.7 13.6L18 16L19 19.5M13.5 15.2L15 19L14.5 22',
      extra: '<ellipse cx="12" cy="12.6" rx="3" ry="3.8" fill="currentColor"/><circle cx="12" cy="7.6" r="2" fill="currentColor"/>'
    },
    home: { d: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-5.5h4V20' },
    bolt: { d: 'M13.5 2L4.5 13.5h6.5L10 22l9.5-12H13z', fill: true },
    palette: {
      d: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.7-.8 1.7-1.6 0-.9-.7-1.4-.7-2.3 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3z',
      extra: '<circle cx="7.5" cy="11" r="1.3" fill="currentColor" stroke="none"/><circle cx="10" cy="7" r="1.3" fill="currentColor" stroke="none"/><circle cx="14.5" cy="6.8" r="1.3" fill="currentColor" stroke="none"/><circle cx="17.3" cy="10.3" r="1.3" fill="currentColor" stroke="none"/>'
    },
    globe: { d: 'M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z', extra: '<circle cx="12" cy="12" r="9"/>' },
    star: { d: 'M12 2.6L14.53 9.12L21.51 9.51L16.09 13.93L17.88 20.69L12 16.9L6.12 20.69L7.91 13.93L2.49 9.51L9.47 9.12Z', fill: true },
    play: { d: 'M7.5 4.8v14.4L19.5 12z', fill: true },
    pause: { d: 'M6.5 5h3.5v14H6.5zM14 5h3.5v14H14z', fill: true },
    crown: { d: 'M3 8.5l4.5 4L12 5l4.5 7.5 4.5-4-2 10.5H5zM5.5 21h13' },
    scissors: { d: 'M8.3 8.3L20 20M8.3 15.7L20 4', extra: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>' },
    map: { d: 'M9 4L3 6.2v13.8L9 18l6 2 6-2.2V4l-6 2zM9 4v14M15 6v14' },
    sound: { d: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11' },
    music: { d: 'M9 18V5.5L20 3.5v12.5', extra: '<circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
    vibrate: { d: 'M4 9v6M20 9v6M1.5 11v2M22.5 11v2', extra: '<rect x="7.5" y="3.5" width="9" height="17" rx="2"/>' },
    copy: { d: 'M5 15.5V5.5a2 2 0 0 1 2-2h8.5', extra: '<rect x="9" y="8" width="11" height="12.5" rx="2"/>' },
    send: { d: 'M21.5 2.5L10.5 13.5M21.5 2.5L14.5 21.5l-4-8-8-4z' },
    sparkle: { d: 'M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z', fill: true },
    restart: { d: 'M20 12a8 8 0 1 1-2.4-5.7M20 3.8v5h-5' },
    camera: { d: 'M3.5 8h3.2L8.5 5h7l1.8 3h3.2v11.5h-17z', extra: '<circle cx="12" cy="13.3" r="3.6"/>' },
    calendar: { d: 'M3.5 10h17M8 3v4M16 3v4', extra: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/>' },
    lock: { d: 'M8 11V7.5a4 4 0 0 1 8 0V11', extra: '<rect x="5" y="11" width="14" height="10" rx="2"/>' },
    check: { d: 'M5 12.5l4.5 4.5L19 7' },
    arrowRight: { d: 'M5 12h14M13 6l6 6-6 6' },
    external: { d: 'M7 17L17 7M9 7h8v8' },
    target: { extra: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>' },
    wind: { d: 'M3 8.5h10a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h6' },
    link: { d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1' },
    timer: { d: 'M12 13.5V9.5M9.5 2.5h5M12 2.5v3M18.5 7l1.5-1.5', extra: '<circle cx="12" cy="13.5" r="7.5"/>' },
    drop: { d: 'M12 3s6 6.6 6 11.2a6 6 0 0 1-12 0C6 9.6 12 3 12 3z' },
    shield: { d: 'M12 3l7.5 3v6c0 4.4-3.2 8.1-7.5 9-4.3-.9-7.5-4.6-7.5-9V6z' },
    heart: { d: 'M12 20.5S3.5 15.3 3.5 9.2A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.6c0 6.1-8.5 11.3-8.5 11.3z', fill: true },
    heartOutline: { d: 'M12 20.5S3.5 15.3 3.5 9.2A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.6c0 6.1-8.5 11.3-8.5 11.3z' },
    megaphone: { d: 'M4 9.5h3.5L17 4.5v15l-9.5-5H4zM7.5 14.5l1.5 5h3l-1.3-4.8M20 10v4' },
    medal: { d: 'M8.5 2.5l2.6 7.2M15.5 2.5l-2.6 7.2', extra: '<circle cx="12" cy="15.5" r="5.5"/>' },
    spool: { d: 'M8 7v10M16 7v10M8 10l8 2M8 13.5l8 2', extra: '<rect x="5.5" y="3.5" width="13" height="3.5" rx="1"/><rect x="5.5" y="17" width="13" height="3.5" rx="1"/>' },
    userPlus: { d: 'M2.5 20.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6', extra: '<circle cx="9" cy="8" r="4"/>' },
    gift: { d: 'M12 8v13M3.5 8h17v4h-17zM5 12h14v9H5zM12 8S10.6 3.2 8 4.5 9.4 8 12 8zM12 8s1.4-4.8 4-3.5S14.6 8 12 8z' },
    share: { d: 'M8.6 10.6l6.8-3.7M8.6 13.4l6.8 3.7', extra: '<circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="5.5" r="2.8"/><circle cx="18" cy="18.5" r="2.8"/>' },
    gem: { d: 'M6.5 3.5h11l4 5.2L12 20.5 2.5 8.7zM2.5 8.7h19M9.2 3.5L7.8 8.7 12 20.5l4.2-11.8-1.4-5.2' },
    tv: { d: 'M8.5 2.5L12 6l3.5-3.5M10.5 10v5l4-2.5z', extra: '<rect x="3" y="6" width="18" height="13" rx="2"/>' }
  };

  // Emoji / symbol -> icon name. '🪲' (chitin currency) uses the crystal artwork instead.
  const EMOJI_TO_ICON = {
    '🏆': 'trophy', '⚙': 'gear', '🕸': 'web', '🕷': 'spider', '🏠': 'home', '⚡': 'bolt', '🎨': 'palette',
    '🌐': 'globe', '⭐': 'star', '🌟': 'star', '▶': 'play', '⏸': 'pause', '👑': 'crown', '✂': 'scissors',
    '🧩': 'map', '🔊': 'sound', '🎵': 'music', '📳': 'vibrate', '📋': 'copy', '✈': 'send', '✨': 'sparkle',
    '↻': 'restart', '📸': 'camera', '📅': 'calendar', '🔒': 'lock', '✓': 'check', '→': 'arrowRight',
    '↗': 'external', '🎯': 'target', '🌬': 'wind', '🔗': 'link', '⏱': 'timer', '💧': 'drop', '🛡': 'shield',
    '♥': 'heart', '❤': 'heart', '♡': 'heartOutline', '📣': 'megaphone', '🥇': 'medal gold', '🥈': 'medal silver',
    '🥉': 'medal bronze', '🧵': 'spool', '👥': 'userPlus', '🎁': 'gift', '📤': 'share',
    '💎': 'gem', '📺': 'tv'
  };

  const CHITIN_SRC = 'assets/ui/item-chitin-crystal.webp';
  // Regional-indicator flag pairs and variation selectors are removed; mapped symbols become icons.
  const EMOJI_RE = /[\u{1F1E6}-\u{1F1FF}]{2}|[\u{1F300}-\u{1FAFF}☀-➿⭐⏩-⏺←-⇿▶♥♡✓]️?|️/gu;
  const HAS_EMOJI = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}☀-➿⭐⏩-⏺←-⇿▶♥♡✓️]/u;

  function svgMarkup(name, id) {
    const icon = ICONS[name];
    if (!icon) return '';
    const path = icon.d ? `<path d="${icon.d}"${icon.fill ? ' fill="currentColor" stroke="none"' : ''}/>` : '';
    return `<symbol id="${id}" viewBox="0 0 24 24">${path}${icon.extra || ''}</symbol>`;
  }

  function injectSprite() {
    if (document.getElementById('silkbound-icon-sprite')) return;
    const symbols = Object.keys(ICONS).map((n) => svgMarkup(n, 'ic-' + n)).join('');
    const holder = document.createElement('div');
    holder.innerHTML =
      `<svg id="silkbound-icon-sprite" xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" ` +
      `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symbols}</svg>`;
    document.body.insertBefore(holder.firstChild, document.body.firstChild);
  }

  function iconHtml(nameSpec) {
    const [name, ...mods] = String(nameSpec).split(' ');
    const cls = ['ic', 'ic-' + name, ...mods.map((m) => 'ic-' + m)].join(' ');
    return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#ic-${name}"/></svg>`;
  }

  function createIconNode(token) {
    const base = token.replace(/️/g, '');
    if (base === '🪲') {
      const img = document.createElement('img');
      img.className = 'chitin-icon';
      img.src = CHITIN_SRC;
      img.alt = '';
      return img;
    }
    const spec = EMOJI_TO_ICON[base];
    if (!spec) return null; // flags, selectors and unknown emoji are dropped
    const tpl = document.createElement('template');
    tpl.innerHTML = iconHtml(spec);
    return tpl.content.firstChild;
  }

  const SKIP = 'script,style,textarea,input,select,option,title,svg,[data-no-icons]';

  function iconizeTextNode(node) {
    const text = node.nodeValue;
    if (!text || !HAS_EMOJI.test(text)) return;
    const parent = node.parentNode;
    if (!parent || (parent.closest && parent.closest(SKIP))) return;
    const frag = document.createDocumentFragment();
    let last = 0;
    EMOJI_RE.lastIndex = 0;
    let m;
    while ((m = EMOJI_RE.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const iconNode = createIconNode(m[0]);
      if (iconNode) frag.appendChild(iconNode);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    parent.replaceChild(frag, node);
  }

  function iconizeTree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      iconizeTextNode(root);
      return;
    }
    if (root.nodeType !== 1 || (root.closest && root.closest(SKIP))) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(iconizeTextNode);
  }

  // Plain-text version for canvas drawing and native dialogs
  function stripEmoji(text) {
    return String(text == null ? '' : text).replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  }

  function start() {
    injectSprite();
    iconizeTree(document.body);
    const observer = new MutationObserver((mutations) => {
      for (const mu of mutations) {
        if (mu.type === 'characterData') iconizeTextNode(mu.target);
        else mu.addedNodes.forEach(iconizeTree);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  global.SilkIcons = { iconHtml, iconizeTree, stripEmoji, ICONS, EMOJI_TO_ICON };
})(window);
