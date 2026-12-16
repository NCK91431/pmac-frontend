import request from "@/utils/request";

export const getMonthlyPriceRange = (startMonth = "2025-12", endMonth = "2026-12") =>
    request.get("/api/signing-guidance/monthly/range", {
        params: { start_month: startMonth, end_month: endMonth },
    });

export const importMonthlyPriceFile = (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request.post("/api/market-data/monthly-price/import", formData);
};

export const updateMonthlyPrice = (year, month, payload) =>
    request.put(`/api/market-data/monthly-price/${year}/${month}`, payload);

export const createMonthlyPrice = (payload) =>
    request.post("/api/market-data/monthly-price", payload);
