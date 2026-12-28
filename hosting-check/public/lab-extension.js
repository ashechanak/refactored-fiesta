// The bars compare each measurement to the upper limit stated below the chart.
export const extraModels={};
function lab(key,category,title,objective,inputs,measure,units,max,formula,application,task,answer){
 extraModels[key]={title,category,objective,inputs,application,task,answer,
  formula:formula+' Bar range 0–'+max+' '+units+'.',
  calc(...params){const value=measure(...params);return {result:Number(value.toPrecision(5))+' '+units,bar:value/max}}};
}
const P='Physics',C='Chemistry',B='Biology',M='Mathematics',E='Earth science';
lab('jump',P,'Projectile motion · a basketball bounce','Estimate the peak height above release.',
 [['Upward component (m/s)',1,8,4,.1]],v=>v*v/19.62,'m',3.3,'At the peak, vertical speed is zero. h = v²/(2g), neglecting drag with g = 9.81 m/s².','Compare slow-motion sports footage.','How does doubling the upward speed affect height?','It quadruples the height.');
lab('field',P,'Magnetism · field around a wire','Predict the field strength near a long straight wire.',
 [['Current (A)',0,5,1,.1],['Distance (cm)',1,10,5,.5]],(i,r)=>20*i/r,'µT',100,'B ≈ μ₀ I/(2πr) for an ideal long wire in vacuum. r is converted to metres.','Understand why current can deflect a compass.','What happens at twice the distance?','The field halves.');
lab('fluid',P,'Fluid mechanics · diving pressure','Measure the extra pressure due to water.',
 [['Depth (m)',0,20,5,.5]],h=>9.81*h,'kPa',200,'Gauge pressure = ρgh. Still fresh water, ρ = 1000 kg/m³ and g = 9.81 m/s².','Explain thicker dam walls near the base.','Is the absolute pressure zero at the surface?','No. Air pressure still acts.');
lab('periodic',C,'Periodicity · the third period','Count outer electrons from sodium to argon in the periodic table.',
 [['Atomic number',11,18,12,1]],z=>z-10,'outer electrons',8,'In this period the first two shells of the neutral ground-state atom contain ten electrons in total.','Compare neighbouring elements.','Which atomic number completes the third-period octet?','18, argon.');
lab('molecule',C,'Molecular structures · water','Read the atom counts in H₂O.',
 [['Water molecules',1,40,10,1]],n=>3*n,'atoms',120,'Each water molecule contains two hydrogen atoms and one oxygen atom.','Interpret a molecular diagram.','How many oxygen atoms are in five molecules?','Five, one in each molecule.');
lab('bonds',C,'Chemical bonding · shared electrons','Relate covalent bond order to electron pairs.',
 [['Bond order',1,3,2,1]],n=>2*n,'shared electrons',6,'A simple Lewis model counts two electrons per shared pair. This model is limited to localised bonds.','Read single, double and triple lines on structural formulas.','How many pairs form a double bond?','Two pairs.');
lab('reaction',C,'Chemical reactions · mass balance','Predict total product mass in a closed system.',
 [['Reactant A (g)',1,50,20,1],['Reactant B (g)',1,50,25,1]],(a,b)=>a+b,'g',100,'Total mass is conserved, counting all residual reactants and gases with the products.','Interpret a change on a balance.','Can apparent mass fall in an open container?','Yes. Gas can escape.');
lab('neutral',C,'Acids, bases and salts','Count the amount of salt formed in a model neutralisation.',
 [['Acid (mmol)',1,10,4,1],['Base (mmol)',1,10,6,1]],Math.min,'mmol',10,'For an ideal complete 1:1 neutralisation the smaller amount limits salt formation.','Read a neutralisation graph.','What if both quantities match?','Neither reactant is in excess.');
lab('cell',B,'Cell structure · membrane and volume','Compare membrane area per unit volume.',
 [['Cube side (µm)',1,20,5,1]],a=>6/a,'µm⁻¹',6,'Model a cell as a cube. Surface area divided by volume = 6a²/a³. Real cells vary in shape.','Understand how cell size affects exchange surfaces.','What happens when the side doubles?','Surface area per unit volume halves.');
lab('body',B,'Human body systems · circulation','Connect beats per minute with volume pumped.',
 [['Illustrative rate (beats/min)',50,100,70,1],['Volume per beat (mL)',40,100,70,5]],(r,v)=>r*v/1000,'L/min',10,'Cardiac output = heart rate × stroke volume. Steady illustrative values for learning only.','Interpret a circulation diagram.','If volume per beat stays fixed and rate rises, what happens?','Output rises in direct proportion.');
