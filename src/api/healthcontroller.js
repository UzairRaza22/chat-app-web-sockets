// src/api/healthController.js

const check = (req, res, io) => {
    try {
        res.json({
            status: "active",
            active_sockets: io.engine.clientsCount, // Hum io object direct pass kar rahe hain
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        });
    } catch (error) {
        res.status(500).json({ status: "error", message: error.message });
    }
};

module.exports = { check };