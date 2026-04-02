// src/watchers/channelWatcher.js

const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');
const { logEvent } = require('../services/eventLogger');

let channelSnapshot = new Map();

// 🔹 Safe normalize function
const normalize = (arr) => {
    if (!arr) return [];
    if (!Array.isArray(arr)) return [arr.toString()]; // Convert single value to array
    return arr.map(id => id.toString());
};

async function startChannelWatcher(io) {
    const db = getDB();
    const collection = db.collection('channels');

    // Initial load
    const docs = await collection.find({}).toArray();
    docs.forEach(d => channelSnapshot.set(d._id.toString(), { ...d, members: normalize(d.members) }));

    console.log("📡 Channel Watcher: Active and Synced.");

    collection.watch([], { fullDocument: 'updateLookup' })
    .on('change', async (change) => {
        const op = change.operationType;
        const channelId = change.documentKey._id.toString();
        let currentDoc = change.fullDocument || {};
        let currentMembers = normalize(currentDoc.members);

        const prevDoc = channelSnapshot.get(channelId) || {};
        const prevMembers = prevDoc.members || [];
        const actorId = currentDoc.updated_by?.toString() || "System";

        // 🔹 INSERT → CREATED
        if (op === 'insert') {
            channelSnapshot.set(channelId, { ...currentDoc, members: currentMembers });
            console.log(`🆕 Channel Created: ${currentDoc.name}`);
            console.log(`Emitting 'channel_created' to: ${currentMembers.join(', ')}`);
            emitToMembers(io, currentMembers, 'channel_created', currentDoc);

            await logEvent({
                entity: "channel",
                entityId: channelId,
                eventType: "created",
                actorId,
                affectedUsers: currentMembers,
                data: currentDoc
            });
        }

        // 🔹 UPDATE → MEMBER ADDED / REMOVED / GENERAL UPDATE
        else if (op === 'update' || op === 'replace') {
            const added = currentMembers.filter(id => !prevMembers.includes(id));
            const removed = prevMembers.filter(id => !currentMembers.includes(id));

            // MEMBER ADDED
            if (added.length > 0) {
                console.log(`➕ Member(s) ${added.join(', ')} added to channel "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'channel_member_added' to existing users: ${prevMembers.join(', ')}`);
                emitToMembers(io, prevMembers, 'channel_member_added', {
                    channelId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "Members were added to the channel"
                });

                console.log(`Emitting 'channel_member_added' to added users: ${added.join(', ')}`);
                emitToMembers(io, added, 'channel_member_added', {
                    channelId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "You have been added!"
                });

                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'channel_member_added' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'channel_member_added', {
                        channelId,
                        addedBy: actorId,
                        newMembers: added,
                        message: "You added members to the channel"
                    });
                }

                await logEvent({
                    entity: "channel",
                    entityId: channelId,
                    eventType: "member_added",
                    actorId,
                    affectedUsers: added,
                    data: { added }
                });
            }

            // MEMBER REMOVED
            if (removed.length > 0) {
                console.log(`➖ Member(s) ${removed.join(', ')} removed from channel "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'channel_member_removed' to remaining users: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'channel_member_removed', {
                    channelId,
                    removedBy: actorId,
                    removedMembers: removed,
                    message: "Members were removed from the channel"
                });

                console.log(`Emitting 'channel_member_removed' to removed users: ${removed.join(', ')}`);
                emitToMembers(io, removed, 'channel_member_removed', {
                    channelId,
                    message: "You were removed"
                });

                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'channel_member_removed' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'channel_member_removed', {
                        channelId,
                        removedBy: actorId,
                        removedMembers: removed,
                        message: "You removed members from the channel"
                    });
                }

                await logEvent({
                    entity: "channel",
                    entityId: channelId,
                    eventType: "member_removed",
                    actorId,
                    affectedUsers: removed,
                    data: { removed }
                });
            }

            // GENERAL UPDATE (excluding members)
            const otherUpdates = {};
            const fieldsToExclude = ['members', '_id', 'updated_by'];
            for (const key in currentDoc) {
                if (!fieldsToExclude.includes(key) && JSON.stringify(prevDoc[key]) !== JSON.stringify(currentDoc[key])) {
                    otherUpdates[key] = { old: prevDoc[key], new: currentDoc[key] };
                }
            }

            if (Object.keys(otherUpdates).length > 0) {
                const changes = Object.entries(otherUpdates).map(([key, { old, new: newVal }]) => `${key}: ${JSON.stringify(old)} -> ${JSON.stringify(newVal)}`).join(', ');
                console.log(`🔄 Channel "${currentDoc.name}" updated by ${actorId}: ${changes}`);
                console.log(`Emitting 'channel_updated' to: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'channel_updated', {
                    channelId,
                    data: otherUpdates
                });

                await logEvent({
                    entity: "channel",
                    entityId: channelId,
                    eventType: "updated",
                    actorId,
                    affectedUsers: currentMembers,
                    data: otherUpdates
                });
            }

            // Update snapshot
            channelSnapshot.set(channelId, { ...currentDoc, members: currentMembers });
        }

        // 🔹 DELETE → DELETED
        else if (op === 'delete') {
            const channelName = prevDoc.name || 'Unknown';
            console.log(`🗑️ Channel "${channelName}" deleted by ${actorId}`);
            console.log(`Emitting 'channel_deleted' to: ${prevMembers.join(', ')}`);
            emitToMembers(io, prevMembers, 'channel_deleted', { channelId });

            await logEvent({
                entity: "channel",
                entityId: channelId,
                eventType: "deleted",
                actorId,
                affectedUsers: prevMembers
            });

            channelSnapshot.delete(channelId);
        }
    });
}

module.exports = { startChannelWatcher };