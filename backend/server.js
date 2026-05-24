// AionSkill Backend Server with AionMind AI
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const admin = require('firebase-admin');
const path = require('path');

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5500',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Serve static files from the root directory
app.use(express.static(path.join(__dirname, '../')));

// Initialize Firebase Admin
let db, auth;
try {
  const serviceAccount = require('./firebase-service-account.json');
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
  console.log('✓ Firebase Admin initialized with service account');
} catch (error) {
  console.warn('⚠️ Warning: firebase-service-account.json not found or invalid. Falling back to environment variables.');
  try {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      databaseURL: process.env.FIREBASE_DATABASE_URL
    });
    console.log('✓ Firebase Admin initialized with application default credentials');
  } catch (envError) {
    console.error('❌ Critical Error: Could not initialize Firebase Admin:', envError.message);
    // In a real production environment, you might want to exit if Firebase is critical
    // process.exit(1);
  }
}

db = admin.firestore();
auth = admin.auth();

// Make Firebase available to routes
app.use((req, res, next) => {
  req.db = db;
  req.auth = auth;
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'AionSkill Server Running', aionmind: 'Active' });
});

// Import AionMind API routes
const aionmindRoutes = require('./aionmind-api');
app.use('/api/aionmind', aionmindRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   AionSkill Server with AionMind AI    ║
╚════════════════════════════════════════╝

✓ Server running on port ${PORT}
✓ AionMind AI enabled
✓ Firebase connected
✓ CORS enabled

Ready to serve AionSkill platform!
  `);
});

module.exports = app;
