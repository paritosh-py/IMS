var express = require("express");
var cors = require("cors");
var path = require("path");

var userRoutes = require("./API/users");
var dbPool = require("./config/db");

var supplierRoutes = require("./routes/supplierRoutes");
var warehouseRoutes = require("./routes/warehouseRoutes");
var settingsRoutes = require("./routes/settingsRoutes");
var uomRoutes = require("./routes/uomRoutes");
var categoryRoutes = require("./routes/categoryRoutes");

var app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// Existing routes
app.use("/users", userRoutes);

// Merged master API routes
app.use("/api/suppliers", supplierRoutes);
app.use("/api/warehouses", warehouseRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/uoms", uomRoutes);
app.use("/api/category", categoryRoutes);

// Page shortcuts
app.get("/supplier", function (req, res) { res.sendFile(path.join(__dirname, "public", "supplier.html")); });
app.get("/warehouse", function (req, res) { res.sendFile(path.join(__dirname, "public", "warehouse.html")); });
app.get("/settings", function (req, res) { res.sendFile(path.join(__dirname, "public", "settings.html")); });
app.get("/uom", function (req, res) { res.sendFile(path.join(__dirname, "public", "uom.html")); });
app.get("/category", function (req, res) { res.sendFile(path.join(__dirname, "public", "category.html")); });
app.get("/goods", function (req, res) { res.sendFile(path.join(__dirname, "public", "Goods.html")); });
app.get("/stock", function (req, res) { res.sendFile(path.join(__dirname, "public", "StockIssue.html")); });
app.get("/adjustment", function (req, res) { res.sendFile(path.join(__dirname, "public", "StockAdjustment.html")); });
app.get("/stock_adjustment", function (req, res) { res.sendFile(path.join(__dirname, "public", "StockAdjustment.html")); });
app.get("/user", function (req, res) { res.sendFile(path.join(__dirname, "public", "Try_form.html")); });

app.get("/test", function (req, res) {
    dbPool.getConnection().then(function (connection) {
        if (connection) {
            res.send("Oracle Connected Successfully");
            connection.close();
        } else {
            res.send("Connection Failed");
        }
    });
});


dbPool.initialize()
    .then(function () {
        var server = app.listen(8000, function () {
            console.log("Server Running on port 8000");
        });
    })
    .catch(function (err) {
        console.error("Starting server without connection pool due to DB error:", err.message);
        var server = app.listen(8000, function () {
            console.log("Server Running on port 8000 (pool failed)");
        });
    });

process.stdin.resume();

process.on("unhandledRejection", function (reason, promise) {
    console.error("Unhandled Rejection:", reason);
});

process.on("uncaughtException", function (error) {
    console.error("Uncaught Exception:", error);
});