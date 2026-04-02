// src/config/db.js
require('dotenv').config(); // 🔹 Load environment variables

const { MongoClient } = require('mongodb');

// URI and DB Name should be fetched from environment variables
const getUri = () => process.env.MONGO_URI;
const getDbName = () => process.env.DB_NAME;

let client = null;
let dbConnection = null;

async function connectDB() {
  if (dbConnection) return dbConnection;

  const uri = getUri();
  const dbName = getDbName();

  if (!uri || !dbName) {
    console.error("Fatal Error: MONGO_URI and DB_NAME must be defined in environment configuration.");
    process.exit(1);
  }

  client = new MongoClient(uri);

  try {
    await client.connect();
    dbConnection = client.db(dbName);
    console.log(`🚀 Connected successfully to database: ${dbName}`);
    return dbConnection;
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1); // Production-safe failure on startup
  }
}

function getDB() {
  if (!dbConnection) {
    throw new Error("Database not connected. Call connectDB() first.");
  }
  return dbConnection;
}

module.exports = { connectDB, getDB };