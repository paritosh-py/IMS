// routes/warehouseRoutes.js
var express = require("express");
var router = express.Router();
var warehouseController = require("../controllers/warehouseController");

router.get("/next-id", warehouseController.getNextId);
router.get("/previous/:id", warehouseController.getPreviousWarehouse);
router.get("/next/:id", warehouseController.getNextWarehouse);
router.get("/", warehouseController.getAllWarehouses);
router.get("/:id", warehouseController.getWarehouseById);
router.post("/", warehouseController.createWarehouse);
router.put("/:id", warehouseController.updateWarehouse);

module.exports = router;
