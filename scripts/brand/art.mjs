// Рисунок значка «Самобранки»: навес рыночного прилавка и плетёная корзина с продуктами.
// Всё нарисовано кодом (плоские фигуры, без чужих картинок), поэтому значок можно пересобрать скриптом `scripts/make-icons.mjs`.
// Каждая функция возвращает готовый самостоятельный SVG 512×512 без прозрачности и без скруглений (углы iOS режет сам).

const f1 = (n) => Math.round(n * 10) / 10;

export const COLORS = {
  cream: "#f6ead2",
  awningRed: "#d63b2b",
  awningCream: "#fff6e2",
};

/* ---------- тент ---------- */
/** Тент из шести полос с «фестонами». `bleed` — полосы и фон тянутся далеко за края (для значка Android с маской). */
function awningBg(bleed) {
  const w = 512 / 6;
  const from = bleed ? -4 : 0, to = bleed ? 10 : 6;
  const top = bleed ? -600 : 0;
  let stripes = "";
  for (let i = from; i < to; i++) {
    const x0 = f1(i * w), x1 = f1((i + 1) * w);
    const red = ((i % 2) + 2) % 2 === 0;
    stripes += `<path d="M${x0} ${top}H${x1}V148A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${x0} 148Z" fill="${red ? COLORS.awningRed : COLORS.awningCream}"/>`;
  }
  const [x, y, ww, hh] = bleed ? [-600, -600, 1712, 1712] : [0, 0, 512, 512];
  const [sx, sw] = bleed ? [-600, 1712] : [0, 512];
  return `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9efd9"/><stop offset="1" stop-color="#f0dcb6"/></linearGradient><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2a12" stop-opacity=".3"/><stop offset="1" stop-color="#5b2a12" stop-opacity="0"/></linearGradient></defs><rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="url(#bg)"/><rect x="${sx}" y="150" width="${sw}" height="70" fill="url(#shade)"/>${stripes}`;
}

/* ---------- корзина ---------- */
const BODY = "M116 280H396C396 362 372 410 336 430Q322 438 302 438H210Q190 438 176 430C140 410 116 362 116 280Z";
const WICKER = { base: "#e0b06a", dark: "#9c6a2b", rim: "#d3a05c", tick: "#6b4210" };

function basket({ base, dark, rim, tick } = WICKER) {
  let r = "";
  for (let row = 0; row < 7; row++) {
    const y = 298 + row * 24;
    const off = row % 2 ? 22 : 0;
    for (let x = 96 - 44 + off; x < 420; x += 44) r += `<rect x="${x}" y="${y}" width="40" height="19" rx="9" fill="${base}"/>`;
  }
  let ticks = "";
  for (let x = 124; x < 400; x += 22) ticks += `<path d="M${x} 270l9 20" stroke="${tick}" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>`;
  return `<ellipse cx="256" cy="440" rx="124" ry="13" fill="#2a0c05" opacity=".22"/><defs><clipPath id="bc"><path d="${BODY}"/></clipPath><linearGradient id="bsh" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#5a3508" stop-opacity="0"/><stop offset="1" stop-color="#5a3508" stop-opacity=".26"/></linearGradient></defs><g clip-path="url(#bc)"><path d="${BODY}" fill="${dark}"/>${r}<path d="${BODY}" fill="url(#bsh)"/></g><rect x="102" y="262" width="308" height="38" rx="19" fill="${rim}"/>${ticks}<rect x="118" y="268" width="276" height="6" rx="3" fill="#fff" opacity=".28"/>`;
}

/* ---------- продукты ---------- */
const star5 = (cx, cy, ro, ri, rot = -90) => {
  let p = "";
  for (let i = 0; i < 10; i++) {
    const a = ((rot + i * 36) * Math.PI) / 180, rr = i % 2 ? ri : ro;
    p += `${i ? "L" : "M"}${f1(cx + Math.cos(a) * rr)} ${f1(cy + Math.sin(a) * rr)}`;
  }
  return p + "Z";
};

