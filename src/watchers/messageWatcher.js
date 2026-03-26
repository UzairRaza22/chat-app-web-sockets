const { getDB } = require('../config/db');
const { ObjectId } = require('mongodb');

let isWatching = false;
let socketIoInstance = null;

async function startMessageWatcher(io) {
  if (isWatching) return;
  if (io) socketIoInstance = io; 

  const db = getDB();
  const messagesCollection = db.collection('messages');
  const channelsCollection = db.collection('channels');

  console.log("📡 MongoDB Watcher Started...");
  isWatching = true;

  try {
    const changeStream = messagesCollection.watch([
      { $match: { operationType: 'insert' } }
    ], { fullDocument: 'updateLookup' });

    changeStream.on('change', async (change) => {
      const doc = change.fullDocument;
      const channelId = doc.channel_id || doc.channelId;

      if (!channelId) {
          console.log("⚠️ No channel_id found in message.");
          return;
      }

      console.log(`📩 New Message in Channel: ${channelId}`);

      try {
          // 1. Channel dhoondo aur uske members nikalo
          const channel = await channelsCollection.findOne({ _id: new ObjectId(channelId) });

          if (channel && channel.members) {
              // 2. Har member ko message bhejo (except sender if needed)
              channel.members.forEach(memberId => {
                  socketIoInstance.to(memberId.toString()).emit('message_received', {
                      id: doc._id,
                      channelId: channelId,
                      text: doc.text,
                      senderId: doc.sender_id || doc.senderId,
                      timestamp: doc.createdAt || new Date()
                  });
              });
              console.log(`✅ Message broadcasted to ${channel.members.length} members.`);
          } else {
              console.log("❌ No members found in this channel.");
          }
      } catch (err) {
          console.error("Error fetching channel members:", err);
      }
    });

  } catch (error) {
    console.error("Watcher Error:", error);
    isWatching = false;
    setTimeout(() => startMessageWatcher(socketIoInstance), 5000);
  }
}

module.exports = { startMessageWatcher };