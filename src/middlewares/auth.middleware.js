const authMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        const user_id = socket.handshake.auth.user_id || socket.handshake.query.user_id;

        if (!token || !user_id) {
            console.error(`❌ [Auth Error]: Connection rejected. Missing token or user_id.`);
            return next(new Error("Authentication failed: Missing token or user_id"));
        }

        // Save userId on socket for emits
        socket.userId = user_id.toString();
        console.log(`🔒 Auth Success: User ${socket.userId}`);
        return next();
    } catch (error) {
        console.error("🔥 Middleware Error:", error);
        return next(new Error("Internal Server Error"));
    }
};

module.exports = { authMiddleware };