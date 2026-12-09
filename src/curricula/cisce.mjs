// Session 2026–27. The council's Upper Primary Curriculum supplies VI–VIII.
// IX and XI start the 2028 examination syllabuses. X and XII finish the 2027 syllabuses.
const section = (title, ...topics) => ({ title, topics });

const grade6 = {
  English: [
    section('Reading and literature', 'Follow the sequence in fiction and nonfiction. Identify a main idea, supporting details, a narrator’s perspective and a character’s motivation.', 'Read poems aloud and discuss their imagery, sound and meaning. Use passages to support a response to a text.'),
    section('Speaking, writing and language', 'Listen for information, recount experiences and take turns in discussions and presentations.', 'Plan, draft and revise descriptions, stories, letters and reports for a particular reader.', 'Use pronouns consistently, maintain tense and subject–verb agreement, punctuate sentences and work out new vocabulary from context, roots and affixes.'),
  ],
  Mathematics: [
    section('Numbers, sets and comparison', 'Read, estimate and calculate with whole numbers and integers. Use factors, multiples, divisibility and prime factorisation to find HCF and LCM.', 'Compare fractions and decimals and carry out arithmetic with them. Describe sets, their elements and ways of representing them.', 'Solve everyday problems using ratios, equivalent proportions, percentages and the unitary method.'),
    section('Algebra and geometry', 'Use variables to express patterns and translate simple word problems into equations.', 'Identify lines, angles, plane figures and solids. Construct geometrical figures with instruments and recognise reflection symmetry.'),
    section('Measurement and data', 'Convert units, calculate perimeter and work out the areas of rectangles and squares.', 'Collect and organise observations in tally tables. Choose scales and interpret pictographs and bar charts.'),
  ],
  Physics: [
    section('Matter and measurement', 'Describe solids, liquids and gases through their properties. Distinguish the magnitude of a measurement from its unit.', 'Measure length, mass, time and temperature with appropriate instruments.'),
    section('Forces, energy and light', 'Explain how contact and non-contact forces affect objects. Identify forms, sources and transformations of energy.', 'Trace the straight-line travel of light and explain shadows and images in a pinhole camera.'),
    section('Magnetism', 'Investigate attraction and repulsion, magnetic poles, compass direction and the differences between permanent and temporary magnets.'),
  ],
  Chemistry: [
    section('Materials and changes of state', 'Recognise the use of chemistry in daily life and the purpose of common laboratory equipment.', 'Distinguish elements, compounds and mixtures. Describe the properties of the states of matter and changes between them.'),
    section('Water and the atmosphere', 'Examine water as a solvent, solutions and the water cycle. Relate conservation to a clean water supply.', 'Identify the constituents of air and their importance for life, combustion and the environment.'),
  ],
  Biology: [
    section('Plant structures and cells', 'Relate the parts of a leaf and a flower to their functions. Investigate photosynthesis, transpiration and pollination.', 'Identify the main structures of plant and animal cells and compare their roles.'),
    section('Body systems and health', 'Trace food, air and blood through the digestive, respiratory and circulatory systems. Distinguish breathing from cellular respiration.', 'Explore diet, hygiene and prevention of illness. Explain how structural and behavioural adaptations help organisms survive in different habitats.'),
  ],
  Computer: [
    section('Computer systems and digital work', 'Classify computers and computer languages. Organise, copy, move and find files and folders.', 'Create and format tables in a word processor, use mail merge, and develop presentations with visual effects.'),
    section('Programming and the web', 'Build a simple interactive game with events, sprites and scripts in Scratch.', 'Structure a basic HTML page. Use browsers, search tools and web resources responsibly.'),
  ],
};

