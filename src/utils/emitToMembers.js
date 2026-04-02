// src/utils/emitToMembers.js

function emitToMembers(io, members, event, payload) {
    if (!Array.isArray(members) || members.length === 0) return;

    members.forEach(userId => {
        if (userId) {
            io.to(userId.toString()).emit(event, payload);
        }
    });
}

module.exports = { emitToMembers };