require('dotenv').config({ quiet: true });
const app = require('./app');
const connectDB = require('./config/db');
const { aiStatus } = require('./services/gemini');

const PORT = process.env.PORT || 5000;

(async () => {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }
  await connectDB(process.env.MONGODB_URI);
  app.listen(PORT, () => {
    console.log(`StudyEase running at http://localhost:${PORT}`);
    console.log(`AI mode: ${aiStatus()}`);
  });
})();