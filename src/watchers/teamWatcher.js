// src/watchers/teamWatcher.js
const { getDB } = require('../config/db');

let ioInstance = null;
const teamSnapshot = {}; // store previous members for each team

async function startTeamWatcher(io) {
    if (io) ioInstance = io;
    const db = getDB();
    const teamCollection = db.collection('teams');

    console.log("📡 Team Watcher Started...");

    // Open Change Stream to watch all changes
    const changeStream = teamCollection.watch([], { fullDocument: 'updateLookup' });

    changeStream.on('change', async (change) => {
        // Get full updated document
        const doc = change.fullDocument;
        if (!doc) return;

        const teamId = doc._id.toString();
        const currentMembers = Array.isArray(doc.user_ids) ? doc.user_ids : [];

        // Get previous state
        const prevMembers = teamSnapshot[teamId] || [];

        // Calculate added and removed members
        const addedMembers = currentMembers.filter(id => !prevMembers.includes(id));
        const removedMembers = prevMembers.filter(id => !currentMembers.includes(id));

        // Save new snapshot
        teamSnapshot[teamId] = [...currentMembers];

        // If nothing changed, skip
        if (addedMembers.length === 0 && removedMembers.length === 0) return;

        // Actor (optional skip if included in update fields)
        const actorId = change.updateDescription?.updatedFields?.actor_id;

        // Prepare payload
        const payload = {
            teamId,
            addedMembers,
            removedMembers
        };

        // Emit to all existing members except actor
        currentMembers.forEach(memberId => {
            if (memberId && memberId !== actorId) {
                ioInstance.to(`user_${memberId}`).emit('team_members_updated', payload);
            }
        });

        console.log(`✅ Team emit: ${addedMembers.length} added, ${removedMembers.length} removed`);
    });

    changeStream.on('error', (err) => {
        console.error("❌ Team Watcher Error:", err);
        // Reconnect or restart watcher if needed
        setTimeout(() => startTeamWatcher(ioInstance), 5000);
    });
}

module.exports = { startTeamWatcher };