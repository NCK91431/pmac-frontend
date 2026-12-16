import request from "@/utils/request";

export const getOverview = (year) =>
    request.get("/api/market-data/signing-guidance/overview", { params: { year } });

export const getSpotRange = (startDate, endDate) =>
    request.get("/api/signing-guidance/spot/range", {
        params: { start_date: startDate, end_date: endDate },
    });

// targetYear 用于指定需要外推/取数的目标年份（年度结算均价取数年份）
export const getMonthlyPriceRange = (startMonth, endMonth, targetYear) =>
    request.get("/api/signing-guidance/monthly/range", {
        params: { start_month: startMonth, end_month: endMonth, target_year: targetYear },
    });

export const getTimeSegment = () =>
    request.get("/api/signing-guidance/config/time-segment");

export const getSigningParams = () =>
    request.get("/api/signing-guidance/config/signing-params");

// 售电成本侧月度分摊及返还电价（12 个月，元/MWh）
export const getCostMonthlyAdjust = () =>
    request.get("/api/signing-guidance/config/cost-monthly-adjust");

// 峰谷调节逐日月度汇总（由后端按客户/月计算，区域目标按客户档案的地区/计量点套用）
export const getPeakValleyMonthly = (year) =>
    request.get("/api/signing-guidance/peak-valley/monthly", { params: { year } });

// 成本曲线：逐日 24 点用电 / 日前价 / BIL/CENT 比例（曲线对比图）
export const getCostCurveDaily = (year, month) =>
    request.get("/api/signing-guidance/cost-curve/daily", { params: { year, month } });
