const trailEnabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
const shadows = Array.from({ length: 32 }, () => {
  const shadow = document.createElement('span');
  shadow.className = 'swift-trail-shadow';
  shadow.setAttribute('aria-hidden', 'true');
  return shadow;
});
const bird = document.createElement('span');
bird.className = 'swift-flight';
bird.setAttribute('aria-hidden', 'true');
bird.hidden = true;
const wings = new Image();
wings.alt = '';
wings.src = '/swift-cursor-gold.png';
bird.append(wings);
document.body.append(...shadows, bird);
let settleTimer;

function settleBird() {
  clearTimeout(settleTimer);
  bird.hidden = true;
  document.documentElement.classList.remove('swift-in-flight');
}
let nextShadow = 0;
let previousPoint = null;
const animations = new Map();

document.addEventListener('pointermove', event => {
  if (!trailEnabled.matches || event.pointerType !== 'mouse') return;
  if (event.target.closest?.('.platform-word')) {
    clearTrail();
    return;
  }
  const scale = document.body.currentCSSZoom ?? 1;
  const point = { x: event.clientX / scale, y: event.clientY / scale };
  if (wings.naturalWidth) {
    bird.style.transform = `translate3d(${point.x - 12}px, ${point.y - 9}px, 0)`;
    bird.hidden = false;
    document.documentElement.classList.add('swift-in-flight');
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settleBird, 230);
  }
  if (previousPoint && Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y) < 6) return;
  if (previousPoint) {
    const shadow = shadows[nextShadow];
    nextShadow = (nextShadow + 1) % shadows.length;
    animations.get(shadow)?.cancel();
    shadow.style.transform = `translate3d(${previousPoint.x - 8}px, ${previousPoint.y - 6}px, 0)`;
    animations.set(shadow, shadow.animate([{ opacity: .62 }, { opacity: .26, offset: .43 }, { opacity: 0 }], {
      duration: 460,
      easing: 'ease-out'
    }));
  }
  previousPoint = point;
}, { passive: true });

function clearTrail() {
  settleBird();
  previousPoint = null;
  for (const animation of animations.values()) animation.cancel();
  animations.clear();
}
document.documentElement.addEventListener('pointerleave', clearTrail);
addEventListener('blur', clearTrail);
trailEnabled.addEventListener('change', clearTrail);