const grade7 = {
  English: [
    section('Reading, discussion and listening', 'Compare ideas across prose, poetry, media and spoken texts. Draw inferences and discuss how details reveal purpose, character and theme.', 'Listen to a discussion or presentation, distinguish relevant claims and ask questions that advance the conversation.'),
    section('Writing and language', 'Develop narratives, poems, descriptive and expository writing, letters and reports. Plan paragraphs, select supporting detail and edit for audience and purpose.', 'Distinguish clauses from phrases and simple, compound and complex sentences. Use active and passive voice and explore synonyms, antonyms and analogies.'),
  ],
  Mathematics: [
    section('Numbers and commercial arithmetic', 'Calculate with integers, rational numbers, fractions, decimals and powers. Use the laws of exponents and represent sets and their relationships.', 'Apply ratios and percentages to rates, speed, profit, loss and simple interest.'),
    section('Algebra and shapes', 'Form and simplify expressions, solve linear equations and interpret inequalities.', 'Investigate angle relationships, triangles and their congruence, constructions, symmetry and the representation of solids.'),
    section('Mensuration and statistics', 'Find areas and perimeters of common plane figures, including circles. Convert between units of area.', 'Use mean, median and mode to describe data. Interpret graphs and use simple experiments to discuss chance.'),
  ],
  Physics: [
    section('Measurement, motion and work', 'Measure area, volume and density. Describe motion, calculate speed and relate force and pressure to familiar situations.', 'Relate force and displacement to work, and compare different forms of energy.'),
    section('Light, heat and sound', 'Explain reflection in plane mirrors and trace reflected rays. Compare temperature with heat and describe how heating affects materials.', 'Connect sound to vibration and distinguish sources and characteristics of sound.'),
    section('Electricity and magnetism', 'Read simple circuit diagrams. Investigate the magnetic effect of current and explain applications of electromagnets.'),
  ],
  Chemistry: [
    section('Particles and substances', 'Use a particle model for matter and distinguish physical changes from chemical ones.', 'Choose a separation method using differences in the properties of the substances in a mixture.'),
    section('Atoms, symbols and materials', 'Relate basic atomic structure to elements. Read chemical symbols, valencies, formulae and word equations.', 'Compare the properties and uses of metals and nonmetals. Examine atmospheric gases, pollution and the importance of clean air.'),
  ],
  Biology: [
    section('Tissues and classification', 'Compare types of plant and animal tissues and relate their structure to their jobs.', 'Use shared features to distinguish the five kingdoms and recognise major groups of plants and animals.'),
    section('Life processes and health', 'Compare photosynthesis with respiration and explain their roles in plants.', 'Trace wastes through the human excretory system and explain the role of the nervous system. Distinguish common allergens, routes of exposure and allergic responses.'),
  ],
  Computer: [
    section('Hardware, numbers and digital citizenship', 'Identify the roles of internal components, peripherals and storage. Represent numbers in different bases and convert between common number systems.', 'Recognise signs of malicious software and practise prevention, safe communication, privacy and respect for intellectual property.'),
    section('Productivity and web design', 'Enter data and calculate with cell references and formulas in a spreadsheet. Distinguish a database, table, record and field.', 'Extend an HTML page with lists, images, links and tables.'),
  ],
};

