const { getDB } = require('../config/db');
const { emitToMembers } = require('../utils/emitToMembers');

let lastWorkspaceSnapshot = [];
let socketIoInstance = null;
let isWatching = false;

async function startWorkspaceWatcher(io) {
    if (isWatching) return;
    if (io) socketIoInstance = io;

    const db = getDB();
    const workspacesCollection = db.collection('workspaces');

    console.log("🔍 Starting Workspace Watcher...");
    isWatching = true;

    try {
        const changeStream = workspacesCollection.watch([], { fullDocument: 'updateLookup' });

        changeStream.on('change', async (change) => {
            const doc = change.fullDocument;
            if (!doc) return;

            const members = doc.user_ids || [];
            const workspaceId = doc._id.toString();

            let added = [];
            let removed = [];

            const prevWorkspace = lastWorkspaceSnapshot.find(w => w._id.toString() === workspaceId);
            const prevMembers = prevWorkspace ? prevWorkspace.user_ids : [];

            // Calculate added and removed members
            added = members.filter(m => !prevMembers.includes(m));
            removed = prevMembers.filter(m => !members.includes(m));

            // Save snapshot
            lastWorkspaceSnapshot = lastWorkspaceSnapshot.filter(w => w._id.toString() !== workspaceId);
            lastWorkspaceSnapshot.push(doc);

            if (added.length > 0 || removed.length > 0) {
                console.log(`✅ Workspace emit: ${added.length} added, ${removed.length} removed`);
                emitToMembers(socketIoInstance, [...added, ...removed], 'workspace_members_updated', {
                    workspaceId,
                    addedMembers: added,
                    removedMembers: removed
                });
            }
        });
    } catch (err) {
        console.error("❌ Workspace Watcher Error:", err);
        isWatching = false;
        setTimeout(() => startWorkspaceWatcher(socketIoInstance), 5000);
    }
}

module.exports = { startWorkspaceWatcher };