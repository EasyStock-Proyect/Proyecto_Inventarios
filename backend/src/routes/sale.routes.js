const express = require("express");

const router = express.Router();

const authMiddleware = require("../middlewares/auth.middleware");
// TEMP_PILOT_DELETE
const tempPilotDeleteMiddleware = require("../middlewares/tempPilotDelete.middleware");
const saleController = require("../controllers/sale.controller");


router.get(
    "/",
    authMiddleware,
    saleController.getSales
);


router.post(
    "/",
    authMiddleware,
    saleController.createSale
);


// TEMP_PILOT_DELETE
router.delete(
    "/:id",
    authMiddleware,
    tempPilotDeleteMiddleware,
    saleController.deleteSale
);


module.exports = router;