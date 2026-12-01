/**
 * TEMP_PILOT_DELETE - Middleware temporal exclusivo para la fase piloto con usuarios.
 *
 * Valida la contraseña de confirmación en el header `x-delete-password`.
 * Responde con 403 Forbidden (y NO 401) para evitar que el interceptor HTTP
 * del frontend interprete el rechazo como sesión expirada e intente refrescar/cerrar sesión.
 *
 * Para remover al finalizar el piloto:
 *  1. Eliminar este archivo.
 *  2. Quitar la ruta `DELETE /:id` en `src/routes/sale.routes.js`.
 */
function tempPilotDeleteMiddleware(req, res, next) {
    const providedPassword = req.headers["x-delete-password"];
    const expectedPassword =
        process.env.TEMP_PILOT_DELETE_PASSWORD || "admin";

    if (
        typeof providedPassword !== "string" ||
        providedPassword !== expectedPassword
    ) {
        return res.status(403).json({
            message: "Contraseña de confirmación incorrecta o faltante."
        });
    }

    return next();
}

module.exports = tempPilotDeleteMiddleware;
