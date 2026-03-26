const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');

let isWatching = false;
let ioInstance = null;
const channelSnapshot = {}; // channelId -> members array

async function startChannelWatcher(io) {
    if (isWatching) return;
    if (io) ioInstance = io;

    const db = getDB();
    const collection = db.collection('channels');

    console.log("📡 Channel Watcher Started...");
    isWatching = true;

    const changeStream = collection.watch([], { fullDocument: 'updateLookup' });

    changeStream.on('change', async (change) => {
        if (!change.fullDocument) return;

        const doc = change.fullDocument;
        const channelId = doc._id.toString();
        // members can be array of strings or objects
        const currentMembers = Array.isArray(doc.members) ? doc.members.map(m => m.user_id || m) : [];

        const previousMembers = channelSnapshot[channelId] || [];

        const addedMembers = currentMembers.filter(id => !previousMembers.includes(id));
        const removedMembers = previousMembers.filter(id => !currentMembers.includes(id));

        channelSnapshot[channelId] = [...currentMembers];

        if (addedMembers.length === 0 && removedMembers.length === 0) return;

        const actorId = change.updateDescription?.updatedFields?.actor_id;

        emitToMembers(ioInstance, currentMembers, actorId, 'channel_members_updated', {
            channelId,
            addedMembers,
            removedMembers
        });

        console.log(`✅ Channel emit: ${addedMembers.length} added, ${removedMembers.length} removed`);
    });

    changeStream.on('error', (err) => {
        console.error("❌ Channel Watcher Error:", err);
        setTimeout(() => startChannelWatcher(ioInstance), 5000);
    });
}

module.exports = { startChannelWatcher };