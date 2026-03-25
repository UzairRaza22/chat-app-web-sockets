require('dotenv').config(); // Load environment variables first
const { initApp } = require('./app');

async function startServer() {
  try {
    // Bootstrap the application logic and open change streams
    await initApp();
    
    console.log("Server is running. Waiting for MongoDB change events...");
    
    // Process remains alive due to the persistent MongoDB connection handling loops 
    // and listeners from the watcher components internally.
  } catch (error) {
    console.error("Fatal error during server startup:", error);
    process.exit(1);
  }
}

// Global unhandled promise rejection handler ensures missing 'catch' blocks
// do not crash the service in unexpected, unlogged ways.
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Log heavily but allow gracefully reconnection/stream rebuilding to occur
});

// Global uncaught exception handler
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // Uncaught exceptions indicate an unsafe / unknown state
  // Rely on orchestrators like Docker, PM2 natively tracking exits
  process.exit(1);
});

// Start the server
startServer();
