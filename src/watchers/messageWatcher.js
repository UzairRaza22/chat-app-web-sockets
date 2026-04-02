const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');
const { logEvent } = require('../services/eventLogger');

async function startMessageWatcher(io) {
    const db = getDB();
    const collection = db.collection('messages');

    console.log("📡 Message Watcher: Active.");

    collection.watch([], { fullDocument: 'updateLookup' })
    .on('change', async (change) => {
        const op = change.operationType;
        const messageId = change.documentKey._id.toString();
        const doc = change.fullDocument || {};
        const recipients = doc.members || []; // channel members or receivers
        const actorId = doc.senderId?.toString() || "System";

        // CREATED
        if (op === 'insert') {
            console.log(`🆕 Message Created: ${messageId}`);
            emitToMembers(io, recipients, 'message_created', doc);
            await logEvent({
                entity: "message",
                entityId: messageId,
                eventType: "created",
                actorId,
                affectedUsers: recipients,
                data: doc
            });
        }

        // UPDATED
        else if (op === 'update' || op === 'replace') {
            console.log(`✏️ Message Updated: ${messageId}`);
            emitToMembers(io, recipients, 'message_updated', {
                messageId,
                data: doc
            });
            await logEvent({
                entity: "message",
                entityId: messageId,
                eventType: "updated",
                actorId,
                affectedUsers: recipients,
                data: doc
            });
        }

        // DELETED
        else if (op === 'delete') {
            console.log(`🗑️ Message Deleted: ${messageId}`);
            emitToMembers(io, recipients, 'message_deleted', { messageId });
            await logEvent({
                entity: "message",
                entityId: messageId,
                eventType: "deleted",
                actorId,
                affectedUsers: recipients
            });
        }
    });
}

module.exports = { startMessageWatcher };