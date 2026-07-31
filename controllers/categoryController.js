// controllers/categoryController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllCategories(req, res) {
    var cached = cache.get("categories");
    if (cached) {
        return res.json(cached);
    }

    db.execute("SELECT CATEGORY_ID, CATEGORY_NAME FROM CATEGORY_MASTER ORDER BY CATEGORY_ID ASC")
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    category_id: r.CATEGORY_ID !== undefined ? r.CATEGORY_ID : r[0],
                    category_name: r.CATEGORY_NAME !== undefined ? r.CATEGORY_NAME : r[1]
                };
            });
            cache.set("categories", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(CATEGORY_ID), 0) + 1 AS NEXT_ID FROM CATEGORY_MASTER")
        .then(function(result) {
            var row = result.rows[0];
            var nextId = row.NEXT_ID !== undefined ? row.NEXT_ID : row[0];
            res.json({ nextId: nextId });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getCategoryById(req, res) {
    var id = req.params.id;
    db.execute("SELECT CATEGORY_ID, CATEGORY_NAME FROM CATEGORY_MASTER WHERE CATEGORY_ID = :id", [id])
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "Category not found" });
            var r = result.rows[0];
            res.json({
                category_id: r.CATEGORY_ID !== undefined ? r.CATEGORY_ID : r[0],
                category_name: r.CATEGORY_NAME !== undefined ? r.CATEGORY_NAME : r[1]
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getPreviousCategory(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT CATEGORY_ID, CATEGORY_NAME FROM CATEGORY_MASTER WHERE CATEGORY_ID = (SELECT MAX(CATEGORY_ID) FROM CATEGORY_MASTER WHERE CATEGORY_ID < :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No previous category" });
            var r = result.rows[0];
            res.json({
                category_id: r.CATEGORY_ID !== undefined ? r.CATEGORY_ID : r[0],
                category_name: r.CATEGORY_NAME !== undefined ? r.CATEGORY_NAME : r[1]
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextCategory(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT CATEGORY_ID, CATEGORY_NAME FROM CATEGORY_MASTER WHERE CATEGORY_ID = (SELECT MIN(CATEGORY_ID) FROM CATEGORY_MASTER WHERE CATEGORY_ID > :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No next category" });
            var r = result.rows[0];
            res.json({
                category_id: r.CATEGORY_ID !== undefined ? r.CATEGORY_ID : r[0],
                category_name: r.CATEGORY_NAME !== undefined ? r.CATEGORY_NAME : r[1]
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function createCategory(req, res) {
    var body = req.body || {};
    var category_name = body.category_name;
    var name = category_name ? category_name.trim().replace(/\s+/g, " ") : "";

    if (!name) {
        return res.status(400).json({ message: "Category Name is required" });
    }
    if (name.length > 100) {
        return res.status(400).json({ message: "Category Name cannot exceed 100 characters" });
    }

    db.execute("SELECT NVL(MAX(CATEGORY_ID), 0) + 1 AS NEXT_ID FROM CATEGORY_MASTER")
        .then(function(idRes) {
            var row = idRes.rows[0];
            var newId = row.NEXT_ID !== undefined ? row.NEXT_ID : row[0];
            return db.execute(
                "INSERT INTO CATEGORY_MASTER (CATEGORY_ID, CATEGORY_NAME) VALUES (:id, :category_name)",
                { id: newId, category_name: name }
            ).then(function() { return newId; });
        })
        .then(function(newId) {
            cache.clear("categories");
            res.status(201).json({ message: "Category created successfully", category_id: newId });
        })
        .catch(function(err) {
            if (err.message && err.message.includes("ORA-00001")) {
                return res.status(409).json({ message: "Category Name already exists" });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function updateCategory(req, res) {
    var id = req.params.id;
    var body = req.body || {};
    var category_name = body.category_name;
    var name = category_name ? category_name.trim().replace(/\s+/g, " ") : "";

    if (!name) {
        return res.status(400).json({ message: "Category Name is required" });
    }
    if (name.length > 100) {
        return res.status(400).json({ message: "Category Name cannot exceed 100 characters" });
    }

    db.execute(
        "UPDATE CATEGORY_MASTER SET CATEGORY_NAME = :category_name WHERE CATEGORY_ID = :id",
        { category_name: name, id: id }
    )
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "Category not found" });
            cache.clear("categories");
            res.json({ message: "Category updated successfully" });
        })
        .catch(function(err) {
            if (err.message && err.message.includes("ORA-00001")) {
                return res.status(409).json({ message: "Category Name already exists" });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function deleteCategory(req, res) {
    var id = req.params.id;
    db.execute("DELETE FROM CATEGORY_MASTER WHERE CATEGORY_ID = :id", [id])
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "Category not found" });
            cache.clear("categories");
            res.json({ message: "Category deleted successfully" });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllCategories: getAllCategories,
    getNextId: getNextId,
    getCategoryById: getCategoryById,
    getPreviousCategory: getPreviousCategory,
    getNextCategory: getNextCategory,
    createCategory: createCategory,
    updateCategory: updateCategory,
    deleteCategory: deleteCategory
};
