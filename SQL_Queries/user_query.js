var getConnection = require("../config/db").getConnection;
var cache = require("../utils/cache");

function getNewUserId() {
    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "SELECT NVL(MAX(USER_ID),0)+1 AS NEW_ID FROM USERS"
            );
        })
        .then(function(result) {
            if (conn) conn.close();
            var row = result.rows[0];
            if (!row) return 1;
            if (row.NEW_ID !== undefined) return row.NEW_ID;
            return Array.isArray(row) ? row[0] : Object.values(row)[0];
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

function insertUser(user) {
    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "INSERT INTO USERS (USER_ID, USER_NAME, USER_TYPE, EMAIL, MOBILE_NO, PASSWORD_HASH, IS_ACTIVE) VALUES (:1,:2,:3,:4,:5,:6,:7)",
                [user.user_id, user.name, user.type, user.email, user.mobile, user.password, user.status],
                { autoCommit: true }
            );
        })
        .then(function() {
            if (conn) conn.close();
            cache.clear("users");
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

function updateUser(user) {
    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "UPDATE USERS SET USER_NAME = :1, USER_TYPE = :2, EMAIL = :3, MOBILE_NO = :4, PASSWORD_HASH = :5, IS_ACTIVE = :6 WHERE USER_ID = :7",
                [user.name, user.type, user.email, user.mobile, user.password, user.status, user.user_id],
                { autoCommit: true }
            );
        })
        .then(function() {
            if (conn) conn.close();
            cache.clear("users");
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

function getUserById(userId) {
    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "SELECT USER_ID, USER_NAME, USER_TYPE, EMAIL, MOBILE_NO, PASSWORD_HASH, IS_ACTIVE FROM USERS WHERE USER_ID = :1",
                [userId]
            );
        })
        .then(function(result) {
            if (conn) conn.close();
            if (result.rows.length === 0) return null;
            var r = result.rows[0];
            return {
                user_id: r.USER_ID !== undefined ? r.USER_ID : r[0],
                name: r.USER_NAME !== undefined ? r.USER_NAME : r[1],
                type: r.USER_TYPE !== undefined ? r.USER_TYPE : r[2],
                email: r.EMAIL !== undefined ? r.EMAIL : r[3],
                mobile: r.MOBILE_NO !== undefined ? r.MOBILE_NO : r[4],
                password: r.PASSWORD_HASH !== undefined ? r.PASSWORD_HASH : r[5],
                status: r.IS_ACTIVE !== undefined ? r.IS_ACTIVE : r[6]
            };
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

function getAllUsers() {
    var cached = cache.get("users");
    if (cached) {
        return Promise.resolve(cached);
    }

    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "SELECT USER_ID, USER_NAME FROM USERS ORDER BY USER_ID"
            );
        })
        .then(function(result) {
            if (conn) conn.close();
            var rows = result.rows.map(function(row) {
                return {
                    user_id: row.USER_ID !== undefined ? row.USER_ID : row[0],
                    name: row.USER_NAME !== undefined ? row.USER_NAME : row[1]
                };
            });
            cache.set("users", rows);
            return rows;
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

function getLovOptions(fieldName) {
    var cacheKey = "lov_" + fieldName;
    var cached = cache.get(cacheKey);
    if (cached) {
        return Promise.resolve(cached);
    }

    var conn;
    return getConnection()
        .then(function(connection) {
            conn = connection;
            return connection.execute(
                "SELECT OPTION_VALUE FROM LOV_MASTER WHERE FIELD_NAME = :1 AND STATUS = 'Active' ORDER BY OPTION_VALUE",
                [fieldName]
            );
        })
        .then(function(result) {
            if (conn) conn.close();
            var options = result.rows.map(function(row) {
                if (row.OPTION_VALUE !== undefined) return row.OPTION_VALUE;
                return Array.isArray(row) ? row[0] : Object.values(row)[0];
            });
            cache.set(cacheKey, options);
            return options;
        })
        .catch(function(err) {
            if (conn) conn.close();
            throw err;
        });
}

module.exports = {
    getNewUserId: getNewUserId,
    insertUser: insertUser,
    getUserById: getUserById,
    updateUser: updateUser,
    getAllUsers: getAllUsers,
    getLovOptions: getLovOptions
};