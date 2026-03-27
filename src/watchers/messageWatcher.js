const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');
const { ObjectId } = require('mongodb');

let socketIoInstance = null;
let isWatching = false;

async function startMessageWatcher(io) {
    if (isWatching) return;
    if (io) socketIoInstance = io;

    const db = getDB();
    const messagesCollection = db.collection('messages');
    const channelsCollection = db.collection('channels');

    console.log("🔍 Starting Message Watcher...");
    isWatching = true;

    try {
        const changeStream = messagesCollection.watch([
            { $match: { operationType: 'insert' } }
        ], { fullDocument: 'updateLookup' });

        changeStream.on('change', async (change) => {
            const doc = change.fullDocument;
            if (!doc) return;

            const channelId = typeof doc.channel_id === 'string' ? new ObjectId(doc.channel_id) : doc.channel_id;
            const channel = await channelsCollection.findOne({ _id: channelId });
            if (!channel) return;

            // channel.members is array of strings
            const members = channel.members || [];
            const senderId = doc.sender_id || doc.userId;

            // Emit to all except sender
            emitToMembers(socketIoInstance, members, 'message_received', {
                id: doc._id,
                channelId: channelId.toString(),
                text: doc.text,
                senderId,
                timestamp: doc.createdAt || new Date()
            }, senderId);
            console.log(`📩 New message broadcasted to ${members.length} members`);
        });

    } catch (err) {
        console.error("❌ Message Watcher Error:", err);
        isWatching = false;
        setTimeout(() => startMessageWatcher(socketIoInstance), 5000);
    }
}

module.exports = { startMessageWatcher };