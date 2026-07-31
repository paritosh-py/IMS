// config/db.js — Oracle FreeSQL (23ai) via TCPS, shared connection pool
var oracledb = require("oracledb");

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.autoCommit = true;

var dbConfig = {
    user: process.env.DB_USER || "PRAVINPAWARGROUP_SCHEMA_GYF97",
    password: process.env.DB_PASSWORD || "E0WF37I10VC2Y6PG45yZDSQ6N$N6U7",
    connectString: process.env.DB_CONNECT || "tcps://db.freesql.com:2484/23ai_34ui2",
    poolMin: 2,
    poolMax: 10,
    poolIncrement: 1
};

var pool;

function initialize() {
    return oracledb.createPool(dbConfig)
        .then(function(createdPool) {
            pool = createdPool;
            console.log("Oracle FreeSQL connection pool created");
            return pool;
        })
        .catch(function(err) {
            console.error("Failed to create Oracle connection pool:", err);
            throw err;
        });
}

function execute(sql, binds, opts) {
    if (!binds) binds = [];
    if (!opts) opts = {};
    var conn;
    return pool.getConnection()
        .then(function(connection) {
            conn = connection;
            var options = Object.assign({ outFormat: oracledb.OUT_FORMAT_OBJECT }, opts);
            return conn.execute(sql, binds, options);
        })
        .then(function(result) {
            if (conn) {
                return conn.close().then(function() { return result; });
            }
            return result;
        })
        .catch(function(err) {
            if (conn) {
                return conn.close().then(function() { throw err; });
            }
            throw err;
        });
}

function getConnection() {
    if (pool) {
        return pool.getConnection();
    }
    return oracledb.getConnection(dbConfig);
}

module.exports = {
    initialize: initialize,
    execute: execute,
    getConnection: getConnection
};
