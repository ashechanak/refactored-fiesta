// Editorial topic guides to the NIOS Level C, Secondary and Senior Secondary courses.
// NIOS awards stage qualifications, so the same course can serve more than one class.
const section = (title, ...topics) => ({ title, topics });

const levelCScience = [
  section('Level C · Living things and food', 'Use observation and evidence to investigate a question. Compare habitats and the classification of plants and animals.',
    'Trace circulation, breathing and waste removal. Compare how organisms reproduce.',
    'Study nutrition, useful and harmful microorganisms and the steps in growing a crop.'),
  section('Materials, energy and motion', 'Compare substances and mixtures, physical and chemical changes, fibres and clothing, and heat transfer.',
    'Investigate pressure and friction, motion and sound. Connect magnetism with current and simple electric circuits.'),
  section('Light, resources and the environment', 'Follow light as it travels and reflects. Explore weather and other natural phenomena and how communities prepare for disasters.',
    'Distinguish renewable and finite resources. Examine water, land, pollution, waste management and sanitation.'),
];
const levelC = {
  Science:levelCScience, Physics:levelCScience, Chemistry:levelCScience, Biology:levelCScience,
  Mathematics:[
    section('Level C · Arithmetic and algebra', 'Calculate with natural and whole numbers. Find square roots and cube roots.',
      'Build algebraic expressions, simplify them and use formulae. Model relationships using equations.'),
    section('Everyday mathematics', 'Use ratios, proportions and percentages. Calculate simple and compound interest.',
      'Practise mental calculation and alternative arithmetic methods.'),
    section('Shape, measurement and data', 'Work with angles, triangles, quadrilaterals and circles. Compare similar and congruent figures.',
      'Find areas of plane figures and volumes of solids. Collect, display and interpret data.'),
  ],
  Computer:[
    section('Level C · Documents and data', 'Operate a computer, organize files and prepare text using tabs, columns, page settings and print preview.',
      'Enter spreadsheet data, apply formulae and create charts. Build presentations with images, sound and slides.'),
    section('Networks and services', 'Distinguish types of networks and connect to internet services. Use online communication and collaboration tools.',
      'Understand online banking and its precautions. Explore occupations that use computers.'),
  ],
  English:[
    section('Level C · English language', 'Read short passages and conversations for meaning and supporting details. Build vocabulary through everyday situations.',
      'Listen and respond in English, ask questions and describe people and events. Apply sentence structure, spelling and punctuation to written responses.'),
  ],
};

const secondaryScience = [
  section('Science and Technology (212) · Chemistry', 'Measure physical quantities. Explain states of matter using particles, atoms and molecules.',
    'Represent chemical reactions with balanced equations. Relate atomic structure and electron arrangement to the periodic table and chemical bonding.',
    'Classify acids, bases, salts, metals and non-metals. Study carbon compounds and the chemistry of air and water.'),
  section('Physics', 'Describe motion, forces and gravity. Calculate work and energy and compare energy sources.',
    'Investigate heating, light, sound and communication. Relate currents and voltages to circuits and magnetic effects.'),
  section('Life and environmental science', 'Classify organisms and trace the history of life. Relate cells and tissues to their functions.',
    'Study nutrition, respiration, transport, excretion, control and coordination, reproduction and inheritance.',
    'Examine ecosystems, human environmental impacts, food production, health and personal hygiene.'),
];
const secondary = {
  Science:secondaryScience, Physics:secondaryScience, Chemistry:secondaryScience, Biology:secondaryScience,
  Mathematics:[
    section('Mathematics (211) · Numbers and algebra', 'Work with number systems, exponents and roots. Expand and factor algebraic expressions.',
      'Solve linear and quadratic equations. Use arithmetic progressions, percentages and instalment calculations.'),
    section('Geometry and measurement', 'Study lines, angles, triangle congruence, concurrency and similarity. Use the properties of quadrilaterals and circles.',
      'Work with chords, cyclic quadrilaterals, tangents and secants. Construct figures and use coordinates.',
      'Calculate perimeter, area, surface area and volume. Apply trigonometric ratios and standard angles.'),
    section('Statistics and chance', 'Represent data, find measures of central tendency and calculate simple probabilities.'),
  ],
  Computer:[
    section('Data Entry Operations (229)', 'Identify computer components and use operating-system and file-management tools.',
      'Create and format documents and prepare personalized letters using mail merge.',
      'Organize and format worksheets, use functions and formulae, build charts and create slide presentations.'),
  ],
  English:[
    section('English (202) · Reading and literature', 'Read narrative, poetry and factual texts. Follow character, narrative voice, imagery, sequence and implied meaning.',
      'The reading sequence explores childhood and courage, animal stories, family letters, sporting cooperation, crafts and work, kindness and responsibility.',
      'Other readings examine health and noise, recycling, medicinal plants, truth, shared endeavour and the musical life of Bismillah Khan.'),
    section('Using English', 'Interpret unfamiliar passages, vocabulary in context and figurative language. Practise grammatical forms through the readings.',
      'Organize ideas for short and extended written responses. Use appropriate tone in everyday communication and support interpretations with evidence.'),
  ],
};

