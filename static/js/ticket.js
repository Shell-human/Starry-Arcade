/* Same-origin, local rendering. Use only the public invite payload and the
 * cover atlas. No player names, chat, join credentials or game state. */
window.makeRoomTicket = async (key, code, qr) => {
  'use strict';
  const { text, block, spark, dot } = HallPrints;
  const source = Lounge.coverSource(key);
  const game = Lounge.find(key);
  if (!source || !game || !qr) throw Error('Missing cover');
  const load = (url) =>
    new Promise((resolve, reject) => {
      const im = new Image();
      const timeout = setTimeout(() => reject(new Error('封面加载超时')), 12000);
      im.onload = () => {
        clearTimeout(timeout);
        resolve(im);
      };
      im.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('封面加载中断'));
      };
      im.src = url;
    });
  const atlas = await load(source.url);
  const hues = {
    arcade: ['#17295b', '#0b1637', '#426bdf', '#7bfcf0'],
    cards: ['#312669', '#131936', '#7a5ce0', '#c1b9ff'],
    classic: ['#392255', '#171633', '#ad588f', '#ffe097'],
    party: ['#402267', '#171738', '#b94691', '#ffb3ca'],
  };
  const [dusk, night, glow, accent] = hues[game.cat] || hues.cards;
  const page = document.createElement('canvas');
  page.width = 1080;
  page.height = 1350;
  const c = page.getContext('2d', { alpha: false });
  const tau = 2 * Math.PI;
  const sky = c.createLinearGradient(0, 0, 190, 1100);
  sky.addColorStop(0, dusk);
  sky.addColorStop(1, night);
  c.fillStyle = sky;
  c.fillRect(0, 0, 1080, 1350);
  function halo(x, y, r, color) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  halo(492, 320, 510, glow + 'aa');
  halo(106, 994, 540, glow + '59');
  halo(940, 1065, 655, accent + '1c');
  // A fixed star field for each cover. No external fonts or image services.
  const seed = game.key.length * 17 + game.key.charCodeAt(1) * 11;
  for (let i = 1; i < 200; i++) {
    const x = (i * 271.3 + seed) % 1080,
      y = (i * i * 2.61 + i * 117.31 + seed) % 1330;
    if (y < 133) continue;
    dot(c, x, y, 0.75 + (i % 5) * 0.47, i % 3 === 2 ? accent + '91' : '#e0efff66');
  }
  // Draw the hall's mint star mark from the same geometry as star.svg.
  c.save();
  c.translate(68, 58);
  c.scale(1.65, 1.65);
  block(c, 0, 0, 40, 40, 12, '#71efce');
  c.fillStyle = '#142545';
  c.fill(new Path2D('M20 4 Q23 15 35 17 Q26 20 28 33 Q20 26 12 33 Q14 21 5 17 Q17 15 20 4'));
  dot(c, 17, 20, 2, '#71efce');
  dot(c, 23, 20, 2, '#71efce');
  c.restore();
  text(c, '星夜游戏厅', 155, 90, 42, 830, '#f4f8ff');
  block(c, 788, 57, 222, 68, 34, '#ffffff0d', accent + '7d');
  spark(c, 825, 92, 13, accent);
  text(c, '好友邀请', 912, 91, 32, 760, accent, 'center');
  c.save();
  c.translate(540, 357);
  c.rotate(-0.225);
  for (const [w, h, t] of [
    [463, 125, 0],
    [526, 148, 0.13],
  ]) {
    c.beginPath();
    c.ellipse(0, 0, w, h, t, 0, tau);
    c.strokeStyle = accent + (t ? '32' : '6c');
    c.lineWidth = t ? 2 : 3;
    c.stroke();
  }
  for (const t of [0.17, 2.85, 5.3]) {
    dot(c, 463 * Math.cos(t), 125 * Math.sin(t), t === 0.17 ? 15 : 8, accent);
  }
  c.restore();
  for (const [x, y, r] of [
    [196, 240, 28],
    [123, 329, 10],
    [300, 500, 11],
    [825, 439, 24],
    [916, 472, 9],
    [906, 185, 11],
    [723, 537, 12],
  ]) {
    spark(c, x, y, r, r > 13 ? '#ffdf96' : '#f2fcff');
  }
  // Keep a clear margin around each cell to prevent neighbouring art leaking in.
  const art = document.createElement('canvas');
  art.width = art.height = 470;
  const ac = art.getContext('2d');
  const size = atlas.naturalWidth / source.columns;
  ac.imageSmoothingQuality = 'high';
  ac.drawImage(atlas, source.x * size + 1, source.y * size + 1, size - 2, size - 2, 0, 0, 470, 470);
  ac.globalCompositeOperation = 'destination-in';
  const feather = ac.createRadialGradient(235, 235, 192, 235, 235, 239);
  feather.addColorStop(0, 'black');
  feather.addColorStop(1, 'transparent');
  ac.fillStyle = feather;
  ac.fillRect(0, 0, 470, 470);
  c.save();
  c.globalCompositeOperation = 'screen';
  c.drawImage(art, 305, 111);
  c.restore();
  const title = Lounge.name(key);
  text(c, title, 540, 612, title.length >= 7 ? 84 : 98, 900, '#fffefd', 'center', 905);
  text(c, Lounge.tagline(key), 540, 718, 40, 570, '#d7e5ff', 'center', 900);
  // Cut ticket corners with a continuous perforation clear of the code.
  c.save();
  c.shadowBlur = 60;
  c.shadowOffsetY = 18;
  c.shadowColor = '#03061969';
  block(c, 54, 795, 972, 489, 54, '#f5f8ff');
  c.restore();
  dot(c, 536, 795, 21, night);
  dot(c, 536, 1284, 21, night);
  c.beginPath();
  c.setLineDash([10, 13]);
  c.moveTo(536, 838);
  c.lineTo(536, 1247);
  c.strokeStyle = '#bec8de';
  c.lineWidth = 3;
  c.stroke();
  c.setLineDash([]);
  // Draw integer pixels directly from the encoder, never resampling an SVG.
  const count = qr.getModuleCount(),
    step = Math.floor(436 / (count + 8));
  const left = Math.floor(294 - (count * step) / 2),
    top = Math.floor(1040 - (count * step) / 2);
  block(c, 80, 826, 430, 430, 33, '#ffffff');
  c.fillStyle = '#0b1832';
  for (let r = 0; r < count; r++)
    for (let col = 0; col < count; col++) {
      if (qr.isDark(r, col)) c.fillRect(left + col * step, top + r * step, step, step);
    }
  text(c, '房 间 码', 779, 898, 35, 775, '#53637d', 'center');
  const gap = code.length === 5 ? 78 : 92;
  c.fillStyle = '#19294a';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 ' + (code.length === 5 ? 96 : 112) + 'px ui-monospace,monospace';
  [...code].forEach((ch, i) => c.fillText(ch, 779 + (i - (code.length - 1) / 2) * gap, 1007));
  block(c, 611, 1090, 335, 3, 1, '#d4daeb');
  text(c, '相机扫码加入', 779, 1152, 37, 770, '#142747', 'center');
  text(c, '也可以在大厅输入房间码', 779, 1210, 29, 580, '#53637d', 'center', 429);
  return page.toDataURL('image/png');
};
