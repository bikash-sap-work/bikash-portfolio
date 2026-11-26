import * as THREE from './vendor/three.module.min.js';

const mount = document.querySelector('#phone');
const phoneScreen = createPhoneScreen();
const probe = document.createElement('canvas').getContext('webgl2');
if (probe) probe.getExtension('WEBGL_lose_context')?.loseContext();

try {
  if (probe) await initPhone();
  else initCSSPhone();
} catch (error) {
  console.warn('Switching to CSS 3D rendering', error);
  mount.replaceChildren();
  initCSSPhone();
}

function texture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), {width, height});
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function rounded(width, height, r) {
  const w = width / 2, h = height / 2;
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

async function initPhone() {
  const renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'high-performance'});
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.27;
  mount.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, .1, 50);
  camera.position.z = 9.75;

  const studio = texture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#22180e';
    ctx.fillRect(0, 0, w, h);
    for (const [x,y,r,color] of [[216,92,260,'#ffefd6'],[740,165,140,'#f2aa5b'],[428,356,150,'#ffbe64'],[995,92,145,'#bccaf1'],[20,92,145,'#bccaf1']]) {
      const light = ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,color);
      light.addColorStop(1,'#fff0');
      ctx.fillStyle = light;
      ctx.fillRect(0,0,w,h);
    }
    ctx.fillStyle = '#fff3db';
    ctx.fillRect(320,65,24,290);
    ctx.fillRect(665,123,48,110);
    ctx.fillRect(0,310,170,11);
    ctx.fillRect(850,310,174,11);
  });
  studio.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(studio).texture;
  scene.environmentIntensity = 1.5;
  studio.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfff2da,0xb57643,1.45));
  for (const [x,y,z,color,intensity] of [[-3,5,5,0xffe7c1,3],[4,-2,3,0xffb951,2],[-3,1,-4,0xe0e9ff,2]]) {
    const light = new THREE.DirectionalLight(color,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }

  const rig = new THREE.Group();
  const phone = new THREE.Group();
  rig.add(phone);
  const phoneScale = .748;
  rig.scale.setScalar(phoneScale);
  scene.add(rig);
  const material = (color, metalness, roughness, extra = {}) => new THREE.MeshPhysicalMaterial({color, metalness, roughness, ...extra});
  const gold = material(0xe6aa53,.94,.18,{clearcoat:1});
  const edge = material(0x38220f,.87,.23);
  const back = material(0xdca560,.58,.29,{clearcoat:.68,clearcoatRoughness:.26});
  const island = material(0xe2ac66,.63,.23,{clearcoat:.75});
  const graphite = material(0x07080d,.44,.23);
  const optical = material(0x050916,.65,.095,{clearcoat:1,iridescence:.63,iridescenceIOR:1.66});
  function mesh(geometry, surface, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry,surface);
    part.position.set(x,y,z);
    phone.add(part);
    return part;
  }
  function slab(w,h,r,depth,bevel,surface,x=0,y=0,z=0) {
    const geometry = new THREE.ExtrudeGeometry(rounded(w,h,r),{
      depth, bevelEnabled:bevel>0, bevelSize:bevel, bevelThickness:bevel*.65, bevelSegments:3, steps:1, curveSegments:12
    });
    geometry.translate(0,0,-depth/2);
    return mesh(geometry,surface,x,y,z);
  }
  slab(2.33,4.69,.28,.224,.043,gold);
  slab(2.31,4.66,.28,.021,.025,edge,0,0,.116);
  slab(2.265,4.625,.255,.025,.023,back,0,0,.134);
  slab(2.31,4.66,.28,.024,.023,graphite,0,0,-.118);
  const rearStart = phone.children.length;
  slab(1.23,1.24,.235,.055,.039,gold,-.44,1.61,.181);
  slab(1.16,1.17,.204,.026,.023,island,-.44,1.61,.224);

  function disc(radius, depth, surface, x, y, z) {
    const part = mesh(new THREE.CylinderGeometry(radius,radius,depth,40),surface,x,y,z);
    part.rotation.x = Math.PI / 2;
    return part;
  }
  for (const [x,y] of [[-.72,1.89],[-.19,1.62],[-.72,1.34]]) {
    disc(.265,.066,gold,x,y,.27);
    disc(.239,.075,edge,x,y,.291);
    mesh(new THREE.TorusGeometry(.229,.014,10,48),gold,x,y,.332);
    disc(.209,.022,graphite,x,y,.334);
    const lens = mesh(new THREE.SphereGeometry(.177,32,16),optical,x,y,.346);
    lens.scale.z=.24;
    disc(.047,.008,material(0x26337a,.78,.13),x,y,.386);
    const glint = mesh(new THREE.SphereGeometry(.018,12,8),new THREE.MeshBasicMaterial({color:0x9db6ff}),x-.024,y+.03,.393);
    glint.scale.set(.63,.38,.25);
  }
  disc(.116,.022,gold,-.18,1.98,.256);
  disc(.095,.019,material(0xffebc1,.35,.31,{emissive:0x2d2418}),-.18,1.98,.270);
  disc(.097,.02,graphite,-.14,1.22,.261);
  disc(.023,.021,edge,.001,1.26,.261);

  const markImage = new Image();
  markImage.src = new URL('./apple-mark.svg', import.meta.url).href;
  await markImage.decode();
  const mark = texture(256, 256, (ctx, width, height) => ctx.drawImage(markImage, 0, 0, width, height));
  mesh(new THREE.PlaneGeometry(.78, .78), new THREE.MeshBasicMaterial({
    map: mark, transparent: true, depthWrite: false, toneMapped: false
  }), 0, -.13, .169);

  const iphoneRear = phone.children.slice(rearStart);
  const pixelStart = phone.children.length;
  const silver = material(0xb5cbe0, .84, .21);
  const pixelGlass = material(0x172234, .62, .18);
  slab(1.98, .64, .29, .09, .03, silver, 0, 1.51, .21);
  slab(1.64, .45, .21, .025, .02, pixelGlass, -.10, 1.51, .269);
  for (const x of [-.58, -.09, .40]) {
    disc(.159, .02, graphite, x, 1.51, .291);
    disc(.119, .024, optical, x, 1.51, .306);
    disc(.047, .006, material(0x253b78,.71,.13), x, 1.51, .322);
  }
  disc(.063, .018, material(0xeaf7fc,.3,.2), .85, 1.51, .274);
  const g = texture(128, 128, ctx => {
    ctx.font = 'bold 94px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#304763';
    ctx.fillText('G', 64, 69);
  });
  mesh(new THREE.PlaneGeometry(.53,.53),new THREE.MeshBasicMaterial({
    map:g, transparent:true, depthWrite:false, toneMapped:false
  }),0,-.13,.169);
  const pixelRear = phone.children.slice(pixelStart);
  const iphoneOnlyButtons = [];

  const screen = new THREE.CanvasTexture(phoneScreen.canvas);
  screen.colorSpace = THREE.SRGBColorSpace;
  screen.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const screenShape = new THREE.ShapeGeometry(rounded(2.205,4.54,.245),18);
  const positions = screenShape.attributes.position;
  const uv = screenShape.attributes.uv;
  for (let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)/2.205+.5,positions.getY(i)/4.54+.5);
  const display = mesh(screenShape,new THREE.MeshBasicMaterial({map:screen,toneMapped:false}),0,0,-.157);
  display.rotation.y=Math.PI;
  function applyPhoneTheme() {
    const light = document.documentElement.classList.contains('light');
    gold.color.setHex(light ? 0xbdcfe2 : 0xe6aa53);
    edge.color.setHex(light ? 0x50667c : 0x38220f);
    back.color.setHex(light ? 0xa9bfd9 : 0xdca560);
    for (const item of iphoneRear) item.visible = !light;
    for (const item of pixelRear) item.visible = light;
    for (const item of iphoneOnlyButtons) item.visible = !light;
  }
  new MutationObserver(applyPhoneTheme).observe(document.documentElement,{attributes:true,attributeFilter:['class']});

  for (const [side,y,height] of [[1,1.30,.28],[1,.72,.43],[1,.12,.43],[-1,.98,.61]]) {
    const surround = slab(.074,height,.033,.09,.009,edge,side*1.184,y,.01);
    const key = slab(.065,height-.038,.029,.088,.008,gold,side*1.195,y,.01);
    if (side < 0) iphoneOnlyButtons.push(surround, key);
  }
  for (const side of [-1,1]) {
    for (const y of [-1.79,1.79]) mesh(new THREE.BoxGeometry(.007,.035,.213),edge,side*1.213,y,0);
    for (let i=0;i<5;i++) {
      const grill = disc(.026,.009,graphite,side*(.29+i*.093),-2.395,0);
      grill.rotation.x=0;
    }
  }
  mesh(new THREE.BoxGeometry(.28,.012,.085),graphite,0,-2.4,0);

  applyPhoneTheme();

  const resize = () => {
    const {width,height} = mount.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.position.z=Math.max(9.45,8.35/camera.aspect);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(mount);
  resize();

  const corner = new THREE.Vector3();
  const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z =>
    new THREE.Vector3(x * 1.27, y * 2.41, z * .39).multiplyScalar(phoneScale)
  )));
  const roll = new THREE.Quaternion();
  const floorSlope = -.82 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  rig.rotation.z = -.234;
  animatePhone((orientation, lift, now) => {
    if (phoneScreen.update(now)) screen.needsUpdate = true;
    phone.quaternion.copy(orientation);
    roll.copy(rig.quaternion);
    let floorOffset = -Infinity;
    for (const point of corners) {
      corner.copy(point).applyQuaternion(phone.quaternion).applyQuaternion(roll);
      floorOffset = Math.max(floorOffset, floorSlope * (camera.position.z - corner.z) - corner.y);
    }
    rig.position.y = floorOffset + .05 + lift * .48;
    renderer.render(scene, camera);
  });
}