const senior = {
  Mathematics:[
    section('Mathematics (311) · Algebra and functions', 'Work with sets, relations and functions. Use trigonometric and inverse trigonometric functions and solve triangles.',
      'Study sequences and series, complex numbers, quadratics and linear inequalities. Apply induction, permutations, combinations and the binomial theorem.',
      'Use matrices, determinants and inverse matrices to solve systems.'),
    section('Geometry, statistics and probability', 'Analyze coordinates, straight lines, circles and conic sections. Compare dispersion and calculate probabilities of events.',
      'Use vectors and three-dimensional coordinates to describe planes and lines.'),
    section('Calculus and options', 'Study limits, continuity and derivatives of algebraic, trigonometric, exponential and logarithmic functions. Use derivatives to analyze change.',
      'Evaluate indefinite and definite integrals and solve differential equations. The course also offers linear programming and mathematical reasoning.'),
  ],
  Physics:[
    section('Physics (312) · Mechanics and heat', 'Use units, dimensions and vectors to model motion in one and two dimensions. Apply Newton’s laws, gravitation, work and energy.',
      'Study rigid-body motion, elasticity and fluids. Relate kinetic theory to thermodynamics, heat transfer and solar energy.'),
    section('Waves, electricity and optics', 'Describe oscillations and travelling waves. Analyze fields, potential, capacitance and current.',
      'Investigate magnetism, induction and alternating current. Trace light through reflection, refraction, dispersion and optical instruments and interpret its wave behaviour.'),
    section('Modern physics and electronics', 'Relate atomic structure to radiation and the wave–particle model. Study nuclei, radioactivity and nuclear energy.',
      'Explain semiconductor devices, their circuit applications and the transmission of information.'),
  ],
  Chemistry:[
    section('Chemistry (313) · Foundations and physical chemistry', 'Use chemical quantities and atomic structure to predict periodic trends and bonding.',
      'Study gases, liquids, solids, solutions and colloids. Analyze thermal changes, spontaneity, equilibrium in solutions, electrochemistry, reaction rates, adsorption and catalysts.'),
    section('Inorganic chemistry', 'Study the origin and extraction of metals. Compare hydrogen and the s-, p-, d- and f-block elements, their compounds and coordination chemistry.'),
    section('Organic and applied chemistry', 'Name organic compounds and relate structure to reactivity. Study hydrocarbons, halogenated compounds, alcohols, phenols, ethers, carbonyl and carboxyl compounds and nitrogen compounds.',
      'Explore biomolecules, medicines, soaps, detergents, polymers and the chemistry of the environment.'),
  ],
  Biology:[
    section('Biology (314) · Diversity and organization', 'Trace the origins and evolution of life and classify microorganisms, fungi, plants and animals.',
      'Connect cell structures and tissues to organ systems. Study roots, shoots, plant transport, nutrition, nitrogen use, photosynthesis and respiration.'),
    section('Life processes and inheritance', 'Follow digestion, breathing, excretion and circulation. Explain movement, nervous and hormonal control and homeostasis.',
      'Study plant reproduction and development, human reproduction, inheritance, gene expression and the social implications of genetics.'),
    section('Ecology and health', 'Analyze ecosystems, resource conservation and pollution. Study nutrition, common diseases, immunity and applications of biotechnology.'),
  ],
  Computer:[
    section('Computer Science (330) · Systems and digital work', 'Study hardware, binary logic, software, operating systems, networks and internet communication.',
      'Use email, documents, spreadsheets, presentations and open-source resources.'),
    section('Programming and data', 'Use C++ to develop programs using types, branching, iteration, functions, arrays, structures and enumerations.',
      'Create classes and objects, use constructors and inheritance and work with pointers and files. Study data structures and relational databases.'),
    section('Web and professional practice', 'Create structured web pages with HTML, images and lists. Examine emerging computing tools, project management, entrepreneurship and professional communication.'),
  ],
  English:[
    section('English (302) · Revised literature course', 'Interpret fables, interviews and short fiction through the crow and deer fable, Mary Kom’s interview, An Astrologer’s Day and Bholi.',
      'Study the environmental essay, the drama Andha Yug, and fiction by O. Henry, Maupassant and Tolstoy. Analyze essays and poetry by Bacon, Ezekiel, Tagore, Kipling and Naidu.'),
    section('Comprehension and communication', 'Read about conservation, examination stress, Kabir and Thiruvalluvar, Indian nation builders, the response to substance misuse, Losar, Bihu and Kalidas.',
      'Practise face-to-face communication, letters, emails, reports, job applications and interviews.'),
  ],
};

