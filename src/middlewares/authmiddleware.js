// src/middlewares/authMiddleware.js
const authMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;
        const user_id = socket.handshake.auth?.user_id || socket.handshake.query?.user_id;

        if (!token || !user_id) {
            console.error(`❌ [Auth Error]: Missing credentials.`);
            return next(new Error("Authentication failed"));
        }

        // ✅ Normalize ID
        socket.userId = user_id.toString();

        console.log(`🔒 Socket Auth Success: ${socket.userId}`);
        next();

    } catch (error) {
        console.error("🔥 Middleware Error:", error);
        next(new Error("Internal Server Error"));
    }
};

module.exports = { authMiddleware };