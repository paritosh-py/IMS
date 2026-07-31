// routes/supplierRoutes.js
var express = require("express");
var router = express.Router();
var supplierController = require("../controllers/supplierController");

router.get("/next-id", supplierController.getNextId);
router.get("/previous/:id", supplierController.getPreviousSupplier);
router.get("/next/:id", supplierController.getNextSupplier);
router.get("/", supplierController.getAllSuppliers);
router.get("/:id", supplierController.getSupplierById);
router.post("/", supplierController.createSupplier);
router.put("/:id", supplierController.updateSupplier);

module.exports = router;