export const nios = {6:levelC, 7:levelC, 8:levelC, 9:secondary, 10:secondary, 11:senior, 12:senior};

// WBBSE teaches Environment and Science as one subject in VI–VIII. IX–X
// separate Physical Science and Life Science. Preserve those paper boundaries.
function middleSchool(science, mathematics, english) {
  return { Science:science, Physics:science, Chemistry:science, Biology:science,
    Mathematics:mathematics, English:english };
}
function secondarySchool(physical, life, mathematics, english) {
  return { Physics:physical, Chemistry:physical, Biology:life, Science:[...physical,...life],
    Mathematics:mathematics, English:english };
}

const wb6 = middleSchool([
  section('Environment and Science · Life and surroundings', 'Trace the dependence of plants, animals and people on one another. Examine events around you and distinguish natural events from human activities.',
    'Describe body systems, classify living things and compare the habitats and behaviour of familiar animals. Identify kinds of waste and how they can be managed.'),
  section('Matter and measurement', 'Compare elements, compounds and mixtures. Recognise rocks, minerals and their uses.', 'Measure length, area, volume, mass and time, choosing units and instruments for each.'),
  section('Forces, fluids and tools', 'Relate force, friction, motion and energy to everyday tasks. Compare pressure and movement in liquids and gases.', 'Explain how levers, pulleys and other simple machines change the effort or direction of a force.'),
], [
  section('Numbers and calculation', 'Compare and order numbers, find factors and multiples, and calculate with integers, fractions and decimals.', 'Use ratios, the unitary method and percentages in practical problems.'),
  section('Patterns, shapes and data', 'Translate a number pattern into a simple algebraic expression. Measure and construct angles, distinguish triangles and quadrilaterals and recognise symmetry.',
    'Work with units of length and area, find perimeters and areas of rectangles and squares and read information from tables and diagrams.'),
], [
  section('Blossoms · Stories and poems', 'Read lessons 1–4, from It All Began with Drip-Drip and The Adventurous Clown to The Rainbow and The Shop That Never Was.',
    'Lessons 5–8 cover Land of the Pharaohs, How the Little Kite Learned to Fly, The Magic Fish Bone and Goodbye to the Moon.',
    'Finish with I Will Go with My Father A-ploughing, Smart Ice Cream, The Blind Boy and Rip Van Winkle.'),
  section('Language practice', 'Sequence events, distinguish speakers and explain words from their context. Practise tenses, number, agreement and punctuation in descriptions, dialogue and short narratives.'),
]);

