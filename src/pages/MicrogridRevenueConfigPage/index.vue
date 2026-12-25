<template>
  <div class="rev-config-page">
    <PageHeader
      title="收益归因配置"
      subtitle="所有园区共用同一套收益归因核算参数（全局公共配置）"
      icon="bi bi-sliders"
    >
      <template #actions>
        <el-tag type="info" effect="plain" size="small">全局公共配置</el-tag>
        <el-button size="small" @click="resetDefaults">
          <i class="bi bi-arrow-counterclockwise" /> 重置默认值
        </el-button>
        <el-button size="small" type="primary" :loading="saving" @click="save">
          <i class="bi bi-check2-circle" /> 保存配置
        </el-button>
      </template>
    </PageHeader>

    <div class="cfg-required-tip">
      <i class="bi bi-info-circle" />
      <span>带 <b>*</b> 为必填项（直接影响收益计算）；未标注为选填，保持默认值即可。</span>
    </div>

    <div v-loading="loading">
      <!-- 口径开关 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">口径开关</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-company">scope</el-tag>
            <span class="card-desc">负荷表等边界约定（防逆流/上网限制改由「园区录入」按园区维护）</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="有独立负荷表"><el-switch v-model="config.scope.have_load_meter" /></el-form-item>
        </el-form>
        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> 本版公式要求“储能仅向园区负荷放电、上网仅来自光伏”，储能上网默认关闭。
        </p>
      </el-card>

      <!-- 储能参数 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">储能参数</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">storage</el-tag>
            <span class="card-desc">效率、能量/功率约束、期初状态与期末估值</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="充电效率 ηc" required><el-input-number v-model="config.storage.eta_c" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="放电效率 ηd" required><el-input-number v-model="config.storage.eta_d" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="能量下限(kWh)"><el-input-number v-model="config.storage.e_min_kwh" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="能量上限(kWh)"><el-input-number v-model="config.storage.e_max_kwh" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="最大充电(kW)"><el-input-number v-model="config.storage.p_charge_max_kw" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="最大放电(kW)"><el-input-number v-model="config.storage.p_discharge_max_kw" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="期初 SOC" required><el-input-number v-model="config.storage.init_soc" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="期末估值 vT" required><el-input-number v-model="config.storage.terminal_value_vt" :controls="false" :precision="4" /></el-form-item>
        </el-form>
        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> 能量/功率上限填 0 表示沿用 roster 额定值；期初按 SOC×可用容量推算；vT 单位 元/kWh。
        </p>
      </el-card>

      <!-- 计费周期与容差 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">计费周期</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">billing</el-tag>
            <span class="card-desc">完整计费月的确认口径（月度需量只在完整月确认一次）</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="计费周期" required>
            <el-select v-model="config.billing.cycle" style="width: 100%">
              <el-option label="自然月" value="natural_month" />
              <el-option label="自定义" value="custom" />
            </el-select>
          </el-form-item>
          <el-form-item label="起始日" required><el-input-number v-model="config.billing.start_day" :min="1" :max="28" /></el-form-item>
        </el-form>
      </el-card>

      <!-- 电价 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">电价</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-company">prices</el-tag>
            <span class="card-desc">必填：至少一条购电价；每行需填起止时间与价格</span>
            <div class="card-actions">
              <el-button size="small" type="primary" plain @click="addPrice"><i class="bi bi-plus-lg" /> 添加电价</el-button>
            </div>
          </div>
        </template>
        <div v-if="!config.prices.length" class="cfg-empty">暂无电价，请添加</div>
        <div v-for="(p, i) in config.prices" :key="i" class="cfg-row">
          <el-select v-model="p.price_type" style="width: 110px">
            <el-option label="购电" value="purchase" />
            <el-option label="上网" value="feedin" />
          </el-select>
          <el-input v-model="p.begin_time" placeholder="起 HH:mm" style="width: 110px" />
          <el-input v-model="p.end_time" placeholder="止 HH:mm" style="width: 110px" />
          <el-input-number v-model="p.price" :controls="false" :precision="6" :step="0.01" placeholder="元/kWh" style="width: 150px" />
          <el-button type="danger" text @click="delPrice(i)">删除</el-button>
        </div>
        <p class="cfg-hint"><i class="bi bi-info-circle" /> 购电按峰/平/谷填多行并覆盖全天；上网多为全天价；两策略价格口径/税口径须一致；零价/负价保留原值。</p>
      </el-card>

      <!-- 需量计费规则 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">需量计费规则</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">demand_rule</el-tag>
            <span class="card-desc">需量/容量计费、核定需量与超限规则</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="计费方式" required>
            <el-select v-model="config.demand_rule.billing_type" style="width: 100%">
              <el-option label="需量" value="demand" />
              <el-option label="容量" value="capacity" />
              <el-option label="不计" value="none" />
            </el-select>
          </el-form-item>
          <el-form-item label="需量单价(元/kW)" required><el-input-number v-model="config.demand_rule.demand_price" :controls="false" :precision="4" /></el-form-item>
          <el-form-item label="核定需量 H(kW)"><el-input-number v-model="config.demand_rule.contract_demand_h" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="阈值比例 α"><el-input-number v-model="config.demand_rule.threshold_alpha" :controls="false" :precision="4" /></el-form-item>
          <el-form-item label="超限倍率 β"><el-input-number v-model="config.demand_rule.over_limit_beta" :controls="false" :precision="4" /></el-form-item>
          <el-form-item label="保底 B(kW)"><el-input-number v-model="config.demand_rule.min_demand_b" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="窗口起"><el-input v-model="config.demand_rule.window_start" placeholder="HH:mm" /></el-form-item>
          <el-form-item label="窗口止"><el-input v-model="config.demand_rule.window_end" placeholder="HH:mm" /></el-form-item>
          <el-form-item label="按15min平均"><el-switch v-model="config.demand_rule.use_15min_avg" /></el-form-item>
        </el-form>
      </el-card>

      <!-- 基准策略 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">基准策略</span>
            <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">baseline</el-tag>
            <span class="card-desc">原策略回放的优先级与控制能力</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="需量目标(kW)"><el-input-number v-model="config.baseline.md_target_kw" :controls="false" :precision="3" /></el-form-item>
          <el-form-item label="策略优先级" class="cfg-span2" required>
            <el-select v-model="config.baseline.priority" multiple style="width: 100%">
              <el-option v-for="o in priorityOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
        </el-form>
        <div class="cfg-subhead">
          <span>事前冻结时段与功率</span>
          <el-button size="small" type="primary" plain @click="addFreeze"><i class="bi bi-plus-lg" /> 添加时段</el-button>
        </div>
        <div v-if="!config.baseline.freeze.length" class="cfg-empty">未设置冻结时段（基准不可用，收益归因需先配置）</div>
        <div v-for="(fz, i) in config.baseline.freeze" :key="i" class="cfg-row">
          <el-input v-model="fz.begin_time" placeholder="起 HH:mm" style="width: 110px" />
          <el-input v-model="fz.end_time" placeholder="止 HH:mm" style="width: 110px" />
          <el-input-number v-model="fz.power_kw" :controls="false" :precision="3" placeholder="功率(kW)" style="width: 150px" />
          <el-button type="danger" text @click="delFreeze(i)">删除</el-button>
        </div>
        <p class="cfg-hint"><i class="bi bi-info-circle" /> 冻结时段与功率是基准回放的事前设定；优先级决定多目标冲突时的执行顺序。</p>
      </el-card>

      <!-- 口径确认 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">口径确认清单</span>
            <el-tag type="warning" size="small" effect="light" class="scope-tag">confirms</el-tag>
            <span class="card-desc">核算前提需逐项确认</span>
          </div>
        </template>
        <div class="confirm-list">
          <el-checkbox v-for="c in config.confirms" :key="c.code" v-model="c.confirmed" class="confirm-item">
            <b class="confirm-code">{{ c.code }}</b>
            <span>{{ c.name }}</span>
          </el-checkbox>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from "vue";