lab('inheritance',B,'Genetics · chance and inheritance','Estimate the expected count of a recessive phenotype.',
 [['Hypothetical offspring',4,100,20,4]],n=>n/4,'expected',25,'For Aa × Aa, independent allele draws give P(aa) = ½ × ½ under complete dominance.','Compare a Punnett square with probability.','Must there be exactly one aa in every four?','No. The fraction is a long-run expectation.');
lab('ecosystem',B,'Ecosystems · food webs','Compare energy at adjacent feeding levels.',
 [['Energy (kJ)',100,1000,500,50],['Transfer (%)',1,20,10,1]],(q,p)=>q*p/100,'kJ',200,'Energy transferred = starting energy × fraction transferred. Efficiency varies across ecosystems.','Interpret energy pyramids.','Does all energy enter the next level?','No. Some supports life processes or passes to decomposers.');
lab('leaves',B,'Plant physiology · leaf area','Estimate surface area exposed to light.',
 [['Leaves',1,20,8,1],['Average area (cm²)',5,50,20,5]],(n,a)=>n*a,'cm²',1000,'Total one-sided area = number × mean area. Leaves are flat and do not overlap here.','Think about light interception in a canopy.','Does this directly measure photosynthesis?','No. Light availability and many other factors matter.');
lab('geometry',M,'Geometry · circle area','Compare radius and area.',
 [['Radius (cm)',1,10,4,.1]],r=>Math.PI*r*r,'cm²',315,'A = πr². The square reflects scaling along both planar dimensions.','Estimate the area of a round table.','What happens when the radius triples?','The area grows ninefold.');
lab('sequence',M,'Mathematical patterns · triangular numbers','Build a staircase by adding rows.',
 [['Number of rows',1,20,5,1]],n=>n*(n+1)/2,'dots',210,'Two identical triangles combine into a rectangle n by n + 1.','Count seats in stepped rows.','How many dots in the tenth triangle?','55.');
lab('quake',E,'Earthquakes · reading a seismogram','Estimate distance from a simplified arrival-time gap.',
 [['S minus P arrival time (s)',0,30,10,1]],t=>t/(1/3.5-1/6),'km',252,'For assumed straight paths in uniform rock, gap = distance × (1/vS − 1/vP). Example speeds 3.5 and 6 km/s.','Read sample seismic traces.','Can one station locate the direction?','No. The time gap estimates a distance.');
lab('volcano',E,'Volcanoes · cone geometry','Approximate the volume of a volcanic cone.',
 [['Base radius (km)',1,5,2,.1],['Height (km)',.1,3,1,.1]],(r,h)=>Math.PI*r*r*h/3,'km³',79,'Volume = πr²h/3 for a perfect cone. Craters and irregular slopes are omitted.','Interpret contour maps.','Which matters more, doubling radius or height?','Doubling radius quadruples volume. Doubling height only doubles it.');
lab('ocean',E,'Tsunamis · long ocean waves','Explore how depth affects wave speed.',
 [['Water depth (m)',100,6000,4000,100]],d=>Math.sqrt(9.81*d),'m/s',243,'v ≈ √(gd) for wavelength much greater than depth. No coastline or run-up modelling.','Understand ocean observations. This is not a warning tool.','What happens in shallower water?','Long waves slow down.');
lab('cyclone',E,'Cyclones · circulating air','Estimate the path length of a circular air track.',
 [['Radius (km)',10,100,40,5]],r=>2*Math.PI*r,'km',630,'Idealised circumference = 2πr. Real storm winds follow complex spirals.','Read spiral cloud shapes in satellite imagery.','Does this determine storm intensity?','No. The model has no wind speeds or pressure gradients.');
lab('atmosphere',E,'Atmospheric pressure and altitude','Compare pressure at different elevations.',
 [['Altitude (km)',0,10,2,.1]],h=>101.325*Math.exp(-h/8.4),'kPa',102,'Isothermal model P = P₀ exp(−h/H), using 101.325 kPa and scale height H = 8.4 km.','Explain changes in air pressure during travel.','Is the pressure change per kilometre constant?','No. Pressure declines exponentially here.');
lab('weather',E,'Weather systems · relative humidity','Relate vapour pressure to saturation.',
 [['Water vapour pressure (kPa)',0,2,1,.1],['Saturation pressure (kPa)',2,4,2,.1]],(p,s)=>100*p/s,'%',100,'Relative humidity = 100 × actual / saturation vapour pressure at the same temperature.','Read a weather report.','What does 100% mean?','The air is saturated at that temperature.');
lab('climate',E,'Climate science · reflected sunlight','Compare absorbed energy for different reflectivities.',
 [['Incoming flux (W/m²)',100,500,340,10],['Albedo (%)',0,100,30,1]],(s,a)=>s*(1-a/100),'W/m²',500,'Absorbed flux = incoming × (1 − albedo). This single balance omits heat loss and feedback.','Compare snow and dark ground.','Which surface absorbs less energy?','The one with greater reflectivity, for equal incoming sunlight.');
