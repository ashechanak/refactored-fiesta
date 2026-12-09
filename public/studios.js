// Lesson diagrams use the same coordinate system on the server and in the browser.
const tau = 2 * Math.PI;
const grid = '<g class="plot-grid"><path d="M20 20H460 M20 60H460 M20 100H460 M20 140H460 M20 180H460 M20 20V180 M75 20V180 M130 20V180 M185 20V180 M240 20V180 M295 20V180 M350 20V180 M405 20V180 M460 20V180"/></g>';

function curve(steps, point) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const [x, y] = point(i / steps);
    points.push(x.toFixed(2) + ',' + y.toFixed(2));
  }
  return '<polyline class="plot-line" points="' + points.join(' ') + '"/>';
}

function harmonics(choice) {
  const [a, b] = [[2, 3], [3, 4], [5, 6]][choice];
  return {
    result: `x = sin(${a}t), y = cos(${b}t)`,
    description: `A closed curve with ${a} horizontal oscillations for every ${b} vertical oscillations.`,
    drawing: grid + curve(400, t => [240 + 220 * Math.sin(a * tau * t), 100 - 80 * Math.cos(b * tau * t)]),
  };
}

function standingWaves(choice) {
  const n = choice + 1;
  const wave = sign => curve(140, t => [28 + 424 * t, 100 - sign * 64 * Math.sin(n * Math.PI * t)]);
  const nodes = Array.from({ length: n + 1 }, (_, i) =>
    `<circle cx="${28 + 424 * i / n}" cy="100" r="5" class="plot-node"/>`).join('');
  return {
    result: ['1 loop · wavelength 2L', '2 loops · wavelength L', '3 loops · wavelength 2L/3'][choice],
    description: `A string of length L, fixed at both ends. Its two extreme positions form ${n} ${n === 1 ? 'loop' : 'loops'}. Dots mark stationary nodes.`,
    drawing: grid + '<path class="plot-axis" d="M28 100H452 M28 82v36 M452 82v36"/>' + wave(1) +
      '<g class="plot-ghost">' + wave(-1) + '</g>' + nodes + '<text class="plot-note" x="240" y="188" text-anchor="middle">String length L</text>',
  };
}

function atom(x, y, symbol) {
  const radius = symbol === 'H' ? 19 : 27;
  return `<circle class="atom-${symbol}" cx="${x}" cy="${y}" r="${radius}"/><text class="atom-label" x="${x}" y="${y}" dy=".34em" text-anchor="middle">${symbol}</text>`;
}

function molecules(choice) {
  const molecules = [
    { result: 'Water · bent, 104.5°', description: 'Two hydrogen atoms bond to oxygen at an angle of about 104.5 degrees.',
      bonds: 'M165 130L240 72L315 130', atoms: [[165,130,'H'],[240,72,'O'],[315,130,'H']] },
    { result: 'Carbon dioxide · linear, 180°', description: 'A carbon atom forms two double bonds with oxygen atoms in a straight line.',
      bonds: 'M115 94H365 M115 106H365', atoms: [[115,100,'O'],[240,100,'C'],[365,100,'O']] },
    { result: 'Hydrogen · single bond', description: 'Two hydrogen atoms share one pair of electrons in a single bond.',
      bonds: 'M186 100H294', atoms: [[186,100,'H'],[294,100,'H']] },
  ];
  const { result, description, bonds, atoms } = molecules[choice];
  return { result, description, drawing: grid + `<path class="plot-bond" d="${bonds}"/>` + atoms.map(args => atom(...args)).join('') };
}

const samples = [
  [74,77,'A'], [119,118,'A'], [153,62,'A'], [178,103,'A'], [203,153,'A'],
  [263,62,'B'], [289,120,'B'], [342,83,'B'], [375,136,'B'], [402,47,'B'],
];

function neighbours(choice) {
  const [x, y] = [[134,88], [244,86], [334,143]][choice];
  const distance = ([sx, sy]) => Math.hypot(sx - x, sy - y);
  const nearest = samples.reduce((best, sample) => distance(sample) < distance(best) ? sample : best);
  const [nx, ny, group] = nearest;
  const marks = samples.map(([sx, sy, label]) => label === 'A'
    ? `<circle cx="${sx}" cy="${sy}" r="6" fill="#8cdbcc"/>`
    : `<path d="M${sx} ${sy - 8}l8 8-8 8-8-8z" fill="#c3a9fa"/>`).join('');
  return {
    result: `Point ${choice + 1} belongs to group ${group}`,
    description: `Group A uses circles and group B uses diamonds. The new point, marked +, is closest to a sample in group ${group}.`,
    drawing: grid + `<path class="plot-axis dashed" d="M${x} ${y}L${nx} ${ny}"/>` + marks +
      `<circle class="plot-ring" cx="${nx}" cy="${ny}" r="13"/><path class="plot-line" d="M${x - 7} ${y}h14 M${x} ${y - 7}v14"/>` +
      '<text class="plot-note" x="240" y="190" text-anchor="middle">● Group A　 ◆ Group B　 + New point</text>',
  };
}

function binarySearch(choice) {
  const values = [4, 8, 12, 16, 20, 24, 28];
  const target = [4, 16, 28][choice];
  const checked = [];
  let low = 0, high = values.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    checked.push(values[mid]);
    if (values[mid] === target) break;
    if (values[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  const cells = values.map((value, i) => {
    const x = 30 + i * 61;
    const state = value === target ? 'found' : checked.includes(value) ? 'checked' : 'unused';
    return `<g class="search-cell ${state}"><rect x="${x}" y="66" width="54" height="54" rx="8"/><text x="${x + 27}" y="100" text-anchor="middle">${value}</text></g>`;
  }).join('');
  const trace = checked.join(' → ');
  return {
    result: `Found ${target} in ${checked.length} ${checked.length === 1 ? 'check' : 'checks'}`,
    description: `Binary search compares the middle of the remaining sorted values. Numbers checked in order: ${trace}.`,
    drawing: grid + cells + `<text class="plot-note" x="240" y="158" text-anchor="middle">Search path　${trace}</text>`,
  };
}

export const studios = [
  { id: 'maths', name: 'Maths Studio', title: 'Harmonic curves', label: 'Frequency ratio', options: ['2:3', '3:4', '5:6'], initial: 1, lesson: harmonics },
  { id: 'physics', name: 'Physics Studio', title: 'Standing waves', label: 'String harmonic', options: ['1st', '2nd', '3rd'], initial: 0, lesson: standingWaves },
  { id: 'chemistry', name: 'Chemistry Studio', title: 'Molecular shapes', label: 'Choose a molecule', options: ['H₂O', 'CO₂', 'H₂'], initial: 0, lesson: molecules },
  { id: 'ai', name: 'AI Studio', title: 'Nearest neighbour', label: 'Classify a point', options: ['1', '2', '3'], initial: 0, lesson: neighbours },
  { id: 'coding', name: 'Coding Studio', title: 'Binary search', label: 'Find a number', options: ['4', '16', '28'], initial: 0, lesson: binarySearch },
];
