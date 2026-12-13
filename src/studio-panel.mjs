import {toolNames} from '../public/academy-options.js';

const math=graph=>`<label>${graph?'y = f(x)':'Expression'}<input autocomplete="off" maxlength="120" value="${graph?'2*sin(x)':'sqrt(81)+2^3'}"></label><small>Use * / + − ^ and parentheses. Functions in radians · sin, cos, tan, sqrt, abs, exp, ln, log (base 10). Constants · pi, e.</small>${graph?'<label>Axis extent ±<input type="range" value="6" min="1" max="25"></label><canvas aria-label="Function graph, origin in the centre" width="640" height="360"></canvas>':''}<output aria-live="polite"></output>`;
const panels=[
 ['visual','<p>Explore a visual model, then try another subject with the controls below.</p><a href="/explore?model=calculus#experiment">Visualise a tangent →</a>'],
 ['simulation','<p>Test your prediction, adjust variables and compare observations.</p><a href="/explore?model=pendulum#experiment">Run the pendulum experiment →</a>'],
 ['graphs',math(true)],
 ['whiteboard','<p>Use a pen, finger or mouse. Drawings stay on this device.</p><label>Ink<input type="color" value="#17376a"></label><canvas tabindex="0" aria-label="Drawing area" width="960" height="540"></canvas><button>Undo</button><button>Clear</button><button>Save PNG</button>'],
 ['circuits','<label>Wiring<select><option>Series</option><option>Parallel</option></select></label><label>Supply (V)<input type="range" min="0" max="24" step="0.5" value="6"></label><div class="resistors"></div><button>Add resistor</button><button>Remove last</button><canvas width="640" height="270" aria-label="Ideal resistor circuit diagram"></canvas><output aria-live="polite"></output><small>Steady direct current, ideal source and wires. All resistances in ohms (Ω).</small>'],
 ['formulas',[
  ['Speed · v = d/t','Divide distance d (m) by elapsed time t (s) to get average speed in m/s. A runner covering 100 m in 20 s averages 5 m/s.'],
  ['Ohm’s law · V = IR','For an ohmic component at constant temperature the voltage to current ratio is constant. Calling it resistance R (Ω) gives V = IR. A 100 Ω resistor carrying 0.02 A drops 2 V.'],
  ['Circle area · A = πr²','Rearrange thin sectors into an approximate rectangle. As sectors narrow, its base approaches half the circumference (πr) and height approaches radius r. A round table of radius 1 m has area π m².'],
  ['Kinetic energy · K = ½mv²','For constant mass m in kg starting at rest with constant acceleration a, work over distance s is mas. Using v² = 2as gives ½mv². A 2 kg trolley at 3 m/s has 9 J.'],
  ['Wave speed · v = fλ','One wavelength λ (m) passes in a period T (s). Since frequency f (Hz) equals 1/T, speed is λ/T. At 2 Hz with 3 m wavelength the wave travels at 6 m/s.']
 ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')],
 ['elements','<p>Embedded table · Coming soon. Explore element names, symbols and atomic numbers in the official reference.</p><a href="https://iupac.org/what-we-do/periodic-table-of-elements/">Open the IUPAC periodic table ↗</a>'],
 ['quiz','<label>Topic<select><option>Physics</option><option>Mathematics</option><option>Astronomy</option></select></label><label>Time per question<select><option value="30">30 seconds</option><option value="0">Untimed</option></select></label><button>Start quiz</button><span class="timer"></span><div class="problem"></div><output role="status"></output>'],
 ['flashcards','<p></p><button>Flip</button><button>Next card</button><output role="status"></output>'],
 ['calculator',math(false)],
 ['challenge','<small>A new question every day at midnight in India.</small><div class="problem"></div><output role="status"></output>'],
 ['progress','<p>Check your saved learning activities in Learning Passport and assessment results in your student workspace. Studio practice is ungraded and private to this tab.</p><a href="/portal#passport">Open student workspace →</a>']
];
export function studioPanel(lesson,tools){
 return `<main id="main"><div class="wrap instruments">${panels.map(([id,body],i)=>tools.includes(toolNames[i])?`<details class="instrument" id="${id}"><summary>${toolNames[i]}</summary><div>${body}</div></details>`:'').join('')||'<p>New studio activities coming soon.</p>'}</div>
 ${tools.includes(toolNames[0])?`<section class="studio-band"><div class="wrap studio-layout"><div><p class="eyebrow gold">Concept Visualiser</p><h2>Explore the patterns.</h2></div>${lesson}</div></section>`:''}
 <script type="module" src="/studio-tools.js"></script></main>`;
}