const wb7 = middleSchool([
  section('Environment and Science · The physical world', 'Study heat, light, magnetism and electricity. Represent motion using measurements of distance and time.', 'Distinguish atoms, molecules and chemical reactions. Relate the properties of common organic and inorganic substances to their environmental uses.'),
  section('Living systems and surroundings', 'Compare nutrients in human food and how diet supports health. Compare the structure and life processes of plants and animals.', 'Investigate environmental crises, the role of plants in conservation and the connections between environmental conditions, sanitation and public health.'),
], [
  section('Arithmetic and algebra', 'Calculate with positive and negative numbers, rational numbers and fractions. Approximate a value and find square roots of fractional numbers.', 'Use variables, simple equations and algebraic identities. Work with comparisons and percentages.'),
  section('Construction and measurement', 'Construct angles and triangles with a compass. Test congruence and properties of triangles and of parallel lines cut by a transversal.', 'Work out the area of a square or rectangle, interpret paired bar graphs and compare data sets.'),
], [
  section('Blossoms · Reading', 'Read The Book of Nature, The Riddle, We Are Seven, The Beauty and the Beast and Uncle Podger Hangs a Picture.',
    'Continue with The Vagabond, Mowgli’s Brothers, The Story of Proserpine and J. C. Bose.',
    'Read The Echoing Green, The Axe, My Diary and Ghosts on the Verandah.'),
  section('Reading into writing', 'Compare a storyteller’s description with a poet’s choice of images. Revise conjunctions, agreement and tense, then use them in a letter, diary entry or connected paragraph.'),
]);

const wb8 = middleSchool([
  section('Environment and Science · Physical environment', 'Explain force, pressure, non-contact forces, transfer of heat and the behaviour of light. Use these ideas to account for familiar natural events.'),
  section('Substances and reactions', 'Compare elements and compounds, interpret simple reactions and distinguish common atmospheric gases. Trace the occurrence and uses of carbon and its compounds.'),
  section('Living organisms and their environment', 'Relate cells and tissues to the structures of living things. Explore microorganisms, the endocrine system and changes during adolescence.', 'Study food production, crop growing and animal husbandry. Compare plant groups and their environments. Examine endangered animals, threats to biodiversity and conservation.'),
], [
  section('Number and algebra', 'Calculate with rational numbers, cubes, products and quotients of polynomials. Factor expressions, simplify them and determine their common factors and multiples.', 'Apply the rule of three and percentages to mixtures and time-and-work problems. Form and solve equations and represent relationships with graphs.'),
  section('Geometry and data', 'Reason about angles on a line, vertically opposite angles, parallel lines and transversals. Compare triangle angles with their opposite sides and develop geometrical proofs.', 'Construct triangles and parallel lines and divide segments into equal parts. Read and draw pie charts and solve mixed reasoning problems.'),
], [
  section('Blossoms · Reading', 'Study The Wind Cap, Clouds and An April Day, followed by The Great Escape, Princess September and The Sea.',
    'Read A King’s Tale, The Happy Prince, Summer Friends and Tales of Childhood. Complete Midnight Express, Someone and The Man Who Planted Trees.'),
  section('Language and composition', 'Compare characters and narrative viewpoint, discuss poetic images and support interpretations with details from a passage. Use grammar, connected paragraphs and dialogue in independent writing.'),
]);

const wb9 = secondarySchool([
  section('Physical Science · Matter', 'Measure physical quantities. Compare states of matter, the atom and mole, solutions and separation of mixtures.', 'Distinguish the behaviour of acids, bases and salts and relate changes of state to heating.'),
  section('Motion, work and waves', 'Interpret graphs of motion and apply force laws. Calculate work, power and energy. Examine heat transfer and the production and propagation of sound.'),
], [
  section('Life Science · Organisms and processes', 'Classify the diversity of life, from cells to complex organisms. Relate the organisation of cells, tissues and organs to their functions.', 'Follow nutrition, respiration, transport and excretion. Explore how biology contributes to human welfare and how organisms interact within an ecosystem.'),
], [
  section('Number, algebra and applications', 'Represent real numbers, simplify powers and algebraic expressions, solve equations and use ratio, percentage and financial arithmetic.'),
  section('Geometry and data', 'Use coordinate representations, investigate congruence and inequalities in triangles, construct figures and reason about parallelograms.', 'Solve perimeter, area and measurement problems and organise data in tables and graphs.'),
], [
  section('English · First and second language', 'For English as first language, read and discuss the prose and poetry in Splendour. For English as second language, study the Class IX Bliss reader and its accompanying activities.'),
  section('Language and writing', 'Answer questions about unseen prose, infer vocabulary and discuss an author’s purpose. Practise tense, voice, reported speech and sentence transformation.', 'Plan letters, stories, reports, notices and descriptive paragraphs for a specified audience.'),
]);