function initCSSPhone() {
  const rig = document.createElement('div');
  rig.className = 'css-rig';
  rig.setAttribute('aria-hidden', 'true');
  const model = document.createElement('div');
  model.className = 'css-model';
  for (let i = -6; i <= 6; i++) {
    const slice = document.createElement('div');
    slice.className = 'css-slice';
    slice.style.transform = `translateZ(${i * 1.8}px)`;
    model.append(slice);
  }
  const back = document.createElement('div');
  back.className = 'css-back';
  back.innerHTML = '<div class="camera-island"><i></i><i></i><i></i><b></b><small></small></div><div class="device-mark"></div>';
  back.insertAdjacentHTML('beforeend', '<div class="pixel-camera"><i></i><i></i><i></i><b></b></div><div class="pixel-mark">G</div>');
  const display = document.createElement('div');
  display.className = 'css-display';
  display.append(phoneScreen.canvas);

  model.append(back, display);
  for (const [y, size] of [[18, 5], [28, 8], [39, 8]]) {
    const button = document.createElement('div');
    button.className = 'css-side';
    button.style.top = y + '%';
    button.style.height = size + '%';
    model.append(button);
  }
  rig.append(model);
  mount.append(rig);
  let stageHeight = mount.clientHeight;
  new ResizeObserver(([entry]) => { stageHeight = entry.contentRect.height; }).observe(mount);
  const pose = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const rollAxis = new THREE.Vector3(0, 0, 1);
  const corner = new THREE.Vector3();
  animatePhone((orientation, lift, now) => {
    phoneScreen.update(now);
    pose.set(-orientation.x, orientation.y, -orientation.z, orientation.w);
    let bottom = 0;
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        for (const z of [-12, 12]) {
          corner.set(x * stageHeight * .1615, y * stageHeight * .323, z);
          corner.applyQuaternion(pose).applyAxisAngle(rollAxis, .234);
          bottom = Math.max(bottom, corner.y * 1150 / (1150 - corner.z));
        }
      }
    }
    const floor = stageHeight * .41 - bottom - 4 - lift * 45;
    rig.style.transform = `translate(-50%, calc(-50% + ${floor}px)) rotateZ(.234rad)`;
    matrix.makeRotationFromQuaternion(pose);
    model.style.transform = `matrix3d(${matrix.elements.join(',')})`;
  });
}

