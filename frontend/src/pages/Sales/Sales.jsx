import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    FiDownload,
    FiChevronLeft,
    FiChevronRight
} from "react-icons/fi";

import "./Sales.css";

import SalesTabs from "../../components/SalesTabs/SalesTabs";
import ProductSearch from "../../components/ProductSearch/ProductSearch";
import ProductList from "../../components/ProductList/ProductList";
import Cart from "../../components/Cart/Cart";
import SalesHistory from "../../components/SalesHistory/SalesHistory";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
// TEMP_PILOT_DELETE
import TempDeleteSaleModal from "../../components/TempDeleteSaleModal/TempDeleteSaleModal";

import * as XLSX from "xlsx";

import {
    getProducts
} from "../../services/product.service";

import {
    getCategories
} from "../../services/category.service";

import {
    createSale,
    deleteSale,
    getSales
} from "../../services/sale.service";
import {
    filterAndRankProducts,
    normalizeText
} from "../../utils/productSearch";

function Sales() {
    const [loadingHistory, setLoadingHistory] = useState(false);

    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [appliedStartDate, setAppliedStartDate] = useState("");
    const [appliedEndDate, setAppliedEndDate] = useState("");

    const [saleDialog, setSaleDialog] = useState({
        open: false,
        type: "success",
        title: "",
        message: ""
    });
    const [productsPerPage, setProductsPerPage] = useState(() => {

        const height = window.innerHeight;

        if (height < 750) {
            return 3;
        }

        if (height < 900) {
            return 6;
        }

        if (height < 1100) {
            return 8;
        }

        return 9;

    });

    const [activeTab, setActiveTab] = useState("new");

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [cart, setCart] = useState([]);
    const productsRequestId = useRef(0);

    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({
        page: 1,
        totalPages: 1,
        total: 0
    });

    const [historyPage, setHistoryPage] = useState(1);

    const [historyPagination, setHistoryPagination] = useState({
        page: 1,
        totalPages: 1,
        total: 0
    });

    const [loadingProducts, setLoadingProducts] =
        useState(false);

    const [registeringSale, setRegisteringSale] =
        useState(false);

    const [salesHistory, setSalesHistory] = useState([]);

    // TEMP_PILOT_DELETE
    const [saleToDelete, setSaleToDelete] = useState(null);
    const [deletingSale, setDeletingSale] = useState(false);
    const [deleteError, setDeleteError] = useState("");


    const normalizeProducts = (response) => {

        if (Array.isArray(response)) {
            return response;
        }

        if (Array.isArray(response?.data)) {
            return response.data;
        }

        if (Array.isArray(response?.products)) {
            return response.products;
        }

        return [];

    };


    const normalizeSales = (response) => {

        if (Array.isArray(response)) {
            return response;
        }

        if (Array.isArray(response?.data)) {
            return response.data;
        }

        if (Array.isArray(response?.sales)) {
            return response.sales;
        }

        return [];

    };


    const searchProducts = useCallback(
        async () => {
            const requestId = productsRequestId.current + 1;
            productsRequestId.current = requestId;

            try {

                setLoadingProducts(true);

                const response = await getProducts({
                    page,
                    limit: productsPerPage,
                    search,
                    categoryId
                });

                if (requestId !== productsRequestId.current) {
                    return;
                }

                setProducts(
                    filterAndRankProducts(
                        normalizeProducts(response),
                        search
                    )
                );

                setPagination(
                    response.pagination || {
                        page: 1,
                        total: 0,
                        totalPages: 1
                    }
                );

            } catch (error) {

                if (requestId !== productsRequestId.current) {
                    return;
                }

                console.error(
                    "Error buscando productos:",
                    error
                );

                setProducts([]);

            } finally {

                if (requestId === productsRequestId.current) {
                    setLoadingProducts(false);
                }

            }

        },
        [page, productsPerPage, search, categoryId]
    );


    const loadSalesHistory = async () => {

        try {

            setLoadingHistory(true);

            const response = await getSales({
                page: historyPage,
                limit: 10,
                startDate:
                    appliedStartDate || undefined,

                endDate:
                    appliedEndDate || undefined
            });

            setSalesHistory(
                normalizeSales(response)
            );

            setHistoryPagination(
                response.pagination
            );

        } catch (error) {

            console.error(
                "Error cargando historial:",
                error
            );

            setSalesHistory([]);

        } finally {

            setLoadingHistory(false);

        }

    };

    useEffect(() => {

        const timeout = setTimeout(() => {
            searchProducts();
        }, 0);

        return () => {
            clearTimeout(timeout);
        };

    }, [searchProducts]);

    useEffect(() => {
        const loadCategories = async () => {
            try {
                const response = await getCategories();
                setCategories(Array.isArray(response) ? response : []);
            } catch (error) {
                console.error("Error cargando categorías:", error);
            }
        };

        void loadCategories();
    }, []);

    const handleProductSearch = useCallback((value) => {
        setSearch(normalizeText(value));
        setPage(1);
    }, []);

    const handleCategoryChange = useCallback((value) => {
        setCategoryId(value);
        setPage(1);
    }, []);

    useEffect(() => {

        const handleResize = () => {

            const height = window.innerHeight;

            if (height < 750) {
                setProductsPerPage(3);
            } else if (height < 900) {
                setProductsPerPage(6);
            } else if (height < 1100) {
                setProductsPerPage(8);
            } else {
                setProductsPerPage(9);
            }

        };

        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("resize", handleResize);
        };

    }, []);


    useEffect(() => {

        if (activeTab !== "history") {
            return;
        }

        const fetchHistory = async () => {

            try {

                setLoadingHistory(true);

                const response = await getSales({
                    page: historyPage,
                    limit: 10,
                    startDate:
                        appliedStartDate || undefined,
                    endDate:
                        appliedEndDate || undefined
                });

                setSalesHistory(
                    normalizeSales(response)
                );

                setHistoryPagination(
                    response.pagination
                );

            } catch (error) {

                console.error(
                    "Error cargando historial:",
                    error
                );

                setSalesHistory([]);

            } finally {

                setLoadingHistory(false);

            }

        };

        void fetchHistory();

    }, [
        activeTab,
        appliedStartDate,
        appliedEndDate,
        historyPage
    ]);


    const addToCart = (product) => {

        const stock = Number(
            product.stockCurrent ??
            product.stock ??
            0
        );

        if (stock <= 0) {
            return;
        }


        setCart((currentCart) => {

            const existingProduct =
                currentCart.find(
                    (item) =>
                        item.id === product.id
                );


            if (existingProduct) {

                if (
                    existingProduct.quantity >= stock
                ) {
                    return currentCart;
                }


                return currentCart.map(
                    (item) =>
                        item.id === product.id
                            ? {
                                ...item,
                                quantity:
                                    item.quantity + 1
                            }
                            : item
                );

            }


            return [
                ...currentCart,
                {
                    ...product,
                    quantity: 1
                }
            ];

        });

    };


    const updateCartQuantity = (
        productId,
        quantity
    ) => {

        setCart((currentCart) => {

            return currentCart.map((item) => {

                if (item.id !== productId) {
                    return item;
                }


                const stock = Number(
                    item.stockCurrent ??
                    item.stock ??
                    0
                );


                const newQuantity = Math.min(
                    Math.max(
                        Number(quantity),
                        1
                    ),
                    stock
                );


                return {
                    ...item,
                    quantity: newQuantity
                };

            });

        });

    };


    const removeFromCart = (productId) => {

        setCart((currentCart) =>
            currentCart.filter(
                (item) =>
                    item.id !== productId
            )
        );

    };


    const registerSale = async () => {

        if (
            cart.length === 0 ||
            registeringSale
        ) {
            return;
        }

        try {

            setRegisteringSale(true);

            const items = cart.map(
                (item) => ({
                    productId: item.id,
                    quantity: Number(item.quantity),
                    unitPrice: Number(item.price)
                })
            );

            await createSale({
                items
            });

            setCart([]);

            setSearch("");
            setPage(1);

            await loadSalesHistory();

            window.dispatchEvent(
                new Event("sale-created")
            );

            setSaleDialog({
                open: true,
                type: "success",
                title: "Venta registrada",
                message: "La venta se registró correctamente."
            });

        } catch (error) {

            console.error(
                "Error registrando venta:",
                error
            );

            setSaleDialog({
                open: true,
                type: "error",
                title: "No se pudo registrar la venta",
                message:
                    error.response?.data?.message ||
                    "Ocurrió un error al registrar la venta."
            });

        } finally {

            setRegisteringSale(false);

        }

    };


    const total = cart.reduce(
        (accumulator, item) =>
            accumulator +
            Number(item.price) *
            Number(item.quantity),
        0
    );

    // TEMP_PILOT_DELETE
    const handleRequestDeleteSale = (sale) => {
        setDeleteError("");
        setSaleToDelete(sale);
    };

    const handleCancelDeleteSale = () => {
        if (deletingSale) {
            return;
        }
        setSaleToDelete(null);
        setDeleteError("");
    };

    const handleConfirmDeleteSale = async (password) => {
        if (!saleToDelete || deletingSale) {
            return;
        }

        try {
            setDeletingSale(true);
            setDeleteError("");

            await deleteSale(saleToDelete.id, password);

            setSaleToDelete(null);

            if (salesHistory.length === 1 && historyPage > 1) {
                setHistoryPage((currentPage) => currentPage - 1);
            } else {
                await loadSalesHistory();
            }

            await searchProducts();

            window.dispatchEvent(new Event("sale-created"));

            setSaleDialog({
                open: true,
                type: "success",
                title: "Venta anulada",
                message:
                    "La venta se anuló y las unidades fueron devueltas al inventario."
            });
        } catch (error) {
            setDeleteError(
                error.response?.data?.message ||
                    "No se pudo anular la venta."
            );
        } finally {
            setDeletingSale(false);
        }
    };

    const exportSalesToExcel = () => {

        if (salesHistory.length === 0) {
            return;
        }

        const rows = salesHistory.map((sale) => {

            const items = Array.isArray(sale.items)
                ? sale.items
                : [];

            return {
                Fecha: new Date(
                    sale.createdAt
                ).toLocaleDateString("es-CO"),

                "Número de venta":
                    `V-${String(sale.id).padStart(4, "0")}`,

                "Items vendidos": items.length,

                Total: Number(sale.total ?? 0)
            };

        });

        const worksheet =
            XLSX.utils.json_to_sheet(rows);

        worksheet["!cols"] = [
            { wch: 16 },
            { wch: 24 },
            { wch: 18 },
            { wch: 16 }
        ];

        const workbook =
            XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Ventas"
        );

        const fileName =
            `ventas-${appliedStartDate || "todas"}-${appliedEndDate || "todas"}.xlsx`;

        XLSX.writeFileXLSX(
            workbook,
            fileName
        );
    };


    return (
        <div className="sales-page">


            <SalesTabs
                activeTab={activeTab}
                onChange={setActiveTab}
            />


            {activeTab === "new" && (

                <div className="sales-content">

                    <section className="new-sale-section">

                        <div className="section-heading">

                            <h2 className="page-title">
                                Nueva venta
                            </h2>

                            <p>
                                Agrega productos al carrito
                            </p>

                        </div>


                        <ProductSearch
                            onSearch={handleProductSearch}
                        />

                        <div className="sales-category-filters">
                            <button
                                type="button"
                                className={
                                    categoryId === ""
                                        ? "sales-category-button active"
                                        : "sales-category-button"
                                }
                                onClick={() => handleCategoryChange("")}
                            >
                                {categoryId === "" && "✓ "}
                                Todos
                            </button>

                            {categories.map((category) => (
                                <button
                                    type="button"
                                    key={category.id}
                                    className={
                                        categoryId === category.id
                                            ? "sales-category-button active"
                                            : "sales-category-button"
                                    }
                                    onClick={() =>
                                        handleCategoryChange(category.id)
                                    }
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>


                        <ProductList
                            products={products}
                            loading={loadingProducts}
                            onAdd={addToCart}
                        />

                        <div className="sales-pagination">

                            <button
                                type="button"
                                disabled={page <= 1 || loadingProducts}
                                onClick={() => setPage((currentPage) => currentPage - 1)}
                            >
                                <FiChevronLeft size={16} />
                                Anterior
                            </button>

                            <span>
                                Página {pagination.page || page} de{" "}
                                {pagination.totalPages || 1}
                            </span>

                            <button
                                type="button"
                                disabled={
                                    page >= (pagination.totalPages || 1) ||
                                    loadingProducts
                                }
                                onClick={() => setPage((currentPage) => currentPage + 1)}
                            >
                                Siguiente
                                <FiChevronRight size={16} />
                            </button>

                        </div>

                    </section>


                    <Cart
                        cart={cart}
                        total={total}
                        onUpdateQuantity={
                            updateCartQuantity
                        }
                        onRemove={
                            removeFromCart
                        }
                        onRegister={
                            registerSale
                        }
                        loading={
                            registeringSale
                        }
                    />

                </div>

            )}


            {activeTab === "history" && (

                <section className="history-section">

                    <div className="history-header">

                        <div>

                            <h2 className="page-title">
                                Historial de ventas
                            </h2>

                            <p>
                                {historyPagination.total}{" "}
                                ventas encontradas
                            </p>

                        </div>

                        <button
                            type="button"
                            className="export-button"
                            onClick={exportSalesToExcel}
                            disabled={salesHistory.length === 0}
                        >
                            <FiDownload size={17} />
                            Exportar Excel
                        </button>

                    </div>

                    <div className="sales-history-filters">

                        <div className="sales-date-field">

                            <label htmlFor="start-date">
                                Desde
                            </label>

                            <input
                                id="start-date"
                                type="date"
                                value={startDate}
                                max={endDate || undefined}
                                onChange={(event) =>
                                    setStartDate(event.target.value)
                                }
                            />

                        </div>

                        <div className="sales-date-field">

                            <label htmlFor="end-date">
                                Hasta
                            </label>

                            <input
                                id="end-date"
                                type="date"
                                value={endDate}
                                min={startDate || undefined}
                                onChange={(event) =>
                                    setEndDate(event.target.value)
                                }
                            />

                        </div>

                        <button
                            type="button"
                            className="sales-filter-button"
                            onClick={() => {
                                setHistoryPage(1);
                                setAppliedStartDate(startDate);
                                setAppliedEndDate(endDate);

                            }}
                        >
                            Filtrar
                        </button>

                        <button
                            type="button"
                            className="sales-clear-filter-button"
                            onClick={() => {
                                setHistoryPage(1);
                                setStartDate("");
                                setEndDate("");
                                setAppliedStartDate("");
                                setAppliedEndDate("");

                            }}
                        >
                            Limpiar
                        </button>

                    </div>

                    <SalesHistory

                        sales={salesHistory}
                        loading={loadingHistory}
                        onRequestDelete={handleRequestDeleteSale}
                    />
                    <div className="sales-history-pagination">

                        <button
                            type="button"
                            disabled={
                                historyPage <= 1 ||
                                loadingHistory
                            }
                            onClick={() =>
                                setHistoryPage(
                                    (currentPage) => currentPage - 1
                                )
                            }
                        >
                            <FiChevronLeft size={16} />
                            Anterior
                        </button>

                        <span>
                            Página{" "}
                            {historyPagination.page || historyPage}
                            {" "}de{" "}
                            {historyPagination.totalPages || 1}
                        </span>

                        <button
                            type="button"
                            disabled={
                                historyPage >=
                                (historyPagination.totalPages || 1) ||
                                loadingHistory
                            }
                            onClick={() =>
                                setHistoryPage(
                                    (currentPage) => currentPage + 1
                                )
                            }
                        >
                            Siguiente
                            <FiChevronRight size={16} />
                        </button>

                    </div>

                </section>

            )}

            <ConfirmDialog
                open={saleDialog.open}
                type={saleDialog.type}
                title={saleDialog.title}
                message={saleDialog.message}
                confirmText="Aceptar"
                cancelText=""
                loadingText="Registrando..."
                onConfirm={() =>
                    setSaleDialog((current) => ({
                        ...current,
                        open: false
                    }))
                }
                onCancel={() =>
                    setSaleDialog((current) => ({
                        ...current,
                        open: false
                    }))
                }
            />

            {/* TEMP_PILOT_DELETE */}
            <TempDeleteSaleModal
                open={Boolean(saleToDelete)}
                sale={saleToDelete}
                loading={deletingSale}
                error={deleteError}
                onConfirm={handleConfirmDeleteSale}
                onCancel={handleCancelDeleteSale}
            />

        </div>
    );

}


export default Sales;