const tomato = (cx, cy, r, fillC, shade, leafC = "#3f8a2f") =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${f1(r * 0.9)}" fill="${shade}"/><ellipse cx="${f1(cx - r * 0.05)}" cy="${f1(cy - r * 0.08)}" rx="${f1(r * 0.93)}" ry="${f1(r * 0.82)}" fill="${fillC}"/><ellipse cx="${f1(cx - r * 0.38)}" cy="${f1(cy - r * 0.34)}" rx="${f1(r * 0.2)}" ry="${f1(r * 0.1)}" transform="rotate(-35 ${f1(cx - r * 0.38)} ${f1(cy - r * 0.34)})" fill="#fff" opacity=".5"/><path d="${star5(cx, f1(cy - r * 0.72), r * 0.34, r * 0.12)}" fill="${leafC}"/><rect x="${f1(cx - r * 0.04)}" y="${f1(cy - r * 1.0)}" width="${f1(r * 0.08)}" height="${f1(r * 0.22)}" rx="2" fill="${leafC}"/>`;

const hexPath = (cx, cy, r) => {
  let p = "";
  for (let i = 0; i < 6; i++) {
    const a = ((60 * i - 30) * Math.PI) / 180;
    p += `${i ? "L" : "M"}${f1(cx + Math.cos(a) * r)} ${f1(cy + Math.sin(a) * r)}`;
  }
  return p + "Z";
};

/** Мёд: стеклянная банка с тканевой крышкой в клетку, бечёвка, этикетка с сотой. */
function honey(cx, top) {
  const jx = cx - 42, jy = top + 34;
  let skirt = `M${cx - 52} ${top + 36}H${cx + 52}`;
  for (let i = 0; i < 5; i++) skirt += "a10.4 10.4 0 0 1 -20.8 0";
  skirt += "Z";
  const dome = `M${cx - 46} ${top + 40}Q${cx - 50} ${top + 6} ${cx - 18} ${top + 3}H${cx + 18}Q${cx + 50} ${top + 6} ${cx + 46} ${top + 40}Z`;
  let check = "";
  for (let i = -4; i <= 4; i++) check += `<rect x="${cx + i * 14 - 3.5}" y="${top}" width="7" height="60" fill="#d63b2b" opacity=".55"/>`;
  for (let j = 0; j < 5; j++) check += `<rect x="${cx - 56}" y="${top + 2 + j * 14 - 3.5}" width="112" height="7" fill="#d63b2b" opacity=".55"/>`;
  return `<defs><linearGradient id="hj" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcc752"/><stop offset="1" stop-color="#d98209"/></linearGradient><clipPath id="hc"><path d="${dome}"/><path d="${skirt}"/></clipPath></defs><rect x="${jx - 3}" y="${jy - 2}" width="90" height="102" rx="23" fill="#a85d06"/><rect x="${jx}" y="${jy}" width="84" height="96" rx="20" fill="url(#hj)"/><rect x="${jx + 10}" y="${jy + 24}" width="7" height="46" rx="3.5" fill="#fff" opacity=".5"/><rect x="${cx - 26}" y="${jy + 22}" width="52" height="36" rx="8" fill="#fff4dc"/><path d="${hexPath(cx, jy + 40, 11)}" fill="#f0a419" stroke="#b86a08" stroke-width="2.2" stroke-linejoin="round"/><g clip-path="url(#hc)"><rect x="${cx - 60}" y="${top}" width="120" height="64" fill="#fff6e2"/>${check}</g><rect x="${cx - 49}" y="${top + 36}" width="98" height="5.5" rx="2.7" fill="#8a5a2a"/><circle cx="${cx + 18}" cy="${top + 39}" r="5" fill="#8a5a2a"/><path d="M${cx + 18} ${top + 42}q4 12 12 14M${cx + 18} ${top + 42}q-2 12 -8 15" stroke="#8a5a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

/** Укроп: ветка с пёрышками. */
function dill(x, y, len, rot, c = "#4f9d3f", c2 = "#8cc760") {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})" fill="none" stroke-linecap="round"><path d="M0 0L0 ${-len}" stroke="${c}" stroke-width="4"/>`;
  for (let i = 1; i <= 6; i++) {
    const yy = f1(-len * (i / 7)), l = f1(24 * (1.12 - (i / 7) * 0.6));
    s += `<path d="M0 ${yy}l${-l} ${f1(-l * 0.7)}M0 ${yy}l${l} ${f1(-l * 0.7)}" stroke="${i % 2 ? c : c2}" stroke-width="3.2"/><path d="M0 ${f1(yy - 6)}l${f1(-l * 0.6)} ${f1(-l * 0.5)}M0 ${f1(yy - 6)}l${f1(l * 0.6)} ${f1(-l * 0.5)}" stroke="${c2}" stroke-width="2.6"/>`;
  }
  return s + "</g>";
}

