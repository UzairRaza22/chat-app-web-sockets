const { connectDB } = require('./config/db');
const { startMessageWatcher } = require('./watchers/messageWatcher');

async function initApp() {
  try {
    console.log("Initializing realtime service...");
    
    // 1. Establish database connection
    await connectDB();

    // 2. Start message watchers (subscribing to MongoDB change streams)
    await startMessageWatcher();
    
    console.log("Realtime service initialized successfully.");
  } catch (error) {
    console.error("Fatal Error: Application initialization failed:", error);
    throw error;
  }
}

module.exports = { initApp };
