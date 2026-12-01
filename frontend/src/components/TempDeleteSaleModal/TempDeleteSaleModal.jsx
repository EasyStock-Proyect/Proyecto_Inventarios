import { useState } from "react";
import { AlertTriangle, X } from "lucide-react";

import "./TempDeleteSaleModal.css";

/**
 * TEMP_PILOT_DELETE - Modal temporal exclusivo para la fase piloto con usuarios.
 *
 * Solicita confirmación explícita y contraseña antes de anular una venta
 * y devolver las unidades vendidas al stock disponible.
 *
 * Para remover al finalizar el piloto:
 *  1. Eliminar esta carpeta `TempDeleteSaleModal/`.
 *  2. Quitar `onRequestDelete` de `SalesHistory.jsx` y el estado/handler en `Sales.jsx`.
 *  3. Quitar `deleteSale` de `services/sale.service.js`.
 */
function TempDeleteSaleModalContent({
    sale,
    loading = false,
    error = "",
    onConfirm,
    onCancel
}) {
    const [password, setPassword] = useState("");

    const total = Number(sale?.total ?? 0).toLocaleString("es-CO");
    const saleCode = `V-${String(sale?.id ?? "").padStart(4, "0")}`;

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!password || loading) {
            return;
        }
        onConfirm(password);
    };

    return (
        <div
            className="temp-delete-modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) {
                    onCancel?.();
                }
            }}
        >
            <div
                className="temp-delete-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="temp-delete-modal-title"
            >
                <button
                    type="button"
                    className="temp-delete-modal-close"
                    onClick={onCancel}
                    disabled={loading}
                    title="Cerrar"
                >
                    <X size={19} />
                </button>

                <div className="temp-delete-modal-icon">
                    <AlertTriangle size={22} />
                </div>

                <h2 id="temp-delete-modal-title">
                    Anular venta
                </h2>

                <p className="temp-delete-modal-description">
                    ¿Deseas anular la venta <strong>{saleCode}</strong> por{" "}
                    <strong>$ {total}</strong>? Esta acción excluirá la venta
                    del historial y de los reportes, y{" "}
                    <strong>
                        devolverá automáticamente las unidades vendidas al
                        inventario disponible
                    </strong>
                    .
                </p>

                <form
                    className="temp-delete-modal-form"
                    onSubmit={handleSubmit}
                >
                    <label htmlFor="temp-delete-sale-password">
                        Contraseña de confirmación
                    </label>

                    <input
                        id="temp-delete-sale-password"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Ingresa la contraseña de autorización"
                        autoFocus
                        disabled={loading}
                        required
                    />

                    {error && (
                        <div
                            className="temp-delete-modal-error"
                            role="alert"
                        >
                            {error}
                        </div>
                    )}

                    <div className="temp-delete-modal-actions">
                        <button
                            type="button"
                            className="temp-delete-modal-cancel"
                            onClick={onCancel}
                            disabled={loading}
                        >
                            Cancelar
                        </button>

                        <button
                            type="submit"
                            className="temp-delete-modal-confirm"
                            disabled={loading || !password}
                        >
                            {loading ? "Anulando..." : "Anular venta"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function TempDeleteSaleModal({
    open,
    sale,
    loading = false,
    error = "",
    onConfirm,
    onCancel
}) {
    if (!open || !sale) {
        return null;
    }

    return (
        <TempDeleteSaleModalContent
            key={sale.id}
            sale={sale}
            loading={loading}
            error={error}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    );
}

export default TempDeleteSaleModal;