const wb10 = secondarySchool([
  section('Physical Science · Energy and physical systems', 'Connect atmospheric processes with environmental concerns. Use gas laws and the mole to interpret chemical calculations.', 'Study heat, light, electricity and the atomic nucleus. Use diagrams, circuit calculations and optical relationships.'),
  section('Periodic chemistry', 'Use the periodic table to explain bonding and trends. Study electrochemical reactions, inorganic chemicals in industry, metallurgy and the properties and uses of organic compounds.'),
], [
  section('Life Science · Continuity and environment', 'Explain control and coordination in organisms and the processes supporting continuity of life.', 'Use inheritance patterns to explain variation and genetic disorders. Connect adaptation to evolution and examine threats to biodiversity and conservation.'),
], [
  section('Algebra and commercial mathematics', 'Solve quadratic equations and problems with surds, variation and proportion. Calculate interest, growth, depreciation and partnership shares.'),
  section('Geometry, trigonometry and statistics', 'Prove and apply circle and similarity theorems and complete ruler-and-compass constructions.', 'Use trigonometric ratios for heights and distances, calculate areas and volumes of solids and interpret grouped data and measures of central tendency.'),
], [
  section('English · First and second language', 'Use the Class X first-language reader for literary analysis or the Class X Bliss second-language reader for prose and poetry. Explain imagery, character, setting and the development of a theme.'),
  section('Language and composition', 'Respond to seen and unseen passages, select supporting evidence, revise grammar and transform sentences.', 'Write and edit practical texts, including a notice, formal letter, report, paragraph, story and description of a process.'),
]);

