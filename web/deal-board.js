// Pointer-driven board movement. Only a completed drop changes the workspace.
export function installDealBoard({document: doc = document, onMove, reducedMotion = () => false}) {
  const win = doc.defaultView;
  let pending = null, drag = null, frame = 0, suppressClickUntil = 0;
  const reduced = () => reducedMotion() || win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cards = col => [...col.querySelectorAll('.deal-card:not(.deal-drag-source)')];
  const columns = board => [...board.querySelectorAll('[data-drop-stage]')];
  const afterPlaceholder = () => { let next = drag?.placeholder.nextElementSibling; while (next?.classList.contains('deal-drag-source')) next = next.nextElementSibling; return next; };
  const rects = board => new Map([...board.querySelectorAll('.deal-card:not(.deal-drag-source),.add-card')].map(el => [el, el.getBoundingClientRect()]));
  const animate = (el, frames, duration) => {
    if (reduced() || !el.animate) return null;
    const animation = el.animate(frames, {duration, easing: 'cubic-bezier(.22,1,.36,1)'});
    animation.finished.catch(() => {});
    return animation;
  };
  function announce(text) { if (drag) drag.live.textContent = text; }
  function layout(col, before = null) {
    if (!drag || (drag.placeholder.parentElement === col && afterPlaceholder() === (before || col.querySelector('.add-card')))) return;
    const old = rects(drag.board);
    for (const a of drag.animations.values()) a?.cancel();
    drag.animations.clear();
    col.insertBefore(drag.placeholder, before || col.querySelector('.add-card'));
    for (const c of columns(drag.board)) c.classList.toggle('deal-drop-target', c === col);
    for (const [el, box] of old) {
      const next = el.getBoundingClientRect(), x = box.left - next.left, y = box.top - next.top;
      if (x || y) { const a = animate(el, [{transform: `translate(${x}px,${y}px)`}, {transform: 'translate(0,0)'}], 200); if (a) drag.animations.set(el, a); }
    }
    const position = [...col.querySelectorAll('.deal-card:not(.deal-drag-source),.deal-drop-placeholder')].indexOf(drag.placeholder) + 1;
    announce(`${col.dataset.dropStage}, position ${position}. Enter to drop, Escape to cancel.`);
  }
  function start(card, event, keyboard = false) {
    const board = card.closest('.board'), box = card.getBoundingClientRect();
    const placeholder = doc.createElement('div');
    placeholder.className = 'deal-drop-placeholder'; placeholder.style.height = box.height + 'px'; placeholder.setAttribute('aria-hidden', 'true');
    const ghost = card.cloneNode(true);
    ghost.classList.add('deal-drag-preview'); ghost.removeAttribute('data-action'); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
    for (const node of [ghost, ...ghost.querySelectorAll('[id],[tabindex]')]) { node.removeAttribute('id'); node.removeAttribute('tabindex'); }
    Object.assign(ghost.style, {width: box.width + 'px', height: box.height + 'px', translate: `${box.left}px ${box.top}px`});
    const live = doc.createElement('div'); live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    drag = {card, board, placeholder, ghost, live, keyboard, id: card.dataset.dealId, pointerId: event?.pointerId, x: event?.clientX ?? box.left, y: event?.clientY ?? box.top, dx: (event?.clientX ?? box.left) - box.left, dy: (event?.clientY ?? box.top) - box.top, valid: true, animations: new Map(), finishing: false};
    card.before(placeholder); card.classList.add('deal-drag-source'); board.classList.add('deal-drag-active');
    doc.body.append(ghost, live); doc.body.classList.add('deal-dragging');
    card.querySelector('[data-deal-drag]')?.setAttribute('aria-pressed', 'true');
    for (const c of columns(board)) c.classList.toggle('deal-drop-target', c === card.parentElement);
    announce(`Moving ${card.querySelector('h3')?.textContent || 'deal'}. Use arrow keys to choose a position, Enter to drop, Escape to cancel.`);
    animate(ghost, [{scale: '1', rotate: '0deg'}, {scale: '1.025', rotate: '-1deg'}], 160);
    if (!keyboard) { try { board.setPointerCapture(event.pointerId); } catch {} frame = win.requestAnimationFrame(tick); }
    else { live.tabIndex = -1; live.focus({preventScroll: true}); positionKeyboardGhost(); }
  }
  function positionKeyboardGhost() {
    if (!drag) return;
    drag.placeholder.scrollIntoView?.({block: 'nearest', inline: 'nearest', behavior: 'instant'});
    const box = drag.placeholder.getBoundingClientRect();
    Object.assign(drag.ghost.style, {translate: `${box.left}px ${box.top}px`, width: box.width + 'px'});
  }
  function targetAt(x, y) {
    const col = doc.elementFromPoint(x, y)?.closest('[data-drop-stage]');
    return col && drag?.board.contains(col) ? col : null;
  }
  function updateTarget() {
    const col = targetAt(drag.x, drag.y); drag.valid = Boolean(col);
    drag.ghost.classList.toggle('invalid-drop', !col);
    if (!col) { for (const c of columns(drag.board)) c.classList.remove('deal-drop-target'); return; }
    const before = cards(col).find(card => { const box = card.getBoundingClientRect(); return drag.y < box.top + box.height / 2; });
    layout(col, before);
    col.classList.add('deal-drop-target');
  }
  function tick() {
    if (!drag || drag.finishing || drag.keyboard) return;
    if (!drag.card.isConnected) { cancel(); return; }
    const {board, x, y, dx, dy, ghost} = drag, box = board.getBoundingClientRect();
    ghost.style.translate = `${x - dx}px ${y - dy}px`;
    const speed = (p, start, end) => p < start + 48 ? -Math.min(14, (start + 48 - p) / 4) : p > end - 48 ? Math.min(14, (p - end + 48) / 4) : 0;
    if (x > box.left - 24 && x < box.right + 24 && y > box.top && y < box.bottom) {
      board.scrollLeft += speed(x, box.left, box.right); board.scrollTop += speed(y, box.top, box.bottom);
    }
    updateTarget(); frame = win.requestAnimationFrame(tick);
  }
  function cleanup() {
    const current = drag; if (!current) return;
    drag = null; win.cancelAnimationFrame(frame);
    for (const a of current.animations.values()) a?.cancel();
    try { if (current.board.hasPointerCapture?.(current.pointerId)) current.board.releasePointerCapture(current.pointerId); } catch {}
    current.card.classList.remove('deal-drag-source'); current.board.classList.remove('deal-drag-active');
    current.card.querySelector('[data-deal-drag]')?.setAttribute('aria-pressed', 'false');
    for (const c of columns(current.board)) c.classList.remove('deal-drop-target');
    current.placeholder.remove(); current.ghost.remove(); current.live.remove(); doc.body.classList.remove('deal-dragging');
  }
  function cancel() { pending = null; if (!drag) return; const handle = drag.card.querySelector('[data-deal-drag]'); suppressClickUntil = Date.now() + 400; cleanup(); handle?.focus({preventScroll: true}); }
  async function drop() {
    if (!drag || drag.finishing) return;
    if (!drag.valid) { cancel(); return; }
    const current = drag; current.finishing = true; win.cancelAnimationFrame(frame);
    const col = current.placeholder.parentElement, beforeId = afterPlaceholder()?.dataset.dealId || null;
    const box = current.placeholder.getBoundingClientRect(), from = current.ghost.style;
    const a = animate(current.ghost, [{translate: from.translate, width: from.width, scale: '1.025', rotate: '-1deg'}, {translate: `${box.left}px ${box.top}px`, width: box.width + 'px', scale: '1', rotate: '0deg'}], 180);
    if (a) await a.finished.catch(() => {});
    if (drag !== current) return;
    const stage = col.dataset.dropStage, id = current.id;
    suppressClickUntil = Date.now() + 400; cleanup(); onMove({id, stage, beforeId});
    const card = [...doc.querySelectorAll('.board .deal-card')].find(el => el.dataset.dealId === id);
    card?.querySelector('[data-deal-drag]')?.focus({preventScroll: true});
    if (card) animate(card, [{transform: 'scale(1.015)'}, {transform: 'scale(1)'}], 180);
  }
  function down(event) {
    if (drag || event.button !== 0 || event.isPrimary === false) return;
    const card = event.target.closest('.board .deal-card'); if (!card) return;
    const handle = event.target.closest('[data-deal-drag]');
    // On touch, a dedicated grip preserves normal swiping and page scrolling.
    if ((event.pointerType === 'touch' && !handle) || event.target.closest('input,a,select,textarea') || (event.target.closest('button') && !handle)) return;
    pending = {card, x: event.clientX, y: event.clientY, pointerId: event.pointerId};
    if (handle) event.preventDefault();
  }
  function move(event) {
    if (pending && event.pointerId === pending.pointerId && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) >= 6) {
      const item = pending; pending = null; start(item.card, event);
    }
    if (!drag || drag.keyboard || event.pointerId !== drag.pointerId || drag.finishing) return;
    event.preventDefault(); drag.x = event.clientX; drag.y = event.clientY;
  }
  function up(event) {
    if (pending?.pointerId === event.pointerId) pending = null;
    if (!drag || drag.keyboard || event.pointerId !== drag.pointerId || drag.finishing) return;
    drag.x = event.clientX; drag.y = event.clientY; updateTarget(); void drop();
  }
  function key(event) {
    const handle = event.target.closest('[data-deal-drag]');
    if (drag && event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); cancel(); return; }
    if (!drag && handle && [' ', 'Enter'].includes(event.key)) { event.preventDefault(); event.stopImmediatePropagation(); start(handle.closest('.deal-card'), null, true); return; }
    if (!drag?.keyboard || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ', 'Enter','Tab'].includes(event.key)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.key === 'Tab') { cancel(); return; }
    if ([' ', 'Enter'].includes(event.key)) { void drop(); return; }
    const col = drag.placeholder.parentElement, cols = columns(drag.board), rows = [...col.querySelectorAll('.deal-card:not(.deal-drag-source),.deal-drop-placeholder')], index = rows.indexOf(drag.placeholder);
    if (['ArrowLeft','ArrowRight'].includes(event.key)) {
      const next = cols[Math.max(0, Math.min(cols.length - 1, cols.indexOf(col) + (event.key === 'ArrowRight' ? 1 : -1)))];
      if (next !== col) layout(next, cards(next)[Math.min(index, cards(next).length)]);
    } else {
      const next = event.key === 'ArrowUp' ? Math.max(0, index - 1) : Math.min(rows.length - 1, index + 1);
      layout(col, cards(col)[next]);
    }
    positionKeyboardGhost();
  }
  function click(event) {
    if (event.target.closest('[data-deal-drag]') || (Date.now() < suppressClickUntil && event.target.closest('.deal-card'))) { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  function lostCapture(event) { if (drag && !drag.finishing && event.pointerId === drag.pointerId) cancel(); }
  const listeners = [[doc,'pointerdown',down,true],[doc,'pointermove',move,{capture:true,passive:false}],[doc,'pointerup',up,true],[doc,'pointercancel',cancel,true],[doc,'lostpointercapture',lostCapture,true],[doc,'keydown',key,true],[doc,'click',click,true],[win,'blur',cancel],[win,'hashchange',cancel],[win,'resize',cancel]];
  for (const [target, name, fn, options] of listeners) target.addEventListener(name, fn, options);
  return {cancel, destroy() { cancel(); for (const [target,name,fn,options] of listeners) target.removeEventListener(name,fn,options); }};
}

// Reorder the existing array so imports, exports and backups need no new fields.
export function moveBoardDeal(deals, stages, {id, stage, beforeId}) {
  const deal = deals.find(d => d.id === id);
  if (!deal || !stages.includes(stage)) return false;
  const before = deals.find(d => d.id === beforeId && d.id !== id && d.stage === stage);
  const siblings = deals.filter(d => d.id !== id && d.stage === stage);
  const next = deals.filter(d => d !== deal);
  const index = before ? next.indexOf(before) : siblings.length ? next.indexOf(siblings.at(-1)) + 1 : next.length;
  const previousStage = deal.stage;
  next.splice(index, 0, deal);
  if (previousStage === stage && next.every((d, i) => d === deals[i])) return false;
  deal.stage = stage; deals.splice(0, deals.length, ...next); return true;
}
