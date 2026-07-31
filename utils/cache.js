// utils/cache.js — In-memory server cache for master data
var store = {};

function get(key) {
    var item = store[key];
    if (!item) return null;
    if (item.ttl && Date.now() > item.expiry) {
        delete store[key];
        return null;
    }
    return item.value;
}

function set(key, value, ttlSeconds) {
    store[key] = {
        value: value,
        ttl: ttlSeconds || 0,
        expiry: ttlSeconds ? Date.now() + (ttlSeconds * 1000) : 0
    };
}

function clear(key) {
    if (key) {
        delete store[key];
    } else {
        store = {};
    }
}

module.exports = {
    get: get,
    set: set,
    clear: clear
};