function animatePhone(render) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const target = new THREE.Quaternion().setFromEuler(new THREE.Euler(.09, Math.PI - .36, 0));
  const orientation = target.clone();
  const change = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const axes = {
    ArrowLeft: new THREE.Vector3(0, -1, 0),
    ArrowRight: new THREE.Vector3(0, 1, 0),
    ArrowUp: new THREE.Vector3(-1, 0, 0),
    ArrowDown: new THREE.Vector3(1, 0, 0),
  };
  const up = axes.ArrowRight;
  const roll = new THREE.Vector3(0, 0, 1);
  let drag;
  let resumeSpinAt = 0;
  let elapsed = 0;
  let last = performance.now();

  // The center tumbles the phone. Following the rim rolls it around the viewing axis.
  function projectPointer(event, bounds, vector) {
    const radius = Math.min(bounds.width, bounds.height) * .38;
    const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
    const y = (bounds.top + bounds.height / 2 - event.clientY) / radius;
    return vector.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).normalize();
  }

  mount.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const bounds = mount.getBoundingClientRect();
    drag = { id: event.pointerId, bounds, point: projectPointer(event, bounds, new THREE.Vector3()) };
    mount.setPointerCapture(event.pointerId);
  });
  mount.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    projectPointer(event, drag.bounds, point);
    change.setFromUnitVectors(drag.point, point);
    target.premultiply(change).normalize();
    drag.point.copy(point);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    mount.addEventListener(type, event => {
      if (drag?.id === event.pointerId) drag = null;
    });
  }
  function rotatePhone(axis, rollOnly = false) {
    const sign = ['ArrowRight', 'ArrowDown'].includes(axis) ? 1 : -1;
    change.setFromAxisAngle(rollOnly ? roll : axes[axis], rollOnly ? -.22 * sign : .22);
    target.premultiply(change).normalize();
    resumeSpinAt = performance.now() + 2800;
  }

  mount.addEventListener('keydown', event => {
    if (!Object.hasOwn(axes, event.key)) return;
    event.preventDefault();
    rotatePhone(event.key, event.shiftKey);
  });
  for (const button of document.querySelectorAll('[data-phone-axis]')) {
    button.addEventListener('click', () => rotatePhone(button.dataset.phoneAxis));
  }

  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(mount);
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    if (!visible || document.hidden) return;
    if (!reducedMotion.matches && !drag && now >= resumeSpinAt) {
      elapsed += dt;
      target.multiply(change.setFromAxisAngle(up, dt * .27)).normalize();
    }
    orientation.slerp(target, 1 - Math.exp(-12 * dt));
    render(orientation, Math.sin(elapsed * 1.4) * .064, now);
  }
  requestAnimationFrame(tick);
}


