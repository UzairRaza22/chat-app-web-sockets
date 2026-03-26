const socketService = require('../services/socket.service');

const getHealthStatus = (req, res) => {
    // Sirf logic, no try-catch
    const io = socketService.getIo();
    const activeConnections = io ? io.engine.clientsCount : 0;

    res.json({
        success: true,
        status: "UP",
        active_sockets: activeConnections,
        timestamp: new Date().toISOString()
    });
};

module.exports = { getHealthStatus };