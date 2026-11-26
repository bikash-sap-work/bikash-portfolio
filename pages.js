const compactLayout = matchMedia('(max-width: 760px)');

const projectBrowser = document.querySelector('[data-project-browser]');
if (projectBrowser) {
  const viewport = projectBrowser.querySelector('.case-viewport');
  const track = projectBrowser.querySelector('.case-track');
  const originals = [...track.children];
  const copies = originals.map(slot => {
    const copy = slot.cloneNode(true);
    copy.classList.add('case-copy');
    return copy;
  });
  track.append(...copies);
  const dialog = projectBrowser.querySelector('.case-dialog');
  const title = dialog.querySelector('#project-case-title');
  const content = dialog.querySelector('.case-detail-content');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const finePointer = matchMedia('(pointer: fine)');
  const hover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let activeCard;
  const defaultSpeed = .054;
  let direction = 1;
  let speed = defaultSpeed;
  let gesture;
  let blockClick = false;
  let lastFrame = 0;
  let position = 0;
  let frame = 0;
  let visible = false;
  let stepAnimation;

  function cycleWidth() {
    return copies[0].offsetLeft - originals[0].offsetLeft;
  }

  function moveBy(delta) {
    const cycle = cycleWidth();
    if (!cycle) return;
    if (Math.abs(viewport.scrollLeft - position) > 1) position = viewport.scrollLeft;
    position = ((position + delta) % cycle + cycle) % cycle;
    viewport.scrollLeft = position;
  }

  function animate(now) {
    const elapsed = Math.min(now - lastFrame, 40);
    lastFrame = now;
    if (stepAnimation) {
      const progress = Math.min((now - stepAnimation.started) / 420, 1);
      const eased = 1 - (1 - Math.max(0, progress)) ** 3;
      const applied = eased * stepAnimation.distance;
      moveBy(applied - stepAnimation.applied);
      stepAnimation.applied = applied;
      if (progress === 1) stepAnimation = null;
    } else if (!compactLayout.matches && finePointer.matches && motion.matches && !gesture && !previewedCard && !dialog.open &&
        !viewport.querySelector(':focus-visible')) {
      moveBy(elapsed * speed);
      speed += (direction * defaultSpeed - speed) * (1 - Math.exp(-elapsed / 760));
    }
    frame = requestAnimationFrame(animate);
  }

  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('pointerdown', event => {
    if (compactLayout.matches || !event.isPrimary || event.button !== 0) return;
    stepAnimation = null;
    blockClick = false;
    gesture = { id: event.pointerId, x: event.clientX, start: event.clientX,
      time: event.timeStamp, velocity: 0, dragging: false };
  });
  viewport.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.dragging && Math.abs(event.clientX - gesture.start) < 6) return;
    if (!gesture.dragging) {
      viewport.setPointerCapture(event.pointerId);
      gesture.dragging = true;
      closePreview();
    }
    const delta = (gesture.x - event.clientX) / (viewport.currentCSSZoom ?? 1);
    if (!delta) return;
    const duration = Math.max(8, event.timeStamp - gesture.time);
    gesture.velocity = delta / duration;
    gesture.x = event.clientX;
    gesture.time = event.timeStamp;
    moveBy(delta);
  });
  function finishDrag(event) {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.dragging) {
      blockClick = true;
      if (event.type === 'pointerup' && gesture.velocity) {
        direction = Math.sign(gesture.velocity);
        const recent = event.timeStamp - gesture.time < 120;
        const boost = Math.min(1.1, Math.max(.24, Math.abs(gesture.velocity) * .7));
        speed = direction * (recent ? boost : defaultSpeed);
      }
    }
    gesture = null;
  }
  addEventListener('pointerup', finishDrag);
  addEventListener('pointercancel', finishDrag);
  viewport.addEventListener('lostpointercapture', finishDrag);
  viewport.addEventListener('click', event => {
    if (blockClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      blockClick = false;
    }
  }, true);
  for (const button of projectBrowser.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      closePreview();
      const step = originals[1].offsetLeft - originals[0].offsetLeft;
      if (compactLayout.matches && step) {
        const current = Math.round(viewport.scrollLeft / step);
        const next = (current + Number(button.dataset.step) + originals.length) % originals.length;
        const wraps = Math.abs(current - next) > 1;
        viewport.scrollTo({ left: next * step, behavior: motion.matches && !wraps ? 'smooth' : 'instant' });
        return;
      }
      if (!step) return;
      const delta = Number(button.dataset.step) * step;
      speed = direction * defaultSpeed;
      if (!motion.matches || !visible) {
        moveBy(delta);
        return;
      }
      const remaining = stepAnimation ? stepAnimation.distance - stepAnimation.applied : 0;
      stepAnimation = { distance: remaining + delta, applied: 0, started: performance.now() };
    });
  }
  new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    if (visible) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(frame);
      closePreview();
    }
  }).observe(viewport);
  let previewedCard;

  function closePreview() {
    if (!previewedCard) return;
    const card = previewedCard;
    previewedCard = null;
    card.classList.remove('case-wide');
    card.querySelector('.case-inline').inert = true;
  }

  function fitPreview(inline) {
    const details = inline.firstElementChild;
    const style = getComputedStyle(inline);
    const available = inline.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    let minimum = 10;
    let maximum = Math.min(20, Math.max(15, inline.clientWidth / 15));
    while (maximum - minimum > .25) {
      const candidate = (minimum + maximum) / 2;
      details.style.fontSize = candidate + 'px';
      if (details.scrollHeight <= available) minimum = candidate;
      else maximum = candidate;
    }
    details.style.fontSize = minimum + 'px';
  }

  for (const card of projectBrowser.querySelectorAll('.case-card')) {
    const slot = card.parentElement;
    const readMore = card.querySelector('.case-more');
    const inline = card.querySelector('.case-inline');
    inline.firstElementChild.append(card.querySelector('template').content.cloneNode(true));
    readMore.addEventListener('pointerenter', event => {
      if (compactLayout.matches || !hover.matches || event.pointerType !== 'mouse' || dialog.open || gesture) return;
      const bounds = viewport.getBoundingClientRect();
      const box = slot.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(track).columnGap) * (track.currentCSSZoom ?? 1);
      const width = box.width + gap;
      const direction = box.right + width <= bounds.right + 1 ? 'right' :
        box.left - width >= bounds.left - 1 ? 'left' : 'inside';
      closePreview();
      card.dataset.expand = direction;
      previewedCard = card;
      card.classList.add('case-wide');
      fitPreview(inline);
      inline.inert = false;
    });
    card.addEventListener('pointerleave', () => {
      if (previewedCard === card) closePreview();
    });
  }
  addEventListener('resize', closePreview);
  hover.addEventListener('change', closePreview);
  compactLayout.addEventListener('change', () => {
    stepAnimation = null;
    gesture = undefined;
    position = 0;
    viewport.scrollLeft = 0;
  });
  projectBrowser.addEventListener('click', event => {
    const button = event.target.closest('.case-more');
    if (!button || dialog.open || (event.detail && previewedCard === button.closest('.case-card'))) return;
    const card = button.closest('.case-card');
    closePreview();
    activeCard = card;
    title.textContent = card.querySelector('h3').textContent;
    const summary = card.querySelector('.case-summary').cloneNode(true);
    summary.querySelector('h3').remove();
    content.replaceChildren(summary, card.querySelector('template').content.cloneNode(true));
    const stores = card.querySelector('.project-actions');
    if (stores) content.append(stores.cloneNode(true));
    dialog.showModal();
  });
  dialog.querySelector('.case-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    activeCard?.querySelector('.case-more').focus({ preventScroll: true });
    activeCard = null;
  });
}