const grade8 = {
  English: [
    section('Interpretation and discussion', 'Take notes from extended talks, synthesise ideas and present a reasoned viewpoint.', 'Read prose, drama and poetry critically. Examine perspective, figurative language, social context and how evidence supports an interpretation.'),
    section('Composition and grammar', 'Research and organise descriptions, arguments, narratives, letters and reports. Revise for coherence, accuracy and style.', 'Analyse main and subordinate clauses and transform simple, compound and complex sentences. Adapt vocabulary, register, punctuation and grammar to the audience.'),
  ],
  Mathematics: [
    section('Numbers and proportion', 'Calculate with rational numbers, powers, roots, squares and cubes, and represent relationships between sets.', 'Solve direct and inverse proportion and commercial problems involving discount, profit, loss, tax and compound interest.'),
    section('Algebra and geometry', 'Multiply, divide and factor algebraic expressions. Use identities, inequalities and equations in one variable to solve problems.', 'Explore polygons, quadrilateral and parallelogram properties, geometrical constructions and symmetry.'),
    section('Measurement, graphs and chance', 'Calculate areas of trapezia, polygons and semicircles. Find surface areas, volumes and capacities of common solids.', 'Group observations, read graphs and pie charts, and work out simple probabilities.'),
  ],
  Physics: [
    section('Matter, measurement and mechanics', 'Use the kinetic model of matter to explain changes of state. Measure the density of regular and irregular objects.', 'Explore the turning effect of a force and pressure in solids, liquids and the atmosphere. Apply ideas of work, power, and kinetic and potential energy.'),
    section('Light, heat, sound and electricity', 'Trace reflection and refraction, including the formation of images. Distinguish conduction, convection, radiation and thermal expansion.', 'Connect pitch and loudness to vibrations. Interpret electrical circuits, electrical power and household energy use.'),
  ],
  Chemistry: [
    section('Matter and chemical language', 'Describe the particle model and changes in matter. Compare physical and chemical change, classify substances and review separation.', 'Use protons, neutrons, electrons and valency to interpret symbols, formulae and balanced equations. Distinguish common types of reactions.'),
    section('Hydrogen, water and carbon', 'Relate the properties of hydrogen to its uses and its position among the elements.', 'Study water as a solvent and compare hard and soft water. Compare forms of carbon, their properties and familiar carbon compounds.'),
  ],
  Biology: [
    section('Plants, reproduction and ecosystems', 'Explain absorption and transport of water, minerals and food through plants.', 'Compare sexual and asexual reproduction in plants and animals. Trace energy and feeding relationships through an ecosystem.'),
    section('Human biology and food production', 'Explain coordination by the nervous and endocrine systems and transport by the circulatory system.', 'Distinguish communicable diseases and preventive measures. Examine agriculture, horticulture, animal husbandry and the use of microbes in food production.'),
  ],
  Computer: [
    section('Operating systems and data', 'Explain how an operating system manages hardware, files and applications and how a graphical interface supports the user.', 'Use spreadsheet functions, organise data and select charts that answer a question.'),
    section('Designing programs and networks', 'Write an algorithm and draw a flowchart before translating it into code. Test decisions, sequences and loops.', 'Relate apps to user needs and development steps. Compare network types, topologies and the role of network devices.'),
  ],
};

