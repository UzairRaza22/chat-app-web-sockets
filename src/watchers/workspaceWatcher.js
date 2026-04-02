// src/watchers/workspaceWatcher.js

const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');
const { logEvent } = require('../services/eventLogger');

let wsSnapshot = new Map();

// Helper to normalize IDs as strings
const normalize = (arr) => (arr || []).map(id => id.toString());

async function startWorkspaceWatcher(io) {
    const db = getDB();
    const collection = db.collection('workspaces');

    // Initial load
    const docs = await collection.find({}).toArray();
    docs.forEach(d => wsSnapshot.set(d._id.toString(), { ...d, user_ids: normalize(d.user_ids) }));

    console.log("📡 Workspace Watcher: Active and Synced.");

    collection.watch([], { fullDocument: 'updateLookup' })
    .on('change', async (change) => {
        const op = change.operationType;
        const wsId = change.documentKey._id.toString();
        let currentDoc = change.fullDocument || {};
        let currentMembers = normalize(currentDoc.user_ids);

        const prevDoc = wsSnapshot.get(wsId) || {};
        const prevMembers = prevDoc.user_ids || [];
        const actorId = currentDoc.updated_by?.toString() || "System";

        // INSERT → CREATED
        if (op === 'insert') {
            wsSnapshot.set(wsId, { ...currentDoc, user_ids: currentMembers });
            console.log(`🆕 Workspace Created: ${currentDoc.name}`);
            console.log(`Emitting 'workspace_created' to: ${currentMembers.join(', ')}`);
            emitToMembers(io, currentMembers, 'workspace_created', currentDoc);
            await logEvent({
                entity: "workspace",
                entityId: wsId,
                eventType: "created",
                actorId,
                affectedUsers: currentMembers,
                data: currentDoc
            });
        }

        // UPDATE → UPDATED / MEMBER ADDED / MEMBER REMOVED
        else if (op === 'update' || op === 'replace') {

            const added = currentMembers.filter(id => !prevMembers.includes(id));
            const removed = prevMembers.filter(id => !currentMembers.includes(id));

            // MEMBER ADDED
            if (added.length > 0) {
                console.log(`➕ Member(s) ${added.join(', ')} added to workspace "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'workspace_member_added' to existing users: ${prevMembers.join(', ')}`);
                emitToMembers(io, prevMembers, 'workspace_member_added', {
                    workspaceId: wsId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "Members were added to the workspace"
                });
                console.log(`Emitting 'workspace_member_added' to added users: ${added.join(', ')}`);
                emitToMembers(io, added, 'workspace_member_added', {
                    workspaceId: wsId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "You have been added!"
                });
                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'workspace_member_added' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'workspace_member_added', {
                        workspaceId: wsId,
                        addedBy: actorId,
                        newMembers: added,
                        message: "You added members to the workspace"
                    });
                }
                await logEvent({
                    entity: "workspace",
                    entityId: wsId,
                    eventType: "member_added",
                    actorId,
                    affectedUsers: added,
                    data: { added }
                });
            }

            // MEMBER REMOVED
            if (removed.length > 0) {
                console.log(`➖ Member(s) ${removed.join(', ')} removed from workspace "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'workspace_member_removed' to remaining users: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'workspace_member_removed', {
                    workspaceId: wsId,
                    removedBy: actorId,
                    removedMembers: removed,
                    message: "Members were removed from the workspace"
                });
                console.log(`Emitting 'workspace_member_removed' to removed users: ${removed.join(', ')}`);
                emitToMembers(io, removed, 'workspace_member_removed', {
                    workspaceId: wsId,
                    message: "You were removed"
                });
                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'workspace_member_removed' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'workspace_member_removed', {
                        workspaceId: wsId,
                        removedBy: actorId,
                        removedMembers: removed,
                        message: "You removed members from the workspace"
                    });
                }
                await logEvent({
                    entity: "workspace",
                    entityId: wsId,
                    eventType: "member_removed",
                    actorId,
                    affectedUsers: removed,
                    data: { removed }
                });
            }

            // GENERAL UPDATE (other fields)
            const otherUpdates = {};
            const fieldsToExclude = ['user_ids', '_id', 'updated_by'];
            for (const key in currentDoc) {
                if (!fieldsToExclude.includes(key) && JSON.stringify(prevDoc[key]) !== JSON.stringify(currentDoc[key])) {
                    otherUpdates[key] = { old: prevDoc[key], new: currentDoc[key] };
                }
            }
            if (Object.keys(otherUpdates).length > 0) {
                const changes = Object.entries(otherUpdates).map(([key, { old, new: newVal }]) => `${key}: ${JSON.stringify(old)} -> ${JSON.stringify(newVal)}`).join(', ');
                console.log(`🔄 Workspace "${currentDoc.name}" updated by ${actorId}: ${changes}`);
                console.log(`Emitting 'workspace_updated' to: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'workspace_updated', {
                    workspaceId: wsId,
                    data: otherUpdates
                });
                await logEvent({
                    entity: "workspace",
                    entityId: wsId,
                    eventType: "updated",
                    actorId,
                    affectedUsers: currentMembers,
                    data: otherUpdates
                });
            }

            // Update snapshot
            wsSnapshot.set(wsId, { ...currentDoc, user_ids: currentMembers });
        }

        // DELETE → DELETED
        else if (op === 'delete') {
            const workspaceName = prevDoc.name || 'Unknown';
            console.log(`🗑️ Workspace "${workspaceName}" deleted by ${actorId}`);
            console.log(`Emitting 'workspace_deleted' to: ${prevMembers.join(', ')}`);
            emitToMembers(io, prevMembers, 'workspace_deleted', { workspaceId: wsId });
            await logEvent({
                entity: "workspace",
                entityId: wsId,
                eventType: "deleted",
                actorId,
                affectedUsers: prevMembers
            });
            wsSnapshot.delete(wsId);
        }
    });
}

module.exports = { startWorkspaceWatcher };