const scallion = (x, y, L, rot) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-6" y="${f1(-L * 0.36)}" width="12" height="${f1(L * 0.36)}" rx="5" fill="#eef3d4"/><path d="M-6 ${f1(-L * 0.34)}C-10 ${f1(-L * 0.7)} -4 ${f1(-L * 0.92)} 0 ${-L}C4 ${f1(-L * 0.92)} 10 ${f1(-L * 0.7)} 6 ${f1(-L * 0.34)}Z" fill="#3f9140"/><path d="M0 ${f1(-L * 0.4)}L0 ${f1(-L * 0.9)}" stroke="#8fcf6a" stroke-width="2.5" stroke-linecap="round"/></g>`;

function broccoli(cx, cy, r) {
  const c = [[-0.58, 0.12, 0.5], [0, -0.3, 0.62], [0.58, 0.12, 0.5], [-0.28, 0.4, 0.46], [0.3, 0.42, 0.46]];
  let shade = "", main = "", hi = "";
  c.forEach(([dx, dy, k]) => {
    const x = f1(cx + dx * r), y = f1(cy + dy * r), rr = f1(k * r);
    shade += `<circle cx="${x}" cy="${f1(y + r * 0.06)}" r="${rr}" fill="#1f6428"/>`;
    main += `<circle cx="${x}" cy="${y}" r="${rr}" fill="#3a9a3e"/>`;
    hi += `<circle cx="${f1(x - rr * 0.3)}" cy="${f1(y - rr * 0.3)}" r="${f1(rr * 0.2)}" fill="#7fcf6e" opacity=".85"/><circle cx="${f1(x + rr * 0.25)}" cy="${f1(y + rr * 0.1)}" r="${f1(rr * 0.12)}" fill="#7fcf6e" opacity=".6"/>`;
  });
  return `<path d="M${f1(cx - r * 0.3)} ${f1(cy + r * 0.4)}L${f1(cx - r * 0.22)} ${f1(cy + r * 1.5)}H${f1(cx + r * 0.22)}L${f1(cx + r * 0.3)} ${f1(cy + r * 0.4)}Z" fill="#a8cf72"/><path d="M${f1(cx - r * 0.1)} ${f1(cy + r * 0.5)}V${f1(cy + r * 1.5)}" stroke="#86b055" stroke-width="${f1(r * 0.12)}" stroke-linecap="round"/>${shade}${main}${hi}`;
}

const fish = (cx, cy, s, rot) =>
  `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})"><path d="M52 -6L108 -40Q96 0 108 40L52 6Z" fill="#4f7391"/><path d="M60 -3L96 -26Q88 0 96 26L60 3Z" fill="#7fa3bf"/><path d="M-34 -30Q0 -56 36 -22L20 -20Z" fill="#46688a"/><path d="M-74 0C-58 -38 18 -42 56 -8L56 8C18 42 -58 38 -74 0Z" fill="#b5c7d6"/><path d="M-74 0C-58 -38 18 -42 56 -8L56 -2C10 -20 -52 -16 -74 0Z" fill="#5f84a3"/><path d="M-72 4C-52 22 16 30 56 6L56 8C18 42 -58 38 -74 0Z" fill="#e7eff5"/><g stroke="#8aa5bb" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M-6 -8q8 8 0 16"/><path d="M12 -10q8 10 0 20"/><path d="M30 -8q7 8 0 16"/><path d="M-24 -6q7 7 0 14"/></g><path d="M-40 -20Q-52 0 -40 20" stroke="#d2493a" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="-56" cy="-7" r="6.5" fill="#fff"/><circle cx="-55" cy="-6" r="3.8" fill="#1d2a36"/></g>`;