const grade9 = {
  English: [
    section('English Language', 'Write a composition, a formal or personal letter, a notice and an email. Practise grammar, sentence transformation, comprehension and summary writing.', 'Listening and speaking form part of the internal assessment.'),
    section('Literature in English', 'Study Acts I and II of Julius Caesar. Trace the characters’ motives, arguments and decisions through the text.', 'Treasure Chest stories — Bonku Babu’s Friend, Oliver Asks for More, The Model Millionaire, The Home-coming and The Boy Who Broke the Bank.', 'Treasure Chest poems — The Night Mail, Skimbleshanks: The Railway Cat, I Remember, I Remember, A Doctor’s Journal Entry for August 6, 1945 and A Work of Artifice.'),
  ],
  Mathematics: [
    section('Arithmetic, finance and algebra', 'Classify rational and irrational numbers. Calculate compound interest and compare its growth with simple interest.', 'Expand algebraic products, factor expressions and solve simultaneous linear equations. Work with exponents and logarithms.'),
    section('Geometry and trigonometry', 'Use properties of triangles, midpoint and intercept results, quadrilaterals and circles in proofs and constructions.', 'Identify trigonometric ratios in a right triangle, use standard angle values and relate complementary angles.', 'Plot Cartesian coordinates, find the distance between points and solve pairs of equations graphically.'),
    section('Mensuration and statistics', 'Find areas and perimeters of plane shapes, including triangles and circles, and surface areas and volumes of cubes and cuboids.', 'Collect and organise raw data into frequency distributions and present it graphically.'),
  ],
  Physics: [
    section('Measurement and mechanics', 'Select units, read a vernier scale and screw gauge, estimate measurement limits and study the period of a pendulum.', 'Describe one-dimensional motion with graphs and equations. Apply Newton’s laws and gravitation, distinguish mass from weight and explain friction.', 'Relate pressure to depth in a liquid. Explain atmospheric pressure, buoyancy, relative density, flotation and Archimedes’ principle.'),
    section('Heat, waves and electromagnetism', 'Distinguish heat from temperature, study the unusual expansion of water and explain the greenhouse effect.', 'Trace reflections from plane and spherical mirrors. Describe sound waves, their propagation and measurable characteristics.', 'Interpret a simple electrical circuit and distinguish potential difference, current and resistance. Map magnetic fields, including the Earth’s field.'),
    section('Practical work', 'Record instrument readings, measurements and graphs and use them to interpret mechanics, light, heat and circuit observations.'),
  ],
  Chemistry: [
    section('Chemical language, reactions and water', 'Use element symbols, valencies, formulae and relative masses to read and balance equations.', 'Classify common reactions, observe their energy changes and distinguish oxidation from reduction.', 'Explain solubility, crystals, hardness and the behaviour of water in familiar substances.'),
    section('Atoms, gases and the environment', 'Relate atomic models, electrons, isotopes and ion formation to bonding and the arrangement of elements in the periodic table.', 'Study the properties and uses of hydrogen. Relate gas volume to pressure and absolute temperature using Boyle’s and Charles’s laws.', 'Identify causes and effects of air pollution, acid rain, global warming and ozone depletion.'),
    section('Practical work', 'Interpret observations, flame colours and changes on heating. Identify evidence for the type of reaction and record balanced equations.'),
  ],
  Biology: [
    section('Cells, plants and diversity', 'Compare plant and animal cells and tissues. Study flower structure, pollination, fertilisation, seed structure, germination and respiration in plants.', 'Distinguish major animal groups by their defining characteristics. Explain beneficial and harmful roles of bacteria and fungi in everyday life.'),
    section('Human biology, health and practical work', 'Follow digestion, absorption and assimilation. Relate bones and joints to movement and the structure of skin to its functions and temperature regulation.', 'Distinguish disease categories, immunity and prevention. Identify the roles of the Red Cross and WHO.', 'Use labelled drawings and specimen observations to identify cells, tissues, flowers, seeds and organs.'),
  ],
  Computer: [
    section('Java fundamentals', 'Explain objects, classes and the principles of object-oriented programming. Identify Java tokens, literals, types and operators.', 'Write the structure of a class, accept and convert input, produce output and use the Math library.'),
    section('Control flow and responsible computing', 'Use conditionals, switch statements, loops and nested for loops to solve problems. Trace programs and check their results.', 'Recognise privacy, intellectual property and other ethical responsibilities when creating or using software. Complete programming assignments.'),
  ],
};

