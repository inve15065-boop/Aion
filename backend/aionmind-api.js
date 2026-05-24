// AionMind Backend API
// Real AI powered by Google Gemini SDK
const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const router = express.Router();

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

// Middleware to verify user token using Firebase Admin
const verifyUser = async (req, res, next) => {
  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ success: false, error: 'No authorization token provided' });
  }
  
  try {
    const decodedToken = await req.auth.verifyIdToken(token);
    req.userId = decodedToken.uid;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
};

// Get user context for personalized responses
async function getUserContext(db, userId) {
  try {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) return 'User profile not found.';

    const userData = userDoc.data();
    let context = `User Profile:\n`;
    context += `- Name: ${userData.name || 'Unknown'}\n`;
    context += `- Role: ${userData.role || 'student'}\n`;
    context += `- Email: ${userData.email || 'N/A'}\n`;

    // Add role-specific context
    if (userData.role === 'student') {
      const skillsSnap = await db.collection('skills').where('userId', '==', userId).limit(10).get();
      if (!skillsSnap.empty) {
        const skills = skillsSnap.docs.map(doc => doc.data().name).join(', ');
        context += `- Current Skills: ${skills}\n`;
      }
      
      const enrollmentsSnap = await db.collection('enrollments').where('userId', '==', userId).limit(5).get();
      context += `- Enrolled Courses: ${enrollmentsSnap.size}\n`;
    } else if (userData.role === 'trainer') {
      const coursesSnap = await db.collection('courses').where('trainerId', '==', userId).get();
      context += `- Courses Managed: ${coursesSnap.size}\n`;
    }

    return context;
  } catch (error) {
    console.error('Error getting user context:', error);
    return 'Error retrieving user profile context.';
  }
}

// Chat endpoint
router.post('/chat', verifyUser, async (req, res) => {
  try {
    const { message, conversationHistory } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    // Get the model
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    // Get user context from Firestore
    const userContext = await getUserContext(req.db, req.userId);

    // Prepare history for Gemini
    // Gemini history format: [{ role: "user", parts: [{ text: "..." }] }, { role: "model", parts: [{ text: "..." }] }]
    const formattedHistory = (conversationHistory || []).map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));

    // System instruction (Gemini-pro doesn't have a separate system prompt in this SDK version, so we prepend it)
    const systemInstruction = `You are AionMind, the advanced AI educational assistant for the AionSkill platform.
Your goal is to provide personalized, professional, and encouraging guidance to students, trainers, and employers.

${userContext}

Capabilities & Guidelines:
1. Skills: Recommend skills based on user goals.
2. Learning: Explain complex topics simply.
3. Career: Provide interview prep and career advice.
4. Professionalism: Be concise but thorough. Use clear formatting.
5. Contextual: Use the provided User Profile to personalize your advice.

If the user asks about something outside education/careers, politely bring them back to their learning journey on AionSkill.`;

    // Start chat with history
    const chat = model.startChat({
      history: formattedHistory,
      generationConfig: {
        maxOutputTokens: 1024,
        temperature: 0.7,
      },
    });

    // Send message with system instruction if it's the first message
    const prompt = formattedHistory.length === 0 
      ? `${systemInstruction}\n\nUser: ${message}`
      : message;

    const result = await chat.sendMessage(prompt);
    const response = await result.response;
    const aiResponse = response.text();

    // Log conversation to Firestore (background)
    req.db.collection('aionmind_logs').add({
      userId: req.userId,
      message,
      response: aiResponse,
      timestamp: new Date(),
    }).catch(err => console.error('Error logging to Firestore:', err));

    res.json({
      success: true,
      response: aiResponse
    });

  } catch (error) {
    console.error('AionMind Chat Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate AI response. ' + (error.message || '')
    });
  }
});

// History endpoint
router.get('/history', verifyUser, async (req, res) => {
  try {
    const logsSnap = await req.db.collection('aionmind_logs')
      .where('userId', '==', req.userId)
      .orderBy('timestamp', 'desc')
      .limit(20)
      .get();

    const history = [];
    logsSnap.forEach(doc => {
      const data = doc.data();
      history.push({ role: 'user', content: data.message });
      history.push({ role: 'ai', content: data.response });
    });

    res.json({
      success: true,
      history: history.reverse() // Chronological order
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch chat history' });
  }
});

module.exports = router;
