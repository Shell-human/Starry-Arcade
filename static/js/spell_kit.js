/* Eight original charms. The small playing pieces, target marks and the
 * two-cast preview use only the information already visible to this seat. */
window.SpellKit = (() => {
  'use strict';
  const spell = ['', '火龙', '幽灵', '好梦', '猫头鹰', '闪电', '飞雪', '火球', '药水'];
  const colors = [
    '',
    '#ff896e',
    '#c9a7ff',
    '#ffabd4',
    '#ffcd71',
    '#ffea6e',
    '#90e7ff',
    '#ffac5d',
    '#5cedbd',
  ];
  const star = (x, y, k = 1) =>
    `<path transform="translate(${x} ${y}) scale(${k})" fill="#fff5bd" d="M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9Z"/>`;
  const charms = [
    '',
    // A curled young dragon with an ember at the end of its tail.
    `<path fill="#993144" d="M50 50Q43 27 22 19Q27 30 23 41L16 50Q32 45 40 59Z"/>
     <path fill="#ffbc68" d="M25 23L29 38L24 44L43 49Z"/>
     <path fill="#ff784e" d="M62 50Q83 52 77 70C71 90 27 87 30 66C32 55 46 50 49 44Q40 35 31 32L45 31L42 15L56 26L74 18L70 34L83 44L76 54L57 48Q38 56 41 67Q45 80 62 69Q69 64 62 50Z"/>
     <path fill="#ffdb86" d="M49 48L42 44L43 50L33 49L36 54L27 57L33 60Q31 76 54 79Q37 74 43 63L52 55L68 52L54 44Z"/>
     <path fill="#b5323e" d="M44 27L55 34L50 39L40 34Z"/>
     <path fill="#6d1e34" d="M58 34L68 37L63 41Q59 41 58 34Z"/><path fill="#ffedb7" d="M61 35L66 36L63 38Z"/>
     <path fill="#ffe689" d="M20 55Q17 66 26 70Q29 64 20 55Z"/><path fill="#fff0c5" d="M49 27L44 16L55 26L52 30Z"/>`,
    `<path fill="#7147b7" d="M17 74L23 50Q25 20 49 19Q75 16 77 50L84 75L67 68Q62 92 51 79L43 71Q33 84 17 74Z"/>
     <path fill="#c6a6ff" d="M16 70L24 48Q26 18 49 16Q75 14 77 48L85 71L69 65Q62 85 51 74L42 65Q31 84 16 70Z"/>
     <path fill="#eee9ff" d="M19 65Q25 48 27 37C33 11 68 12 72 36Q62 29 57 40Q45 28 32 46Q30 62 19 65Z"/>
     <path fill="#312458" d="M33 47Q36 35 42 45Q46 55 39 56Q34 57 33 47M56 46Q60 35 65 45Q68 54 62 55Q57 56 56 46"/>
     <ellipse cx="50" cy="57" rx="4.5" ry="5" fill="#6a3485"/>
     <path stroke="#ff77ba" stroke-width="4" stroke-linecap="round" d="M30 56h4m31 0h4"/>${star(76, 22, 0.85)}`,
    `<path fill="#b74582" d="M58 16C9 10 3 83 51 86Q79 86 86 56C58 75 35 37 58 16Z"/>
     <path fill="#ff91c4" d="M58 15C17 10 5 68 38 79Q72 89 86 53C60 70 34 37 58 15Z"/>
     <path fill="#ffe1ef" d="M58 15Q29 16 24 44Q20 65 43 77Q17 46 58 15Z"/>
     <path d="M31 47Q36 55 42 47M47 60Q50 66 58 62" fill="none" stroke="#872f64" stroke-width="3" stroke-linecap="round"/>
     <circle cx="32" cy="56" r="4" fill="#ed6898"/>${star(69, 30, 1.65)}${star(78, 43, 0.63)}${star(27, 21, 0.5)}`,
    `<path fill="#a65832" d="M14 17L39 26Q50 23 61 26L86 17L78 41Q91 77 50 86Q10 77 22 40Z"/>
     <path fill="#ffc657" d="M14 14L39 24Q50 21 61 24L86 14L77 39Q92 74 50 82Q9 74 23 39Z"/>
     <path fill="#f1903a" d="M17 18L39 30H61L83 18L76 40L62 57Q51 50 38 57L23 40Z"/>
     <path fill="#ffe9a4" d="M38 52Q33 68 50 79Q67 68 62 52Z"/>
     <g stroke="#ffc05d" stroke-width="3" fill="none"><path d="M39 60L50 66L61 60M42 69L50 73L58 69"/></g>
     <g fill="#fff7cf"><circle cx="37" cy="44" r="15"/><circle cx="63" cy="44" r="15"/></g>
     <g fill="#4d2a50"><circle cx="37" cy="44" r="9"/><circle cx="63" cy="44" r="9"/></g>
     <g fill="white"><circle cx="34" cy="41" r="3"/><circle cx="60" cy="41" r="3"/></g>
     <path fill="#e67939" d="M43 54L50 63L57 54L50 50Z"/>`,
    `<path fill="#bb620c" d="M56 14L80 16L62 43H82L33 89L37 59H19L20 53L44 23Z"/>
     <path fill="#ffda3e" d="M44 14H80L59 39H82L30 85L40 53H18Z"/>
     <path fill="#fff7b9" d="M49 17H70L49 44H65L35 76L45 48H27Z"/>
     <path fill="#ffaf17" d="M45 48L40 53H18L27 48Z"/>${star(25, 28, 0.8)}${star(73, 68, 0.94)}${star(61, 79, 0.47)}`,
    (() => {
      const arms = Array.from(
        { length: 6 },
        (_, i) => `<g transform="rotate(${i * 60} 50 50)">
      <path fill="#4eadd6" d="M50 9L56 19L54 26L66 21L66 28L55 37L58 45H42L45 37L34 28V21L46 26L44 19Z"/>
      <path fill="#cdffff" d="M50 8L54 18L52 31L64 24V28L52 37L50 47L48 37L36 28V24L48 31L46 18Z"/>
      </g>`,
      ).join('');
      return (
        arms +
        '<path fill="#9ef1ff" d="M50 34L64 42V58L50 66L36 58V42Z"/><path fill="#248bbb" d="M50 40L59 45V55L50 60L41 55V45Z"/>' +
        star(50, 50, 0.9)
      );
    })(),
    `<path fill="#d0401a" d="M73 13Q74 31 82 45C106 109 0 98 21 51Q24 43 23 31Q32 31 35 42Q35 22 51 12Q48 27 55 29Q65 24 73 13Z"/>
     <path fill="#ff912b" d="M72 11Q70 31 80 45C99 94 1 92 23 49Q27 41 24 33Q32 35 35 47Q40 25 52 12Q49 26 55 33Q64 24 72 11Z"/>
     <path fill="#ffd05f" d="M61 33Q60 43 68 52C81 83 22 85 30 54L36 60Q36 43 49 33L51 50Z"/>
     <path fill="#fff6cf" d="M49 46Q47 59 56 57C70 80 32 82 39 62Z"/>${star(29, 25, 0.6)}`,
    `<path fill="#b5ffed" d="M39 22H61V41C91 54 79 86 50 86S9 54 39 41Z"/>
     <path fill="#2b797d" d="M43 24H57V45C85 59 70 82 50 82S15 59 43 45Z"/>
     <path fill="#36dca3" d="M27 57Q43 48 54 56T73 57Q76 79 50 81Q26 80 27 57Z"/>
     <path fill="#85ffbf" d="M28 57Q39 52 49 56Q67 65 73 56Q66 69 44 61Q34 58 28 63Z"/>
     <path stroke="#fffbe4" stroke-width="4" stroke-linecap="round" d="M33 56Q35 50 42 47" fill="none"/>
     <path fill="#f5bb64" d="M38 12H62L59 25H41Z"/><rect x="34" y="23" width="32" height="8" rx="4" fill="#baffed"/>
     <circle fill="#befde5" cx="49" cy="69" r="4"/>${star(74, 30, 0.8)}${star(60, 65, 0.52)}`,
  ];
  function symbol(n) {
    return `<svg class="dx-symbol" viewBox="0 0 100 100" aria-hidden="true">${charms[n]}</svg>`;
  }
  function impact(v, choice, i) {
    if (!choice || choice.type !== 'cast') return null;
    const n = choice.spell,
      me = v.seat,
      N = v.players.length,
      self = i === me;
    const left = i === (me + 1) % N,
      right = i === (me + N - 1) % N;
    if (
      !self &&
      (n === 1 || n === 2 || (n === 5 && (left || right)) || (n === 6 && left) || (n === 7 && right))
    ) {
      return { kind: 'hurt', label: n === 1 ? '命中时失去 1 至 3 点生命' : '命中时失去 1 点生命' };
    }
    if (self && [2, 3, 8].includes(n) && v.players[i].life < 6) {
      return { kind: 'heal', label: n === 3 ? '命中时回复 1 至 3 点生命' : '命中时回复 1 点生命' };
    }
    if (self && n === 4 && v.secretCount) return { kind: 'gain', label: '命中时获得一枚秘石' };
    return null;
  }
  // Uniform draws without replacement. Exclude only the failed calls known
  // to this player. For two identical calls there must be at least two copies.
  function count(n, r) {
    if (r < 0 || n < r) return 0;
    let result = 1;
    for (let i = 1; i <= r; i++) result = (result * (n + 1 - i)) / i;
    return Math.round(result);
  }
  function pair(v, a, b) {
    const can = v.odds.map((o) => (v.excluded?.includes(o.spell) ? 0 : o.unknown));
    const n = can.reduce((s, m) => s + m, 0),
      r = v.players[v.seat].rackCount;
    const x = can[a - 1],
      y = can[b - 1];
    const total = count(n, r);
    if (!total || !x || !y || r < 2 || b < a || v.castThisTurn > 3 || a < (v.chainMin || 1)) return null;
    const first = total - count(n - x, r);
    const both = a === b ? first - x * count(n - x, r - 1) : first - count(n - y, r) + count(n - x - y, r);
    return { chance: both / total, next: both / first, both, total };
  }
  return { spell, colors, symbol, impact, pair };
})();