const grade10 = {
  English: [
    section('English Language', 'Write a composition, letter, notice and email for different purposes and audiences. Interpret an unseen passage, summarise it and revise grammatical constructions.', 'Prepare listening and speaking work for internal assessment.'),
    section('Literature in English', 'Study Acts III, IV and V of Julius Caesar, including the speeches after Caesar’s death and the consequences at Philippi.', 'Treasure Chest stories — With the Photographer, The Elevator, The Girl Who Can, The Pedestrian and The Last Lesson.', 'Treasure Chest poems — Haunted Houses, The Glove and the Lions, When Great Trees Fall, A Considerable Speck and The Power of Music.'),
  ],
  Mathematics: [
    section('Finance and algebra', 'Calculate GST, interest on recurring deposits and returns from shares and dividends.', 'Solve linear inequalities and quadratic equations. Work with proportion, polynomial factorisation, remainders, matrices, arithmetic and geometric progressions.'),
    section('Geometry and measurement', 'Study reflections, section and midpoint formulae, slopes and equations of lines. Apply similarity, loci, circle theorems, tangent properties and constructions.', 'Find surface areas and volumes of cylinders, cones and spheres, including combined solids. Use trigonometric identities and solve heights-and-distances problems.'),
    section('Statistics and probability', 'Find measures of central tendency from raw and grouped data. Construct and interpret histograms and cumulative frequency curves.', 'Compute probabilities of simple events and their complements.'),
  ],
  Physics: [
    section('Mechanics and machines', 'Calculate moments and analyse equilibrium and centre of gravity. Relate circular motion to a central force.', 'Connect work, power, potential and kinetic energy. Analyse conservation of energy, levers and pulleys using mechanical advantage, velocity ratio and efficiency.'),
    section('Light, sound and heat', 'Explain refraction through slabs and prisms, total internal reflection and lenses. Use ray diagrams, the lens formula and the electromagnetic spectrum.', 'Distinguish free, damped and forced vibrations, resonance and echoes. Relate waveforms to pitch, loudness and quality.', 'Use specific heat capacity, calorimetry, latent heat and changes of state to solve heat-balance problems.'),
    section('Electricity and modern physics', 'Use Ohm’s law, resistance networks, electrical power and energy. Describe household wiring, safety, electromagnetism and electromagnetic induction.', 'Compare alpha, beta and gamma radiation. Explain nuclear change, fission, fusion and radiation safety.', 'Analyse experimental readings and graphs from optics, electricity, mechanics and calorimetry.'),
  ],
  Chemistry: [
    section('Patterns, bonding and chemical analysis', 'Explain periodic trends and compare electrovalent, covalent and coordinate bonds.', 'Classify acids, bases and salts and interpret ion tests through characteristic observations.', 'Use mole, molar mass, molar volume, empirical and molecular formulae and balanced equations in stoichiometry.'),
    section('Matter, industry and carbon chemistry', 'Explain electrolysis and relate electrode changes to ion movement. Relate the properties of metals to their occurrence, extraction and uses.', 'Compare the properties and uses of hydrogen chloride, ammonia, nitric acid and sulphuric acid.', 'Name and classify common carbon compounds, recognise homologous series, isomers and functional groups, and study hydrocarbons, ethanol and ethanoic acid.'),
    section('Practical work', 'Interpret results from qualitative analysis and from common acid, alkali, salt and gas observations. Express conclusions through equations.'),
  ],
  Biology: [
    section('Inheritance and plants', 'Study the cell cycle, mitosis and meiosis, chromosome structure and Mendelian inheritance.', 'Explain root absorption, osmosis, transpiration, photosynthesis and the role of plant hormones in coordinated growth.'),
    section('People and the environment', 'Relate circulatory, excretory, nervous, endocrine and reproductive structures to their functions. Study the sense organs.', 'Analyse population growth, human evolution and the causes, effects and control of pollution.', 'Interpret microscopy, plant physiology observations and anatomical diagrams as part of practical assessment.'),
  ],
  Computer: [
    section('Object-oriented Java', 'Review Class IX programming. Model a problem with classes, objects, fields and methods. Pass parameters, return values and overload methods.', 'Use constructors, library and wrapper classes, access modifiers and encapsulation.'),
    section('Arrays, strings and applied programs', 'Store and traverse one- and two-dimensional arrays. Search and sort data and solve matrix problems.', 'Use character and String operations for text processing. Trace, document and test Java programs in practical assignments.'),
  ],
};