import { ElMessage } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const priorityOptions = [
  { label: "目光吸收", value: "pv_self_use" },
  { label: "峰谷套利", value: "storage_arbitrage" },
  { label: "需量控制", value: "demand_control" },
  { label: "防逆流", value: "anti_backflow" },
];
const emptyConfig = () => ({
  scope: {
    have_load_meter: false,
  },
  billing: {
    cycle: "natural_month",
    start_day: 1,
  },
  storage: {
    eta_c: 0.95,
    eta_d: 0.95,
    e_min_kwh: 0,
    e_max_kwh: 0,
    p_charge_max_kw: 0,
    p_discharge_max_kw: 0,
    init_soc: 0.1,
    terminal_value_vt: 0,
  },
  prices: [
    { price_type: "purchase", begin_time: "00:00", end_time: "08:00", price: 0.4 },
    { price_type: "purchase", begin_time: "10:00", end_time: "12:00", price: 1.2 },
    { price_type: "purchase", begin_time: "12:00", end_time: "14:00", price: 0.7 },
    { price_type: "feedin", begin_time: "00:00", end_time: "24:00", price: 0.45 },
  ],
  demand_rule: {
    billing_type: "demand",
    demand_price: 36.1,
    contract_demand_h: 0,
    threshold_alpha: 1.0,
    over_limit_beta: 1.0,
    min_demand_b: 0,
    window_start: "00:00",
    window_end: "24:00",
    use_15min_avg: true,
  },
  baseline: {
    priority: ["pv_self_use", "storage_arbitrage", "demand_control", "anti_backflow"],
    md_target_kw: 0,
    freeze: [],
  },
  confirms: [
    { code: "C1", name: "同一园区、同一计量边界、同一统计期间", confirmed: false },
    { code: "C2", name: "购电与上网价格口径、税口径、生效时段一致", confirmed: false },
    { code: "C3", name: "核算边界为用户侧（不涉及售储联动/批发/售电公司/跨主体）", confirmed: false },
    { code: "C4", name: "储能仅向园区负荷放电、上网电量仅来自光伏（本版适用前提）", confirmed: false },
    { code: "C5", name: "基准与实际使用相同原生负荷、设备边界和价格", confirmed: false },
    { code: "C6", name: "禁止上网场景下两情景满足 X=0 且 N≥0", confirmed: false },
    { code: "C7", name: "期末可交付电量估值 vT 已约定且前后一致", confirmed: false },
    { code: "C8", name: "数据缺失项标注“不可核验”，不以 0 替代", confirmed: false },
  ],
});

