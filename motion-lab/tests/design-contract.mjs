// Runs in Chromium via page.evaluate. Read rendered values, not just CSS declarations.
// Exclude the lesson specimens, scenery, color samples and score-specific artwork.
export function inspectDesign() {
  const rows = {}, failures = new Set();
  const root = document.documentElement;
  const theme = document.querySelector('#root [data-astryx-theme="neutral"]');
  const css = getComputedStyle(theme || root);
  const tokens = {};
  if (!theme) failures.add('Missing Astryx Neutral provider');
  else {
    // Resolve rem, clamp(), and responsive aliases at this viewport.
    const aliases = {
      paper:'color-background-body', surface:'color-background-surface',
      well:'color-background-muted', ink:'color-text-primary', muted:'color-text-secondary',
      line:'color-border', edge:'color-border-emphasized', accent:'color-background-gray', focus:'focus-outline-color',
      card:'radius-container', control:'radius-element', tag:'radius-inner',
    };
    for (const [alias,source] of Object.entries(aliases)) {
      const expected = css.getPropertyValue('--'+source).trim();
      const actual = css.getPropertyValue('--ui-'+alias).trim();
      if (!expected || expected!==actual) failures.add('--ui-'+alias+' does not match Astryx --'+source);
    }
    const probes = document.createElement('span');
    probes.style.cssText = 'position:fixed;inset:0 auto auto 0;visibility:hidden;pointer-events:none;contain:strict;';
    const widths = ['card','control','tag','panel-pad','gutter','control-min','full'];
    const colors = ['paper','surface','well','ink','muted','line','edge','accent','focus'];
    for(const key of [...widths,...colors]) {
      const probe = document.createElement('span');
      const prop = key==='full' ? '--radius-full' : '--ui-'+key;
      probe.style.cssText='display:block;transition:none!important;animation:none!important;'+
        (widths.includes(key)?'width':'color')+':var('+prop+');';
      probes.append(probe);
    }
    theme.append(probes);
    for(const [index,key] of [...widths,...colors].entries()) {
      const styles = getComputedStyle(probes.children[index]);
      tokens[key] = widths.includes(key) ? styles.width : styles.color;
      if(widths.includes(key) && !(parseFloat(tokens[key])>0)) failures.add('Invalid length: '+key);
    }
    probes.remove();
    if (getComputedStyle(document.body).backgroundColor !== tokens.paper) failures.add('Body background does not match Astryx paper');
    if (!css.getPropertyValue('--font-family-heading').includes('Figtree')) failures.add('Neutral type scale not loaded');
    if (!document.querySelector('.astryx-button')) {
      failures.add('No Astryx Button mounted');
    }
  }

  if (root.scrollWidth>innerWidth+1) failures.add('Horizontal overflow: '+root.scrollWidth+'px');
  if (document.querySelector('.game-host') && root.scrollHeight>innerHeight+1) failures.add('Game page scrolls vertically');
  const role = {
    card: '.pait-dialog,.spec-chip,.task-interface-note,.demo-card,.compare-card,.explain-block-wrap,.task-sheet,.agent-card,.complete-card,.lesson-nav-card,.modal-panel,.user-menu,.town-overlay,.town-house-card,.x-csense-card,.cg-dock,.ai-sheet,.footer-link,.footer-link-body,.gate-panel,.astryx-card.hero,.astryx-card.topic,.play-surface',
    control: '.topbar-logo,.town-overlay select,.outline-item,.outline-acc-head,.lesson-row,.btn,.pait-button,.pait-field-control,.field-input,.user-chip,.winter-button,.drawer-fab,.stage-chip,.play-btn,.x-button,.town-pin,.x-csense-cta,.cg-primary,.cg-practice,.cg-hex input',
    tag: '.badge:not(.pait-badge),.task-step-num,.explain-num,.town-pin-dot',
    full: '.pait-badge',
    padded: '.demo-card,.explain-block-wrap,.task-sheet,.complete-card,.compare-card,.lesson-nav-card,.gate-panel,.astryx-card.hero',
    gutter: '.shell-rail,.topbar-inner,.studio-main',
    sample: 'button,select,[role=menu],input,.user-menu-item,.demo-controls,.topbar-side,.gate-form,.footer,.task-actions,.lesson-grid,.lesson-flow,.lesson-section-head,.outline,.agent-head,.agent-prompt,.x-imm-top,.x-imm-star,.ai-controls,.lesson-row,.topic-head,.spec-chip,.task-interface-note,.demo-instructions,.x-imm-route,.outline-head,.spec-title,.x-csense-title,h1,h2,h3,h4,.pait-dialog,.pait-field-control',
  };
  const expectedRadius = ['card','control','tag','full'];
  for(const el of document.querySelectorAll(Object.values(role).join(','))) {
    if (el.closest('.demo-stage,.x-csense-board,.editorial-art,svg') || !el.getClientRects().length) continue;
    const c = getComputedStyle(el);
    if(c.visibility === 'hidden') continue;
    // Keep component names legible when StyleX adds generated classes.
    const labels = [...el.classList].filter(x=>!/^x\w{4,}$/.test(x)).slice(0,4);
    const key = [el.tagName.toLowerCase(),...labels].join('.');
    const record = {
      radius:c.borderRadius, color:c.color, background:c.backgroundColor, font:c.fontFamily.split(',')[0],
      size:c.fontSize, weight:c.fontWeight, gap:c.gap, padding:c.padding, minHeight:c.minHeight, height:el.offsetHeight,
      border:c.borderTopWidth+' '+c.borderTopColor,
    };
    const seen = rows[key] ??= new Set();
    seen.add(JSON.stringify(record));
    if(!theme) continue;
    if(el.matches('.astryx-button,.lesson-row,.outline-item,.x-imm-route,.town-pin') && el.scrollWidth>el.clientWidth+1) {
      failures.add(key+' content is '+(el.scrollWidth-el.clientWidth)+'px wider than the control');
    }
    for(const kind of expectedRadius) {
      if (el.matches(role[kind]) && c.borderRadius!==tokens[kind]) failures.add(key+' radius '+c.borderRadius+' (expected '+tokens[kind]+')');
    }
    for(const [kind,token] of [['padded','panel-pad'], ['gutter','gutter']]) {
      if(!el.matches(role[kind])) continue;
      // Astryx's outer gutter includes the surface's 1px hairline.
      for(const side of ['Left','Right']) {
        const inset = parseFloat(c['padding'+side]) + parseFloat(c['border'+side+'Width']);
        if(Math.abs(inset-parseFloat(tokens[token]))>.51) failures.add(key+' '+side+' inset '+inset+'px (expected '+tokens[token]+')');
      }
    }
    if (innerHeight>=560 && (el.matches(role.control) || el.matches('.user-menu-item,.seg button,.param input,.scrub')) && el.offsetHeight<parseFloat(tokens['control-min'])-.5) {
      failures.add(key+' height '+el.offsetHeight+'px (<'+tokens['control-min']+')');
    }
    const fill = el.matches('.task-interface-note,.agent-card,.town-pin-dot,.x-imm-star') ? 'well'
      : el.matches('.gate-panel,.astryx-card.hero,.astryx-card.topic,.footer-link-body,.pait-dialog,.pait-field-control,.outline,.demo-card,.spec-chip,.explain-block-wrap,.compare-card,.task-sheet,.agent-prompt,.complete-card,.lesson-nav-card,.town-pin,.town-overlay,.town-overlay select,.town-house-card,.play-surface') ? 'surface'
      : null;
    if (fill && c.backgroundColor!==tokens[fill]) failures.add(key+' background '+c.backgroundColor+' (expected '+tokens[fill]+')');
    if (el.matches('.outline') && (c.borderTopLeftRadius!==tokens.card || c.borderBottomLeftRadius!==tokens.card)) {
      failures.add(key+' visible corners do not match '+tokens.card);
    }
  }
  // Sibling controls may wrap at narrow breakpoints but must never overlap.
  for(const group of document.querySelectorAll('.topbar-inner,.topbar-side,.town-destinations,.x-imm-top,.x-imm-top-actions,.play-actions,.ai-tools,.x-imm-menu-grid,.lesson-breadcrumb,.footer-links')) {
    const boxes = [...group.children].filter(e => e.getClientRects().length && getComputedStyle(e).visibility!=='hidden')
      .map(e => e.getBoundingClientRect()).filter(r => r.width>1 && r.height>1);
    boxes.forEach((b,i)=>{
      for(const a of boxes.slice(0,i)) {
        const dx = Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const dy = Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        if(dx>1 && dy>1) failures.add(group.className+': overlapping controls');
      }
    });
  }
  for(const [key,items] of Object.entries(rows)) rows[key]=[...items].map(item=>JSON.parse(item));
  const scene = document.querySelector('.winter-town,.x-scene3d,[data-aircraft]');
  return {theme:theme?.dataset.astryxTheme ?? null,renderer:scene && {...scene.dataset},tokens,rows,failures:[...failures]};
}