const grade11 = {
  Mathematics: [
    section('Sets, functions and algebra', 'Represent sets, operations and relations with notation, intervals and Venn diagrams. Compare functions and their graphs and use trigonometric identities and equations.', 'Work with complex numbers and quadratic equations, permutations and combinations, the binomial theorem, and arithmetic and geometric sequences and series.'),
    section('Geometry, analysis and data', 'Use distance, slope and line equations in the coordinate plane. Study circles and conic sections, and locate points in three dimensions.', 'Evaluate limits and interpret a derivative as a rate of change. Summarise dispersion and use sample spaces and events to calculate probability.', 'Complete mathematical project work and explain the reasoning behind the results.'),
  ],
  Physics: [
    section('Measurements and mechanics', 'Use SI units, dimensions, uncertainty and significant figures. Analyse one- and two-dimensional motion with graphs and vectors.', 'Apply Newton’s laws, friction, work, energy, power and momentum. Study the centre of mass, torque, rotational motion and gravitation.'),
    section('Matter, heat and waves', 'Relate elasticity, pressure, viscosity, surface tension and heat transfer to material behaviour.', 'Study thermodynamic processes, the kinetic theory of gases, simple harmonic motion, wave propagation, standing waves and sound.', 'Record practical measurements, plot graphs, estimate uncertainty and present a project and practical file.'),
  ],
  Chemistry: [
    section('Atoms, substances and bonding', 'Use the mole and balanced equations for composition and reaction calculations. Interpret atomic spectra, electronic configurations and periodic trends.', 'Explain molecular shapes, covalent and ionic bonding, and intermolecular forces.'),
    section('Chemical change and organic chemistry', 'Use energy, enthalpy and entropy to describe changes. Apply equilibrium ideas to reactions, acids and bases, and interpret oxidation and reduction.', 'Name and classify organic compounds, compare isomers and study the structure, properties and reactions of hydrocarbons.', 'Analyse practical observations, quantitative measurements and qualitative tests and maintain a laboratory record and project.'),
  ],
  Biology: [
    section('Diversity, organisation and cells', 'Classify living organisms and relate their characteristics to major plant and animal groups.', 'Connect morphology and anatomy with the functions of plant and animal tissues. Study cell organisation, biomolecules, enzymes and cell division.'),
    section('Plant and human physiology', 'Explain photosynthesis, cellular respiration, plant growth and the action of plant regulators.', 'Trace breathing, circulation and excretion. Explain movement, nervous coordination and endocrine control.', 'Interpret specimens, diagrams and observations in practical work and complete the project and practical file.'),
  ],
  Computer: [
    section('Computer hardware and logic', 'Convert between number systems, interpret signed representations and character encodings, and apply propositional logic and Boolean operations to circuits.'),
    section('Java programming and problem solving', 'Model objects and classes. Use primitive and wrapper types, expressions, scope, decisions, loops, methods and constructors.', 'Process arrays and strings, read and write text files, and trace and test algorithms and practical programs.'),
    section('Python and computing in society', 'Use Python types, expressions, control structures and collections in small programs. Examine developments in computing and their social and ethical implications.'),
  ],
  English: [
    section('Language and project work', 'Plan and edit compositions, directed writing and proposals. Use grammar accurately and interpret unseen passages.', 'Practise listening and speaking tasks and develop a written literature project using evidence from a chosen text.'),
    section('English literature', 'Read Acts I and II of Macbeth. In Prism, study A Living God, Advice to Youth, The Paper Menagerie, The Great Automatic Grammatizator and Thank You, Ma’am.', 'In Rhapsody, study Abhisara: The Tryst, Why I Like the Hospital, Sonnet 116, Death of a Naturalist and Strange Meeting.'),
    section('Alternative paper · Modern English', 'Read Acts I and II of Pygmalion. In Perspectives, study Lawley Road, The Landlady, Most Beautiful, Dream-Children: A Reverie and the Settling in at Cornell excerpt.', 'In Reflections, study Father Returning Home, Life Doesn’t Frighten Me, Sadness Comes, A Prayer for My Daughter and Bora Ring.'),
  ],
};

