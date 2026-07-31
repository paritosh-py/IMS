// routes/settingsRoutes.js
var express = require("express");
var router = express.Router();
var settingsController = require("../controllers/settingsController");

router.get("/next-id", settingsController.getNextId);
router.get("/previous/:id", settingsController.getPreviousSetting);
router.get("/next/:id", settingsController.getNextSetting);
router.get("/", settingsController.getAllSettings);
router.get("/:id", settingsController.getSettingById);
router.post("/", settingsController.createSetting);
router.put("/:id", settingsController.updateSetting);

module.exports = router;
