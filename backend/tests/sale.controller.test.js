jest.mock("../src/services/sale.service", () => ({
    createSale: jest.fn(),
    getSales: jest.fn()
}));

jest.mock("../src/services/tempPilotSaleDelete.service", () => ({
    cancelSale: jest.fn()
}));

const saleService =
    require("../src/services/sale.service");

const tempPilotSaleDeleteService =
    require("../src/services/tempPilotSaleDelete.service");

const controller =
    require("../src/controllers/sale.controller");

function response() {

    const res = {};

    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);

    return res;
}

beforeEach(() => {
    jest.clearAllMocks();
});

test("createSale exitoso", async () => {

    const req = {
        user: {
            id: "user1"
        },
        body: {
            items: []
        }
    };

    const res = response();

    saleService.createSale.mockResolvedValue({
        id: "sale1"
    });

    await controller.createSale(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
});

test("createSale error", async () => {

    const req = {
        user: {
            id: "user1"
        },
        body: {}
    };

    const res = response();

    saleService.createSale.mockRejectedValue(
        new Error("Error")
    );

    await controller.createSale(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
});

test("getSales exitoso", async () => {
    const res = response();
    const sales = {
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
    };
    saleService.getSales.mockResolvedValue(sales);

    await controller.getSales(
        {
            user: { id: "user1" },
            query: { page: "2", startDate: "2026-08-01" }
        },
        res
    );

    expect(saleService.getSales).toHaveBeenCalledWith(
        "user1",
        { page: "2", startDate: "2026-08-01" }
    );
    expect(res.json).toHaveBeenCalledWith(sales);
});

test("getSales error", async () => {
    const res = response();
    saleService.getSales.mockRejectedValue(new Error("Error"));

    await controller.getSales(
        { user: { id: "user1" }, query: {} },
        res
    );

    expect(res.status).toHaveBeenCalledWith(400);
});

test("deleteSale exitoso", async () => {
    const res = response();
    const cancelledSale = {
        id: "sale1",
        restoredItemsCount: 1,
        restoredUnits: 2
    };

    tempPilotSaleDeleteService.cancelSale.mockResolvedValue(cancelledSale);

    await controller.deleteSale(
        {
            user: { id: "user1" },
            params: { id: "sale1" }
        },
        res
    );

    expect(tempPilotSaleDeleteService.cancelSale).toHaveBeenCalledWith(
        "user1",
        "sale1"
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
        message: "Venta anulada exitosamente.",
        sale: cancelledSale
    });
});

test("deleteSale propaga status 409 cuando ya fue anulada", async () => {
    const res = response();
    const error = new Error("Esta venta ya fue anulada.");
    error.status = 409;

    tempPilotSaleDeleteService.cancelSale.mockRejectedValue(error);

    await controller.deleteSale(
        {
            user: { id: "user1" },
            params: { id: "sale1" }
        },
        res
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
        message: "Esta venta ya fue anulada."
    });
});