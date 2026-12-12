import {cards,escapeText as e} from './public-sections.mjs';

// Public practice is independent of the private student resource shelf.
const lessons = [
  ['VI','Mathematics','Fractions of a set','Divide by the denominator, then multiply by the numerator. Three quarters of 20 is 5 × 3 = 15.','What is two thirds of 24?','24 ÷ 3 = 8. Two groups of 8 make 16.'],
  ['VI','Science','Separating mixtures','A filter traps undissolved particles, but dissolved salt passes through with water.','How can you separate sand and salt from a dry mixture?','Add water to dissolve the salt. Filter out the sand, then let the water evaporate to recover the salt.'],
  ['VI','English','Finding the subject','The subject tells us who or what the sentence is about. It can include several words.','Find the complete subject in “The little red kite rose above the trees.”','“The little red kite” is the subject. “Rose” tells us what it did.'],
  ['VII','Mathematics','Percentage change','Find the difference, divide by the original value and multiply by 100.','A tree grew from 80 cm to 100 cm. By what percentage did its height increase?','The change is 20 cm. 20 ÷ 80 × 100 = 25%.'],
  ['VII','Science','Heat transfer','Thermal energy travels from a warmer object to a cooler one. Metals conduct heat faster than wood.','Why does a metal chair feel cooler than a wooden one in the same room?','When both are cooler than your hand, the metal carries heat away from your skin faster.'],
  ['VII','Computer','Reading a loop','A loop repeats a group of instructions. Trace each step to see how a variable changes.','Start at 2 and double the value three times. What is the final value?','The values after each step are 4, 8 and 16.'],
  ['VIII','Mathematics','One-variable equations','Keep both sides equal by applying the same operation to each side.','Solve 3x + 5 = 26.','Subtract 5 from both sides to get 3x = 21. Divide by 3 to get x = 7.'],
  ['VIII','Science','Pressure and area','Pressure is force divided by area. With the same force, a larger contact area reduces pressure.','Why do wide schoolbag straps feel more comfortable?','A wider strap spreads the same force over more of the shoulder, lowering the pressure.'],
  ['VIII','English','Active and passive voice','In the passive voice, the receiver of the action becomes the subject. Keep the original tense.','Rewrite “The team designed the bridge” in the passive voice.','The bridge was designed by the team.'],
  ['IX','Mathematics','Difference of squares','The identity a² − b² = (a − b)(a + b) can simplify mental arithmetic.','Evaluate 53² − 47² without squaring either number.','(53 − 47)(53 + 47) = 6 × 100 = 600.'],
  ['IX','Science','Average speed','Divide total distance by total time, including any time spent at rest.','A cyclist travels 12 km in 40 minutes and then rests for 20 minutes. What is the average speed over the hour?','The cyclist covers 12 km in 1 hour. The average speed is 12 km/h.'],
  ['IX','Computer','Binary place values','From right to left, each binary place is worth twice the previous place, starting at 1.','Convert the binary number 10110 to decimal.','16 + 0 + 4 + 2 + 0 = 22.'],
  ['X','Mathematics','Quadratic roots','If a product equals zero, at least one factor must equal zero.','Solve x² − 5x + 6 = 0.','Factor the expression as (x − 2)(x − 3) = 0. The two solutions are 2 and 3.'],
  ['X','Science','Electric circuits','For an ohmic resistor at constant temperature, V = IR. Current is measured in amperes.','A 6 Ω resistor has a potential difference of 12 V across it. What current flows?','I = V ÷ R = 12 ÷ 6 = 2 A.'],
  ['X','English','Reported speech','When reporting a past conversation, adjust pronouns and tense to reflect the speaker and time.','Report “I am ready,” said Rina.','Rina said that she was ready.'],
  ['XI','Physics','Uniform acceleration','For constant acceleration, final velocity v = u + at. Use consistent units.','A train starts from rest and accelerates at 1.5 m/s² for 8 s. Find its final speed.','v = 0 + 1.5 × 8 = 12 m/s.'],
  ['XI','Chemistry','The mole','The amount of substance in moles equals the mass divided by the molar mass.','How many moles are in 9 g of water if its molar mass is 18 g/mol?','9 g ÷ 18 g/mol = 0.5 mol.'],
  ['XI','Biology','Cell structure','Ribosomes build proteins. They can occur in the cytoplasm or on the rough endoplasmic reticulum.','What gives rough endoplasmic reticulum its appearance?','Ribosomes attached to its outer surface give it a granular appearance.'],
  ['XI','Mathematics','Arithmetic sequences','In an arithmetic sequence the difference between consecutive terms is constant. The nth term is a + (n − 1)d.','Find the tenth term of 4, 7, 10, …','The difference is 3. The tenth term is 4 + 9 × 3 = 31.'],
  ['XII','Physics','Capacitance','Capacitance relates stored charge and voltage through Q = CV. One microfarad is one millionth of a farad.','What charge is stored on a 4 µF capacitor at 3 V?','Q = 4 µF × 3 V = 12 µC.'],
  ['XII','Chemistry','First-order half-life','For a first-order reaction, each half-life reduces the remaining amount by half.','What fraction remains after three half-lives?','The fraction changes from 1 to ½, then ¼, then ⅛. That is 12.5%.'],
  ['XII','Biology','Food chains','The ten percent rule is an approximate model for energy transfer between trophic levels.','Using that model, how much energy reaches secondary consumers if producers store 10,000 kJ?','Primary consumers receive about 1,000 kJ. Secondary consumers receive about 100 kJ.'],
  ['XII','Mathematics','Rates of change','For a power xⁿ, the derivative is nxⁿ⁻¹. The derivative of a constant is zero.','Find the slope of y = x³ + 4 at x = 2.','The derivative is 3x². Substituting 2 gives a slope of 12.']
];

function filter(key, label, values) {
  const choices = [...new Set(values.filter(Boolean))];
  return `<label>${label}<select data-library-filter="${key}"><option value="">All</option>
    ${choices.map(value=>'<option>'+e(value)+'</option>').join('')}</select></label>`;
}

export function freeMaterial(pages) {
  const published = pages.filter(p=>['Knowledge Vault','Open Classroom'].includes(p.kind));
  const classes = lessons.map(([level])=>'Class '+level).concat(published.map(p=>p.extras?.className));
  const subjects = lessons.map(([,subject])=>subject).concat(published.map(p=>p.extras?.subject));
  return `<main class="wrap reading wide free-material" id="main">
    <p class="eyebrow">Classes VI–XII</p><h1>Free study material</h1>
    <p class="standfirst">Review a concept, try the question and open the answer to check your reasoning.</p>
    <div class="library-filters">
      ${filter('class','Class',classes)}${filter('subject','Subject',subjects)}
      <label>Search topics<input type="search" data-library-search placeholder="e.g. fractions"></label>
    </div>
    ${cards(published)}
    <div class="editorial-grid">
      ${lessons.map(([level,subject,title,notes,question,solution])=>`
      <article class="story-card" data-searchable data-class="Class ${level}" data-subject="${subject}">
        <small>Class ${level} · ${subject}</small><h2>${e(title)}</h2>
        <p>${e(notes)}</p><p><strong>Try it</strong> · ${e(question)}</p>
        <details><summary>Check your answer</summary><p>${e(solution)}</p></details>
      </article>`).join('')}
    </div>
    <p data-search-empty hidden role="status">No matches. Try another subject or class.</p>
    <p><a href="/courses">Find your board syllabus</a> · <a href="/explore">Try the Discovery Lab</a></p>
  </main>`;
}