const config = reactive(emptyConfig());
const loading = ref(false);
const saving = ref(false);

function mergeConfig(cfg) {
  const base = emptyConfig();
  const c = cfg || {};
  const s = c.storage || {};
  const b = c.billing || {};
  const d = c.demand_rule || {};
  const bl = c.baseline || {};
  return {
    scope: { ...base.scope, ...(c.scope || {}) },
    billing: {
      cycle: b.cycle || base.billing.cycle,
      start_day: b.start_day ?? base.billing.start_day,
    },
    storage: {
      eta_c: s.eta_c ?? base.storage.eta_c,
      eta_d: s.eta_d ?? base.storage.eta_d,
      e_min_kwh: s.e_min_kwh ?? 0,
      e_max_kwh: s.e_max_kwh ?? 0,
      p_charge_max_kw: s.p_charge_max_kw ?? 0,
      p_discharge_max_kw: s.p_discharge_max_kw ?? 0,
      init_soc: s.init_soc ?? base.storage.init_soc,
      terminal_value_vt: s.terminal_value_vt ?? 0,
    },
    prices: (Array.isArray(c.prices) ? c.prices : base.prices).map((p) => ({
      price_type: p.price_type || "purchase",
      begin_time: p.begin_time || "00:00",
      end_time: p.end_time || "00:00",
      price: p.price ?? 0,
    })),
    demand_rule: {
      billing_type: d.billing_type || base.demand_rule.billing_type,
      demand_price: d.demand_price ?? 0,
      contract_demand_h: d.contract_demand_h ?? 0,
      threshold_alpha: d.threshold_alpha ?? 1,
      over_limit_beta: d.over_limit_beta ?? 1,
      min_demand_b: d.min_demand_b ?? 0,
      window_start: d.window_start || "00:00",
      window_end: d.window_end || "24:00",
      use_15min_avg: d.use_15min_avg ?? true,
    },
    baseline: {
      priority: Array.isArray(bl.priority) ? bl.priority : base.baseline.priority,
      md_target_kw: bl.md_target_kw ?? 0,
      freeze: Array.isArray(bl.freeze) ? bl.freeze : [],
    },
    confirms: base.confirms.map((item) => {
      const saved = (Array.isArray(c.confirms) ? c.confirms : []).find((x) => x.code === item.code);
      return { ...item, confirmed: saved ? !!saved.confirmed : false };
    }),
  };
}

