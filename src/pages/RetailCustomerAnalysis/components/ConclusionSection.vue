<template>
  <div class="conclusion-grid">
    <div class="score-panel">
      <div class="score-head">
        <span class="score-num">{{ summary?.score ?? "—" }}</span>
        <span class="score-label">曲线价值，{{ conclusion?.grade || "数据不足" }}</span>
      </div>
      <EChart :option="radarOption" height="300px" />
    </div>

    <div class="conclusion-body">
      <div class="body-title">测算结论</div>
      <div class="bullet-list">
        <div v-for="(item, index) in bullets" :key="item.key" class="bullet-item">
          <span class="bullet-index">{{ index + 1 }}</span>
          <span class="bullet-text">
            <b>{{ item.label }}：</b>{{ item.text }}
          </span>
        </div>
      </div>
      <div class="summary-box">
        <span class="summary-icon">i</span>
        <span>{{ summaryText }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import EChart from "./EChart.vue";
import { fmt, isNum, pct } from "../utils";

const props = defineProps({
    data: { type: Object, default: null },
});

const conclusion = computed(() => props.data || null);
const summary = computed(() => props.data?.summary || null);
const bullets = computed(() => props.data?.bullets || []);
const radarItems = computed(() => props.data?.radar || []);

const radarOption = computed(() => ({
    radar: {
        center: ["50%", "52%"],
        radius: "68%",
        indicator: radarItems.value.map((item) => ({
            name: item.label,
            max: 100,
        })),
        axisName: { color: "#e7f5ec", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.22)" } },
        splitArea: {
            areaStyle: { color: ["rgba(255,255,255,0.04)", "rgba(255,255,255,0.08)"] },
        },
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.22)" } },
    },
    series: [
        {
            type: "radar",
            symbol: "circle",
            symbolSize: 4,
            lineStyle: { color: "#f2c14e", width: 2 },
            itemStyle: { color: "#f2c14e" },
            areaStyle: { color: "rgba(242,193,78,0.28)" },
            data: [
                {
                    value: radarItems.value.map((item) =>
                        isNum(item.score) ? Number(item.score) : 0
                    ),
                },
            ],
        },
    ],
}));

const summaryText = computed(() => {
    const item = summary.value;
    if (!item) return "暂无可用于测算的数据。";
    const scoreText = isNum(item.score) ? `${item.score} 分` : "—";
    const parts = [`综合得分 ${scoreText}（满分 100）`];
    if (isNum(item.cost_delta) && isNum(item.market_price)) {
        const delta = Number(item.cost_delta);
        const direction = delta >= 0 ? "增加" : "减少";
        const wan = (Math.abs(delta) / 10000).toFixed(2);
        parts.push(
            `按统计期电量测算，相对市场用户负荷曲线现货购电成本${direction}约 ${wan} 万元，价值率 ${pct(
                item.value_rate
            )}`
        );
    } else {
        parts.push("市场用户负荷曲线或电价数据不足，暂无法给出成本结论");
    }
    return `${parts.join("：")}。测算结果基于历史数据静态计算，仅供参考，交易风险请自行承担。`;
});
</script>

<style scoped>
.conclusion-grid {
    display: grid;
    grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.45fr);
    gap: 16px;
}
.score-panel {
    background: linear-gradient(160deg, #2f7d4f 0%, #246140 100%);
    border-radius: 10px;
    padding: 18px 16px 8px;
    color: #fff;
}
.score-head {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
}
.score-num {
    font-size: 40px;
    font-weight: 800;
    line-height: 1;
    color: #ffd166;
}
.score-label {
    font-size: 13px;
    color: #e7f5ec;
}
.conclusion-body {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 10px;
    padding: 18px 20px;
}
.body-title {
    font-size: 14px;
    font-weight: 700;
    color: #1f2937;
    margin-bottom: 12px;
}
.bullet-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.bullet-item {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    background: #f8fafc;
    border: 1px solid #eef2f7;
    border-radius: 6px;
    padding: 9px 12px;
}
.bullet-index {
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid #9ecfae;
    color: #2f8f57;
    font-size: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 1px;
}
.bullet-text {
    font-size: 12px;
    line-height: 1.7;
    color: #475569;
}
.bullet-text b {
    color: #334155;
}
.summary-box {
    margin-top: 12px;
    display: flex;
    gap: 9px;
    align-items: flex-start;
    background: #eef7f1;
    border: 1px solid #d6ecdd;
    border-radius: 6px;
    padding: 10px 12px;
    font-size: 12px;
    line-height: 1.7;
    color: #3f6b51;
}
.summary-icon {
    flex: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #2f8f57;
    color: #fff;
    font-size: 11px;
    font-style: italic;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 1px;
}
@media (max-width: 1100px) {
    .conclusion-grid {
        grid-template-columns: 1fr;
    }
}
</style>
