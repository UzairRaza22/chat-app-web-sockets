const { connectDB } = require('./config/db');
const { startWorkspaceWatcher } = require('./watchers/workspaceWatcher');
const { startTeamWatcher } = require('./watchers/teamWatcher');
const { startChannelWatcher } = require('./watchers/channelWatcher');
const { startMessageWatcher } = require('./watchers/messageWatcher');

async function initApp(io) {
    try {
        console.log("🛠️ Connecting to Database...");
        await connectDB();

        console.log("🔍 Starting Workspace Watcher...");
         startWorkspaceWatcher(io);

        console.log("🔍 Starting Team Watcher...");
        await startTeamWatcher(io);

        console.log("🔍 Starting Channel Watcher...");
        await startChannelWatcher(io);

        console.log("🔍 Starting Message Watcher...");
        await startMessageWatcher(io);

        return true;
    } catch (error) {
        console.error("❌ initApp Failed:", error);
        throw error;
    }
}

module.exports = { initApp };