function resetDefaults() {
  Object.assign(config, emptyConfig());
  ElMessage.info("已重置为内置默认值（未保存）");
}


function validateRequired() {
  const missing = [];
  const s = config.storage;
  if (s.eta_c === null || s.eta_c === undefined) missing.push("充电效率 ηc");
  if (s.eta_d === null || s.eta_d === undefined) missing.push("放电效率 ηd");
  if (s.init_soc === null || s.init_soc === undefined) missing.push("期初 SOC");
  if (s.terminal_value_vt === null || s.terminal_value_vt === undefined) missing.push("期末估值 vT");
  if (!config.billing.cycle) missing.push("计费周期");
  if (config.billing.start_day === null || config.billing.start_day === undefined) missing.push("起始日");
  if (!config.prices.length) {
    missing.push("电价（至少一条购电价）");
  } else {
    config.prices.forEach((p, i) => {
      if (!p.begin_time) missing.push(`电价第${i + 1}行：起始时间`);
      if (!p.end_time) missing.push(`电价第${i + 1}行：结束时间`);
      if (p.price === null || p.price === undefined) missing.push(`电价第${i + 1}行：价格`);
    });
    if (!config.prices.some((p) => p.price_type === "purchase")) missing.push("至少一条购电价");
  }
  const d = config.demand_rule;
  if (!d.billing_type) missing.push("计费方式");
  if (d.billing_type === "demand") {
    if (d.demand_price === null || d.demand_price === undefined) missing.push("需量单价");
    if (!d.window_start) missing.push("需量窗口起");
    if (!d.window_end) missing.push("需量窗口止");
  }
  if (!config.baseline.priority || !config.baseline.priority.length) missing.push("策略优先级");
  return missing;
}

async function save() {
  const missing = validateRequired();
  if (missing.length) {
    ElMessage.error(`请先填写必填项：${missing.join("、")}`);
    return;
  }
  saving.value = true;
  try {
    const res = await request.put("/api/microgrid-revenue-config", {
      config_json: JSON.parse(JSON.stringify(config)),
    });
    if (res.data?.data?.config_json) Object.assign(config, mergeConfig(res.data.data.config_json));
    ElMessage.success("配置已保存");
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "保存失败");
  } finally {
    saving.value = false;
  }
}

const addPrice = () =>
  config.prices.push({ price_type: "purchase", begin_time: "00:00", end_time: "00:00", price: 0 });
const delPrice = (i) => config.prices.splice(i, 1);
const addFreeze = () => config.baseline.freeze.push({ begin_time: "00:00", end_time: "00:00", power_kw: 0 });
const delFreeze = (i) => config.baseline.freeze.splice(i, 1);

