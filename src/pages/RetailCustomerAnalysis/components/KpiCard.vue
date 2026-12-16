<template>
  <div class="kpi-card">
    <div class="kpi-label">
      {{ label }}
      <span v-if="hint" class="kpi-hint" :title="hint">?</span>
    </div>
    <div class="kpi-value" :class="valueClass">
      {{ value }}<span v-if="unit" class="kpi-unit">{{ unit }}</span>
    </div>
    <div v-if="sub" class="kpi-sub">{{ sub }}</div>
  </div>
</template>

<script setup>
defineProps({
    label: { type: String, default: "" },
    value: { type: [String, Number], default: "—" },
    unit: { type: String, default: "" },
    sub: { type: String, default: "" },
    hint: { type: String, default: "" },
    valueClass: { type: String, default: "" },
});
</script>

<style scoped>
.kpi-card {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 8px;
    padding: 12px 14px;
    min-width: 0;
}
.kpi-label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: #64748b;
}
.kpi-hint {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 13px;
    height: 13px;
    border-radius: 50%;
    border: 1px solid #cbd5e1;
    color: #94a3b8;
    font-size: 9px;
    cursor: help;
}
.kpi-value {
    margin-top: 6px;
    font-size: 22px;
    line-height: 1.15;
    font-weight: 700;
    color: #1f2937;
    font-variant-numeric: tabular-nums;
}
.kpi-unit {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: #94a3b8;
}
.kpi-value.is-red {
    color: #b91c1c;
}
.kpi-value.is-green {
    color: #15803d;
}
.kpi-sub {
    margin-top: 6px;
    font-size: 11px;
    color: #94a3b8;
    line-height: 1.5;
}
</style>
