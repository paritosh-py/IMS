// controllers/settingsController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllSettings(req, res) {
    var cached = cache.get("settings");
    if (cached) {
        return res.json(cached);
    }

    db.execute("SELECT SETTING_ID, SETTING_NAME, SETTING_VALUE FROM SETTINGS ORDER BY SETTING_ID ASC")
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    setting_id: r.SETTING_ID,
                    setting_name: r.SETTING_NAME,
                    setting_value: r.SETTING_VALUE
                };
            });
            cache.set("settings", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(SETTING_ID), 0) + 1 AS NEXT_ID FROM SETTINGS")
        .then(function(result) {
            res.json({ nextId: result.rows[0].NEXT_ID });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getSettingById(req, res) {
    var id = req.params.id;
    db.execute("SELECT SETTING_ID, SETTING_NAME, SETTING_VALUE FROM SETTINGS WHERE SETTING_ID = :id", [id])
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "Setting not found" });
            var r = result.rows[0];
            res.json({
                setting_id: r.SETTING_ID,
                setting_name: r.SETTING_NAME,
                setting_value: r.SETTING_VALUE
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getPreviousSetting(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT SETTING_ID, SETTING_NAME, SETTING_VALUE FROM SETTINGS WHERE SETTING_ID = (SELECT MAX(SETTING_ID) FROM SETTINGS WHERE SETTING_ID < :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No previous setting" });
            var r = result.rows[0];
            res.json({
                setting_id: r.SETTING_ID,
                setting_name: r.SETTING_NAME,
                setting_value: r.SETTING_VALUE
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextSetting(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT SETTING_ID, SETTING_NAME, SETTING_VALUE FROM SETTINGS WHERE SETTING_ID = (SELECT MIN(SETTING_ID) FROM SETTINGS WHERE SETTING_ID > :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No next setting" });
            var r = result.rows[0];
            res.json({
                setting_id: r.SETTING_ID,
                setting_name: r.SETTING_NAME,
                setting_value: r.SETTING_VALUE
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function createSetting(req, res) {
    var body = req.body || {};
    var setting_name = body.setting_name;
    var setting_value = body.setting_value;

    if (!setting_name || !setting_value) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var sName = norm(setting_name);
    var sValue = norm(setting_value);

    db.execute("SELECT NVL(MAX(SETTING_ID), 0) + 1 AS NEXT_ID FROM SETTINGS")
        .then(function(idRes) {
            var newId = idRes.rows[0].NEXT_ID;
            return db.execute(
                "INSERT INTO SETTINGS (SETTING_ID, SETTING_NAME, SETTING_VALUE) VALUES (:id, :setting_name, :setting_value)",
                { id: newId, setting_name: sName, setting_value: sValue }
            ).then(function() { return newId; });
        })
        .then(function(newId) {
            cache.clear("settings");
            res.status(201).json({ message: "Setting created successfully", setting_id: newId });
        })
        .catch(function(err) {
            if (err.message && err.message.includes("ORA-00001")) {
                return res.status(409).json({ message: "Setting Name already exists" });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function updateSetting(req, res) {
    var id = req.params.id;
    var body = req.body || {};
    var setting_name = body.setting_name;
    var setting_value = body.setting_value;

    if (!setting_name || !setting_value) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var sName = norm(setting_name);
    var sValue = norm(setting_value);

    db.execute(
        "UPDATE SETTINGS SET SETTING_NAME = :setting_name, SETTING_VALUE = :setting_value WHERE SETTING_ID = :id",
        { setting_name: sName, setting_value: sValue, id: id }
    )
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "Setting not found" });
            cache.clear("settings");
            res.json({ message: "Setting updated successfully" });
        })
        .catch(function(err) {
            if (err.message && err.message.includes("ORA-00001")) {
                return res.status(409).json({ message: "Setting Name already exists" });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllSettings: getAllSettings,
    getNextId: getNextId,
    getSettingById: getSettingById,
    getPreviousSetting: getPreviousSetting,
    getNextSetting: getNextSetting,
    createSetting: createSetting,
    updateSetting: updateSetting
};
