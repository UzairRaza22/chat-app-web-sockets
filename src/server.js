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

// Middleware apply karein
io.use(authMiddleware);

io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(userId); // Har user apne private room mein join ho jaye ga
    console.log(`✅ User Connected: ${userId}`);

    socket.on('disconnect', () => {
        console.log(`❌ User Disconnected: ${userId}`);
    });
});

async function startServer() {
    try {
        await initApp(io); 
        const PORT = process.env.PORT || 3000;
        server.listen(PORT, '0.0.0.0', () => {
            console.log(`🚀 Realtime Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Fatal startup error:", error);
        process.exit(1);
    }
}

startServer();