function egg(cx, cy, r, c, shade, speck, rot = 0) {
  const k = (n) => f1(n * r);
  const p = `M0 ${k(-1.15)}C${k(0.75)} ${k(-1.15)} ${k(0.98)} ${k(0.1)} ${k(0.88)} ${k(0.55)}C${k(0.74)} ${k(1.02)} ${k(0.36)} ${k(1.15)} 0 ${k(1.15)}C${k(-0.36)} ${k(1.15)} ${k(-0.74)} ${k(1.02)} ${k(-0.88)} ${k(0.55)}C${k(-0.98)} ${k(0.1)} ${k(-0.75)} ${k(-1.15)} 0 ${k(-1.15)}Z`;
  let dots = "";
  if (speck) [[-0.2, 0.2], [0.3, 0.45], [0.1, -0.35], [-0.35, 0.6], [0.4, -0.05]].forEach(([dx, dy]) => (dots += `<circle cx="${k(dx)}" cy="${k(dy)}" r="${f1(r * 0.05)}" fill="${speck}" opacity=".7"/>`));
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="${p}" fill="${shade}"/><path d="${p}" fill="${c}" transform="translate(${k(-0.05)} ${k(-0.06)}) scale(.92)"/>${dots}<ellipse cx="${k(-0.38)}" cy="${k(-0.5)}" rx="${k(0.13)}" ry="${k(0.3)}" transform="rotate(18 ${k(-0.38)} ${k(-0.5)})" fill="#fff" opacity=".6"/></g>`;
}

/* ---------- сборка ---------- */
/** Корзина с продуктами: мёд, рыбка, брокколи, яйца, укроп с зелёным луком, помидор. Вставляется в рамку 512×512. */
function fullGlyph() {
  const produce =
    `${dill(150, 280, 134, -24)}${dill(176, 280, 112, 6)}${scallion(128, 282, 112, -38)}` +
    `${honey(252, 130)}` +
    `${fish(356, 214, 0.82, -32)}` +
    `${broccoli(172, 222, 44)}` +
    `${egg(256, 250, 24, "#fff3df", "#dcc08e", null, -8)}${egg(300, 256, 22, "#d99f68", "#a76a3a", "#7a4520", 10)}` +
    `${tomato(366, 256, 33, "#ee4a30", "#b82413")}`;
  return `<g transform="translate(256 394) scale(.9) translate(-256 -340)"><g transform="translate(256 270) scale(1.1) translate(-256 -270)">${produce}</g>${basket()}</g>`;
}

/** Упрощённая версия для вкладки браузера и мелких размеров (16–40 px): тент, корзина и три цветных пятна. */
function miniParts() {
  let a = "";
  for (let i = 0; i < 4; i++) {
    const x0 = i * 128, x1 = (i + 1) * 128;
    a += `<path d="M${x0} 0H${x1}V150A64 64 0 0 1 ${x0} 150Z" fill="${i % 2 ? COLORS.awningCream : COLORS.awningRed}"/>`;
  }
  const bg = `<rect width="512" height="512" fill="#f3e2bd"/>${a}`;
  const glyph =
    `<rect x="170" y="196" width="110" height="130" rx="26" fill="#a85d06"/><rect x="178" y="204" width="94" height="118" rx="20" fill="#f0a419"/><rect x="164" y="170" width="122" height="46" rx="16" fill="#d63b2b"/>` +
    `<circle cx="132" cy="330" r="52" fill="#2f8a36"/><circle cx="172" cy="312" r="46" fill="#3a9a3e"/>` +
    `<path d="M300 332L372 250L398 276L330 352Z" fill="#6f95b4"/><path d="M372 250L426 240L408 296L398 276Z" fill="#4f7391"/>` +
    `<path d="M96 330H416C416 410 388 462 352 478H160C124 462 96 410 96 330Z" fill="#c98f45"/><rect x="84" y="316" width="344" height="40" rx="20" fill="#e2b365"/><path d="M130 392H382M146 430H366" stroke="#8d5a1d" stroke-width="12" stroke-linecap="round"/>`;
  return { bg, glyph };
}

const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${inner}</svg>`;

/** Значок целиком (iPhone, Android, вкладка): подробный рисунок. */
export const fullSvg = () => wrap(`${awningBg(false)}${fullGlyph()}`);
/** Значок для мелких размеров. */
export const miniSvg = () => {
  const { bg, glyph } = miniParts();
  return wrap(`${bg}${glyph}`);
};
/** Значок для Android с маской (круг, «капля»): рисунок уменьшен, фон и тент тянутся за края. */
export const maskableSvg = () => wrap(`<g transform="translate(256 256) scale(.8) translate(-256 -256)">${awningBg(true)}${fullGlyph()}</g>`);
