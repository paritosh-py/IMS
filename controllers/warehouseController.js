// controllers/warehouseController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllWarehouses(req, res) {
    var cached = cache.get("warehouses");
    if (cached) {
        return res.json(cached);
    }

    db.execute("SELECT WAREHOUSE_ID, WAREHOUSE_NAME, LOCATION FROM WAREHOUSE_MASTER ORDER BY WAREHOUSE_ID ASC")
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    warehouse_id: r.WAREHOUSE_ID,
                    warehouse_name: r.WAREHOUSE_NAME,
                    location: r.LOCATION
                };
            });
            cache.set("warehouses", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(WAREHOUSE_ID), 0) + 1 AS NEXT_ID FROM WAREHOUSE_MASTER")
        .then(function(result) {
            res.json({ nextId: result.rows[0].NEXT_ID });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getWarehouseById(req, res) {
    var id = req.params.id;
    db.execute("SELECT WAREHOUSE_ID, WAREHOUSE_NAME, LOCATION FROM WAREHOUSE_MASTER WHERE WAREHOUSE_ID = :id", [id])
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "Warehouse not found" });
            var r = result.rows[0];
            res.json({
                warehouse_id: r.WAREHOUSE_ID,
                warehouse_name: r.WAREHOUSE_NAME,
                location: r.LOCATION
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getPreviousWarehouse(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT WAREHOUSE_ID, WAREHOUSE_NAME, LOCATION FROM WAREHOUSE_MASTER WHERE WAREHOUSE_ID = (SELECT MAX(WAREHOUSE_ID) FROM WAREHOUSE_MASTER WHERE WAREHOUSE_ID < :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No previous warehouse" });
            var r = result.rows[0];
            res.json({
                warehouse_id: r.WAREHOUSE_ID,
                warehouse_name: r.WAREHOUSE_NAME,
                location: r.LOCATION
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextWarehouse(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT WAREHOUSE_ID, WAREHOUSE_NAME, LOCATION FROM WAREHOUSE_MASTER WHERE WAREHOUSE_ID = (SELECT MIN(WAREHOUSE_ID) FROM WAREHOUSE_MASTER WHERE WAREHOUSE_ID > :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No next warehouse" });
            var r = result.rows[0];
            res.json({
                warehouse_id: r.WAREHOUSE_ID,
                warehouse_name: r.WAREHOUSE_NAME,
                location: r.LOCATION
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function createWarehouse(req, res) {
    var body = req.body || {};
    var warehouse_name = body.warehouse_name;
    var location = body.location;

    if (!warehouse_name) {
        return res.status(400).json({ message: "Warehouse Name is required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var wName = norm(warehouse_name);
    var wLoc = norm(location);

    db.execute(
        "SELECT 1 FROM WAREHOUSE_MASTER WHERE UPPER(WAREHOUSE_NAME) = UPPER(:wname) AND UPPER(NVL(LOCATION,' ')) = UPPER(NVL(:wloc,' '))",
        { wname: wName, wloc: wLoc || " " }
    )
        .then(function(dupCombo) {
            if (dupCombo.rows.length) {
                var err = new Error("This warehouse already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT NVL(MAX(WAREHOUSE_ID), 0) + 1 AS NEXT_ID FROM WAREHOUSE_MASTER");
        })
        .then(function(idRes) {
            var newId = idRes.rows[0].NEXT_ID;
            return db.execute(
                "INSERT INTO WAREHOUSE_MASTER (WAREHOUSE_ID, WAREHOUSE_NAME, LOCATION) VALUES (:id, :warehouse_name, :location)",
                { id: newId, warehouse_name: wName, location: wLoc || null }
            ).then(function() { return newId; });
        })
        .then(function(newId) {
            cache.clear("warehouses");
            res.status(201).json({ message: "Warehouse created successfully", warehouse_id: newId });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function updateWarehouse(req, res) {
    var id = req.params.id;
    var body = req.body || {};
    var warehouse_name = body.warehouse_name;
    var location = body.location;

    if (!warehouse_name) {
        return res.status(400).json({ message: "Warehouse Name is required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var wName = norm(warehouse_name);
    var wLoc = norm(location);

    db.execute(
        "SELECT 1 FROM WAREHOUSE_MASTER WHERE UPPER(WAREHOUSE_NAME) = UPPER(:wname) AND UPPER(NVL(LOCATION,' ')) = UPPER(NVL(:wloc,' ')) AND WAREHOUSE_ID != :id",
        { wname: wName, wloc: wLoc || " ", id: id }
    )
        .then(function(dupCombo) {
            if (dupCombo.rows.length) {
                var err = new Error("This warehouse already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute(
                "UPDATE WAREHOUSE_MASTER SET WAREHOUSE_NAME = :warehouse_name, LOCATION = :location WHERE WAREHOUSE_ID = :id",
                { warehouse_name: wName, location: wLoc || null, id: id }
            );
        })
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "Warehouse not found" });
            cache.clear("warehouses");
            res.json({ message: "Warehouse updated successfully" });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllWarehouses: getAllWarehouses,
    getNextId: getNextId,
    getWarehouseById: getWarehouseById,
    getPreviousWarehouse: getPreviousWarehouse,
    getNextWarehouse: getNextWarehouse,
    createWarehouse: createWarehouse,
    updateWarehouse: updateWarehouse
};
