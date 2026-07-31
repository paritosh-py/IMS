var express = require("express");
var router = express.Router();
var crypto = require("crypto");
var user_query = require("../SQL_Queries/user_query");

function hashPassword(password) {
    return crypto.createHash("sha256").update(password).digest("hex");
}

router.get("/newid", function(req, res) {
    user_query.getNewUserId()
        .then(function(newId) {
            res.json({ user_id: newId });
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ error: err.message });
        });
});

router.get("/lov/options", function(req, res) {
    var fieldName = req.query.field;
    if (!fieldName) {
        return res.status(400).json({ success: false, message: "field query parameter is required." });
    }
    user_query.getLovOptions(fieldName)
        .then(function(options) {
            res.json(options);
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ success: false, message: err.message });
        });
});

router.get("/all", function(req, res) {
    user_query.getAllUsers()
        .then(function(users) {
            res.json(users);
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ success: false, message: err.message });
        });
});

router.get("/:id", function(req, res) {
    var idStr = req.params.id;
    if (!/^\d+$/.test(idStr)) {
        return res.status(400).json({ success: false, message: "Invalid User ID format." });
    }
    var userId = parseInt(idStr, 10);
    user_query.getUserById(userId)
        .then(function(user) {
            if (!user) {
                return res.status(404).json({ success: false, message: "User not found" });
            }
            res.json(user);
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ success: false, message: err.message });
        });
});

router.post("/", function(req, res) {
    var userData = Object.assign({}, req.body);
    if (userData.password) {
        userData.password = hashPassword(userData.password);
    }
    if (userData.status !== undefined) {
        userData.status = (userData.status === "Active" || userData.status === 1 || userData.status === "1") ? 1 : 0;
    }
    user_query.insertUser(userData)
        .then(function() {
            res.json({ success: true, message: "User added successfully." });
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ success: false, message: err.message });
        });
});

router.put("/:id", function(req, res) {
    var idStr = req.params.id;
    if (!/^\d+$/.test(idStr)) {
        return res.status(400).json({ success: false, message: "Invalid User ID format." });
    }
    var userData = Object.assign({}, req.body);
    var userId = parseInt(idStr, 10);

    user_query.getUserById(userId)
        .then(function(existingUser) {
            if (userData.password && userData.password.trim() !== "") {
                if (existingUser && userData.password === existingUser.password) {
                    userData.password = existingUser.password;
                } else {
                    userData.password = hashPassword(userData.password);
                }
            } else {
                if (existingUser) {
                    userData.password = existingUser.password;
                }
            }

            if (userData.status !== undefined) {
                userData.status = (userData.status === "Active" || userData.status === 1 || userData.status === "1") ? 1 : 0;
            }

            return user_query.updateUser(userData);
        })
        .then(function() {
            res.json({ success: true, message: "User updated successfully." });
        })
        .catch(function(err) {
            console.error(err);
            res.status(500).json({ success: false, message: err.message });
        });
});

module.exports = router;