// gpt2md.js — bookmarklet source (readable form)
//
// To use: minify this file and wrap the result as:
//   javascript:(()=>{ <minified code> })();
//
// No external scripts are loaded; Turndown and turndown-plugin-gfm are inlined
// to work around ChatGPT's Content-Security-Policy.
//
// Supports:
//   Current layout (2025+): turns identified by `main h4.sr-only`
//   Legacy layout:          turns identified by `.text-message`

(function () {

// ---------------------------------------------------------------------------
// Turndown (MIT) — https://github.com/mixmark-io/turndown
// ---------------------------------------------------------------------------
var TurndownService = (function () {
  'use strict';
  function extend(destination) {
    for (var i = 1; i < arguments.length; i++) {
      var source = arguments[i];
      for (var key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) destination[key] = source[key];
      }
    }
    return destination;
  }
  function repeat(character, count) {
    return Array(count + 1).join(character);
  }
  function trimLeadingNewlines(string) {
    return string.replace(/^\n*/, '');
  }
  function trimTrailingNewlines(string) {
    var indexEnd = string.length;
    while (indexEnd > 0 && string[indexEnd - 1] === '\n') indexEnd--;
    return string.substring(0, indexEnd);
  }
  function trimNewlines(string) {
    return trimTrailingNewlines(trimLeadingNewlines(string));
  }
  var blockElements = ['ADDRESS','ARTICLE','ASIDE','AUDIO','BLOCKQUOTE','BODY','CANVAS','CENTER','DD','DIR','DIV','DL','DT','FIELDSET','FIGCAPTION','FIGURE','FOOTER','FORM','FRAMESET','H1','H2','H3','H4','H5','H6','HEADER','HGROUP','HR','HTML','ISINDEX','LI','MAIN','MENU','NAV','NOFRAMES','NOSCRIPT','OL','OUTPUT','P','PRE','SECTION','TABLE','TBODY','TD','TFOOT','TH','THEAD','TR','UL'];
  function isBlock(node) { return is(node, blockElements); }
  var voidElements = ['AREA','BASE','BR','COL','COMMAND','EMBED','HR','IMG','INPUT','KEYGEN','LINK','META','PARAM','SOURCE','TRACK','WBR'];
  function isVoid(node) { return is(node, voidElements); }
  function hasVoid(node) { return has(node, voidElements); }
  var meaningfulWhenBlankElements = ['A','TABLE','THEAD','TBODY','TFOOT','TH','TD','IFRAME','SCRIPT','AUDIO','VIDEO'];
  function isMeaningfulWhenBlank(node) { return is(node, meaningfulWhenBlankElements); }
  function hasMeaningfulWhenBlank(node) { return has(node, meaningfulWhenBlankElements); }
  function is(node, tagNames) { return tagNames.indexOf(node.nodeName) >= 0; }
  function has(node, tagNames) {
    return node.getElementsByTagName && tagNames.some(function (t) { return node.getElementsByTagName(t).length; });
  }
  var markdownEscapes = [[/\\/g,'\\\\'], [/\*/g,'\\*'], [/^-/g,'\\-'], [/^\+ /g,'\\+ '], [/^(=+)/g,'\\$1'], [/^(#{1,6}) /g,'\\$1 '], [/`/g,'\\`'], [/^~~~/g,'\\~~~'], [/\[/g,'\\['], [/\]/g,'\\]'], [/^>/g,'\\>'], [/_/g,'\\_'], [/^(\d+)\. /g,'$1\\. ']];
  function escapeMarkdown(string) {
    return markdownEscapes.reduce(function (acc, e) { return acc.replace(e[0], e[1]); }, string);
  }
  var rules = {};
  rules.paragraph = { filter: 'p', replacement: function (c) { return '\n\n' + c + '\n\n'; } };
  rules.lineBreak = { filter: 'br', replacement: function (c, n, o) { return o.br + '\n'; } };
  rules.heading = {
    filter: ['h1','h2','h3','h4','h5','h6'],
    replacement: function (c, n, o) {
      var l = Number(n.nodeName.charAt(1));
      if (o.headingStyle === 'setext' && l < 3) {
        var u = repeat(l === 1 ? '=' : '-', c.length);
        return '\n\n' + c + '\n' + u + '\n\n';
      }
      return '\n\n' + repeat('#', l) + ' ' + c + '\n\n';
    }
  };
  rules.blockquote = { filter: 'blockquote', replacement: function (c) { c = trimNewlines(c).replace(/^/gm, '> '); return '\n\n' + c + '\n\n'; } };
  rules.list = { filter: ['ul','ol'], replacement: function (c, n) { var p = n.parentNode; if (p.nodeName === 'LI' && p.lastElementChild === n) return '\n' + c; return '\n\n' + c + '\n\n'; } };
  rules.listItem = {
    filter: 'li',
    replacement: function (c, n, o) {
      var prefix = o.bulletListMarker + '   ';
      var p = n.parentNode;
      if (p.nodeName === 'OL') { var s = p.getAttribute('start'), idx = Array.prototype.indexOf.call(p.children, n); prefix = (s ? Number(s) + idx : idx + 1) + '.  '; }
      var ip = /\n$/.test(c);
      c = trimNewlines(c) + (ip ? '\n' : '');
      c = c.replace(/\n/gm, '\n' + ' '.repeat(prefix.length));
      return prefix + c + (n.nextSibling ? '\n' : '');
    }
  };
  rules.indentedCodeBlock = {
    filter: function (n, o) { return o.codeBlockStyle === 'indented' && n.nodeName === 'PRE' && n.firstChild && n.firstChild.nodeName === 'CODE'; },
    replacement: function (c, n) { return '\n\n    ' + n.firstChild.textContent.replace(/\n/g, '\n    ') + '\n\n'; }
  };
  rules.fencedCodeBlock = {
    filter: function (n, o) { return o.codeBlockStyle === 'fenced' && n.nodeName === 'PRE' && n.firstChild && n.firstChild.nodeName === 'CODE'; },
    replacement: function (c, n, o) {
      var cls = n.firstChild.getAttribute('class') || '';
      var lang = (cls.match(/language-(\S+)/) || [null,''])[1];
      var code = n.firstChild.textContent;
      var fc = o.fence.charAt(0), fs = 3;
      var re = new RegExp('^' + fc + '{3,}', 'gm'), m;
      while ((m = re.exec(code))) { if (m[0].length >= fs) fs = m[0].length + 1; }
      var fence = repeat(fc, fs);
      return '\n\n' + fence + lang + '\n' + code.replace(/\n$/, '') + '\n' + fence + '\n\n';
    }
  };
  rules.horizontalRule = { filter: 'hr', replacement: function (c, n, o) { return '\n\n' + o.hr + '\n\n'; } };
  rules.inlineLink = {
    filter: function (n, o) { return o.linkStyle === 'inlined' && n.nodeName === 'A' && n.getAttribute('href'); },
    replacement: function (c, n) { var h = escapeLinkDest(n.getAttribute('href')), t = escapeLinkTitle(cleanAttr(n.getAttribute('title'))); return '[' + c + '](' + h + (t ? ' "' + t + '"' : '') + ')'; }
  };
  rules.referenceLink = {
    filter: function (n, o) { return o.linkStyle === 'referenced' && n.nodeName === 'A' && n.getAttribute('href'); },
    replacement: function (c, n, o) {
      var h = escapeLinkDest(n.getAttribute('href')), t = cleanAttr(n.getAttribute('title'));
      if (t) t = ' "' + escapeLinkTitle(t) + '"';
      var rep, ref;
      switch (o.linkReferenceStyle) {
        case 'collapsed': rep = '[' + c + '][]'; ref = '[' + c + ']: ' + h + t; break;
        case 'shortcut':  rep = '[' + c + ']';   ref = '[' + c + ']: ' + h + t; break;
        default: var id = this.references.length + 1; rep = '[' + c + '][' + id + ']'; ref = '[' + id + ']: ' + h + t;
      }
      this.references.push(ref); return rep;
    },
    references: [],
    append: function (o) { var r = ''; if (this.references.length) { r = '\n\n' + this.references.join('\n') + '\n\n'; this.references = []; } return r; }
  };
  rules.emphasis = { filter: ['em','i'], replacement: function (c, n, o) { if (!c.trim()) return ''; return o.emDelimiter + c + o.emDelimiter; } };
  rules.strong   = { filter: ['strong','b'], replacement: function (c, n, o) { if (!c.trim()) return ''; return o.strongDelimiter + c + o.strongDelimiter; } };
  rules.code = {
    filter: function (n) { var hs = n.previousSibling || n.nextSibling; return n.nodeName === 'CODE' && !(n.parentNode.nodeName === 'PRE' && !hs); },
    replacement: function (c) {
      if (!c) return '';
      c = c.replace(/\r?\n|\r/g, ' ');
      var es = /^`|^ .*?[^ ].* $|`$/.test(c) ? ' ' : '';
      var d = '`', m = c.match(/`+/gm) || [];
      while (m.indexOf(d) !== -1) d += '`';
      return d + es + c + es + d;
    }
  };
  rules.image = {
    filter: 'img',
    replacement: function (c, n) { var a = escapeMarkdown(cleanAttr(n.getAttribute('alt'))), s = escapeLinkDest(n.getAttribute('src') || ''), t = cleanAttr(n.getAttribute('title')), tp = t ? ' "' + escapeLinkTitle(t) + '"' : ''; return s ? '![' + a + '](' + s + tp + ')' : ''; }
  };
  function cleanAttr(a) { return a ? a.replace(/(\n+\s*)+/g, '\n') : ''; }
  function escapeLinkDest(d) { var e = d.replace(/([<>()])/g, '\\$1'); return e.indexOf(' ') >= 0 ? '<' + e + '>' : e; }
  function escapeLinkTitle(t) { return t.replace(/"/g, '\\"'); }

  function Rules(options) {
    this.options = options; this._keep = []; this._remove = [];
    this.blankRule = { replacement: options.blankReplacement };
    this.keepReplacement = options.keepReplacement;
    this.defaultRule = { replacement: options.defaultReplacement };
    this.array = [];
    for (var key in options.rules) this.array.push(options.rules[key]);
  }
  Rules.prototype = {
    add: function (k, r) { this.array.unshift(r); },
    keep: function (f) { this._keep.unshift({ filter: f, replacement: this.keepReplacement }); },
    remove: function (f) { this._remove.unshift({ filter: f, replacement: function () { return ''; } }); },
    forNode: function (n) {
      if (n.isBlank) return this.blankRule;
      var r;
      if ((r = findRule(this.array, n, this.options))) return r;
      if ((r = findRule(this._keep,  n, this.options))) return r;
      if ((r = findRule(this._remove,n, this.options))) return r;
      return this.defaultRule;
    },
    forEach: function (fn) { for (var i = 0; i < this.array.length; i++) fn(this.array[i], i); }
  };
  function findRule(rules, node, opts) { for (var i = 0; i < rules.length; i++) { if (filterValue(rules[i], node, opts)) return rules[i]; } }
  function filterValue(rule, node, opts) {
    var f = rule.filter;
    if (typeof f === 'string') return f === node.nodeName.toLowerCase();
    if (Array.isArray(f)) return f.indexOf(node.nodeName.toLowerCase()) > -1;
    if (typeof f === 'function') return f.call(rule, node, opts);
    throw new TypeError('`filter` needs to be a string, array, or function');
  }
  function collapseWhitespace(opts) {
    var el = opts.element, isB = opts.isBlock, isV = opts.isVoid, isPre = opts.isPre || function (n) { return n.nodeName === 'PRE'; };
    if (!el.firstChild || isPre(el)) return;
    var prevText = null, keepLead = false, prev = null, node = nextNode(prev, el, isPre);
    while (node !== el) {
      if (node.nodeType === 3 || node.nodeType === 4) {
        var text = node.data.replace(/[ \r\n\t]+/g, ' ');
        if ((!prevText || / $/.test(prevText.data)) && !keepLead && text[0] === ' ') text = text.substr(1);
        if (!text) { node = removeNode(node); continue; }
        node.data = text; prevText = node;
      } else if (node.nodeType === 1) {
        if (isB(node) || node.nodeName === 'BR') { if (prevText) prevText.data = prevText.data.replace(/ $/, ''); prevText = null; keepLead = false; }
        else if (isV(node) || isPre(node)) { prevText = null; keepLead = true; }
        else if (prevText) keepLead = false;
      } else { node = removeNode(node); continue; }
      var nx = nextNode(prev, node, isPre); prev = node; node = nx;
    }
    if (prevText) { prevText.data = prevText.data.replace(/ $/, ''); if (!prevText.data) removeNode(prevText); }
  }
  function removeNode(n) { var nx = n.nextSibling || n.parentNode; n.parentNode.removeChild(n); return nx; }
  function nextNode(prev, cur, isPre) {
    if (prev && prev.parentNode === cur || isPre(cur)) return cur.nextSibling || cur.parentNode;
    return cur.firstChild || cur.nextSibling || cur.parentNode;
  }
  var root = typeof window !== 'undefined' ? window : {};
  function canParseHTMLNatively() {
    var P = root.DOMParser, ok = false;
    try { if (new P().parseFromString('', 'text/html')) ok = true; } catch (e) {}
    return ok;
  }
  function createHTMLParser() {
    var P = function () {};
    P.prototype.parseFromString = function (s) { var d = document.implementation.createHTMLDocument(''); d.open(); d.write(s); d.close(); return d; };
    return P;
  }
  var HTMLParser = canParseHTMLNatively() ? root.DOMParser : createHTMLParser();
  function RootNode(input, opts) {
    var r;
    if (typeof input === 'string') {
      var doc = new HTMLParser().parseFromString('<x-turndown id="turndown-root">' + input + '</x-turndown>', 'text/html');
      r = doc.getElementById('turndown-root');
    } else { r = input.cloneNode(true); }
    collapseWhitespace({ element: r, isBlock: isBlock, isVoid: isVoid, isPre: opts.preformattedCode ? isPreOrCode : null });
    return r;
  }
  function isPreOrCode(n) { return n.nodeName === 'PRE' || n.nodeName === 'CODE'; }
  function NodeWrap(node, opts) {
    node.isBlock = isBlock(node);
    node.isCode  = node.nodeName === 'CODE' || node.parentNode.isCode;
    node.isBlank = isBlank(node);
    node.flankingWhitespace = flankingWS(node, opts);
    return node;
  }
  function isBlank(n) { return !isVoid(n) && !isMeaningfulWhenBlank(n) && /^\s*$/i.test(n.textContent) && !hasVoid(n) && !hasMeaningfulWhenBlank(n); }
  function flankingWS(node, opts) {
    if (node.isBlock || (opts.preformattedCode && node.isCode)) return { leading: '', trailing: '' };
    var e = edgeWS(node.textContent);
    if (e.leadingAscii  && isFlankedByWS('left',  node, opts)) e.leading  = e.leadingNonAscii;
    if (e.trailingAscii && isFlankedByWS('right', node, opts)) e.trailing = e.trailingNonAscii;
    return { leading: e.leading, trailing: e.trailing };
  }
  function edgeWS(s) {
    var m = s.match(/^(([ \t\r\n]*)(\s*))(?:(?=\S)[\s\S]*\S)?((\s*?)([ \t\r\n]*))$/);
    return { leading: m[1], leadingAscii: m[2], leadingNonAscii: m[3], trailing: m[4], trailingNonAscii: m[5], trailingAscii: m[6] };
  }
  function isFlankedByWS(side, node, opts) {
    var sib = side === 'left' ? node.previousSibling : node.nextSibling, re = side === 'left' ? / $/ : /^ /, flanked;
    if (sib) {
      if (sib.nodeType === 3) flanked = re.test(sib.nodeValue);
      else if (opts.preformattedCode && sib.nodeName === 'CODE') flanked = false;
      else if (sib.nodeType === 1 && !isBlock(sib)) flanked = re.test(sib.textContent);
    }
    return flanked;
  }
  var reduce = Array.prototype.reduce;
  function TurndownService(options) {
    if (!(this instanceof TurndownService)) return new TurndownService(options);
    var defaults = {
      rules: rules, headingStyle: 'setext', hr: '* * *', bulletListMarker: '*',
      codeBlockStyle: 'indented', fence: '```', emDelimiter: '_', strongDelimiter: '**',
      linkStyle: 'inlined', linkReferenceStyle: 'full', br: '  ', preformattedCode: false,
      blankReplacement: function (c, n) { return n.isBlock ? '\n\n' : ''; },
      keepReplacement:  function (c, n) { return n.isBlock ? '\n\n' + n.outerHTML + '\n\n' : n.outerHTML; },
      defaultReplacement: function (c, n) { return n.isBlock ? '\n\n' + c + '\n\n' : c; }
    };
    this.options = extend({}, defaults, options);
    this.rules = new Rules(this.options);
  }
  TurndownService.prototype = {
    turndown: function (input) {
      if (!canConvert(input)) throw new TypeError(input + ' is not a string, or an element/document/fragment node.');
      if (input === '') return '';
      return postProcess.call(this, process.call(this, new RootNode(input, this.options)));
    },
    use: function (plugin) {
      if (Array.isArray(plugin)) { for (var i = 0; i < plugin.length; i++) this.use(plugin[i]); }
      else if (typeof plugin === 'function') plugin(this);
      else throw new TypeError('plugin must be a Function or an Array of Functions');
      return this;
    },
    addRule: function (k, r) { this.rules.add(k, r); return this; },
    keep:    function (f)    { this.rules.keep(f);    return this; },
    remove:  function (f)    { this.rules.remove(f);  return this; },
    escape:  function (s)    { return escapeMarkdown(s); }
  };
  function process(parentNode) {
    var self = this;
    return reduce.call(parentNode.childNodes, function (out, node) {
      node = new NodeWrap(node, self.options);
      var rep = '';
      if (node.nodeType === 3) rep = node.isCode ? node.nodeValue : self.escape(node.nodeValue);
      else if (node.nodeType === 1) rep = repForNode.call(self, node);
      join(out, rep);
      return out;
    }, []);
  }
  function postProcess(output) {
    var self = this;
    this.rules.forEach(function (rule) { if (typeof rule.append === 'function') join(output, rule.append(self.options)); });
    return output.join('').replace(/^[\t\r\n]+/, '').replace(/[\t\r\n\s]+$/, '');
  }
  function repForNode(node) {
    var rule = this.rules.forNode(node), content = process.call(this, node).join(''), ws = node.flankingWhitespace;
    if (ws.leading || ws.trailing) content = content.trim();
    return ws.leading + rule.replacement(content, node, this.options) + ws.trailing;
  }
  function join(output, rep) {
    var tail = output.pop() || '', s1 = trimTrailingNewlines(tail), s2 = trimLeadingNewlines(rep);
    var nls = Math.max(tail.length - s1.length, rep.length - s2.length);
    var sep = '\n\n'.substring(0, nls);
    if (s1) output.push(s1); if (sep) output.push(sep); if (s2) output.push(s2);
  }
  function canConvert(input) {
    return input != null && (typeof input === 'string' || (input.nodeType && (input.nodeType === 1 || input.nodeType === 9 || input.nodeType === 11)));
  }
  return TurndownService;
})();

// ---------------------------------------------------------------------------
// turndown-plugin-gfm (MIT) — https://github.com/mixmark-io/turndown-plugin-gfm
// ---------------------------------------------------------------------------
var turndownPluginGfm = (function (exports) {
  'use strict';
  var highlightRegExp = /highlight-(?:text|source)-([a-z0-9]+)/;
  function highlightedCodeBlock(ts) {
    ts.addRule('highlightedCodeBlock', {
      filter: function (n) { var fc = n.firstChild; return n.nodeName === 'DIV' && highlightRegExp.test(n.className) && fc && fc.nodeName === 'PRE'; },
      replacement: function (c, n, o) { var lang = (n.className.match(highlightRegExp) || [null,''])[1]; return '\n\n' + o.fence + lang + '\n' + n.firstChild.textContent + '\n' + o.fence + '\n\n'; }
    });
  }
  function strikethrough(ts) { ts.addRule('strikethrough', { filter: ['del','s','strike'], replacement: function (c) { return '~' + c + '~'; } }); }
  var indexOf = Array.prototype.indexOf, every = Array.prototype.every, trules = {};
  trules.tableCell = { filter: ['th','td'], replacement: function (c, n) { return cell(c, n); } };
  trules.tableRow  = {
    filter: 'tr',
    replacement: function (c, n) {
      var bc = '', am = { left: ':--', right: '--:', center: ':-:' };
      if (isHeadingRow(n)) { for (var i = 0; i < n.childNodes.length; i++) { var b = '---', a = (n.childNodes[i].getAttribute('align') || '').toLowerCase(); if (a) b = am[a] || b; bc += cell(b, n.childNodes[i]); } }
      return '\n' + c + (bc ? '\n' + bc : '');
    }
  };
  trules.table = {
    filter: function (n) { return n.nodeName === 'TABLE' && isHeadingRow(n.rows[0]); },
    replacement: function (c) { c = c.replace('\n\n', '\n'); return '\n\n' + c + '\n\n'; }
  };
  trules.tableSection = { filter: ['thead','tbody','tfoot'], replacement: function (c) { return c; } };
  function isHeadingRow(tr) {
    var p = tr.parentNode;
    return p.nodeName === 'THEAD' || (p.firstChild === tr && (p.nodeName === 'TABLE' || isFirstTbody(p)) && every.call(tr.childNodes, function (n) { return n.nodeName === 'TH'; }));
  }
  function isFirstTbody(el) { var ps = el.previousSibling; return el.nodeName === 'TBODY' && (!ps || (ps.nodeName === 'THEAD' && /^\s*$/i.test(ps.textContent))); }
  function cell(c, n) { var i = indexOf.call(n.parentNode.childNodes, n); return (i === 0 ? '| ' : ' ') + c + ' |'; }
  function tables(ts) {
    ts.keep(function (n) { return n.nodeName === 'TABLE' && !isHeadingRow(n.rows[0]); });
    for (var key in trules) ts.addRule(key, trules[key]);
  }
  function taskListItems(ts) { ts.addRule('taskListItems', { filter: function (n) { return n.type === 'checkbox' && n.parentNode.nodeName === 'LI'; }, replacement: function (c, n) { return (n.checked ? '[x]' : '[ ]') + ' '; } }); }
  function gfm(ts) { ts.use([highlightedCodeBlock, strikethrough, tables, taskListItems]); }
  exports.gfm = gfm; exports.highlightedCodeBlock = highlightedCodeBlock; exports.strikethrough = strikethrough; exports.tables = tables; exports.taskListItems = taskListItems;
  return exports;
}({}));

// ---------------------------------------------------------------------------
// Export logic
// ---------------------------------------------------------------------------
var ts = new TurndownService({
  hr: '___________',
  preformattedCode: true,
  headingStyle: 'setext',
  codeBlockStyle: 'fenced',
});
ts.use(turndownPluginGfm.tables);

// Work on a clone so we never mutate the live page.
var body = document.body.cloneNode(true);

// Flatten CodeMirror 6 editors → plain <pre><code>.
// ChatGPT now renders code inside .cm-editor/.cm-content/.cm-line.
body.querySelectorAll('.cm-editor').forEach(function (editor) {
  var content = editor.querySelector('.cm-content');
  if (!content) return;
  var lang = (content.getAttribute('data-language') || '').trim().toLowerCase();
  var lines = Array.from(content.querySelectorAll('.cm-line')).map(function (l) { return l.textContent || ''; });
  var pre = document.createElement('pre');
  var code = document.createElement('code');
  if (lang && lang !== 'plaintext') code.className = 'language-' + lang;
  code.textContent = lines.join('\n');
  pre.appendChild(code);
  editor.replaceWith(pre);
});

// Remove code-block toolbar headers.
body.querySelectorAll('pre .text-xs').forEach(function (n) { n.remove(); });

var text = '# ' + document.title + '\n\n';

// ------------------------------------------------------------------
// Current layout (2025+): turns marked by <h4 class="sr-only"> in <main>.
// "You said:" → PROMPT   |   "ChatGPT said:" → RESPONSE
// ------------------------------------------------------------------
var srHeadings = Array.from(body.querySelectorAll('main h4.sr-only')).filter(function (h) {
  return !h.closest('form') && !h.closest('[data-thread-composer-backdrop]');
});

if (srHeadings.length > 0) {
  var promptNum = 0, responseNum = 0;
  srHeadings.forEach(function (h4) {
    var isUser = h4.textContent.trim().toLowerCase().startsWith('you');
    var messageBody = h4.nextElementSibling;
    if (!messageBody) return;
    if (isUser) {
      promptNum++;
      text += '## PROMPT ' + promptNum + '\n\n' + messageBody.innerText.trim() + '\n\n';
    } else {
      responseNum++;
      text += '## RESPONSE ' + responseNum + '\n\n' + ts.turndown(messageBody.innerHTML) + '\n\n';
    }
  });

// ------------------------------------------------------------------
// Legacy layout: turns identified by .text-message; assistant has .prose.
// ------------------------------------------------------------------
} else {
  body.querySelectorAll('div .text-xs.gap-1').forEach(function (n) { n.remove(); });
  var footer = body.querySelector('#thread-bottom-container');
  if (footer) footer.remove();

  body.querySelectorAll('.text-message pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (code) pre.innerHTML = code.outerHTML;
  });

  body.querySelectorAll('.text-message').forEach(function (n, i) {
    var num = Math.trunc(i / 2) + 1;
    var prose = n.querySelector('.prose');
    if (prose) {
      text += '## RESPONSE ' + num + '\n\n' + ts.turndown(prose.innerHTML) + '\n\n';
    } else {
      var div = n.querySelector('div');
      text += '## PROMPT ' + num + '\n\n' + (div ? div.innerText : n.innerText) + '\n\n';
    }
  });
}

// Download
var a = document.createElement('a');
a.download = document.title + '.md';
a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
a.style.display = 'none';
document.body.appendChild(a);
a.click();
setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 1000);

})();