const backgroundMotion = matchMedia('(prefers-reduced-motion: no-preference)');
const backgroundEffects = new Set();
document.addEventListener('click', event => {
  if (!backgroundMotion.matches || !event.detail || event.defaultPrevented ||
      !event.target.closest?.('main, .inner-page, .hero') ||
      event.target.closest('header, nav, a, button, input, textarea, select, label, dialog, [tabindex], .gold-card, .stage, h1, h2, h3, p, img') ||
      window.getSelection()?.toString()) return;

  const echo = document.createElement('span');
  echo.className = 'background-cursor-echo';
  echo.setAttribute('aria-hidden', 'true');
  const scale = document.body.currentCSSZoom ?? 1;
  echo.style.left = event.clientX / scale + 'px';
  echo.style.top = event.clientY / scale + 'px';
  if (backgroundEffects.size >= 6) {
    const oldest = backgroundEffects.values().next().value;
    oldest.remove();
    backgroundEffects.delete(oldest);
  }
  backgroundEffects.add(echo);
  document.body.append(echo);
  echo.addEventListener('animationend', () => {
    echo.remove();
    backgroundEffects.delete(echo);
  }, { once: true });
});

for (const card of document.querySelectorAll('.experience-panel')) {
  const toggle = card.querySelector('.experience-toggle');
  const details = card.querySelector('.experience-details');
  let hoverTimer;

  function setExpanded(expanded) {
    card.toggleAttribute('data-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Hide experience details' : 'Show experience details');
    details.inert = !expanded;
  }

  card.addEventListener('pointerenter', event => {
    if (!compactLayout.matches && event.pointerType === 'mouse') hoverTimer = setTimeout(() => setExpanded(true), 500);
  });
  card.addEventListener('pointerleave', event => {
    if (compactLayout.matches || event.pointerType !== 'mouse') return;
    clearTimeout(hoverTimer);
    setExpanded(false);
  });
  card.addEventListener('click', event => {
    if (event.target.closest('.experience-details, a')) return;
    clearTimeout(hoverTimer);
    setExpanded(!card.hasAttribute('data-expanded'));
  });
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    clearTimeout(hoverTimer);
    setExpanded(false);
  });
}