onMounted(async () => {
  loading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-config");
    if (res.data?.data?.config_json) Object.assign(config, mergeConfig(res.data.data.config_json));
  } catch (e) {
    console.warn("[收益归因配置] 读取全局配置失败，使用内置默认值:", e?.message || e);
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.rev-config-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.cfg-required-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  padding: 8px 14px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  font-size: 12.5px;
}

.cfg-required-tip b {
  color: #dc2626;
}

.section-card {
  margin-bottom: 14px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.card-title {
  font-size: 15px;
  font-weight: 700;
  color: #1e3a8a;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.card-desc {
  font-size: 12px;
  color: #64748b;
}

.card-actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.cfg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 2px 18px;
  align-items: start;
}

.cfg-span2 {
  grid-column: span 2;
}

.cfg-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 6px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.cfg-empty {
  padding: 16px;
  text-align: center;
  color: #9aabc3;
  font-size: 12.5px;
}

.cfg-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px dashed #dbe3ec;
  border-radius: 10px;
  background: #fbfcfe;
}

.cfg-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 10px 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
}

.confirm-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 6px 20px;
}

.confirm-item {
  display: flex;
  align-items: center;
  height: 32px;
}

.confirm-code {
  color: #2563eb;
  margin-right: 6px;
}

:deep(.el-form-item) {
  margin-bottom: 14px;
}

:deep(.el-form-item__label) {
  padding-bottom: 4px;
  font-weight: 600;
  color: #475569;
}

:deep(.el-input-number) {
  width: 100%;
}

@media (max-width: 640px) {
  .cfg-grid,
  .confirm-list {
    grid-template-columns: minmax(0, 1fr);
  }
  .cfg-span2 {
    grid-column: span 1;
  }
}
</style>

<style>
/* 统一卡片视觉：顶部色条 + 头部渐变 + 标题色块（对齐参数配置页） */
.rev-config-page > .el-card.section-card .el-card__header {
  background: linear-gradient(90deg, #e8f1ff 0%, #f5f9ff 55%, #ffffff 100%);
  border-bottom: 1px solid #dbe8fa;
}

.rev-config-page > .el-card.section-card {
  border-top: 2px solid var(--card-accent, #2563eb);
}

.rev-config-page > .el-card.section-card:nth-of-type(4n + 1) {
  --card-accent: #2563eb;
  --card-accent-2: #06b6d4;
}

.rev-config-page > .el-card.section-card:nth-of-type(4n + 2) {
  --card-accent: #7c3aed;
  --card-accent-2: #a855f7;
}

.rev-config-page > .el-card.section-card:nth-of-type(4n + 3) {
  --card-accent: #0d9488;
  --card-accent-2: #22c55e;
}

.rev-config-page > .el-card.section-card:nth-of-type(4n) {
  --card-accent: #ea580c;
  --card-accent-2: #f59e0b;
}

.rev-config-page .el-card .card-title::before {
  content: "";
  width: 4px;
  height: 16px;
  border-radius: 3px;
  background: linear-gradient(180deg, var(--card-accent, #2563eb), var(--card-accent-2, #06b6d4));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--card-accent, #2563eb) 14%, transparent);
}

.rev-config-page .el-card .card-head .el-tag {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
}

.rev-config-page .el-card .card-head .scope-tag {
  border: 1px solid transparent;
}

.rev-config-page .el-card .card-head .scope-tag::before {
  content: "";
  width: 5px;
  height: 5px;
  margin-right: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.75;
}

.rev-config-page .el-card .card-head .scope-tag.scope-global {
  color: #1d4ed8;
  background: #eff6ff;
  border-color: #bfdbfe;
}

.rev-config-page .el-card .card-head .scope-tag.scope-company {
  color: #0f766e;
  background: #f0fdfa;
  border-color: #a7f3d0;
}
</style>
