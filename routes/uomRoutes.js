// routes/uomRoutes.js
var express = require("express");
var router = express.Router();
var uomController = require("../controllers/uomController");

router.get("/next-id", uomController.getNextId);
router.get("/previous/:id", uomController.getPreviousUom);
router.get("/next/:id", uomController.getNextUom);
router.get("/", uomController.getAllUoms);
router.get("/:id", uomController.getUomById);
router.post("/", uomController.createUom);
router.put("/:id", uomController.updateUom);

module.exports = router;
