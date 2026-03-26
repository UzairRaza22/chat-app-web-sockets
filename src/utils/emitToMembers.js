/**
 * Emits an event to an array of user_ids via Socket.IO
 * @param {object} io - Socket.IO instance
 * @param {Array} members - Array of user_ids (strings)
 * @param {string} eventName - Event name
 * @param {object} payload - Payload to send
 * @param {string} excludeUserId - Optional: User to exclude from emit
 */
function emitToMembers(io, members, eventName, payload, excludeUserId = null) {
    if (!Array.isArray(members) || members.length === 0) return;

    members.forEach(userId => {
        if (userId && userId !== excludeUserId) {
            io.to(userId.toString()).emit(eventName, payload);
        }
    });
}

module.exports = { emitToMembers };