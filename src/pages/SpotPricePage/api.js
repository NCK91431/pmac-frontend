import request from "@/utils/request";

export const getSpotRange = (startDate, endDate) =>
    request.get("/api/signing-guidance/spot/range", {
        params: { start_date: startDate, end_date: endDate },
    });

export const getDailyList = (year, page = 1, page_size = 100, month = null) =>
    request.get("/api/market-data/daily/list", {
        params: { year, page, page_size, ...(month ? { month } : {}) },
    });

// 已同步过日前电价的年份
export const getDailyYears = () =>
    request.get("/api/market-data/daily/years");
