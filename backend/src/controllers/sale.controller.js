const saleService = require("../services/sale.service");
// TEMP_PILOT_DELETE
const tempPilotSaleDeleteService = require("../services/tempPilotSaleDelete.service");


async function createSale(req, res) {

    try {

        const sale = await saleService.createSale(
            req.user.id,
            req.body
        );

        res.status(201).json({
            message: "Venta registrada exitosamente",
            sale
        });

    } catch (error) {

        res.status(400).json({
            message: error.message
        });

    }
}


async function getSales(req, res) {

    try {

        const sales = await saleService.getSales(
            req.user.id,
            req.query
        );

        res.json(sales);

    } catch (error) {

        res.status(400).json({
            message: error.message
        });

    }
}


// TEMP_PILOT_DELETE
async function deleteSale(req, res) {

    try {

        const sale = await tempPilotSaleDeleteService.cancelSale(
            req.user.id,
            req.params.id
        );

        res.status(200).json({
            message: "Venta anulada exitosamente.",
            sale
        });

    } catch (error) {

        res.status(error.status || 400).json({
            message: error.message
        });

    }
}


module.exports = {
    createSale,
    getSales,
    deleteSale
};