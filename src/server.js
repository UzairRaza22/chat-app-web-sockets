// src/server.js
const http = require('http');
const app = require('./app');
const { initApp } = require('./initApp'); // DB connect + watchers
const { Server } = require('socket.io');
const { authMiddleware } = require('./middlewares/authmiddleware');

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] }
});

// Socket.io Middleware for auth
io.use(authMiddleware);

io.on('connection', socket => {
    console.log(`🔌 Socket connected: ${socket.id} (User: ${socket.userId})`);

    // Join room for private emits
    socket.on('join', userId => socket.join(userId));

    socket.on('disconnect', () => console.log(`❌ Socket disconnected: ${socket.id}`));
});

// Initialize DB + Watchers
initApp(io)
    .then(() => {
        server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
    })
    .catch(err => {
        console.error("❌ Server failed to start:", err);
        process.exit(1);
    });