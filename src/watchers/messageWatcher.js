const { getDB } = require('../config/db');

// State to track watcher status and prevent duplicates
let isWatching = false;
let currentChangeStream = null;
let retryTimeout = null;

async function startMessageWatcher() {
  if (isWatching) return;
  
  const db = getDB();
  const collection = db.collection('messages');

  const pipeline = [
    {
      $match: {
        operationType: { $in: ['insert', 'update'] }
      }
    }
  ];

  console.log("Starting MongoDB change stream watcher on 'messages' collection...");
  isWatching = true;

  try {
    // Watch the collection using the defined pipeline
    currentChangeStream = collection.watch(pipeline);

    // Event: 'change' emits when a matching change occurs via change stream
    currentChangeStream.on('change', (change) => {
      try {
        if (change.operationType === 'insert') {
          console.log(`New message received - ID: ${change.documentKey._id}`);
          // Emit event to connected clients or another service
        } else if (change.operationType === 'update') {
          console.log(`Message updated - ID: ${change.documentKey._id}`);
          // Handle reading states (read_by), updates, reactions here
        }
      } catch (err) {
        console.error("Error processing change stream event:", err);
      }
    });

    // Event: 'error' (handles dropped connection, invalid pipeline, connection drops)
    currentChangeStream.on('error', (error) => {
      console.error("Change stream encountered an error:", error);
      scheduleReconnect();
    });

    // Event: 'close' handles intentional or systemic closures
    currentChangeStream.on('close', () => {
      console.log("Change stream closed.");
      scheduleReconnect();
    });

  } catch (error) {
    console.error("Failed to initialize message watcher:", error);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (retryTimeout) return; // Prevent multiple overlapping timeouts
  
  if (currentChangeStream) {
    currentChangeStream.removeAllListeners();
    currentChangeStream = null;
  }
  
  isWatching = false;
  console.log("Attempting to restart watcher in 5 seconds...");
  
  // Reconnect logic
  retryTimeout = setTimeout(() => {
    retryTimeout = null;
    startMessageWatcher().catch(err => {
      console.error("Error during reconnect:", err);
    });
  }, 5000);
}

module.exports = { startMessageWatcher };