function createPhoneScreen() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 1056 });
  const ctx = canvas.getContext('2d', { alpha: false });
  const { width, height } = canvas;
  const formatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const frames = [];
  let order = [];
  let current;
  let previous;
  let changedAt = -Infinity;
  let lastDraw = -Infinity;
  let lastTime;
  let lastMinute = -1;
  let lastTheme;
  const interval = 3000;
  const fadeTime = 550;
  let fallback;

  function load(src, onReady) {
    const image = new Image();
    image.src = src;
    image.decode().then(() => onReady(image), () => {});
  }
  load('/iphone-screen.svg', image => { fallback = image; lastTime = undefined; });
  for (const item of document.querySelectorAll('[data-dashboard]')) {
    load(item.dataset.dashboard, image => frames.push(image));
  }

  function nextFrame() {
    if (!order.length) {
      order = frames.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (order.length > 1 && order.at(-1) === current) [order[0], order[order.length - 1]] = [order.at(-1), order[0]];
    }
    return order.pop();
  }

  function hasFurBabyHeader(image) {
    return image?.src.endsWith('/dashboard-furbaby-social.webp');
  }

  function drawFrame(image) {
    if (!image) return;
    const trimTop = hasFurBabyHeader(image) ? Math.round(image.naturalHeight * .055) : 0;
    const contentHeight = image.naturalHeight - trimTop;
    const statusHeight = trimTop ? 64 : 0;
    // Fit EdBreak to both dimensions so the wider Education panel stays in view.
    const fitEdBreak = image.src.endsWith('/dashboard-edbreak.webp');
    const scale = Math.max(width / image.naturalWidth, (height - statusHeight) / contentHeight);
    const w = fitEdBreak ? width : image.naturalWidth * scale;
    const h = fitEdBreak ? height : contentHeight * scale;
    if (trimTop) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, statusHeight);
    }
    ctx.drawImage(image, 0, trimTop, image.naturalWidth, contentHeight,
      (width - w) / 2, statusHeight, w, h);
  }

  function update(now) {
    if (frames.length && (!current || now - changedAt >= interval && frames.length > 1)) {
      previous = current || fallback;
      current = nextFrame();
      changedAt = now;
    }
    const light = document.documentElement.classList.contains('light');
    const minute = Math.floor(Date.now() / 60000);
    const progress = previous && !reduceMotion.matches ? Math.min(1, (now - changedAt) / fadeTime) : 1;
    if (progress === 1 && !previous && lastTime && lastMinute === minute && lastTheme === light && lastDraw >= changedAt) return false;
    if (progress < 1 && now - lastDraw < 24) return false;

    ctx.fillStyle = '#10182a';
    ctx.fillRect(0, 0, width, height);
    drawFrame(current || fallback);
    if (progress < 1) {
      ctx.globalAlpha = 1 - progress * progress * (3 - 2 * progress);
      drawFrame(previous);
      ctx.globalAlpha = 1;
    } else {
      previous = undefined;
    }

    const statusInk = hasFurBabyHeader(current) ? '#231a2a' : '#f7faff';
    const statusShade = ctx.createLinearGradient(0, 0, 0, 94);
    statusShade.addColorStop(0, 'rgba(5, 8, 15, .82)');
    statusShade.addColorStop(1, 'rgba(5, 8, 15, 0)');
    if (!hasFurBabyHeader(current)) {
      ctx.fillStyle = statusShade;
      ctx.fillRect(0, 0, width, 94);
    }
    ctx.fillStyle = statusInk;
    ctx.font = '600 23px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    if (!lastTime || lastMinute !== minute) lastTime = formatter.format(new Date());
    ctx.fillText(lastTime, 34, 45);
    ctx.fillStyle = '#050609';
    ctx.beginPath();
    if (light) ctx.arc(256, 44, 10, 0, Math.PI * 2);
    else ctx.roundRect(193, 30, 126, 28, 14);
    ctx.fill();
    ctx.strokeStyle = statusInk;
    ctx.lineWidth = 2;
    ctx.strokeRect(432, 38, 33, 14);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(435, 41, 24, 8);
    ctx.fillRect(467, 42, 3, 6);

    lastDraw = now;
    lastMinute = minute;
    lastTheme = light;
    return true;
  }

  update(performance.now());
  return { canvas, update };
}
