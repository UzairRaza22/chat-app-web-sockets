const { connectDB } = require('./config/db');
const { startMessageWatcher } = require('./watchers/messageWatcher');

async function initApp(io) {
  try {
    console.log("🛠️  Connecting to Database...");
    await connectDB();
    
    console.log("🔍 Starting Message Watcher...");
    await startMessageWatcher(io); 
    
    return true;
  } catch (error) {
    console.error("❌ initApp Failed:", error);
    throw error;
  }
}

module.exports = { initApp };