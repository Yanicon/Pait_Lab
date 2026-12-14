// Only static UI is part of the layout contract. Intentionally animated props,
// curves, sparks, rearranged tiles and nested transition layers are exercised
// but not required to look/occupy ink in the same position in every frame.
const exact = 'xywh';
export function anchorsFor(n) {
  const rows=[
    ['Caption','.demo-caption','xyh'],
    ['Stage','.demo-stage',exact],
    ['Scene','.demo-scene',exact],
    ['Status lane','.stage-status',exact],
    ['Controls',':scope > .demo-controls','xyw'],
    ['Play','.play-btn',exact],
    ['Replay','.playback-replay',exact],
    ['Time readout','.playback-time','ryh'],
    ['Scrubber','.scrub',exact],
    ['Mode selector','.seg','xyw'],
  ];
  const add=(name,selector,axes=exact,layout=false)=>rows.push([name,selector.startsWith(':scope') ? selector.replace(':scope','.demo-scene') : '.demo-scene '+selector,axes,layout]);
  // #1–5: the box/cards/controlled keyframes move; keep the track shell fixed.
  if(n<=2) add('Track','.stage-track');
  // #6–10: markers and curves move. The plotted SVG's frame does not.
  if(n>=6 && n<=10) add('Curve viewport','.curve-graph');
  // #11/12/14: deliberate button loupe/lift/press uses transform, not reflow.
  if(n>=11 && n<=15) add('Button','.demo-btn',exact,[11,12,14].includes(n));
  if(n===11 || n===14) add('Inspector','.state-inspector');
  if(n>=12 && n<=14) add('Readout lane','.button-readout','cy');
  if(n===15) add('Count start','.stage-readout','xyh'); // count itself scales; pin its caption start
  // #16,18,19: stroke, shape, spark and icon scale are intentional, not hit-box movement.
  if([16,18,19].includes(n)) add('Icon button','button');
  if(n===17 || n===20) add('Icon frame','.stage-card',exact,true);
  // #21 card, #22 rows and #23 hierarchy animate; nonanimated outer wrapper still stays put.
  if([21,22,23].includes(n)) add('Demo group',':scope > :first-child','xyw');
  // #24 vertical accordion expansion is intentional, including displaced headers.
  if(n===24) add('Accordion frame',':scope > :first-child','xw');
  // #25 tiles reorder by design, their shared frame not so.
  if(n===25) add('Tile grid','.flip-grid');
  if(n>=26) add('Phone frame','.mini-screen');
  // #26 bad example intentionally fades header with a moving layer. #27 and
  // #29 mount different headers with their screens. Compare the phone only.
  if(n===28 || n===30) add('Header','.mini-screen-header');
  return rows;
}

// This function is serialized into Chromium through locator.evaluate.
export function readAnchors(card,spec) {
  const origin=card.getBoundingClientRect();
  const relativeLayout=el=>{
    let x=0,y=0;
    for(let node=el;node;node=node.offsetParent){x+=node.offsetLeft;y+=node.offsetTop;}
    return [x,y];
  };
  return Object.fromEntries(spec.flatMap(([label,selector,axes,layout])=>
    Array.from(card.querySelectorAll(selector)).flatMap((el,i)=>{
      if(!el.getClientRects().length || getComputedStyle(el).visibility==='hidden') return [];
      const b=el.getBoundingClientRect();
      let x=b.x-origin.x,y=b.y-origin.y,w=b.width,h=b.height;
      if(layout) {
        const [l,t]=relativeLayout(el),[cl,ct]=relativeLayout(card);
        x=l-cl;y=t-ct;w=el.offsetWidth;h=el.offsetHeight;
      }
      const values={x,y,w,h,c:x+w/2,r:x+w};
      return [[label+(i?' '+(i+1):''),Object.fromEntries([...axes].map(axis=>[axis,values[axis]]))]];
    })));
}
