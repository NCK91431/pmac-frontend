import request from "@/utils/request";

export const getDailyStatus = (year) =>
    request.get("/api/market-data/daily/status", { params: { year } });

export const getDailyCoverage = (year) =>
    request.get("/api/market-data/daily/coverage", { params: { year } });

export const getDailyDates = (year) =>
    request.get("/api/market-data/daily/dates", { params: { year } });

export const getDailyList = (year, page = 1, page_size = 20, month = null) =>
    request.get("/api/market-data/daily/list", {
        params: { year, page, page_size, ...(month ? { month } : {}) },
    });

export const pullDaily = (start_date, end_date) =>
    request.post("/api/market-data/daily/pull", { start_date, end_date });

export const getTimeSegment = () => request.get("/api/signing-guidance/config/time-segment");

export const saveTimeSegment = (value) =>
    request.put("/api/signing-guidance/config/time-segment", value);

export const getBondConfig = () => request.get("/api/signing-guidance/config/bond");

export const saveBondConfig = (value) => request.put("/api/signing-guidance/config/bond", value);

// 售电成本侧月度分摊及返还电价：12 个月，单位元/MWh，默认 0
export const getCostMonthlyAdjust = () =>
    request.get("/api/signing-guidance/config/cost-monthly-adjust");

export const saveCostMonthlyAdjust = (value) =>
    request.put("/api/signing-guidance/config/cost-monthly-adjust", value);

// 市场用户自定义贴近曲线：被取用的年份用于年度双边逐日分解
export const getCustomBilateralCurve = () =>
    request.get("/api/signing-guidance/config/custom-bilateral-curve");

export const saveCustomBilateralCurve = (value) =>
    request.put("/api/signing-guidance/config/custom-bilateral-curve", value);

export const getSigningParams = () =>
    request.get("/api/signing-guidance/config/signing-params");

export const saveSigningParams = (value) =>
    request.put("/api/signing-guidance/config/signing-params", value);

// 年分月权重及月度典型曲线来源：由市场比例曲线导入时一并取用落库
export const getAnnualMonthWeight = () =>
    request.get("/api/signing-guidance/config/annual-month-weight");

export const saveAnnualMonthWeight = (value) =>
    request.put("/api/signing-guidance/config/annual-month-weight", value);

// 年度基准分时比例曲线：24 点标幺，合计 24
export const getBaseCurve = (year) =>
    request.get("/api/signing-guidance/config/base-curve", { params: { year } });

export const getBaseCurveYears = () =>
    request.get("/api/signing-guidance/config/base-curve/years");

export const saveBaseCurve = (value) =>
    request.put("/api/signing-guidance/config/base-curve", value);

// 成本侧电量明细：导入状态 / 按月覆盖 / 按月明细 / 整年导入 / 删除整年
export const getCostEnergyStatus = (year) =>
    request.get("/api/market-data/cost-energy/status", { params: { year } });

export const getCostEnergyCoverage = (year) =>
    request.get("/api/market-data/cost-energy/coverage", { params: { year } });

export const getCostEnergyList = (year, month) =>
    request.get("/api/market-data/cost-energy/list", { params: { year, month } });

export const importCostEnergyFile = (year, file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("year", String(year));
    return request.post("/api/market-data/cost-energy/import", formData);
};

export const deleteCostEnergyYear = (year) =>
    request.delete("/api/market-data/cost-energy/year", { params: { year } });
