// routes/categoryRoutes.js
var express = require("express");
var router = express.Router();
var categoryController = require("../controllers/categoryController");

router.get("/next-id", categoryController.getNextId);
router.get("/previous/:id", categoryController.getPreviousCategory);
router.get("/next/:id", categoryController.getNextCategory);
router.get("/", categoryController.getAllCategories);
router.get("/:id", categoryController.getCategoryById);
router.post("/", categoryController.createCategory);
router.put("/:id", categoryController.updateCategory);
router.delete("/:id", categoryController.deleteCategory);

module.exports = router;
