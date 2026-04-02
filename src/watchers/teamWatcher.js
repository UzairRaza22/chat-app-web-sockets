// src/watchers/teamWatcher.js

const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');
const { logEvent } = require('../services/eventLogger');

let teamSnapshot = new Map();
const normalize = (arr) => (arr || []).map(id => id.toString());

async function startTeamWatcher(io) {
    const db = getDB();
    const collection = db.collection('teams');

    // Initial load
    const docs = await collection.find({}).toArray();
    docs.forEach(d => teamSnapshot.set(d._id.toString(), { ...d, members: normalize(d.members) }));

    console.log("📡 Team Watcher: Active and Synced.");

    collection.watch([], { fullDocument: 'updateLookup' })
    .on('change', async (change) => {
        const op = change.operationType;
        const teamId = change.documentKey._id.toString();
        let currentDoc = change.fullDocument || {};
        let currentMembers = normalize(currentDoc.members);

        const prevDoc = teamSnapshot.get(teamId) || {};
        const prevMembers = prevDoc.members || [];
        const actorId = currentDoc.updated_by?.toString() || "System";

        // INSERT → CREATED
        if (op === 'insert') {
            teamSnapshot.set(teamId, { ...currentDoc, members: currentMembers });
            console.log(`🆕 Team Created: ${currentDoc.name}`);
            console.log(`Emitting 'team_created' to: ${currentMembers.join(', ')}`);
            emitToMembers(io, currentMembers, 'team_created', currentDoc);
            await logEvent({
                entity: "team",
                entityId: teamId,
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
                console.log(`➕ Member(s) ${added.join(', ')} added to team "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'team_member_added' to existing users: ${prevMembers.join(', ')}`);
                emitToMembers(io, prevMembers, 'team_member_added', {
                    teamId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "Members were added to the team"
                });
                console.log(`Emitting 'team_member_added' to added users: ${added.join(', ')}`);
                emitToMembers(io, added, 'team_member_added', {
                    teamId,
                    addedBy: actorId,
                    newMembers: added,
                    message: "You have been added!"
                });
                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'team_member_added' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'team_member_added', {
                        teamId,
                        addedBy: actorId,
                        newMembers: added,
                        message: "You added members to the team"
                    });
                }
                await logEvent({
                    entity: "team",
                    entityId: teamId,
                    eventType: "member_added",
                    actorId,
                    affectedUsers: added,
                    data: { added }
                });
            }

            // MEMBER REMOVED
            if (removed.length > 0) {
                console.log(`➖ Member(s) ${removed.join(', ')} removed from team "${currentDoc.name}" by ${actorId}`);
                console.log(`Emitting 'team_member_removed' to remaining users: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'team_member_removed', {
                    teamId,
                    removedBy: actorId,
                    removedMembers: removed,
                    message: "Members were removed from the team"
                });
                console.log(`Emitting 'team_member_removed' to removed users: ${removed.join(', ')}`);
                emitToMembers(io, removed, 'team_member_removed', {
                    teamId,
                    message: "You were removed"
                });
                // Emit to actor
                if (actorId !== "System") {
                    console.log(`Emitting 'team_member_removed' to actor: ${actorId}`);
                    emitToMembers(io, [actorId], 'team_member_removed', {
                        teamId,
                        removedBy: actorId,
                        removedMembers: removed,
                        message: "You removed members from the team"
                    });
                }
                await logEvent({
                    entity: "team",
                    entityId: teamId,
                    eventType: "member_removed",
                    actorId,
                    affectedUsers: removed,
                    data: { removed }
                });
            }

            // GENERAL UPDATE (other fields)
            const otherUpdates = {};
            const fieldsToExclude = ['members', '_id', 'updated_by'];
            for (const key in currentDoc) {
                if (!fieldsToExclude.includes(key) && JSON.stringify(prevDoc[key]) !== JSON.stringify(currentDoc[key])) {
                    otherUpdates[key] = { old: prevDoc[key], new: currentDoc[key] };
                }
            }
            if (Object.keys(otherUpdates).length > 0) {
                const changes = Object.entries(otherUpdates).map(([key, { old, new: newVal }]) => `${key}: ${JSON.stringify(old)} -> ${JSON.stringify(newVal)}`).join(', ');
                console.log(`🔄 Team "${currentDoc.name}" updated by ${actorId}: ${changes}`);
                console.log(`Emitting 'team_updated' to: ${currentMembers.join(', ')}`);
                emitToMembers(io, currentMembers, 'team_updated', {
                    teamId,
                    data: otherUpdates
                });
                await logEvent({
                    entity: "team",
                    entityId: teamId,
                    eventType: "updated",
                    actorId,
                    affectedUsers: currentMembers,
                    data: otherUpdates
                });
            }

            // Update snapshot
            teamSnapshot.set(teamId, { ...currentDoc, members: currentMembers });
        }

        // DELETE → DELETED
        else if (op === 'delete') {
            const teamName = prevDoc.name || 'Unknown';
            console.log(`🗑️ Team "${teamName}" deleted by ${actorId}`);
            console.log(`Emitting 'team_deleted' to: ${prevMembers.join(', ')}`);
            emitToMembers(io, prevMembers, 'team_deleted', { teamId });
            await logEvent({
                entity: "team",
                entityId: teamId,
                eventType: "deleted",
                actorId,
                affectedUsers: prevMembers
            });
            teamSnapshot.delete(teamId);
        }
    });
}

module.exports = { startTeamWatcher };