const grade12 = {
  Mathematics: [
    section('Functions, algebra and calculus', 'Study relations, functions and inverse trigonometric functions. Use matrices and determinants to represent and solve systems of equations.', 'Study continuity, differentiability, applications of derivatives, indefinite and definite integration, areas and differential equations.'),
    section('Vectors, optimisation and probability', 'Use vectors and three-dimensional coordinate geometry. Formulate linear programming problems and interpret feasible regions.', 'Study conditional probability, independent events and Bayes’ theorem. Communicate a mathematical investigation through project work.'),
  ],
  Physics: [
    section('Electricity and magnetism', 'Model charge, electric fields, potential and capacitance. Solve steady-current circuits and interpret magnetic forces, fields and magnetism in matter.', 'Explain electromagnetic induction, alternating current circuits and the electromagnetic spectrum.'),
    section('Light and modern physics', 'Study ray and wave optics, lenses, optical instruments, interference, diffraction and polarisation.', 'Connect photons and matter waves with atomic and nuclear models. Study semiconductor materials, diodes and simple devices.', 'Analyse experimental data and submit the practical file and project.'),
  ],
  Chemistry: [
    section('Physical and inorganic chemistry', 'Study solutions, colligative properties, electrochemical cells, conductivity, reaction rates and rate laws.', 'Compare the d- and f-block elements and use the structures, nomenclature and bonding of coordination compounds.'),
    section('Organic chemistry and laboratory work', 'Compare the preparations, properties and reactions of halo compounds, alcohols, phenols, ethers, aldehydes, ketones, carboxylic acids and nitrogen compounds.', 'Relate the structures and functions of biomolecules. Interpret quantitative and qualitative practical work and complete the project and practical file.'),
  ],
  Biology: [
    section('Reproduction and inheritance', 'Study flowering-plant and human reproduction and reproductive health. Analyse inheritance, variation, molecular genetics and evolution.'),
    section('Health, applications and ecology', 'Study immunity, disease and the roles of microbes in human welfare. Explain the principles and applications of biotechnology at a conceptual level.', 'Compare populations, ecosystems and energy flow, biodiversity and conservation. Interpret specimens, diagrams and practical records and prepare the project.'),
  ],
  Computer: [
    section('Logic and programming', 'Use Boolean algebra, truth tables, simplification and logic circuits. Design, trace and implement Java algorithms with methods, arrays, strings and recursion.'),
    section('Program design and data structures', 'Use classes, inheritance, interfaces and polymorphism. Study stacks, queues, linked lists, binary trees and traversal.', 'Compare search and sorting methods and their complexity. Document, test and explain working programs for the practical assessment.'),
  ],
  English: [
    section('Language and project work', 'Write sustained compositions, directed responses and proposals. Develop grammatical accuracy, comprehension, inference and concise expression.', 'Complete listening, speaking and writing work and an independent response to a prescribed literary text.'),
    section('English literature', 'Read Acts III, IV and V of Macbeth. In Prism, study Atithi / Guest, The Cookie Lady, There Will Come Soft Rains, Indigo and The Medicine Bag.', 'In Rhapsody, study Telephone Conversation, Tithonus, Beethoven, Small Towns and the River and Death Be Not Proud.'),
    section('Alternative paper · Modern English', 'Read Acts III, IV and V of Pygmalion. In Perspectives, study The Doll’s House, Death by Scrabble, The Dreamer, Games at Twilight and The Father-Thing.', 'In Reflections, study My Grandmother’s House, Refugee Blues, Urban, Ode to Tomatoes and The Black Santa.'),
  ],
};

function withScience(grade) {
  const Science = ['Physics','Chemistry','Biology'].flatMap(subject =>
    grade[subject].map(unit => ({...unit,title:subject + ' · ' + unit.title})));
  return {...grade,Science};
}

export const cisce = {6:withScience(grade6),7:withScience(grade7),8:withScience(grade8),9:withScience(grade9),10:withScience(grade10),11:grade11,12:grade12};
