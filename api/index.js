
const app = require('../server/app');
const connectDB = require('../server/config/db');

let dbConnection;

module.exports = async (req, res) => {
  try {
    if (!dbConnection) {
      dbConnection = connectDB(process.env.MONGODB_URI);
    }

    await dbConnection;
    return app(req, res);
  } catch (error) {
    dbConnection = null;
    console.error('Serverless API error:', error);

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
