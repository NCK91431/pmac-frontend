import request from "@/utils/request";

export const getUsageAnalysis = (id, month) =>
    request.get(`/api/retail-customers/${id}/usage/analysis`, {
        params: { month },
    });

export const getMonthlyCompare = (id) =>
    request.get(`/api/retail-customers/${id}/usage/monthly-compare`);
