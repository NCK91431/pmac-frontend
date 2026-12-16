import request from "@/utils/request";

// 多客户月度用电合计
export const getCustomerMonthlySummary = (year, customerIds) =>
    request.get("/api/retail-customers/usage/monthly-summary", {
        params: { year, customer_ids: customerIds.join(",") },
    });

// 成本侧逐月合约电量合计
export const getCostEnergyMonthly = (year) =>
    request.get("/api/market-data/cost-energy/monthly", { params: { year } });

// 客户列表（按签约状态过滤，最多 100 个）
export const listCustomers = (signedStatus) =>
    request.get("/api/retail-customers", {
        params: {
            page: 1,
            page_size: 100,
            ...(signedStatus ? { signed_status: signedStatus } : {}),
        },
    });

// 有用电数据的年份
export const getCustomerUsageYears = () => request.get("/api/retail-customers/usage/years");

// 成本侧已导入数据的年份
export const getCostEnergyYears = () => request.get("/api/market-data/cost-energy/years");
