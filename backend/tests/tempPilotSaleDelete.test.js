jest.mock("../src/config/prisma", () => ({
    $transaction: jest.fn(),
    sale: {
        findMany: jest.fn(),
        count: jest.fn()
    }
}));

const request = require("supertest");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";

const prisma = require("../src/config/prisma");
const app = require("../src/app");
const { generateAccessToken } = require("../src/utils/jwt");
const tempPilotDeleteMiddleware = require("../src/middlewares/tempPilotDelete.middleware");
const tempPilotSaleDeleteService = require("../src/services/tempPilotSaleDelete.service");
const reportService = require("../src/services/report.service");

function createResponseMock() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

function createCancelTransactionMock(overrides = {}) {
    return {
        sale: {
            findFirst: jest.fn().mockResolvedValue({
                id: "sale-1",
                userId: "user-1",
                total: 350,
                deletedAt: null,
                items: [
                    {
                        id: "item-1",
                        productId: "prod-1",
                        quantity: 3,
                        unitPrice: 50,
                        subtotal: 150
                    },
                    {
                        id: "item-2",
                        productId: "prod-2",
                        quantity: 2,
                        unitPrice: 100,
                        subtotal: 200
                    }
                ],
                ...overrides.sale
            }),
            updateMany: jest.fn().mockResolvedValue(
                overrides.saleUpdateMany ?? { count: 1 }
            )
        },
        product: {
            updateMany: jest.fn().mockResolvedValue(
                overrides.productUpdateMany ?? { count: 1 }
            ),
            findFirst: jest.fn().mockResolvedValue(
                overrides.productFindFirst ?? {
                    stockCurrent: 12,
                    stockMinimum: 5
                }
            )
        },
        stockMovement: {
            create: jest.fn().mockResolvedValue({ id: "mov-1" })
        },
        stockAlert: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 })
        }
    };
}

