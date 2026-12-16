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
    const axisMax = maxValue > 0 ? Math.ceil(maxValue * 1.22) : 20;

    // 左柱标注占比 = 右柱 / 左柱；右柱标注差值 = 左柱 − 右柱
    const ratioText = (index) => {
        const costValue = cost[index] || 0;
        const customerValue = customer[index] || 0;
        if (!customerValue && !costValue) return "";
        if (!customerValue) return "--";
        return `${((costValue / customerValue) * 100).toFixed(1)}%`;
    };

    const diffText = (index) => {
        const costValue = cost[index] || 0;
        const customerValue = customer[index] || 0;
        if (!customerValue && !costValue) return "";
        return `${(customerValue - costValue).toFixed(0)}`;
    };

    // 差值正数（缺口）玫红、负数（富余）翠绿
    const costSeriesData = cost.map((value, index) => ({
        value,
        label: {
            color: customer[index] - value >= 0 ? "#f43f5e" : "#10b981",
        },
    }));

    // 柱体渐变：顶部浅、底部深
    const barGradient = (from, to) =>
        new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: from },
            { offset: 1, color: to },
        ]);

    return {
        grid: { left: 20, right: 28, top: 72, bottom: 16, containLabel: true },
        legend: {
            top: 6,
            left: "center",
            itemGap: 26,
            icon: "roundRect",
            itemWidth: 11,
            itemHeight: 11,
            data: ["客户用电量", "成本侧电量"],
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
                return [
                    `<div style="font-weight:700;font-size:13.5px;margin-bottom:6px;color:#0f172a">${props.labels[index] || ""}</div>`,
                    `客户用电量：<b>${customerValue.toFixed(2)}</b> MWh`,
                    `成本侧电量：<b>${total.toFixed(2)}</b> MWh`,
                    `本月已购：<b>${purchasedValue.toFixed(2)}</b> MWh`,
                    `差值：<b style="color:${diff >= 0 ? "#f43f5e" : "#10b981"}">${diff.toFixed(2)}</b> MWh`,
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
                data: customer,
                label: {
                    show: true,
                    position: "top",
                    fontSize: 17,
                    fontWeight: 700,
                    color: "#334155",
                    textBorderColor: "#ffffff",
                    textBorderWidth: 3,
                    distance: 10,
                    formatter: (params) => ratioText(params.dataIndex),
                },
            },
            {
                name: "成本侧电量",
                type: "bar",
                barMaxWidth: 58,
                itemStyle: {
                    color: barGradient("#5ce1c8", "#0eb3a0"),
                    borderRadius: [7, 7, 0, 0],
                    shadowBlur: 8,
                    shadowColor: "rgba(14,179,160,0.18)",
                    shadowOffsetY: 3,
                },
                emphasis: {
                    itemStyle: { shadowBlur: 16, shadowColor: "rgba(14,179,160,0.35)" },
                },
                data: costSeriesData,
                label: {
                    show: true,
                    position: "top",
                    fontSize: 17,
                    fontWeight: 700,
                    textBorderColor: "#ffffff",
                    textBorderWidth: 3,
                    distance: 10,
                    formatter: (params) => diffText(params.dataIndex),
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
