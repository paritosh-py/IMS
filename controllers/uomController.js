// controllers/uomController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllUoms(req, res) {
    var cached = cache.get("uoms");
    if (cached) {
        return res.json(cached);
    }

    db.execute("SELECT UOM_ID, UOM_CODE, UOM_NAME FROM UOM_MASTER ORDER BY UOM_ID ASC")
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    uom_id: r.UOM_ID,
                    uom_code: r.UOM_CODE,
                    uom_name: r.UOM_NAME
                };
            });
            cache.set("uoms", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(UOM_ID), 0) + 1 AS NEXT_ID FROM UOM_MASTER")
        .then(function(result) {
            res.json({ nextId: result.rows[0].NEXT_ID });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getUomById(req, res) {
    var id = req.params.id;
    db.execute("SELECT UOM_ID, UOM_CODE, UOM_NAME FROM UOM_MASTER WHERE UOM_ID = :id", [id])
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "UOM not found" });
            var r = result.rows[0];
            res.json({
                uom_id: r.UOM_ID,
                uom_code: r.UOM_CODE,
                uom_name: r.UOM_NAME
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getPreviousUom(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT UOM_ID, UOM_CODE, UOM_NAME FROM UOM_MASTER WHERE UOM_ID = (SELECT MAX(UOM_ID) FROM UOM_MASTER WHERE UOM_ID < :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No previous UOM" });
            var r = result.rows[0];
            res.json({
                uom_id: r.UOM_ID,
                uom_code: r.UOM_CODE,
                uom_name: r.UOM_NAME
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextUom(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT UOM_ID, UOM_CODE, UOM_NAME FROM UOM_MASTER WHERE UOM_ID = (SELECT MIN(UOM_ID) FROM UOM_MASTER WHERE UOM_ID > :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No next UOM" });
            var r = result.rows[0];
            res.json({
                uom_id: r.UOM_ID,
                uom_code: r.UOM_CODE,
                uom_name: r.UOM_NAME
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function createUom(req, res) {
    var body = req.body || {};
    var uom_code = body.uom_code;
    var uom_name = body.uom_name;

    if (!uom_code || !uom_name) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var code = norm(uom_code).toUpperCase();
    var name = norm(uom_name);

    db.execute("SELECT 1 FROM UOM_MASTER WHERE UPPER(UOM_CODE) = UPPER(:code)", [code])
        .then(function(dupCode) {
            if (dupCode.rows.length) {
                var err = new Error("This UOM Code already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT 1 FROM UOM_MASTER WHERE UPPER(UOM_NAME) = UPPER(:name)", [name]);
        })
        .then(function(dupName) {
            if (dupName.rows.length) {
                var err = new Error("This Unit of Measurement already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT NVL(MAX(UOM_ID), 0) + 1 AS NEXT_ID FROM UOM_MASTER");
        })
        .then(function(idRes) {
            var newId = idRes.rows[0].NEXT_ID;
            return db.execute(
                "INSERT INTO UOM_MASTER (UOM_ID, UOM_CODE, UOM_NAME) VALUES (:id, :uom_code, :uom_name)",
                { id: newId, uom_code: code, uom_name: name }
            ).then(function() { return newId; });
        })
        .then(function(newId) {
            cache.clear("uoms");
            res.status(201).json({ message: "UOM created successfully", uom_id: newId });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function updateUom(req, res) {
    var id = req.params.id;
    var body = req.body || {};
    var uom_code = body.uom_code;
    var uom_name = body.uom_name;

    if (!uom_code || !uom_name) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var code = norm(uom_code).toUpperCase();
    var name = norm(uom_name);

    db.execute("SELECT 1 FROM UOM_MASTER WHERE UPPER(UOM_CODE) = UPPER(:code) AND UOM_ID != :id", { code: code, id: id })
        .then(function(dupCode) {
            if (dupCode.rows.length) {
                var err = new Error("This UOM Code already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT 1 FROM UOM_MASTER WHERE UPPER(UOM_NAME) = UPPER(:name) AND UOM_ID != :id", { name: name, id: id });
        })
        .then(function(dupName) {
            if (dupName.rows.length) {
                var err = new Error("This Unit of Measurement already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute(
                "UPDATE UOM_MASTER SET UOM_CODE = :uom_code, UOM_NAME = :uom_name WHERE UOM_ID = :id",
                { uom_code: code, uom_name: name, id: id }
            );
        })
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "UOM not found" });
            cache.clear("uoms");
            res.json({ message: "UOM updated successfully" });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllUoms: getAllUoms,
    getNextId: getNextId,
    getUomById: getUomById,
    getPreviousUom: getPreviousUom,
    getNextUom: getNextUom,
    createUom: createUom,
    updateUom: updateUom
};
