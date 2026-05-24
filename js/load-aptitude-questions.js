// Direct question loader - works with module system
// Import this in student-dashboard.js or admin-dashboard.js

export async function loadAptitudeQuestions(db) {
  const questions = {
    natural: {
      mathematics: [
        { text: "x² - 9 = 0", optionA: "x = 3", optionB: "x = -3", optionC: "x = ±3", optionD: "x = 0", correctAnswer: "C", difficulty: "easy" },
        { text: "Derivative of x³", optionA: "x²", optionB: "3x²", optionC: "3x", optionD: "x³", correctAnswer: "B", difficulty: "medium" },
        { text: "∫x dx", optionA: "x²", optionB: "x²/2", optionC: "x²/2 + C", optionD: "x + C", correctAnswer: "C", difficulty: "medium" },
        { text: "log₁₀(1000)", optionA: "2", optionB: "3", optionC: "10", optionD: "1", correctAnswer: "B", difficulty: "easy" },
        { text: "sin(0°)", optionA: "0", optionB: "1", optionC: "-1", optionD: "0.5", correctAnswer: "A", difficulty: "easy" },
        { text: "cos(60°)", optionA: "1", optionB: "0.5", optionC: "0", optionD: "-1", correctAnswer: "B", difficulty: "easy" },
        { text: "√144", optionA: "10", optionB: "11", optionC: "12", optionD: "14", correctAnswer: "C", difficulty: "easy" },
        { text: "Slope of y = 2x + 5", optionA: "5", optionB: "2", optionC: "1", optionD: "0", correctAnswer: "B", difficulty: "easy" },
        { text: "If x = 3, find x²", optionA: "6", optionB: "3", optionC: "9", optionD: "12", correctAnswer: "C", difficulty: "easy" },
        { text: "(a − b)²", optionA: "a² − 2ab + b²", optionB: "a² + b²", optionC: "a² − b²", optionD: "ab²", correctAnswer: "A", difficulty: "medium" },
        { text: "2x = 10", optionA: "2", optionB: "5", optionC: "10", optionD: "8", correctAnswer: "B", difficulty: "easy" },
        { text: "tan(45°)", optionA: "1", optionB: "0", optionC: "-1", optionD: "0.5", correctAnswer: "A", difficulty: "easy" },
        { text: "5!", optionA: "20", optionB: "60", optionC: "120", optionD: "240", correctAnswer: "C", difficulty: "medium" },
        { text: "log(1)", optionA: "0", optionB: "1", optionC: "10", optionD: "-1", correctAnswer: "A", difficulty: "easy" },
        { text: "3² × 3³", optionA: "3⁶", optionB: "3⁵", optionC: "9⁵", optionD: "6³", correctAnswer: "B", difficulty: "medium" }
      ],
      physics: [
        { text: "Unit of force", optionA: "Joule", optionB: "Newton", optionC: "Watt", optionD: "Pascal", correctAnswer: "B", difficulty: "easy" },
        { text: "Force formula", optionA: "mv", optionB: "ma", optionC: "m/v", optionD: "a/m", correctAnswer: "B", difficulty: "easy" },
        { text: "Unit of energy", optionA: "Newton", optionB: "Joule", optionC: "Watt", optionD: "Volt", correctAnswer: "B", difficulty: "easy" },
        { text: "Speed formula", optionA: "t/d", optionB: "d/t", optionC: "d×t", optionD: "m/t", correctAnswer: "B", difficulty: "easy" },
        { text: "g value", optionA: "5 m/s²", optionB: "9.8 m/s²", optionC: "15 m/s²", optionD: "1 m/s²", correctAnswer: "B", difficulty: "easy" },
        { text: "Light fastest in", optionA: "Water", optionB: "Air", optionC: "Vacuum", optionD: "Glass", correctAnswer: "C", difficulty: "medium" },
        { text: "Unit of power", optionA: "Joule", optionB: "Watt", optionC: "Volt", optionD: "Ampere", correctAnswer: "B", difficulty: "easy" },
        { text: "Ohm's Law", optionA: "V = IR", optionB: "V = I/R", optionC: "I = VR", optionD: "R = IV", correctAnswer: "A", difficulty: "medium" },
        { text: "Frequency unit", optionA: "Hz", optionB: "m/s", optionC: "kg", optionD: "N", correctAnswer: "A", difficulty: "easy" },
        { text: "Work formula", optionA: "F × d", optionB: "F/d", optionC: "m × t", optionD: "E/t", correctAnswer: "A", difficulty: "easy" },
        { text: "Momentum", optionA: "m/a", optionB: "a/m", optionC: "mv", optionD: "v/m", correctAnswer: "C", difficulty: "medium" },
        { text: "Acceleration", optionA: "v/t", optionB: "Δv/t", optionC: "vt", optionD: "m/t", correctAnswer: "B", difficulty: "medium" },
        { text: "Voltage unit", optionA: "Watt", optionB: "Joule", optionC: "Volt", optionD: "Ohm", correctAnswer: "C", difficulty: "easy" },
        { text: "Resistance unit", optionA: "Ampere", optionB: "Volt", optionC: "Joule", optionD: "Ohm", correctAnswer: "D", difficulty: "easy" },
        { text: "Current unit", optionA: "Ampere", optionB: "Volt", optionC: "Watt", optionD: "Joule", correctAnswer: "A", difficulty: "easy" }
      ],
      biology: [
        { text: "Basic unit of life", optionA: "Atom", optionB: "Cell", optionC: "Tissue", optionD: "Organ", correctAnswer: "B", difficulty: "easy" },
        { text: "DNA stands for", optionA: "Deoxyribonucleic Acid", optionB: "Dynamic Acid", optionC: "Double Acid", optionD: "None", correctAnswer: "A", difficulty: "easy" },
        { text: "Photosynthesis occurs in", optionA: "Mitochondria", optionB: "Chloroplast", optionC: "Nucleus", optionD: "Ribosome", correctAnswer: "B", difficulty: "easy" },
        { text: "Heart chambers", optionA: "2", optionB: "3", optionC: "4", optionD: "5", correctAnswer: "C", difficulty: "easy" },
        { text: "Blood carries", optionA: "Oxygen", optionB: "Nutrients", optionC: "Waste", optionD: "All", correctAnswer: "D", difficulty: "easy" },
        { text: "Plants make food by", optionA: "Respiration", optionB: "Photosynthesis", optionC: "Digestion", optionD: "Absorption", correctAnswer: "B", difficulty: "easy" },
        { text: "Balance control", optionA: "Cerebrum", optionB: "Cerebellum", optionC: "Medulla", optionD: "Spine", correctAnswer: "B", difficulty: "medium" },
        { text: "Genetic unit", optionA: "Cell", optionB: "Gene", optionC: "Tissue", optionD: "Protein", correctAnswer: "B", difficulty: "easy" },
        { text: "Enzyme function", optionA: "Slow reaction", optionB: "Speed reaction", optionC: "Stop reaction", optionD: "Store energy", correctAnswer: "B", difficulty: "medium" },
        { text: "Respiration produces", optionA: "Oxygen", optionB: "Energy", optionC: "Water only", optionD: "Nitrogen", correctAnswer: "B", difficulty: "easy" },
        { text: "Plant cell wall", optionA: "Cellulose", optionB: "Protein", optionC: "Fat", optionD: "Sugar", correctAnswer: "A", difficulty: "easy" },
        { text: "Breathing organ", optionA: "Heart", optionB: "Kidney", optionC: "Lungs", optionD: "Liver", correctAnswer: "C", difficulty: "easy" },
        { text: "Digestion starts in", optionA: "Mouth", optionB: "Stomach", optionC: "Intestine", optionD: "Liver", correctAnswer: "A", difficulty: "easy" },
        { text: "Blood color", optionA: "Blue", optionB: "Red", optionC: "Green", optionD: "Yellow", correctAnswer: "B", difficulty: "easy" },
        { text: "Hormones produced by", optionA: "Bones", optionB: "Blood", optionC: "Glands", optionD: "Cells", correctAnswer: "C", difficulty: "medium" }
      ],
      chemistry: [
        { text: "H₂O", optionA: "Oxygen", optionB: "Water", optionC: "Hydrogen", optionD: "Acid", correctAnswer: "B", difficulty: "easy" },
        { text: "Atomic number", optionA: "Protons", optionB: "Electrons", optionC: "Neutrons", optionD: "Mass", correctAnswer: "A", difficulty: "easy" },
        { text: "pH < 7", optionA: "Acid", optionB: "Base", optionC: "Neutral", optionD: "Salt", correctAnswer: "A", difficulty: "easy" },
        { text: "NaCl", optionA: "Acid", optionB: "Base", optionC: "Salt", optionD: "Gas", correctAnswer: "C", difficulty: "easy" },
        { text: "Periodic table creator", optionA: "Newton", optionB: "Mendeleev", optionC: "Einstein", optionD: "Dalton", correctAnswer: "B", difficulty: "medium" },
        { text: "CO₂", optionA: "Carbon dioxide", optionB: "Oxygen", optionC: "Hydrogen", optionD: "Nitrogen", correctAnswer: "A", difficulty: "easy" }
      ]
    },
    social: {
      geography: [
        { text: "Capital city of Ethiopia", optionA: "Mekelle", optionB: "Addis Ababa", optionC: "Adama", optionD: "Bahir Dar", correctAnswer: "B", difficulty: "easy" },
        { text: "Largest continent", optionA: "Asia", optionB: "Africa", optionC: "Europe", optionD: "America", correctAnswer: "A", difficulty: "easy" },
        { text: "Nile River flows into", optionA: "Red Sea", optionB: "Mediterranean Sea", optionC: "Indian Ocean", optionD: "Atlantic Ocean", correctAnswer: "B", difficulty: "easy" },
        { text: "Climate of Tigray region", optionA: "Tropical", optionB: "Desert", optionC: "Semi-arid", optionD: "Polar", correctAnswer: "C", difficulty: "medium" },
        { text: "Shape of the Earth", optionA: "Flat", optionB: "Spherical", optionC: "Square", optionD: "Triangle", correctAnswer: "B", difficulty: "easy" },
        { text: "Longitude measures", optionA: "North–South", optionB: "East–West", optionC: "Height", optionD: "Depth", correctAnswer: "B", difficulty: "easy" },
        { text: "Latitude measures", optionA: "East–West", optionB: "North–South", optionC: "Depth", optionD: "Time", correctAnswer: "B", difficulty: "easy" },
        { text: "Largest desert in the world", optionA: "Kalahari", optionB: "Gobi", optionC: "Sahara", optionD: "Namib", correctAnswer: "C", difficulty: "easy" },
        { text: "Largest ocean", optionA: "Atlantic", optionB: "Pacific", optionC: "Indian", optionD: "Arctic", correctAnswer: "B", difficulty: "easy" },
        { text: "Volcano produces", optionA: "Ice", optionB: "Lava", optionC: "Water", optionD: "Sand", correctAnswer: "B", difficulty: "easy" },
        { text: "Plateau is", optionA: "Lowland", optionB: "Flat highland", optionC: "River", optionD: "Valley", correctAnswer: "B", difficulty: "medium" },
        { text: "Map scale shows", optionA: "Direction", optionB: "Distance ratio", optionC: "Color", optionD: "Height", correctAnswer: "B", difficulty: "medium" },
        { text: "Main rainfall pattern in Ethiopia", optionA: "All year", optionB: "Seasonal", optionC: "None", optionD: "Winter only", correctAnswer: "B", difficulty: "medium" },
        { text: "Population growth means", optionA: "Decrease", optionB: "Movement", optionC: "Increase in people", optionD: "Death rate", correctAnswer: "C", difficulty: "easy" },
        { text: "Soil erosion is", optionA: "Soil formation", optionB: "Water storage", optionC: "Land degradation", optionD: "Plant growth", correctAnswer: "C", difficulty: "medium" }
      ],
      history: [
        { text: "Battle of Adwa year", optionA: "1896", optionB: "1886", optionC: "1900", optionD: "1910", correctAnswer: "A", difficulty: "medium" },
        { text: "Leader at Adwa", optionA: "Tewodros II", optionB: "Menelik II", optionC: "Yohannes IV", optionD: "Haile Selassie", correctAnswer: "B", difficulty: "medium" },
        { text: "Italian invasion of Ethiopia", optionA: "1910", optionB: "1920", optionC: "1935", optionD: "1940", correctAnswer: "C", difficulty: "medium" },
        { text: "Axum civilization", optionA: "Modern", optionB: "Ancient Ethiopia", optionC: "European", optionD: "Asian", correctAnswer: "B", difficulty: "medium" },
        { text: "Lalibela churches are", optionA: "Wooden", optionB: "Rock-hewn", optionC: "Modern", optionD: "Concrete", correctAnswer: "B", difficulty: "medium" },
        { text: "Ethiopian calendar", optionA: "12 months", optionB: "10 months", optionC: "13 months", optionD: "14 months", correctAnswer: "C", difficulty: "medium" },
        { text: "United Nations formed", optionA: "1939", optionB: "1945", optionC: "1950", optionD: "1960", correctAnswer: "B", difficulty: "easy" },
        { text: "World War I started", optionA: "1914", optionB: "1918", optionC: "1920", optionD: "1930", correctAnswer: "A", difficulty: "easy" },
        { text: "World War II ended", optionA: "1940", optionB: "1943", optionC: "1945", optionD: "1950", correctAnswer: "C", difficulty: "easy" },
        { text: "Cold War was between", optionA: "Africa vs Europe", optionB: "USA vs USSR", optionC: "Asia vs Europe", optionD: "Ethiopia vs Italy", correctAnswer: "B", difficulty: "easy" },
        { text: "League of Nations failed due to", optionA: "Strong army", optionB: "Weak power", optionC: "Money", optionD: "Population", correctAnswer: "B", difficulty: "hard" },
        { text: "Haile Selassie was", optionA: "General", optionB: "Emperor", optionC: "Teacher", optionD: "Farmer", correctAnswer: "B", difficulty: "easy" },
        { text: "Derg regime was", optionA: "Civilian", optionB: "Democratic", optionC: "Military", optionD: "Colonial", correctAnswer: "C", difficulty: "medium" },
        { text: "African Union HQ", optionA: "Addis Ababa", optionB: "Nairobi", optionC: "Cairo", optionD: "Lagos", correctAnswer: "A", difficulty: "easy" },
        { text: "Colonialism means", optionA: "Freedom", optionB: "Foreign control", optionC: "Trade", optionD: "Education", correctAnswer: "B", difficulty: "easy" }
      ],
      economics: [
        { text: "Law of demand", optionA: "Price ↓ demand ↑", optionB: "Price ↑ demand ↑", optionC: "No relation", optionD: "Fixed", correctAnswer: "A", difficulty: "easy" },
        { text: "Law of supply", optionA: "Price ↓ supply ↓", optionB: "Price ↑ supply ↑", optionC: "No relation", optionD: "Fixed", correctAnswer: "B", difficulty: "easy" },
        { text: "Inflation means", optionA: "Price decrease", optionB: "Price increase", optionC: "No change", optionD: "Trade", correctAnswer: "B", difficulty: "easy" },
        { text: "GDP means", optionA: "Total production", optionB: "Population", optionC: "Trade", optionD: "Income only", correctAnswer: "A", difficulty: "easy" },
        { text: "Unemployment", optionA: "Working", optionB: "No job", optionC: "Study", optionD: "Travel", correctAnswer: "B", difficulty: "easy" },
        { text: "Market is", optionA: "School", optionB: "Office", optionC: "Buy & sell place", optionD: "Farm", correctAnswer: "C", difficulty: "easy" },
        { text: "Scarcity", optionA: "Unlimited", optionB: "Limited resources", optionC: "Plenty", optionD: "Free goods", correctAnswer: "B", difficulty: "easy" },
        { text: "Opportunity cost", optionA: "Free choice", optionB: "Next best alternative", optionC: "Money", optionD: "Profit", correctAnswer: "B", difficulty: "hard" },
        { text: "Capital", optionA: "Labor", optionB: "Land", optionC: "Tools/Money", optionD: "Time", correctAnswer: "C", difficulty: "easy" },
        { text: "Trade", optionA: "Buying only", optionB: "Selling only", optionC: "Exchange goods", optionD: "Farming", correctAnswer: "C", difficulty: "easy" }
      ],
      civics: [
        { text: "Constitution", optionA: "Supreme law", optionB: "Rule", optionC: "Advice", optionD: "Policy", correctAnswer: "A", difficulty: "easy" },
        { text: "Democracy", optionA: "Dictatorship", optionB: "People power", optionC: "Military rule", optionD: "Monarchy", correctAnswer: "B", difficulty: "easy" },
        { text: "Human rights", optionA: "Luxury", optionB: "Basic freedoms", optionC: "Money", optionD: "Property", correctAnswer: "B", difficulty: "easy" },
        { text: "Rule of law", optionA: "Law applies to all", optionB: "Only leaders", optionC: "No law", optionD: "Random", correctAnswer: "A", difficulty: "easy" },
        { text: "Citizenship", optionA: "Visitor", optionB: "Legal membership", optionC: "Tourist", optionD: "Worker", correctAnswer: "B", difficulty: "easy" },
        { text: "Equality", optionA: "Bias", optionB: "Fair treatment", optionC: "Power", optionD: "Control", correctAnswer: "B", difficulty: "easy" },
        { text: "Justice", optionA: "Punishment", optionB: "Fairness", optionC: "Power", optionD: "Law only", correctAnswer: "B", difficulty: "easy" },
        { text: "Election", optionA: "Talking", optionB: "Voting process", optionC: "Fighting", optionD: "Law", correctAnswer: "B", difficulty: "easy" },
        { text: "Government", optionA: "Family", optionB: "Leadership system", optionC: "School", optionD: "Business", correctAnswer: "B", difficulty: "easy" },
        { text: "Responsibility", optionA: "Duty", optionB: "Freedom", optionC: "Right", optionD: "Choice", correctAnswer: "A", difficulty: "easy" },
        { text: "Ethics", optionA: "Rules", optionB: "Moral principles", optionC: "Laws", optionD: "Orders", correctAnswer: "B", difficulty: "medium" }
      ]
    }
  };

  try {
    console.log('Loading 102 aptitude questions...');
    let totalAdded = 0;
    let totalFailed = 0;

    for (const [stream, subjects] of Object.entries(questions)) {
      for (const [subject, questionList] of Object.entries(subjects)) {
        for (const q of questionList) {
          try {
            await db.collection('aptitude_questions').add({
              stream: stream,
              subject: subject,
              text: q.text,
              options: {
                A: q.optionA,
                B: q.optionB,
                C: q.optionC,
                D: q.optionD
              },
              correctAnswer: q.correctAnswer,
              difficulty: q.difficulty,
              createdAt: new Date(),
              updatedAt: new Date()
            });
            totalAdded++;
            console.log(`✅ Added: ${subject} - ${q.text.substring(0, 40)}...`);
          } catch (error) {
            totalFailed++;
            console.error(`❌ Failed: ${subject} - ${error.message}`);
          }
        }
      }
    }

    console.log(`\n✅ COMPLETE: ${totalAdded} questions added, ${totalFailed} failed`);
    alert(`✅ Aptitude questions loaded!\n${totalAdded} added\n${totalFailed} failed`);
    return { success: true, added: totalAdded, failed: totalFailed };
  } catch (error) {
    console.error('Error loading questions:', error);
    alert(`❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}
