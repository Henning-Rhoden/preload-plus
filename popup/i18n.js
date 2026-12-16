/* Preload+ – i18n-Helfer (v1.12.0)
 *
 * Standard ist die automatische Erkennung über chrome.i18n.getUILanguage();
 * die Einstellung "language" (auto/de/en) kann sie überschreiben. Die Texte
 * beider Sprachen werden direkt aus _locales geladen, damit ein Wechsel ohne
 * Browser-Neustart funktioniert. Dynamische Texte holen sich popup.js und
 * options.js über I18N.t(); I18N.ready signalisiert den geladenen Zustand.
 */
(() => {
  'use strict';

  const DEFAULT_LANGUAGE = 'auto';
  // Schutzmarke für ein literales "$$", damit Ersatzwerte mit "$$" nicht
  // nachträglich verändert werden.
  const DOLLAR_MARK = '\u0000';
  const cache = new Map();
  let messages = {};
  let locale = 'en';
  let request = 0;

  function nativeLocale() {
    let ui = '';
    try {
      ui = (chrome.i18n.getUILanguage && chrome.i18n.getUILanguage()) || '';
    } catch {
      ui = '';
    }
    return ui.toLowerCase().startsWith('de') ? 'de' : 'en';
  }

  function resolveLocale(preference) {
    if (preference === 'de' || preference === 'en') return preference;
    return nativeLocale();
  }

  /**
   * Setzt $name$-Platzhalter anhand der Platzhalterdefinitionen der Locale ein.
   * Entspricht chrome.i18n.getMessage(key, substitutions):
   * placeholders.name.content = "$1" verweist auf substitutions[0].
   */
  function formatEntry(entry, substitutions) {
    let message = entry.message.replace(/\$\$/g, DOLLAR_MARK);
    if (substitutions !== undefined && entry.placeholders) {
      const values = Array.isArray(substitutions) ? substitutions : [substitutions];
      for (const [name, definition] of Object.entries(entry.placeholders)) {
        const match = /^\$(\d+)$/.exec(String(definition && definition.content));
        const value = match ? values[Number(match[1]) - 1] : undefined;
        // Chrome behandelt Platzhalternamen unabhängig von der Großschreibung.
        const token = new RegExp(
          `\\$${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\$`,
          'gi'
        );
        // Funktion als Ersatz: Ein Wert mit "$&" darf nicht als
        // Ersetzungsmuster interpretiert werden.
        message = message.replace(token, () => (value === undefined ? '' : String(value)));
      }
    }
    // "$$" ist laut Chrome die Schreibweise für ein einzelnes Dollarzeichen.
    return message.replace(new RegExp(DOLLAR_MARK, 'g'), '$');
  }

  function t(key, substitutions) {
    const entry = messages[key];
    if (entry && typeof entry.message === 'string') return formatEntry(entry, substitutions);
    try {
      return chrome.i18n.getMessage(key, substitutions) || '';
    } catch {
      return '';
    }
  }

  // Nur diese Auszeichnungen dürfen aus Sprachdateien als HTML erscheinen.
  // Alles andere wird als Text eingefügt – ein inneres <script> bleibt Text.
  const ALLOWED_TAGS = new Set(['strong', 'em', 'code', 'br']);

  /** Zerlegt einen Text mit einfachen Auszeichnungen in sichere Bausteine. */
  function parseSafeMarkup(message) {
    const tokens = [];
    const pattern = /<\/?\s*([a-zA-Z0-9]+)\s*\/?>/g;
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(message))) {
      const tag = match[1].toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) continue;
      const closing = match[0].startsWith('</');
      const selfClosing = match[0].endsWith('/>') || tag === 'br';
      if (closing && tag === 'br') continue;
      if (match.index > lastIndex) {
        tokens.push({ type: 'text', value: message.slice(lastIndex, match.index) });
      }
      tokens.push({
        type: closing ? 'close' : selfClosing ? 'void' : 'open',
        tag
      });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < message.length) {
      tokens.push({ type: 'text', value: message.slice(lastIndex) });
    }
    return tokens;
  }

  /** Baut die erlaubten Knoten mit DOM-Methoden statt mit innerHTML. */
  function renderSafeMarkup(message) {
    const root = document.createDocumentFragment();
    const stack = [root];
    for (const token of parseSafeMarkup(message)) {
      const parent = stack[stack.length - 1];
      if (token.type === 'text') {
        parent.appendChild(document.createTextNode(token.value));
      } else if (token.type === 'open') {
        const element = document.createElement(token.tag);
        parent.appendChild(element);
        stack.push(element);
      } else if (token.type === 'void') {
        parent.appendChild(document.createElement(token.tag));
      } else {
        // Passendes offenes Element suchen; nicht passende Schluss-Tags ignorieren.
        for (let i = stack.length - 1; i > 0; i -= 1) {
          if (stack[i].tagName === token.tag.toUpperCase()) {
            stack.length = i;
            break;
          }
        }
      }
    }
    return root;
  }

  function apply() {
    document.documentElement.lang = locale;

    for (const element of document.querySelectorAll('[data-i18n]')) {
      const message = t(element.dataset.i18n);
      if (message) element.textContent = message;
    }

    for (const element of document.querySelectorAll('[data-i18n-html]')) {
      const message = t(element.dataset.i18nHtml);
      if (!message) continue;
      // Ohne DOM-Unterstützung (z. B. Testkontext) bleibt der Text schlicht.
      if (typeof document.createDocumentFragment === 'function') {
        element.replaceChildren(renderSafeMarkup(message));
      } else {
        element.textContent = message;
      }
    }

    for (const element of document.querySelectorAll('[data-i18n-aria-label]')) {
      const message = t(element.dataset.i18nAriaLabel);
      if (message) element.setAttribute('aria-label', message);
    }

    for (const element of document.querySelectorAll('[data-i18n-title]')) {
      const message = t(element.dataset.i18nTitle);
      if (message) element.title = message;
    }
  }

  async function loadLocale(target) {
    if (cache.has(target)) return cache.get(target);
    try {
      const response = await fetch(chrome.runtime.getURL(`_locales/${target}/messages.json`));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      cache.set(target, json);
      return json;
    } catch {
      // Fallback: die vom Browser automatisch gewählte Sprache.
      return {};
    }
  }

  async function setLanguage(preference) {
    const token = ++request;
    locale = resolveLocale(preference);
    document.documentElement.lang = locale;
    const loaded = await loadLocale(locale);
    // Eine spätere Auswahl (z. B. via storage.onChanged) gewinnt. Auch der
    // Sprachvorrat wird erst hier gesetzt: Ein langsamer älterer Fetch darf
    // die bereits angezeigten Labels der neueren Sprache nicht überschreiben.
    if (token !== request) return locale;
    // Bei einem fehlgeschlagenen Fetch die zuletzt geladenen Texte behalten,
    // statt die Oberfläche auf den chrome.i18n-Fallback zurückzuwerfen.
    if (Object.keys(loaded).length > 0 || Object.keys(messages).length === 0) {
      messages = loaded;
    }
    apply();
    return locale;
  }

  const api = {
    t,
    apply,
    setLanguage,
    get locale() {
      return locale;
    },
    ready: null
  };
  globalThis.I18N = api;

  // Sofort mit der Browsersprache anzeigen; der gespeicherte Override folgt,
  // sobald Storage und Locale-Datei geladen sind.
  locale = nativeLocale();
  apply();

  api.ready = (async () => {
    let preference = DEFAULT_LANGUAGE;
    try {
      const stored = await new Promise((resolve) => {
        chrome.storage.sync.get({ language: DEFAULT_LANGUAGE }, resolve);
      });
      preference = stored.language;
    } catch {
      preference = DEFAULT_LANGUAGE;
    }
    await setLanguage(preference);
    return api;
  })();

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes.language) {
        setLanguage(changes.language.newValue || DEFAULT_LANGUAGE);
      }
    });
  } catch {
    // Kein Storage-Zugriff (z. B. in einem Testkontext): Override entfällt.
  }
})();
