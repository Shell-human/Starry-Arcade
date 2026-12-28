/** Local lens regression. Use HOST=http://127.0.0.1:15929 node qa/chase_view.cjs.
 * This exercises the actual canvas in a browser without opening a live room.
 * qa/racing_manual.cjs and qa/tiny_play.cjs exercise the network and controls. */
const { run, seat, assert, out, host, failure } = require('./play_local.cjs');
const fs = require('node:fs');
const path = require('node:path');

async function play(browser) {
  const p = await seat(browser, 'desktop');
  await p.goto(host + '/health');
  const shots = await p.evaluate(async () => {
    const src = '/static/packs/sports/webracing/src/';
    const [{ Renderer }, { createRace, hashState }, { TRACK_KEYS }, { step }, { pointAt }] =
      await Promise.all(
        ['render/renderer', 'game/state', 'game/tracks', 'game/sim', 'game/path'].map(
          (key) => import(src + key + '.js'),
        ),
      );
    const cv = document.createElement('canvas');
    document.body.replaceChildren(cv);
    const render = new Renderer(cv);
    const snapshots = [],
      results = [];
    const check = (ok, label) => {
      if (!ok) throw new Error(label);
    };
    const picture = (tag) => snapshots.push([tag, cv.toDataURL('image/jpeg', 0.91).split(',')[1]]);
    const canvas = (w, h, d) => {
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      cv.width = w * d;
      cv.height = h * d;
    };
    const show = (s, seat, extra = {}) => {
      const before = hashState(s);
      render.draw(s, { seat, ...extra });
      check(before === hashState(s), 'presentation changed physics');
      const car = s.cars[seat],
        ahead = (d, r) =>
          render.toScreen(
            car.x + Math.cos(car.angle) * d - Math.sin(car.angle) * r,
            car.y + Math.sin(car.angle) * d + Math.cos(car.angle) * r,
          );
      const nose = ahead(14, 0),
        bumper = ahead(-14, 0);
      check(
        Math.abs(nose.x - cv.width / 2) < 1e-5 && bumper.y > nose.y && bumper.y < cv.height * 0.9,
        'car not facing up',
      );
      check(ahead(52, -27).x < bumper.x && ahead(52, 27).x > bumper.x, 'reversed controls');
    };
    // Test with high-contrast alternating start squares on the actual canvas,
    // not only the projection of an abstract point.
    const start = (s) => {
      const a = pointAt(s.track.path, 0);
      const samples = [];
      for (let i = 0; i < 8; i++) {
        const offset = ((i - 3.5) * s.track.width) / 4;
        const pt = render.toScreen(a.x - a.ty * offset, a.y + a.tx * offset);
        if (pt.x <= 1 || pt.x >= cv.width - 1 || pt.y < cv.height * 0.19 || pt.y >= cv.height - 1) continue;
        const rgb = render.ctx.getImageData(Math.round(pt.x), Math.round(pt.y), 1, 1).data;
        const l = (rgb[0] + rgb[1] + rgb[2]) / 3;
        samples.push(i % 2 ? l < 95 : l > 185);
      }
      check(samples.filter(Boolean).length >= 4, 'start pattern did not follow camera');
    };
    for (const track of TRACK_KEYS)
      for (const direction of ['forward', 'reverse']) {
        const s = createRace({ track, direction, mode: 'classic', humans: [false, false, false, false] });
        const tag = track + '-' + direction;
        canvas(879, 557, 1);
        show(s, 0, { cut: true });
        start(s);
        const table = render.ground;
        check(table.reverse === (direction === 'reverse'), 'stale course direction');
        if (direction === 'forward' && track === 'breakfast') picture(tag + '-grid');
        canvas(328, 425, 2);
        show(s, 0);
        start(s);
        if (direction === 'reverse' && track === 'studio') picture(tag + '-phone');
        // Follow different seats and cut back in the same replay.
        for (let t = 0; t < 410; t++) {
          step(s, []);
          if (t % 10 !== 0) continue;
          const position = (t / 10) % 4;
          if (t === 220) canvas(742, 236, 1);
          if (t === 310) canvas(340, 468, 2);
          show(s, position, {
            cut: t % 40 === 0,
            reduced: t % 80 === 20,
            watching: true,
            replay: true,
            hints: t % 30 !== 0,
          });
          check(render.ground === table, 'rebuilt track on seat change');
        }
        if (direction === 'forward') picture(tag + '-race');
        // The old edge-of-table camera clamped at the map border. An off-line
        // turn, including a complete U-turn, should remain driver-relative.
        for (const obs of s.track.props) {
          const car = s.cars[0],
            q = pointAt(s.track.path, obs.at * s.track.path.total - 89);
          Object.assign(car, { x: q.x, y: q.y, angle: Math.atan2(q.ty, q.tx) });
          for (let i = 0; i < 8; i++) {
            car.angle += Math.PI / 4;
            show(s, 0, { cut: true, hints: false });
          }
        }
        // Rewind a replay, then make two still frames. No stale tyre marks,
        // horizon seams, missing canvas pixels or residual screen shake.
        const rewind = createRace({ track, direction, mode: 'collect' });
        render.knock(175);
        show(rewind, 0, { cut: true, reduced: true });
        const one = render.ctx.getImageData(0, 0, cv.width, cv.height).data;
        show(rewind, 0, { reduced: true });

        const pixels = render.ctx.getImageData(0, 0, cv.width, cv.height).data;
        // Canvas implementations can switch rasterizers on readback. Permit
        // sub-channel rounding and a few antialiased edges, not geometry drift.
        let delta = 0,
          large = 0;
        for (let i = 0; i < pixels.length; i++) {
          const d = Math.abs(one[i] - pixels[i]);
          delta += d;
          if (d > 32) large++;
        }
        check(delta / pixels.length < 0.22 && large / pixels.length < 0.0001, tag + ' still frame changed');
        results.push(tag);
        let transparent = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 250) transparent++;
        check(transparent === 0, 'transparent rows in ground projection');
      }
    render.dispose();
    check(!render.cam && !render.ground && !render.layer, 'stale rendering resources');
    return { snapshots, results };
  });
  for (const [name, data] of shots.snapshots)
    fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(data, 'base64'));
  assert.equal(shots.results.length, 12);
  console.log(
    'Chase views OK',
    shots.results.length,
    'directions and tracks,',
    shots.snapshots.length,
    'screenshots',
  );
  await p.dispose();
}
run(play, { args: ['--disable-webgl'] }).catch(failure);
