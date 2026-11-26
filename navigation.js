// Warm the next document when the visitor points at a navigation link.
const prefetched = new Set();
for (const link of document.querySelectorAll('nav a[href], .actions a[href]')) {
  const warm = () => {
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname === location.pathname ||
        prefetched.has(url.href) || navigator.connection?.saveData) return;
    prefetched.add(url.href);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = url.href;
    document.head.append(hint);
  };
  link.addEventListener('pointerenter', warm, { once: true });
  link.addEventListener('focus', warm, { once: true });
}

const compactNavigation = matchMedia('(max-width: 760px)');
const landingHeader = document.querySelector('.landing-header');
const sectionLinks = [...document.querySelectorAll('nav a[href^="#"]')];
if (sectionLinks.length) {
  const targets = sectionLinks.map(link => document.getElementById(link.hash.slice(1)));
  let queued = false;
  function syncSections() {
    queued = false;
    const marker = compactNavigation.matches
      ? (landingHeader?.getBoundingClientRect().bottom ?? 0) + 24
      : innerHeight * .5;
    const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? targets.length - 1
      : targets.findLastIndex(section => section && section.getBoundingClientRect().top <= marker);
    sectionLinks.forEach((link, index) => {
      const active = index === Math.max(0, current);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function updateSections() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(syncSections);
  }
  addEventListener('scroll', updateSections, { passive: true });
  addEventListener('resize', updateSections);
  updateSections();
}

const landing = document.querySelector('.portfolio-landing');
if (landing) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let scrollFrame = 0;

  function stopScroll() {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }

  for (const type of ['wheel', 'pointerdown', 'touchstart', 'popstate']) {
    addEventListener(type, stopScroll, { passive: true });
  }
  addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(event.key)) stopScroll();
  });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.target === '_blank' || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target || !landing.contains(target)) return;
    event.preventDefault();
    stopScroll();

    const start = scrollY;
    const bounds = target.getBoundingClientRect();
    const maximum = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const offset = compactNavigation.matches
      ? -(landingHeader?.getBoundingClientRect().bottom ?? 0) - 12
      : (bounds.height - innerHeight) / 2;
    const end = Math.min(maximum, Math.max(0, start + bounds.top + offset));
    const distance = end - start;
    const duration = Math.min(940, Math.max(420, 320 + Math.sqrt(Math.abs(distance)) * 10));
    const began = performance.now();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });

    if (reducedMotion.matches) {
      scrollTo({ top: end, behavior: 'instant' });
      return;
    }

    function move(now) {
      const t = Math.min(1, (now - began) / duration);
      const eased = t * t * t * (t * (t * 6 - 15) + 10);
      scrollTo({ top: start + distance * eased, behavior: 'instant' });
      scrollFrame = t < 1 ? requestAnimationFrame(move) : 0;
    }
    if (Math.abs(distance) > 1) scrollFrame = requestAnimationFrame(move);
  });

  const reveals = new Map([
    ['.landing-section .page-heading', { from: 'translateY(20px)', duration: 570 }],
    ['.project-grid > article', { from: 'translateY(22px) scale(.975)', duration: 580 }],
    ['.experience-panel, .education-panel', { from: 'translateY(24px)', duration: 610 }],
    ['.skills-grid > article, .service-grid > article', { from: 'translateY(15px)', duration: 470 }],
    ['.credentials img', { from: 'scale(.88)', duration: 440 }]
  ]);
  const presets = new WeakMap();
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (reducedMotion.matches) continue;
      const { from, duration, delay } = presets.get(entry.target);
      entry.target.animate([
        { opacity: .65, transform: from },
        { opacity: 1, transform: 'none' }
      ], { duration, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.74,.26,1)' });
    }
  }, { rootMargin: '0px 0px -5% 0px', threshold: .08 });

  for (const [selector, preset] of reveals) {
    landing.querySelectorAll(selector).forEach((element, index) => {
      presets.set(element, { ...preset, delay: Math.min(index % 4, 3) * 48 });
      reveal.observe(element);
    });
  }
}

const workButton = document.querySelector('.intro .actions .primary');
const storyButton = document.querySelector('.intro .actions a[href="#story"]');
const iconRow = document.querySelector('.intro .stack');
if (workButton && storyButton && iconRow) {
  function alignIconRow() {
    const left = workButton.getBoundingClientRect().left;
    const right = storyButton.getBoundingClientRect().right;
    iconRow.style.setProperty('--hero-actions-span', `${right - left}px`);
  }

  alignIconRow();
  const observer = new ResizeObserver(alignIconRow);
  observer.observe(workButton, { box: 'border-box' });
  observer.observe(storyButton, { box: 'border-box' });
  observer.observe(workButton.parentElement);
}

{
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let destination = 0;
  let position = 0;
  let previousTime = 0;

  function cancelMomentum() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function glide(now) {
    const elapsed = Math.min(40, now - previousTime);
    previousTime = now;
    const distance = destination - position;
    if (Math.abs(distance) < .75) {
      scrollTo({ top: destination, behavior: 'instant' });
      frame = 0;
      return;
    }
    position += distance * (1 - Math.exp(-elapsed / 105));
    scrollTo({ top: position, behavior: 'instant' });
    frame = requestAnimationFrame(glide);
  }

  addEventListener('wheel', event => {
    if (reducedMotion.matches || event.defaultPrevented || !event.cancelable || event.ctrlKey ||
        event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    for (let element = event.target; element instanceof Element && element !== document.body; element = element.parentElement) {
      if (element.matches('dialog, textarea, select') ||
          (element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY))) return;
    }
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    if (!max) return;
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1;
    event.preventDefault();
    if (!frame) {
      destination = position = scrollY;
      previousTime = performance.now();
      frame = requestAnimationFrame(glide);
    }
    const delta = Math.max(-innerHeight, Math.min(innerHeight, event.deltaY * unit));
    destination = Math.max(0, Math.min(max, destination + delta));
  }, { passive: false });
  for (const type of ['pointerdown', 'touchstart', 'keydown', 'popstate', 'resize']) addEventListener(type, cancelMomentum, { passive: true });
  reducedMotion.addEventListener('change', cancelMomentum);
}
