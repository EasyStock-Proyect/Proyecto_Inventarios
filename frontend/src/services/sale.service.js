import api from "../api/api";


export const createSale = async (data) => {

    const response = await api.post(
        "/sales",
        data
    );

    return response.data;
};


export const getSales = async (params = {}) => {

    const response = await api.get(
        "/sales", {
            params
        }
    );

    return response.data;
};


// TEMP_PILOT_DELETE
export const deleteSale = async (saleId, password) => {

    const response = await api.delete(
        `/sales/${saleId}`,
        {
            headers: {
                "x-delete-password": password
            }
        }
    );

    return response.data;
};