const wb11 = {
  Physics:[section('Semester I · Mechanics', 'Study units, uncertainty, vectors, straight-line and plane motion. Apply the laws of motion, work, energy, power and rotational dynamics.'),
    section('Semester II · Matter, heat and oscillations', 'Use gravitation to describe orbits. Compare the mechanical and thermal properties of solids and fluids.', 'Study thermodynamics, kinetic theory, simple harmonic motion, travelling waves and standing waves. Interpret practical measurements and their uncertainty.')],
  Chemistry:[section('Semester I · Matter and chemical structure', 'Use the mole, atomic structure, periodicity and chemical bonding. Compare solid and gaseous states and the chemistry of groups 1, 2, 13 and 14.'),
    section('Semester II · Chemical change', 'Explain thermodynamics, equilibrium and redox reactions. Apply organic nomenclature and structural principles to hydrocarbons.', 'Connect chemical processes to environmental chemistry and record observations and conclusions from practical work.')],
  Biology:[section('Semester I · Diversity, structure and cells', 'Use taxonomic categories to compare the major groups of plants and animals. Relate plant morphology and anatomy and animal tissues to function.',
    'Study cell structure, biomolecules, cell division and the cell cycle.'),section('Semester II · Physiology', 'Explain plant nutrition, photosynthesis, respiration, growth and development. Trace human respiration, circulation, excretion, movement and neural and endocrine coordination.')],
  Mathematics:[section('Semester I · Functions, algebra and change', 'Represent sets, relations, functions and trigonometric functions. Solve problems with complex numbers, quadratics, inequalities and permutations and combinations.', 'Explore limits and the derivative as a rate of change.'),
    section('Semester II · Geometry, algebra and chance', 'Use induction and the binomial theorem, sequences and series. Work with lines, conics and coordinates in three dimensions.', 'Measure dispersion and find probabilities from sample spaces and events.')],
  Computer:[section('Semester I · Computer Science or Computer Application', 'Study components, data representation and number systems. In Computer Science, design algorithms and express decisions, loops and functions in C. In Computer Application, use spreadsheets to organise data, calculate and present results.'),
    section('Semester II · Data and networks', 'In Computer Science, trace list, stack and queue operations. Study networks, digital citizenship and ethical use of information. Practise the skills for the selected paper.')],
  English:[section('English A · Literature and language', 'Semester I includes The Last Leaf, One of These Days, To Autumn and In the Bazaars of Hyderabad. Study rhetoric and practise reading and writing.', 'Semester II includes Shooting an Elephant, The Portrait of a Lady, Araby, Dover Beach and I Know Why the Caged Bird Sings. Analyse prosody and write evidence-based responses.'),
    section('English B · Reading, grammar and composition', 'Study the semester prose and poetry, rapid reading from Shakespeare adaptations including Macbeth, Othello and As You Like It, and selections from Folk-Tales of Bengal.', 'Practise comprehension, vocabulary, grammar and writing for a specified purpose.')],
};
const wb12 = {
  Physics:[section('Semester III · Fields and circuits', 'Study electrostatic fields, potential, capacitance and electric current. Apply magnetic forces, electromagnetic induction and alternating-current theory. Describe the electromagnetic spectrum.'),
    section('Semester IV · Optics and modern physics', 'Trace images and interference using ray and wave optics. Study the dual nature of radiation and matter, atoms and nuclei.', 'Interpret semiconductor devices, simple circuits and logic gates, including practical observations.')],
  Chemistry:[section('Semester III · Solutions and compounds', 'Study solutions, colloids and groups 15–18. Relate the structures of haloalkanes, haloarenes, alcohols, phenols and ethers to their properties.', 'Distinguish biomolecules and polymers by their structures and roles.'),
    section('Semester IV · Reactions and coordination', 'Study electrochemistry, reaction rates, transition and inner-transition elements and coordination compounds.', 'Compare aldehydes, ketones, carboxylic acids and amines. Interpret qualitative observations and keep a practical record.')],
  Biology:[section('Semester III · Reproduction, inheritance and evolution', 'Study flowering-plant and human reproduction, reproductive health, molecular inheritance, variation and evolution.'),
    section('Semester IV · Health, biotechnology and ecology', 'Explore immunity and health, beneficial microbes and the principles and applications of biotechnology. Study populations, ecosystems, biodiversity and conservation. Interpret specimens, observations and biological data.')],
  Mathematics:[section('Semester III · Algebra, derivatives and probability', 'Study relations, functions and inverse trigonometric functions. Use matrices and determinants to solve systems.', 'Test continuity and differentiability, apply derivatives and use conditional probability and Bayes’ theorem.'),
    section('Semester IV · Integral calculus and geometry', 'Calculate indefinite and definite integrals, areas and solutions of differential equations. Work with vectors and three-dimensional lines and planes.', 'Represent constraints graphically and solve linear programming problems.')],
  Computer:[section('Semester III · Programming and digital applications', 'In Computer Science, write and trace Python programs and examine e-commerce systems. Compare the organisation and uses of digital applications in the Computer Application paper.'),
    section('Semester IV · Data systems', 'Model data using tables, keys and relationships. Use SQL to query and update a database and explore applications of artificial intelligence.', 'For Computer Application, study operating-system functions and practise the applications prescribed for the paper.')],
  English:[section('English A · Literature and composition', 'Read scenes I–IV and then V–VII of The Glass Menagerie. Study prose and verse across both semesters, including War, India Through a Traveller’s Eyes, selections from The Legends of Pensam, When Mr Pirzada Came to Dine and A Clean, Well-Lighted Place.', 'Analyse dramatic action, imagery and argument. Practise composition, comprehension and extended responses.'),
    section('English B · Reading and expression', 'Semester III includes The Night Train at Deoli and The Bet. In Semester IV, read the Alice in Wonderland extract and Three Questions, poems including Hawk Roosting and Sonnet 73, and the play Riders to the Sea.', 'Complete the semester grammar, writing, listening, speaking and project components. Practise an extended essay and close reading of literary and unseen passages.')],
};
export const westBengal = {6:wb6, 7:wb7, 8:wb8, 9:wb9, 10:wb10, 11:wb11, 12:wb12};
