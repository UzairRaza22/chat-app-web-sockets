require('dotenv').config();
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { initApp } = require('./app');
const { authMiddleware } = require('./middlewares/auth.middleware');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: "*" }
});

// Health check route
app.get('/health', (req, res) => {
    res.json({
        status: "active",
        active_sockets: io.engine.clientsCount,
        timestamp: new Date().toISOString()
    });
});

// Socket.IO authentication middleware
io.use(authMiddleware);

io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(userId); // Each user joins their own room
    console.log(`✅ User Connected: ${userId} | Socket: ${socket.id}`);

    socket.on('disconnect', () => {
        console.log(`❌ User Disconnected: ${userId}`);
    });
});

async function startServer() {
    try {
        await initApp(io);
        const PORT = process.env.PORT || 3000;
        server.listen(PORT, '0.0.0.0', () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("Fatal startup error:", error);
        process.exit(1);
    }
}

startServer();