/** Glue Russian prepositions to the word that follows in rendered prose only. */
const NBSP = '\u00A0';
const PREPOSITIONS = [
  'без', 'безо', 'близ', 'в', 'вблизи', 'ввиду', 'вдоль', 'взамен', 'включая',
  'вместо', 'вне', 'внутри', 'во', 'возле', 'вокруг', 'вопреки', 'впереди', 'вроде',
  'вслед', 'вследствие', 'выше', 'для', 'до', 'за', 'из', 'из-за', 'из-под', 'изо', 'изнутри',
  'исключая', 'к', 'ко', 'кроме', 'меж', 'между', 'мимо', 'на', 'над', 'навстречу',
  'накануне', 'наперекор', 'наподобие', 'напротив', 'насчёт', 'насчет',
  'ниже', 'о', 'об', 'обо', 'около', 'окромя', 'от', 'ото', 'перед', 'передо',
  'по', 'поверх', 'под', 'подле', 'подо', 'позади', 'помимо', 'после', 'посреди',
  'посредством', 'при', 'про', 'против', 'путём', 'путем', 'ради', 'с',
  'сверх', 'сквозь', 'со', 'согласно', 'среди', 'супротив', 'у', 'через', 'чрез',
  'благодаря', 'касательно', 'относительно', 'применительно',
  'спустя', 'учитывая', 'невзирая', 'несмотря', 'начиная',
];
const AFTER_PREPOSITION = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}\\p{Pd}_./@#])(?:${PREPOSITIONS.join('|')})([ \\t\\u00a0]+)(?=[«„“‘"'(\\[]*[\\p{L}\\p{N}#])`, 'giu',
);
const VERBATIM = [
  'script', 'style', 'noscript', 'template', 'svg', 'math', 'canvas', 'pre', 'code', 'kbd', 'samp',
  'textarea', 'input', 'option', '[contenteditable]:not([contenteditable=false])', '[data-verbatim]',
  '.user-chip-name', '.user-menu-name',
].join(',');
const INLINE = 'a,abbr,b,bdi,bdo,cite,dfn,em,i,mark,q,s,small,span,strong,sub,sup,u';
const BOUNDARY = 48;

function section(value: string) {
  return value.length > BOUNDARY ? value.slice(0, BOUNDARY) : value;
}

/** Do not cross block boundaries, line breaks, artwork or preserved literals. */
function adjacent(text: Text, backward: boolean) {
  const sibling = (node: Node) => backward ? node.previousSibling : node.nextSibling;
  const child = (node: Node) => backward ? node.lastChild : node.firstChild;
  for (let cursor: Node | null = text; cursor;) {
    let edge = sibling(cursor);
    while (edge?.nodeType === Node.COMMENT_NODE) edge = sibling(edge);
    if (!edge) {
      cursor = cursor.parentElement?.matches(INLINE) ? cursor.parentElement : null;
      continue;
    }
    while (edge instanceof Element && edge.matches(INLINE) && !edge.matches(VERBATIM)) {
      edge = child(edge);
      while (edge?.nodeType === Node.COMMENT_NODE) edge = sibling(edge);
    }
    return edge instanceof Text ? edge : null;
  }
  return null;
}

function formatNode(text: Text, before: string, after: string) {
  const { data } = text;
  if (!/[ \t]/.test(data)) return;
  // A new text node can start a distinct UI label (e.g. the title
  // beside a lesson number). Read backwards only to resolve its leading space.
  const prefix = /^[ \t\u00a0]/.test(data) ? before.slice(-BOUNDARY) : '';
  const offset = prefix.length;
  const context = prefix + data + section(after);
  let result = data;
  // Reverse order so edits with multiple collapsible spaces keep offsets valid.
  for (const match of [...context.matchAll(AFTER_PREPOSITION)].reverse()) {
    const start = match.index + match[0].length - match[1].length - offset;
    const end = start + match[1].length;
    if (start >= data.length || end <= 0) continue;
    result = result.slice(0, Math.max(0, start)) + (start >= 0 ? NBSP : '') + result.slice(end);
  }
  if (result !== data) text.data = result;
}

/** Cover routes, dialogs/portals and live copy without modifying source data,
 * attributes, values, callbacks or the structure React owns. */
export function installTypography(root: HTMLElement) {
  function populate(node: Node, dirty: Set<Text>) {
    if (node instanceof Text) { dirty.add(node); return; }
    if (!(node instanceof Element) || node.closest(VERBATIM)) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(child) {
        if (child instanceof Text) return NodeFilter.FILTER_ACCEPT;
        return child instanceof Element && child.matches(VERBATIM) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    let text: Node | null;
    while ((text = walker.nextNode())) dirty.add(text as Text);
  }
  function process(dirty: Set<Text>) {
    const items = new Map<Text, { before: Text | null; after: Text | null }>();
    const gather = (text: Text) => {
      if (!text.isConnected || text.parentElement?.closest(VERBATIM) || items.has(text)) return null;
      const item = { before: adjacent(text, true), after: adjacent(text, false) };
      items.set(text, item);
      return item;
    };
    for (const text of dirty) {
      const item = gather(text);
      if (item?.before) gather(item.before);
      if (item?.after) gather(item.after);
    }
    // Read before writing so spaces split across inline children are handled
    // using the same view of the sentence regardless of traversal order.
    const snapshot = [...items].map(([text, { before, after }]) =>
      [text, before?.data ?? '', after?.data ?? ''] as const);
    for (const [text, before, after] of snapshot) formatNode(text, before, after);
  }
  const initial = new Set<Text>();
  populate(root, initial);
  process(initial);
  const observer = new MutationObserver(records => {
    const dirty = new Set<Text>();
    for (const record of records) {
      if (record.type === 'characterData') populate(record.target, dirty);
      else {
        for (const added of record.addedNodes) populate(added, dirty);
        if (record.removedNodes.length) {
          if (record.previousSibling instanceof Text) dirty.add(record.previousSibling);
          if (record.nextSibling instanceof Text) dirty.add(record.nextSibling);
        }
      }
    }
    process(dirty);
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true });
  return () => observer.disconnect();
}
