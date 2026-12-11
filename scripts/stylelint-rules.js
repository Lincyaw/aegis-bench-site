// The site's own stylelint rules, for conventions the built-in rules cannot state; stylelint.config.js loads them.
import stylelint from 'stylelint';

const { createPlugin, utils: { report, ruleMessages } } = stylelint;

const ruleName = 'aegis/text-contrast';

/** WCAG AA for running text, which every text colour meets on every surface it is set on. */
const MIN_CONTRAST = 4.5;

/** The surfaces text sits on: the page, a raised panel or code block, and a hovered row or a track. */
const SURFACES = ['--bg-page', '--bg-panel', '--bg-muted'];

/** Every colour set as text, and the tinted grounds it is also set on, besides the surfaces. */
const TEXT_GROUNDS = {
  '--text-main': [], '--text-muted': [], '--text-faint': [],
  '--accent-warning': ['--bg-warning-soft'], '--accent-success': ['--bg-success-soft'], '--accent-info': ['--bg-info-soft'], '--ink-warn': ['--bg-warn-soft'],
  '--brand-dev-ink': [], '--brand-ops-ink': [],
  '--syntax-keyword': [], '--syntax-string': [], '--syntax-number': [], '--syntax-property': [], '--syntax-function': [],
};

/** Text set on a ground of its own, checked against that ground only. */
const INVERTED = { '--text-on-inverted': ['--bg-inverted'] };

const messages = ruleMessages(ruleName, {
  /** @param {string} text @param {string} ground @param {string} theme @param {number} ratio */
  low: (text, ground, theme, ratio) => `${text} on ${ground} is ${ratio.toFixed(2)}:1 in the ${theme} theme; text needs ${String(MIN_CONTRAST)}:1 on every surface it is set on, measured rather than judged by eye, so pick a darker or lighter step of its ramp.`,
  /** @param {string} name @param {string} value */
  unreadable: (name, value) => `${name} resolves to "${value}", which this rule cannot read as an opaque #rrggbb or rgb() colour; a text colour and the ground under it are opaque.`,
});

/** The relative luminance of an sRGB colour given as 0–255 channels. */
function luminance(rgb) {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The channels of an opaque #rrggbb or rgb(r g b) colour, or null for anything else. */
function channels(value) {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (hex) {
    return hex.slice(1).map(h => parseInt(h, 16));
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)\)$/.exec(value);
  return rgb ? rgb.slice(1).map(Number) : null;
}

/** The theme a rule's selector sets its tokens for: light, dark, or every theme. */
function themeOf(selector) {
  if (selector.includes('data-theme="dark"')) {
    return 'dark';
  }
  return selector.includes('data-theme="light"') ? 'light' : 'all';
}

const rule = enabled => (root, result) => {
  if (!enabled) {
    return;
  }
  const declared = { all: new Map(), light: new Map(), dark: new Map() };
  root.walkDecls(/^--/, decl => { declared[themeOf(decl.parent.selector)].set(decl.prop, decl); });
  const pairs = [
    ...Object.entries(TEXT_GROUNDS).flatMap(([text, grounds]) => [...SURFACES, ...grounds].map(ground => [text, ground])),
    ...Object.entries(INVERTED).flatMap(([text, grounds]) => grounds.map(ground => [text, ground])),
  ];
  for (const theme of ['light', 'dark']) {
    const declOf = name => declared[theme].get(name) ?? declared.all.get(name);
    const resolve = name => {
      const value = declOf(name)?.value ?? '';
      const reference = /^var\((--[\w-]+)\)$/.exec(value);
      return reference ? resolve(reference[1]) : value;
    };
    const colourOf = name => {
      const rgb = channels(resolve(name));
      if (!rgb) {
        report({ ruleName, result, node: declOf(name) ?? root, message: messages.unreadable(name, resolve(name)) });
      }
      return rgb;
    };
    for (const [text, ground] of pairs) {
      const fore = colourOf(text);
      const back = colourOf(ground);
      if (fore && back) {
        const [lighter, darker] = [luminance(fore), luminance(back)].sort((a, b) => b - a);
        const ratio = (lighter + 0.05) / (darker + 0.05);
        if (ratio < MIN_CONTRAST) {
          report({ ruleName, result, node: declOf(text), message: messages.low(text, ground, theme, ratio) });
        }
      }
    }
  }
};
rule.ruleName = ruleName;
rule.messages = messages;

export default [createPlugin(ruleName, rule)];
