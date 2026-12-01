const prisma = require("../config/prisma");
const reportService = require("./report.service");

/**
 * TEMP_PILOT_DELETE - Servicio temporal exclusivo para la fase piloto con usuarios.
 *
 * Realiza el borrado lógico (`deletedAt`) de una venta y revierte de forma atómica
 * (transacción ACID Serializable) el stock de los productos vendidos, registrando
 * el reingreso en `stock_movement` y actualizando alertas e invalidación de caché.
 *
 * Para remover al finalizar el piloto:
 *  1. Eliminar este archivo y `src/middlewares/tempPilotDelete.middleware.js`.
 *  2. Quitar `deleteSale` de `src/controllers/sale.controller.js` y `src/routes/sale.routes.js`.
 *  3. Conservar los filtros `deletedAt: null` si permanecen ventas anuladas en BD.
 */
async function cancelSale(userId, saleId) {
    if (typeof saleId !== "string" || !saleId.trim()) {
        const error = new Error("ID de venta inválido.");
        error.status = 400;
        throw error;
    }

    const normalizedSaleId = saleId.trim();

    const result = await prisma.$transaction(
        async (tx) => {
            const sale = await tx.sale.findFirst({
                where: {
                    id: normalizedSaleId,
                    userId
                },
                include: {
                    items: true
                }
            });

            if (!sale) {
                const error = new Error("Venta no encontrada.");
                error.status = 404;
                throw error;
            }

            if (sale.deletedAt) {
                const error = new Error("Esta venta ya fue anulada.");
                error.status = 409;
                throw error;
            }

            const deletedAt = new Date();

            const updatedSale = await tx.sale.updateMany({
                where: {
                    id: normalizedSaleId,
                    userId,
                    deletedAt: null
                },
                data: {
                    deletedAt
                }
            });

            if (updatedSale.count !== 1) {
                const error = new Error("Esta venta ya fue anulada.");
                error.status = 409;
                throw error;
            }

            const affectedProductIds = new Set();

            for (const item of sale.items) {
                const updatedProduct = await tx.product.updateMany({
                    where: {
                        id: item.productId,
                        userId
                    },
                    data: {
                        stockCurrent: {
                            increment: item.quantity
                        }
                    }
                });

                if (updatedProduct.count !== 1) {
                    const error = new Error(
                        `Producto asociado no encontrado: ${item.productId}`
                    );
                    error.status = 404;
                    throw error;
                }

                await tx.stockMovement.create({
                    data: {
                        productId: item.productId,
                        userId,
                        quantity: item.quantity,
                        reason: "SALE_CANCELLATION",
                        notes: `[TEMP_PILOT_DELETE] Anulación de venta ${normalizedSaleId}`
                    }
                });

                affectedProductIds.add(item.productId);
            }

            for (const productId of affectedProductIds) {
                const product = await tx.product.findFirst({
                    where: {
                        id: productId,
                        userId
                    },
                    select: {
                        stockCurrent: true,
                        stockMinimum: true
                    }
                });

                if (
                    product &&
                    product.stockCurrent > product.stockMinimum
                ) {
                    await tx.stockAlert.updateMany({
                        where: {
                            productId,
                            userId,
                            isRead: false
                        },
                        data: {
                            isRead: true
                        }
                    });
                }
            }

            return {
                id: sale.id,
                deletedAt,
                restoredItemsCount: sale.items.length,
                restoredUnits: sale.items.reduce(
                    (sum, item) => sum + Number(item.quantity),
                    0
                )
            };
        },
        {
            isolationLevel: "Serializable"
        }
    );

    reportService.invalidateUserReportCache(userId);

    return result;
}

module.exports = {
    cancelSale
};
