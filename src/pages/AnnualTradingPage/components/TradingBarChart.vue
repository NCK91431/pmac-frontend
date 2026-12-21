<template>
    <div ref="chartRef" class="trading-chart" />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps({
    labels: { type: Array, default: () => [] },
    customerData: { type: Array, default: () => [] },
    costData: { type: Array, default: () => [] },
    purchasedData: { type: Array, default: () => [] },
    // 目标仓位百分比
    positionRatio: { type: Number, default: 60 },
});

const chartRef = ref(null);
let chart = null;
let observer = null;

const toNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
};

function buildOption() {
    const customer = props.customerData.map(toNumber);
    const costBase = props.costData.map(toNumber);
    const purchased = props.purchasedData.map(toNumber);
    const cost = costBase.map((value, index) => value + purchased[index]);

    const maxValue = Math.max(...customer, ...cost, 0);
    // 预留双行标注的空间
    const axisMax = maxValue > 0 ? Math.ceil(maxValue * 1.38) : 20;

    // 目标仓位比例（0~1）
    const ratio = toNumber(props.positionRatio) / 100;

    // 柱子上方第二行：蓝柱占比、绿柱距目标仓位电量（只显示数值）
    const ratioText = (index) => {
        const customerValue = customer[index] || 0;
        const costValue = cost[index] || 0;
        if (!customerValue) return "";
        return `${((costValue / customerValue) * 100).toFixed(1)}%`;
    };

    const gapValue = (index) =>
        (customer[index] || 0) * ratio - (cost[index] || 0);

    const gapText = (index) => {
        if (!customer[index] && !cost[index]) return "";
        const gap = gapValue(index);
        const abs = Math.abs(gap).toFixed(0);
        return gap >= 0 ? `{sr|${abs}}` : `{sg|-${abs}}`;
    };

    // 柱子上方第二行标注样式（百分比 / 距目标仓位电量）
    const labelRich = {
        sub: {
            fontSize: 15,
            fontWeight: 700,
            color: "#64748b",
            lineHeight: 19,
            textBorderColor: "#ffffff",
            textBorderWidth: 2,
        },
        sr: {
            fontSize: 15,
            fontWeight: 700,
            color: "#f43f5e",
            lineHeight: 19,
            textBorderColor: "#ffffff",
            textBorderWidth: 2,
        },
        sg: {
            fontSize: 15,
            fontWeight: 700,
            color: "#10b981",
            lineHeight: 19,
            textBorderColor: "#ffffff",
            textBorderWidth: 2,
        },
    };

    // 柱体高度足够时把电量数字放进柱内（白色），太矮则仍显示在柱顶
    const insideLine = axisMax * 0.12;

    const valueMarkPoint = (values, outsideColor) => ({
        symbol: "circle",
        symbolSize: 0,
        silent: true,
        data: values.map((value, index) => {
            const inside = value >= insideLine;
            const text = value ? `${Math.round(value)}` : "";
            return {
                coord: inside ? [index, value / 2] : [index, value],
                label: {
                    show: !!value,
                    position: inside ? "inside" : "top",
                    distance: inside ? 0 : 6,
                    formatter: () => text,
                    fontSize: 17,
                    fontWeight: 700,
                    color: inside ? "#ffffff" : outsideColor,
                    textBorderColor: inside ? "rgba(255,255,255,0)" : "#ffffff",
                    textBorderWidth: inside ? 0 : 3,
                },
            };
        }),
    });

    // 柱体渐变：顶部浅、底部深
    const barGradient = (from, to) =>
        new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: from },
            { offset: 1, color: to },
        ]);

    // 12 根柱子的累计值（成本侧含当月已购量）
    const totalCustomer = customer.reduce((sum, value) => sum + value, 0);
    const totalCost = cost.reduce((sum, value) => sum + value, 0);
    const totalText = (value) =>
        value.toLocaleString("zh-CN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    return {
        graphic: [
            {
                type: "text",
                right: 8,
                top: 2,
                silent: true,
                style: {
                    textAlign: "right",
                    rich: {
                        label: { fontSize: 12.5, color: "#64748b" },
                        blue: { fontSize: 15, fontWeight: 700, color: "#3d5afe" },
                        green: { fontSize: 15, fontWeight: 700, color: "#0eb3a0" },
                        unit: { fontSize: 11.5, color: "#94a3b8", padding: [0, 16, 0, 2] },
                    },
                    text:
                        `{label|客户累计 }{blue|${totalText(totalCustomer)}}{unit|MWh}` +
                        `{label|成本侧累计 }{green|${totalText(totalCost)}}{unit|MWh}`,
                },
            },
        ],
        grid: { left: 20, right: 28, top: 72, bottom: 16, containLabel: true },
        legend: {
            top: 6,
            left: "center",
            itemGap: 26,
            icon: "roundRect",
            itemWidth: 11,
            itemHeight: 11,
            data: ["客户用电量", "成本侧电量", "买量模拟"],
            textStyle: { color: "#475569", fontSize: 14.5, fontWeight: 500 },
        },
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(148,163,184,0.10)" } },
            backgroundColor: "#ffffff",
            borderColor: "#e6ecf5",
            borderWidth: 1,
            padding: [10, 14],
            textStyle: { color: "#334155", fontSize: 13 },
            extraCssText: "border-radius:10px;box-shadow:0 10px 28px rgba(15,23,42,0.12);",
            formatter: (params) => {
                const index = params[0]?.dataIndex ?? 0;
                const customerValue = customer[index] || 0;
                const costValue = costBase[index] || 0;
                const purchasedValue = purchased[index] || 0;
                const total = costValue + purchasedValue;
                const diff = customerValue - total;
                const gap = customerValue * ratio - total;
                return [
                    `<div style="font-weight:700;font-size:13.5px;margin-bottom:6px;color:#0f172a">${props.labels[index] || ""}</div>`,
                    `客户用电量：<b>${customerValue.toFixed(2)}</b> MWh`,
                    `成本侧电量：<b>${total.toFixed(2)}</b> MWh`,
                    `本月已购：<b>${purchasedValue.toFixed(2)}</b> MWh`,
                    `差值：<b style="color:${diff >= 0 ? "#f43f5e" : "#10b981"}">${diff.toFixed(2)}</b> MWh`,
                    `目标仓位：<b>${(ratio * 100).toFixed(0)}%</b>（目标 ${(customerValue * ratio).toFixed(2)} MWh）`,
                    `距目标仓位电量：<b style="color:${gap >= 0 ? "#f43f5e" : "#10b981"}">${gap.toFixed(2)}</b> MWh`,
                ].join("<br/>");
            },
        },
        xAxis: {
            type: "category",
            data: props.labels,
            axisTick: { show: false },
            axisLine: { lineStyle: { color: "#e8eef6" } },
            axisLabel: { color: "#64748b", fontSize: 15, fontWeight: 500, margin: 14 },
        },
        yAxis: {
            type: "value",
            min: 0,
            max: axisMax,
            name: "MWh",
            nameTextStyle: { color: "#94a3b8", fontSize: 13 },
            axisLabel: { color: "#94a3b8", fontSize: 13 },
            splitLine: { lineStyle: { color: "#eef2f7", type: "dashed" } },
        },
        series: [
            {
                name: "客户用电量",
                type: "bar",
                barGap: "18%",
                barCategoryGap: "38%",
                barMaxWidth: 58,
                itemStyle: {
                    color: barGradient("#7ea2ff", "#3d5afe"),
                    borderRadius: [7, 7, 0, 0],
                    shadowBlur: 8,
                    shadowColor: "rgba(61,90,254,0.18)",
                    shadowOffsetY: 3,
                },
                emphasis: {
                    itemStyle: { shadowBlur: 16, shadowColor: "rgba(61,90,254,0.35)" },
                },
                data: customer.map((value) => ({
                    value,
                    label: { distance: value >= insideLine ? 6 : 26 },
                })),
                label: {
                    show: true,
                    position: "top",
                    distance: 6,
                    formatter: (params) => {
                        const sub = ratioText(params.dataIndex);
                        return sub ? `{sub|${sub}}` : "";
                    },
                    rich: labelRich,
                },
                markPoint: valueMarkPoint(customer, "#3d5afe"),
            },
            {
                name: "成本侧电量",
                type: "bar",
                stack: "cost",
                barMaxWidth: 58,
                itemStyle: {
                    color: barGradient("#5ce1c8", "#0eb3a0"),
                    borderRadius: [7, 7, 0, 0],
                    borderWidth: 0,
                },
                emphasis: {
                    itemStyle: { shadowBlur: 16, shadowColor: "rgba(14,179,160,0.35)" },
                },
                data: costBase.map((value, index) => ({
                    value,
                    itemStyle: {
                        borderRadius: purchased[index] > 0 ? [0, 0, 0, 0] : [7, 7, 0, 0],
                    },
                })),
                label: { show: false },
                markPoint: valueMarkPoint(cost, "#0b9c8c"),
            },
            {
                name: "买量模拟",
                type: "bar",
                stack: "cost",
                barMaxWidth: 58,
                itemStyle: {
                    color: barGradient("#86efac", "#22c55e"),
                    borderRadius: [7, 7, 0, 0],
                    borderWidth: 0,
                },
                emphasis: {
                    itemStyle: { shadowBlur: 16, shadowColor: "rgba(245,158,11,0.35)" },
                },
                data: purchased.map((value, index) => ({
                    value,
                    label: { distance: cost[index] >= insideLine ? 6 : 26 },
                })),
                label: {
                    show: true,
                    position: "top",
                    distance: 6,
                    formatter: (params) => gapText(params.dataIndex),
                    rich: labelRich,
                },
                // 买量段内部显示本次买量数值
                markPoint: {
                    symbol: "circle",
                    symbolSize: 0,
                    silent: true,
                    data: purchased.map((value, index) => ({
                        coord: [index, (costBase[index] || 0) + value / 2],
                        label: {
                            show: value > 0 && value >= axisMax * 0.05,
                            position: "inside",
                            formatter: () => `${Math.round(value)}`,
                            fontSize: 15,
                            fontWeight: 700,
                            color: "#ffffff",
                        },
                    })),
                },
            },
        ],
    };
}

function render() {
    if (!chart) return;
    chart.setOption(buildOption(), true);
}

onMounted(() => {
    chart = echarts.init(chartRef.value);
    render();
    observer = new ResizeObserver(() => chart && chart.resize());
    observer.observe(chartRef.value);
});

watch(
    () => [props.labels, props.customerData, props.costData, props.purchasedData],
    render,
    { deep: true }
);

watch(() => props.positionRatio, render);

onBeforeUnmount(() => {
    observer?.disconnect();
    chart?.dispose();
    chart = null;
});
</script>

<style scoped>
.trading-chart {
    width: 100%;
    height: 490px;
}
</style>