let closeExpandedCertification;

for (const group of document.querySelectorAll('.certification-group')) {
  const toggle = group.querySelector('button');
  const badges = group.querySelector('ul');
  let pinned = false;

  function close() {
    pinned = false;
    setExpanded(false);
  }

  function setExpanded(expanded) {
    if (expanded && closeExpandedCertification !== close) {
      closeExpandedCertification?.();
      closeExpandedCertification = close;
    } else if (!expanded && closeExpandedCertification === close) {
      closeExpandedCertification = undefined;
    }
    toggle.setAttribute('aria-expanded', String(expanded));
    badges.hidden = !expanded;
  }

  toggle.addEventListener('pointerenter', event => {
    if (!compactLayout.matches && event.pointerType === 'mouse') setExpanded(true);
  });
  group.addEventListener('pointerleave', event => {
    if (!compactLayout.matches && event.pointerType === 'mouse' && !pinned) setExpanded(false);
  });
  toggle.addEventListener('click', () => {
    pinned = !pinned;
    setExpanded(pinned);
  });
  group.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    pinned = false;
    setExpanded(false);
    toggle.focus();
  });
}

const emailCopy = document.querySelector('.email-copy');
if (emailCopy) {
  const address = emailCopy.querySelector('.email-address');
  const status = document.querySelector('.email-copy-status');
  let resetCopyLabel;

  emailCopy.addEventListener('click', async () => {
    clearTimeout(resetCopyLabel);
    emailCopy.removeAttribute('data-copied');
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      emailCopy.setAttribute('data-copied', '');
      status.textContent = 'Email address copied.';
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(address);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = 'Clipboard unavailable. Select and copy the email address manually.';
    }
    resetCopyLabel = setTimeout(() => {
      emailCopy.removeAttribute('data-copied');
      status.textContent = '';
    }, 4000);
  });
}
