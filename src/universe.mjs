const planets=[
  ['Mercury',0.387,'Rocky planet'],['Venus',0.723,'Rocky planet'],['Earth',1,'Rocky planet'],['Mars',1.524,'Rocky planet'],
  ['Jupiter',5.202,'Gas giant'],['Saturn',9.541,'Gas giant'],['Uranus',19.188,'Ice giant'],['Neptune',30.070,'Ice giant']
];
const radii=[2439.4,6051.8,6371,3389.5,69911,58232,25362,24622];
function observatory(){
 const options=planets.map(([name,au,kind],i)=>`<option data-radius="${radii[i]}" data-au="${au}" data-kind="${kind}">${name}</option>`).join('');
 return `<section class="cosmos" id="observatory">
  <h2>Tour the Solar System</h2>
  <label>Visit<select>${options}</select></label><label>Compare with<select>${options}</select></label>
  <button>Previous planet</button><button>Next planet</button><button>Zoom in</button><button>Zoom out</button><button>Reset view</button>
  <canvas width="800" height="400" aria-label="Computer model. Drag to rotate the orbital plane, or use the two angle controls."></canvas>
  <div class="resistors"><label>Turn · degrees<input type="range" min="-180" max="180" value="0"></label><label>Tilt · degrees<input type="range" min="-85" max="85" value="40"></label></div>
  <output aria-live="polite"></output>
  <p>Computer model · Drag to rotate the view. Ring spacing is compressed, planet positions are illustrative and dots are enlarged. The two comparison discs below share one radius scale.</p>
  <canvas width="800" height="240" aria-label="Relative mean radii of selected planets"></canvas>
  <p>The distance shown compares the sizes of two orbits. Actual separation changes as the planets move. An astronomical unit (AU) is about 149.6 million km. A light-year is the distance light travels in vacuum in a year, about 63,241 AU.</p>
  <p>Rounded mean radii from <a href="https://ssd.jpl.nasa.gov/planets/phys_par.html">NASA JPL physical parameters</a>. <a href="https://science.nasa.gov/solar-system/solar-system-facts/">Solar System guide</a>.</p>
 </section>
 <section class="cosmos" id="atlas"><h2>From the Moon to distant galaxies</h2>
 <label>Search celestial objects<input type="search" placeholder="Try Moon, Milky Way or exoplanets"></label>
 <div></div><p>Concept guide · <a href="https://science.nasa.gov/universe/">NASA Universe</a> and <a href="https://science.nasa.gov/solar-system/planets/">planet guide</a></p></section>
 <section class="cosmos" id="night-sky"><h2>Read the night sky</h2>
 <label>Choose a star pattern<select><option>Orion</option><option>Cassiopeia</option><option>The Big Dipper</option></select></label>
 <canvas width="800" height="300" aria-label="Simplified star pattern"></canvas><output></output>
 <p>Illustrative sky sketches, independent of date and location. Star positions, brightness and angles are schematic. For real observations, use <a href="https://science.nasa.gov/skywatching/">NASA skywatching</a> and <a href="https://spaceplace.nasa.gov/constellations/en/">Space Place</a>.</p></section>
 <h2>Spacecraft image gallery</h2><div class="photo-plates">
 ${[['earth','The Blue Marble','NASA · Apollo 17 crew','https://images.nasa.gov/details/as17-148-22727'],['earthrise','Earthrise','NASA · Apollo 8, Bill Anders','https://images.nasa.gov/details/as08-14-2383'],['neptune','Neptune','NASA/JPL · Voyager 2','https://images.nasa.gov/details/PIA01492']].map(([src,name,credit,url])=>`<figure><img loading="lazy" decoding="async" src="/${src}.jpg" alt="${name}"><figcaption>${name} · <a href="${url}">${credit}</a></figcaption></figure>`).join('')}
 </div>
 <h2>Astronomy quiz</h2><p>Make a prediction and reveal the explanation.</p>
 ${[['Does a light-year measure time?','It measures distance. One year is the travel time used to define it.'],['Which planet has the larger mean radius, Neptune or Uranus?','Uranus. Compare their discs above.'],['Do planets farther from the Sun take longer to orbit?','Yes. Compare their periods using the slider below.']].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}`;
}
export function universe() {
  return `<main id="main" class="wrap reading"><p class="eyebrow">Universe Explorer</p><h1>Measuring the solar system</h1>
    <p>Compare the sizes of eight planetary orbits. One astronomical unit (AU) is approximately the distance from Earth to the Sun.</p>
    ${observatory()}<section class="lab-card" id="orbit-lab"><label>Explore a planet<select aria-controls="orbit-result">${planets.map(([name,au,kind])=>`<option data-au="${au}" data-kind="${kind}">${name}</option>`).join('')}</select></label>
    <label>Distance scale<select name="scale"><option value="linear">Linear</option><option value="log">Logarithmic</option></select></label>
    <canvas width="650" height="120" aria-label="Diagram of orbital distances from the Sun"></canvas><output id="orbit-result" aria-live="polite"></output></section>
    <section class="lab-card" id="orbit-motion"><h2>Compare orbital periods</h2><label>Simulated time since alignment (Earth days)<input type="range" min="0" max="3652" step="1" value="0"></label><label>View<select><option value="4">Inner four planets</option><option value="8">All eight planets</option></select></label><canvas width="650" height="290" aria-label="Planets orbiting an illustrative Sun"></canvas><output aria-live="polite"></output><p>Move the time slider to advance the planets. This circular-orbit model starts all planets in an artificial alignment. Ring spacing is compressed for readability. Periods follow Kepler’s approximation P² = a³, with P in Earth years and a in AU.</p></section>
    <h2>Orbital distances</h2><p>These rounded values are orbital semimajor axes. The Earth entry uses the Earth–Moon barycentre. The diagram shows orbital sizes, independent of today’s planet positions.</p>
    <table><thead><tr><th>Planet</th><th>Type</th><th>Semimajor axis (AU)</th></tr></thead><tbody>${planets.map(([n,a,k])=>`<tr><th scope="row">${n}</th><td>${k}</td><td>${a.toFixed(3)}</td></tr>`).join('')}</tbody></table>
    <p>Orbital data from <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html">NASA JPL, Table 2a</a>. Explore photographs and their original credits in <a href="https://science.nasa.gov/solar-system/planets/">NASA’s planet guide</a>.</p>
    <h2>Space exploration timeline</h2><ol><li>1969 · Apollo 11 landed humans on the Moon. <a href="https://www.nasa.gov/mission/apollo-11/">NASA mission record</a></li><li>1989 · Voyager 2 flew past Neptune. <a href="https://science.nasa.gov/mission/voyager/voyager-2/">Voyager 2 mission history</a></li><li>2015 · New Horizons flew past Pluto. <a href="https://science.nasa.gov/mission/new-horizons/">New Horizons mission record</a></li></ol><h2>Continue exploring</h2><p><a href="https://science.nasa.gov/moon/">Earth’s Moon</a> · <a href="https://science.nasa.gov/universe/stars/">Stars</a> · <a href="https://science.nasa.gov/universe/galaxies/">Galaxies</a> · <a href="https://science.nasa.gov/universe/black-holes/">Black holes</a></p>
    <script type="module" src="/universe.js"></script></main>`;
}