describe("TEMP_PILOT_DELETE - Middleware de contraseña temporal", () => {
    const originalEnvPassword = process.env.TEMP_PILOT_DELETE_PASSWORD;

    afterEach(() => {
        if (originalEnvPassword === undefined) {
            delete process.env.TEMP_PILOT_DELETE_PASSWORD;
        } else {
            process.env.TEMP_PILOT_DELETE_PASSWORD = originalEnvPassword;
        }
    });

    test("rechaza con 403 cuando falta el header x-delete-password", () => {
        delete process.env.TEMP_PILOT_DELETE_PASSWORD;

        const req = { headers: {} };
        const res = createResponseMock();
        const next = jest.fn();

        tempPilotDeleteMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
            message: "Contraseña de confirmación incorrecta o faltante."
        });
        expect(next).not.toHaveBeenCalled();
    });

    test("rechaza con 403 cuando la contraseña es incorrecta", () => {
        delete process.env.TEMP_PILOT_DELETE_PASSWORD;

        const req = { headers: { "x-delete-password": "ADMIN" } };
        const res = createResponseMock();
        const next = jest.fn();

        tempPilotDeleteMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    test("permite continuar cuando x-delete-password coincide con 'admin' por defecto", () => {
        delete process.env.TEMP_PILOT_DELETE_PASSWORD;

        const req = { headers: { "x-delete-password": "admin" } };
        const res = createResponseMock();
        const next = jest.fn();

        tempPilotDeleteMiddleware(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });

    test("respeta TEMP_PILOT_DELETE_PASSWORD cuando está definida en el entorno", () => {
        process.env.TEMP_PILOT_DELETE_PASSWORD = "piloto-secreto";

        const reqWrong = { headers: { "x-delete-password": "admin" } };
        const resWrong = createResponseMock();
        const nextWrong = jest.fn();

        tempPilotDeleteMiddleware(reqWrong, resWrong, nextWrong);
        expect(resWrong.status).toHaveBeenCalledWith(403);
        expect(nextWrong).not.toHaveBeenCalled();

        const reqValid = { headers: { "x-delete-password": "piloto-secreto" } };
        const resValid = createResponseMock();
        const nextValid = jest.fn();

        tempPilotDeleteMiddleware(reqValid, resValid, nextValid);
        expect(nextValid).toHaveBeenCalledTimes(1);
    });
});

describe("TEMP_PILOT_DELETE - Servicio transaccional cancelSale", () => {
    let invalidateSpy;

    beforeEach(() => {
        jest.clearAllMocks();
        invalidateSpy = jest.spyOn(reportService, "invalidateUserReportCache");
    });

    afterEach(() => {
        invalidateSpy.mockRestore();
    });

    test("anula venta en transacción Serializable, devuelve stock exacto, registra kardex y limpia alertas", async () => {
        const tx = createCancelTransactionMock();

        prisma.$transaction.mockImplementation(async (callback) => callback(tx));

        const result = await tempPilotSaleDeleteService.cancelSale(
            "user-1",
            "sale-1"
        );

        expect(prisma.$transaction).toHaveBeenCalledWith(
            expect.any(Function),
            { isolationLevel: "Serializable" }
        );

        expect(tx.sale.updateMany).toHaveBeenCalledWith({
            where: {
                id: "sale-1",
                userId: "user-1",
                deletedAt: null
            },
            data: {
                deletedAt: expect.any(Date)
            }
        });

        expect(tx.product.updateMany).toHaveBeenNthCalledWith(1, {
            where: { id: "prod-1", userId: "user-1" },
            data: { stockCurrent: { increment: 3 } }
        });
        expect(tx.product.updateMany).toHaveBeenNthCalledWith(2, {
            where: { id: "prod-2", userId: "user-1" },
            data: { stockCurrent: { increment: 2 } }
        });

        expect(tx.stockMovement.create).toHaveBeenNthCalledWith(1, {
            data: {
                productId: "prod-1",
                userId: "user-1",
                quantity: 3,
                reason: "SALE_CANCELLATION",
                notes: "[TEMP_PILOT_DELETE] Anulación de venta sale-1"
            }
        });
        expect(tx.stockMovement.create).toHaveBeenNthCalledWith(2, {
            data: {
                productId: "prod-2",
                userId: "user-1",
                quantity: 2,
                reason: "SALE_CANCELLATION",
                notes: "[TEMP_PILOT_DELETE] Anulación de venta sale-1"
            }
        });

        expect(tx.stockAlert.updateMany).toHaveBeenCalledTimes(2);
        expect(invalidateSpy).toHaveBeenCalledWith("user-1");

        expect(result).toEqual({
            id: "sale-1",
            deletedAt: expect.any(Date),
            restoredItemsCount: 2,
            restoredUnits: 5
        });
    });

    test("rechaza con 404 si la venta no existe y no modifica inventario", async () => {
        const tx = createCancelTransactionMock();
        tx.sale.findFirst.mockResolvedValue(null);

        prisma.$transaction.mockImplementation(async (callback) => callback(tx));

        await expect(
            tempPilotSaleDeleteService.cancelSale("user-1", "sale-missing")
        ).rejects.toMatchObject({
            message: "Venta no encontrada.",
            status: 404
        });

        expect(tx.product.updateMany).not.toHaveBeenCalled();
        expect(tx.stockMovement.create).not.toHaveBeenCalled();
        expect(invalidateSpy).not.toHaveBeenCalled();
    });

    test("rechaza con 409 si la venta ya estaba anulada e impide doble reposición de stock", async () => {
        const tx = createCancelTransactionMock({
            sale: {
                deletedAt: new Date("2026-11-30T10:00:00.000Z")
            }
        });

        prisma.$transaction.mockImplementation(async (callback) => callback(tx));

        await expect(
            tempPilotSaleDeleteService.cancelSale("user-1", "sale-1")
        ).rejects.toMatchObject({
            message: "Esta venta ya fue anulada.",
            status: 409
        });

        expect(tx.sale.updateMany).not.toHaveBeenCalled();
        expect(tx.product.updateMany).not.toHaveBeenCalled();
        expect(tx.stockMovement.create).not.toHaveBeenCalled();
    });

    test("rechaza con 409 ante condición de carrera si updateMany devuelve count 0", async () => {
        const tx = createCancelTransactionMock({
            saleUpdateMany: { count: 0 }
        });

        prisma.$transaction.mockImplementation(async (callback) => callback(tx));

        await expect(
            tempPilotSaleDeleteService.cancelSale("user-1", "sale-1")
        ).rejects.toMatchObject({
            message: "Esta venta ya fue anulada.",
            status: 409
        });

        expect(tx.product.updateMany).not.toHaveBeenCalled();
        expect(tx.stockMovement.create).not.toHaveBeenCalled();
    });
});

describe("TEMP_PILOT_DELETE - Integración HTTP DELETE /api/sales/:id", () => {
    let token;

    beforeEach(() => {
        jest.clearAllMocks();
        delete process.env.TEMP_PILOT_DELETE_PASSWORD;
        token = generateAccessToken({
            id: "user-1",
            email: "pilot@easystock.com"
        });
    });

    test("retorna 403 si la contraseña es incorrecta y no abre transacción", async () => {
        const response = await request(app)
            .delete("/api/sales/sale-1")
            .set("Authorization", `Bearer ${token}`)
            .set("x-delete-password", "clave-mala");

        expect(response.status).toBe(403);
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    test("retorna 200 al anular con contraseña correcta e impide anular dos veces (409)", async () => {
        const txFirst = createCancelTransactionMock();
        const txSecond = createCancelTransactionMock({
            sale: {
                deletedAt: new Date("2026-11-30T12:00:00.000Z")
            }
        });

        prisma.$transaction
            .mockImplementationOnce(async (callback) => callback(txFirst))
            .mockImplementationOnce(async (callback) => callback(txSecond));

        const firstResponse = await request(app)
            .delete("/api/sales/sale-1")
            .set("Authorization", `Bearer ${token}`)
            .set("x-delete-password", "admin");

        expect(firstResponse.status).toBe(200);
        expect(firstResponse.body.message).toBe("Venta anulada exitosamente.");
        expect(firstResponse.body.sale.restoredUnits).toBe(5);
        expect(txFirst.product.updateMany).toHaveBeenCalledTimes(2);

        const secondResponse = await request(app)
            .delete("/api/sales/sale-1")
            .set("Authorization", `Bearer ${token}`)
            .set("x-delete-password", "admin");

        expect(secondResponse.status).toBe(409);
        expect(secondResponse.body.message).toBe("Esta venta ya fue anulada.");
        expect(txSecond.product.updateMany).not.toHaveBeenCalled();
    });
});
