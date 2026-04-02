// src/services/eventLogger.js

const { getDB } = require('../config/db');

async function logEvent(data) {
    try {
        const db = getDB();
        const collection = db.collection('events');

        await collection.insertOne({
            ...data,
            timestamp: new Date()
        });
    } catch (err) {
        console.error('❌ Event Logger Error:', err.message);
    }
}

module.exports = { logEvent };