// controllers/itemController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllItems(req, res) {
    var cached = cache.get("items");
    if (cached) {
        return res.json(cached);
    }

    db.execute("SELECT ITEM_ID, ITEM_NAME FROM ITEM_MASTER ORDER BY ITEM_ID ASC")
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    id: r.ITEM_ID !== undefined ? r.ITEM_ID : r[0],
                    name: r.ITEM_NAME !== undefined ? r.ITEM_NAME : r[1],
                    item_id: r.ITEM_ID !== undefined ? r.ITEM_ID : r[0],
                    item_name: r.ITEM_NAME !== undefined ? r.ITEM_NAME : r[1]
                };
            });
            cache.set("items", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(ITEM_ID), 0) + 1 AS NEXT_ID FROM ITEM_MASTER")
        .then(function(result) {
            var row = result.rows[0];
            var nextId = row.NEXT_ID !== undefined ? row.NEXT_ID : row[0];
            res.json({ nextId: nextId });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getItemById(req, res) {
    var id = req.params.id;
    db.execute("SELECT ITEM_ID, ITEM_NAME FROM ITEM_MASTER WHERE ITEM_ID = :id", [id])
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "Item not found" });
            var r = result.rows[0];
            res.json({
                id: r.ITEM_ID !== undefined ? r.ITEM_ID : r[0],
                name: r.ITEM_NAME !== undefined ? r.ITEM_NAME : r[1],
                item_id: r.ITEM_ID !== undefined ? r.ITEM_ID : r[0],
                item_name: r.ITEM_NAME !== undefined ? r.ITEM_NAME : r[1]
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllItems: getAllItems,
    getNextId: getNextId,
    getItemById: getItemById
};
