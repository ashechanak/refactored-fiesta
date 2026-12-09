const planets=[
  ['Mercury',0.387,'Rocky planet'],['Venus',0.723,'Rocky planet'],['Earth',1,'Rocky planet'],['Mars',1.524,'Rocky planet'],
  ['Jupiter',5.202,'Gas giant'],['Saturn',9.541,'Gas giant'],['Uranus',19.188,'Ice giant'],['Neptune',30.070,'Ice giant']
];
export function universe() {
  return `<main id="main" class="wrap reading"><p class="eyebrow">Universe Explorer</p><h1>Measuring the solar system</h1>
    <p>Compare the sizes of eight planetary orbits. One astronomical unit (AU) is approximately the distance from Earth to the Sun.</p>
    <section class="lab-card" id="orbit-lab"><label>Explore a planet<select aria-controls="orbit-result">${planets.map(([name,au,kind])=>`<option data-au="${au}" data-kind="${kind}">${name}</option>`).join('')}</select></label>
    <label>Distance scale<select name="scale"><option value="linear">Linear</option><option value="log">Logarithmic</option></select></label>
    <canvas width="650" height="120" aria-label="Diagram of orbital distances from the Sun"></canvas><output id="orbit-result" aria-live="polite"></output></section>
    <section class="lab-card" id="orbit-motion"><h2>Compare orbital periods</h2><label>Simulated time since alignment (Earth days)<input type="range" min="0" max="3652" step="1" value="0"></label><label>View<select><option value="4">Inner four planets</option><option value="8">All eight planets</option></select></label><canvas width="650" height="290" aria-label="Planets orbiting an illustrative Sun"></canvas><output aria-live="polite"></output><p>Move the time slider to advance the planets. This circular-orbit model starts all planets in an artificial alignment. Ring spacing is compressed for readability. Periods follow Kepler’s approximation P² = a³, with P in Earth years and a in AU.</p></section>
    <h2>Orbital distances</h2><p>These rounded values are orbital semimajor axes. The Earth entry uses the Earth–Moon barycentre. The diagram shows orbital sizes, independent of today’s planet positions.</p>
    <table><thead><tr><th>Planet</th><th>Type</th><th>Semimajor axis (AU)</th></tr></thead><tbody>${planets.map(([n,a,k])=>`<tr><th scope="row">${n}</th><td>${k}</td><td>${a.toFixed(3)}</td></tr>`).join('')}</tbody></table>
    <p>Orbital data from <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html">NASA JPL, Table 2a</a>. Explore photographs and their original credits in <a href="https://science.nasa.gov/solar-system/planets/">NASA’s planet guide</a>.</p>
    <h2>Space exploration timeline</h2><ol><li>1969 · Apollo 11 landed humans on the Moon. <a href="https://www.nasa.gov/mission/apollo-11/">NASA mission record</a></li><li>1989 · Voyager 2 flew past Neptune. <a href="https://science.nasa.gov/mission/voyager/voyager-2/">Voyager 2 mission history</a></li><li>2015 · New Horizons flew past Pluto. <a href="https://science.nasa.gov/mission/new-horizons/">New Horizons mission record</a></li></ol><h2>Continue exploring</h2><p><a href="https://science.nasa.gov/moon/">Earth’s Moon</a> · <a href="https://science.nasa.gov/universe/stars/">Stars</a> · <a href="https://science.nasa.gov/universe/galaxies/">Galaxies</a> · <a href="https://science.nasa.gov/universe/black-holes/">Black holes</a></p>
    <script type="module" src="/universe.js"></script></main>`;
}
