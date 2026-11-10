import test from "node:test";
import assert from "node:assert/strict";
import {
    resolveSizingMetrics,
    getPeakDemandText,
    formatCurrency,
    formatNumber,
} from "./lightResult.js";

test("V2 结果优先使用新增容量与新口径收益", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: true,
        new_pv_capacity_kw: 920,
        new_storage_capacity_kwh: 0,
        new_storage_power_kw: 0,
        existing_storage_capacity_kwh: 3300,
        total_storage_capacity_kwh: 3300,
        annual_net_cashflow: 336812.45,
        new_project_investment: 3044000,
        demand_change_percent: -17.7692,
        ROI: 0.0865,
        simple_payback_years: 8.7421,
    });
    assert.equal(metrics.isRecommended, true);
    assert.equal(metrics.newPv, 920);
    assert.equal(metrics.existingEss, 3300);
    assert.equal(metrics.totalEss, 3300);
    assert.equal(metrics.annualNetCashflow, 336812.45);
    assert.equal(metrics.newInvestment, 3044000);
    assert.equal(metrics.demandChangePercent, -17.7692);
    assert.equal(metrics.roiPercent.toFixed(2), "8.65");
    assert.equal(metrics.paybackYears, 8.7421);
});

test("V1 结果回退到兼容字段", () => {
    const metrics = resolveSizingMetrics({
        PV_cap_kw: 100,
        ESS_cap_kwh: 200,
        P_max_charge_kw: 50,
        annual_savings: 10000,
        investment_cost: 100000,
        daily_peak: -10,
    });
    assert.equal(metrics.newPv, 100);
    assert.equal(metrics.newEss, 200);
    assert.equal(metrics.newPower, 50);
    assert.equal(metrics.totalPv, 100);
    assert.equal(metrics.annualNetCashflow, 10000);
    assert.equal(metrics.paybackYears, 10);
    assert.equal(metrics.roiPercent, 10);
});

test("不建议投资时 ROI 为 null 且展示候选方案", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: false,
        ROI: null,
        candidate_project: {
            new_pv_capacity_kw: 240,
            annual_net_cashflow: -18320,
        },
    });
    assert.equal(metrics.isRecommended, false);
    assert.equal(metrics.roiPercent, null);
    assert.equal(metrics.paybackYears, null);
    assert.equal(metrics.candidate.newPv, 240);
    assert.equal(metrics.candidate.annualNetCashflow, -18320);
});

test("需量与金额格式化", () => {
    assert.equal(getPeakDemandText(-17.7692), "降低 17.77%");
    assert.equal(getPeakDemandText(1.2), "维持原有水平");
    assert.equal(getPeakDemandText(5), "增加 5.00%");
    assert.equal(formatCurrency(336812.45), "33.68 万");
    assert.equal(formatCurrency(9999), "9999.00");
});

test("mysql2 DECIMAL 字符串输入按数值解析", () => {
    const metrics = resolveSizingMetrics({
        new_pv_capacity_kw: "920.0000",
        annual_net_cashflow: "336812.45",
        new_project_investment: "3044000.00",
        ROI: "0.0865",
        simple_payback_years: "8.7421",
        investment_recommended: 1,
    });
    assert.equal(metrics.newPv, 920);
    assert.equal(metrics.annualNetCashflow, 336812.45);
    assert.equal(metrics.roiPercent.toFixed(2), "8.65");
    assert.equal(metrics.paybackYears, 8.7421);
});

test("不建议投资且有投资额时不对负现金流推导 ROI 与回收期", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: false,
        roi_percent: null,
        ROI: null,
        new_project_investment: 3044000,
        annual_net_cashflow: -18320,
    });
    assert.equal(metrics.roiPercent, null);
    assert.equal(metrics.paybackYears, null);
});

test("格式化边界处理空值、负数与非有限数值", () => {
    assert.equal(formatNumber(null), "--");
    assert.equal(formatCurrency(null), "--");
    assert.equal(formatCurrency(-336812.45), "-33.68 万");
    assert.equal(getPeakDemandText(null), "--");
});

test("候选方案为 JSON 字符串时正常解析", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: false,
        candidate_project:
            '{"new_pv_capacity_kw": 240, "annual_net_cashflow": -18320}',
    });
    assert.equal(metrics.candidate.newPv, 240);
    assert.equal(metrics.candidate.annualNetCashflow, -18320);
});
