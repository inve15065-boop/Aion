import { collection, addDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Load questions from JSON file
export async function loadQuestionsFromJSON(db) {
  try {
    console.log('Loading questions from JSON...');
    
    // Fetch the JSON file
    const response = await fetch('../data/aptitude-questions.json');
    if (!response.ok) {
      throw new Error(`Failed to fetch JSON: ${response.statusText}`);
    }
    
    const data = await response.json();
    let totalAdded = 0;
    let totalFailed = 0;

    // Load natural stream
    for (const [subject, questions] of Object.entries(data.natural)) {
      for (const q of questions) {
        try {
          await addDoc(collection(db, 'aptitude_questions'), {
            stream: 'natural',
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

    // Load social stream
    for (const [subject, questions] of Object.entries(data.social)) {
      for (const q of questions) {
        try {
          await addDoc(collection(db, 'aptitude_questions'), {
            stream: 'social',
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

    console.log(`\n✅ COMPLETE: ${totalAdded} questions added, ${totalFailed} failed`);
    alert(`✅ Questions loaded from JSON!\n${totalAdded} added\n${totalFailed} failed`);
    return { success: true, added: totalAdded, failed: totalFailed };
  } catch (error) {
    console.error('Error loading from JSON:', error);
    alert(`❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}
