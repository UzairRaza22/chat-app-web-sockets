const { connectDB } = require('./config/db');
const { startWorkspaceWatcher } = require('./watchers/workspaceWatcher');
const { startTeamWatcher } = require('./watchers/teamWatcher');
const { startChannelWatcher } = require('./watchers/channelWatcher');
const { startMessageWatcher } = require('./watchers/messageWatcher');

async function initApp(io) {
    try {
        await connectDB();
        console.log("🚀 Database Connected. Initializing Watchers...");

        startWorkspaceWatcher(io).catch(err => console.error("❌ Workspace Watcher Error:", err));
        startTeamWatcher(io).catch(err => console.error("❌ Team Watcher Error:", err));
        startChannelWatcher(io).catch(err => console.error("❌ Channel Watcher Error:", err));
        startMessageWatcher(io).catch(err => console.error("❌ Message Watcher Error:", err));

        console.log("✅ All Watchers registered and running in background.");
        return true;
    } catch (error) {
        console.error("❌ initApp Failed:", error.message);
        throw error;
    }
}

module.exports = { initApp };