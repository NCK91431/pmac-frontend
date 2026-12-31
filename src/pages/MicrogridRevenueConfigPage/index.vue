<template>
  <div class="rev-config-page">
    <PageHeader
      title="收益归因配置"
      subtitle="按园区维护核算参数，每个园区一套；未填项保持 NULL，不做默认值兜底"
      icon="bi bi-sliders"
    >
      <template #actions>
        <el-tag v-if="currentRow" :type="!currentRow.enabled ? 'info' : currentRow.missing?.length ? 'warning' : 'success'" effect="plain" size="small">
          {{ !currentRow.enabled ? "已停用（不参与测算）" : currentRow.missing?.length ? `配置未完成（${currentRow.missing.length} 项）` : "配置完整" }}
        </el-tag>
        <el-button size="small" @click="reload">
          <i class="bi bi-arrow-clockwise" /> 重新加载
        </el-button>
        <el-button size="small" type="primary" :loading="saving" :disabled="!siteId" @click="save">
          <i class="bi bi-check2-circle" /> 保存配置
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="section-card filter-card">
      <div class="filter-row">
        <span class="filter-label">园区</span>
        <el-select
          v-model="siteId"
          filterable
          placeholder="选择园区"
          class="park-select"
          :loading="loading"
          @change="applySelected"
        >
          <el-option v-for="row in rows" :key="row.site_id" :label="row.park_name || row.site_id" :value="row.site_id">
            <span>{{ row.park_name || row.site_id }}</span>
            <span class="option-sub">
              {{ row.enabled === false ? "已停用" : row.missing?.length ? `缺 ${row.missing.length} 项` : "完整" }}
              · {{ row.province || "—" }} · {{ row.ess_kwh ? `${row.ess_kwh}kWh` : "无额定" }}
            </span>
          </el-option>
        </el-select>
        <el-tag v-if="currentRow" size="small" effect="plain" type="info">site_id {{ currentRow.site_id }}</el-tag>
        <el-tag v-if="currentRow" size="small" effect="plain" type="info">平台 {{ currentRow.platform || "—" }}</el-tag>
        <el-tag v-if="currentRow" size="small" effect="plain" type="info">
          园区额定 {{ currentRow.ess_kw || "—" }}kW / {{ currentRow.ess_kwh || "—" }}kWh
        </el-tag>
      </div>
      <el-alert
        v-if="currentRow?.missing?.length"
        type="warning"
        :closable="false"
        class="missing-alert"
        title="配置未完成，计算时该园区将直接提示补齐以下必填项"
      >
        <ul class="missing-list">
          <li v-for="m in currentRow.missing" :key="m.key">{{ m.label }}</li>
        </ul>
      </el-alert>
    </el-card>

    <div v-loading="loading">
      <!-- 园区与口径 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">园区与口径</span>
            <span class="card-desc">是否参与核算、负荷表口径与备注</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="启用核算"><el-switch v-model="config.enabled" /></el-form-item>
          <el-form-item label="有独立负荷表">
            <el-select v-model="config.scope.have_load_meter" style="width: 100%" placeholder="未确认">
              <el-option label="未确认（按能量平衡反推）" :value="null" />
              <el-option label="是（直接取平台负荷）" :value="true" />
              <el-option label="否（L=G+I−X−C+D 反推）" :value="false" />
            </el-select>
          </el-form-item>
          <el-form-item label="光伏负值容差（kW）">
            <el-input-number
              v-model="config.scope.pv_neg_tol_kw"
              :min="0"
              :step="1"
              :controls="false"
              placeholder="留空=默认 5（待甲方确认）"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="负荷负值容差（kW）">
            <el-input-number
              v-model="config.scope.load_neg_tol_kw"
              :min="0"
              :step="1"
              :controls="false"
              placeholder="留空=默认 5（待甲方确认）"
              style="width: 100%"
            />
          </el-form-item>
          <div class="cfg-hint cfg-span2">
            容差内轻微负值放行（不归零，仅仿真入参按 0 处理），超出则整期不可核验。留空＝使用默认 5 kW 并在结果页标注「默认值，待甲方确认」；填 0＝严格拦截，任何负值都判不可核验。
          </div>
          <el-form-item label="备注" class="cfg-span2">
            <el-input v-model="config.remark" maxlength="255" placeholder="数据来源、待确认事项等" />
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 仿真接口与并网约束 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">仿真接口与并网约束</span>
            <span class="card-desc">定时充放电仿真接口 V1.0（模型 timed-dispatch-1.1.0）入参</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="光伏模式 pv_mode" required>
            <el-select v-model="config.pv_mode" style="width: 100%" placeholder="未配置">
              <el-option label="fixed：按输入光伏计算" value="fixed" />
              <el-option label="curtail_for_export_limit：按并网点下限自动限发" value="curtail_for_export_limit" />
            </el-select>
          </el-form-item>
          <el-form-item label="限发场景光伏来源 pv_input_source">
            <el-select v-model="config.pv_input_source" style="width: 100%" placeholder="未确认">
              <el-option label="measured_actual：限发后实测出力" value="measured_actual" />
              <el-option label="available_estimate：限发前可发量估算" value="available_estimate" />
            </el-select>
          </el-form-item>
          <el-form-item label="并网点功率下限 grid_min_kw (kW)" required>
            <el-input-number v-model="config.grid_min_kw" :controls="false" :precision="3" placeholder="禁反送填 0" />
          </el-form-item>
          <el-form-item label="放电保留购电功率 grid_min_discharge_kw (kW)">
            <el-input-number v-model="config.grid_min_discharge_kw" :controls="false" :precision="3" placeholder="留空=不限制放电深度" />
            <div class="cfg-item-hint">
              储能放电时保留的最低市电购电功率（0 ~ 常规购电上限）。留空则不下发该参数，接口不启用这项放电限制。
            </div>
          </el-form-item>
          <el-form-item label="常规购电上限 grid_max_kw (kW)" required>
            <el-input-number v-model="config.grid_max_kw" :controls="false" :precision="3" />
          </el-form-item>
          <el-form-item label="计划充电时段购电上限 grid_max_charge_kw (kW)">
            <el-input-number v-model="config.grid_max_charge_kw" :controls="false" :precision="3" placeholder="留空取常规上限" />
          </el-form-item>
          <el-form-item label="储能增加反送 allow_battery_export">
            <el-tag type="success" effect="plain">固定 false（归因不评估储能反送）</el-tag>
          </el-form-item>
        </el-form>
        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> 禁反送园区下限填 0，并选 curtail 模式；允许光伏反送时填核准上网限值的负值。
          限值须满足 下限 ≤ 充电时段上限 ≤ 常规上限。
        </p>
      </el-card>

      <!-- 原策略窗口 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">原策略充放电窗口</span>
            <span class="card-desc">每日重复，支持跨午夜与 24:00</span>
          </div>
        </template>
        <div class="window-block">
          <div class="cfg-subhead">
            <span>允许充电时段</span>
            <el-button size="small" type="primary" plain @click="addWindow('charge_windows')">
              <i class="bi bi-plus-lg" /> 添加
            </el-button>
          </div>
          <el-alert
            v-if="config.charge_windows === null"
            type="warning"
            :closable="false"
            class="inline-alert"
            title="未配置：必须明确填写；确实全天不充电请点「设为空数组」"
          >
            <el-button size="small" @click="config.charge_windows = []">设为空数组</el-button>
          </el-alert>
          <div v-for="(w, i) in config.charge_windows || []" :key="`c${i}`" class="cfg-row">
            <el-input v-model="w.start" placeholder="起 HH:mm" style="width: 120px" />
            <span class="row-sep">—</span>
            <el-input v-model="w.end" placeholder="止 HH:mm / 24:00" style="width: 140px" />
            <el-button type="danger" text @click="config.charge_windows.splice(i, 1)">删除</el-button>
          </div>
        </div>
        <div class="window-block">
          <div class="cfg-subhead">
            <span>允许放电时段</span>
            <el-button size="small" type="primary" plain @click="addWindow('discharge_windows')">
              <i class="bi bi-plus-lg" /> 添加
            </el-button>
          </div>
          <el-alert
            v-if="config.discharge_windows === null"
            type="warning"
            :closable="false"
            class="inline-alert"
            title="未配置：必须明确填写；确实全天不放电请点「设为空数组」"
          >
            <el-button size="small" @click="config.discharge_windows = []">设为空数组</el-button>
          </el-alert>
          <div v-for="(w, i) in config.discharge_windows || []" :key="`d${i}`" class="cfg-row">
            <el-input v-model="w.start" placeholder="起 HH:mm" style="width: 120px" />
            <span class="row-sep">—</span>
            <el-input v-model="w.end" placeholder="止 HH:mm / 24:00" style="width: 140px" />
            <el-button type="danger" text @click="config.discharge_windows.splice(i, 1)">删除</el-button>
          </div>
          <p class="cfg-hint">
            <i class="bi bi-info-circle" /> 充放电窗口可相邻但不能重叠；窗口之外储能待机。
          </p>
        </div>
      </el-card>

      <!-- 日型 / 节假日 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">日型 / 节假日覆盖</span>
            <span class="card-desc">schedule_overrides：按日期区间 + 星期替换当日整套窗口</span>
            <div class="card-actions">
              <el-button size="small" type="primary" plain @click="addOverride"><i class="bi bi-plus-lg" /> 添加规则</el-button>
            </div>
          </div>
        </template>
        <div v-if="!config.schedule_overrides.length" class="cfg-empty">未设置日型覆盖，全部日期使用上方窗口</div>
        <div v-for="(rule, i) in config.schedule_overrides" :key="`o${i}`" class="override-card">
          <div class="override-head">
            <span>规则 {{ i + 1 }}</span>
            <el-button type="danger" text @click="config.schedule_overrides.splice(i, 1)">删除</el-button>
          </div>
          <div class="override-grid">
            <el-date-picker
              :model-value="ruleRange(rule)"
              type="daterange"
              value-format="YYYY-MM-DD"
              start-placeholder="开始日期（含）"
              end-placeholder="结束日期（不含）"
              @update:model-value="(v) => setRuleRange(rule, v)"
            />
            <el-select v-model="rule.weekdays" multiple collapse-tags placeholder="星期（留空=区间内全部）" style="width: 100%">
              <el-option v-for="d in weekdayOptions" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </div>
          <div class="override-windows">
            <span class="win-label">充电</span>
            <div v-for="(w, wi) in rule.charge_windows" :key="`oc${wi}`" class="cfg-row compact">
              <el-input v-model="w.start" placeholder="起 HH:mm" style="width: 110px" />
              <el-input v-model="w.end" placeholder="止 HH:mm" style="width: 110px" />
              <el-button type="danger" text @click="rule.charge_windows.splice(wi, 1)">删除</el-button>
            </div>
            <el-button size="small" text type="primary" @click="rule.charge_windows.push({ start: '', end: '' })">
              <i class="bi bi-plus-lg" /> 充电时段
            </el-button>
          </div>
          <div class="override-windows">
            <span class="win-label">放电</span>
            <div v-for="(w, wi) in rule.discharge_windows" :key="`od${wi}`" class="cfg-row compact">
              <el-input v-model="w.start" placeholder="起 HH:mm" style="width: 110px" />
              <el-input v-model="w.end" placeholder="止 HH:mm" style="width: 110px" />
              <el-button type="danger" text @click="rule.discharge_windows.splice(wi, 1)">删除</el-button>
            </div>
            <el-button size="small" text type="primary" @click="rule.discharge_windows.push({ start: '', end: '' })">
              <i class="bi bi-plus-lg" /> 放电时段
            </el-button>
          </div>
        </div>
        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> 同一天只能匹配一条规则；跨午夜时按采样点所在日期取规则；结束日期不含当天。
        </p>
      </el-card>

      <!-- 停机时段 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">储能停机时段</span>
            <span class="card-desc">unavailable_intervals：停机段基准功率为 0，SOC 连续</span>
            <div class="card-actions">
              <el-button size="small" type="primary" plain @click="addUnavailable"><i class="bi bi-plus-lg" /> 添加停机</el-button>
            </div>
          </div>
        </template>
        <div v-if="!config.unavailable_intervals.length" class="cfg-empty">未设置停机时段</div>
        <div v-for="(item, i) in config.unavailable_intervals" :key="`u${i}`" class="cfg-row">
          <el-date-picker
            :model-value="unavailableRange(item)"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始（含）"
            end-placeholder="结束（不含）"
            @update:model-value="(v) => setUnavailableRange(item, v)"
          />
          <el-button type="danger" text @click="config.unavailable_intervals.splice(i, 1)">删除</el-button>
        </div>
      </el-card>

      <!-- 储能参数 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">储能参数</span>
            <span class="card-desc">容量、功率上限（prat 与充放分设二选一）、效率、SOC 区间与期末估值</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="额定容量 erat (kWh)">
            <el-input-number v-model="config.storage.erat_kwh" :controls="false" :precision="3" :placeholder="`留空取园区 ${currentRow?.ess_kwh || '—'} kWh`" />
          </el-form-item>
          <el-form-item label="共用功率上限 prat (kW)">
            <el-input-number v-model="config.storage.prat_kw" :controls="false" :precision="3" :placeholder="`留空取园区 ${currentRow?.ess_kw || '—'} kW`" />
          </el-form-item>
          <el-form-item label="充电上限 charge_max_kw (kW)">
            <el-input-number v-model="config.storage.charge_max_kw" :controls="false" :precision="3" placeholder="非对称时与放电成对" />
          </el-form-item>
          <el-form-item label="放电上限 discharge_max_kw (kW)">
            <el-input-number v-model="config.storage.discharge_max_kw" :controls="false" :precision="3" placeholder="非对称时与充电成对" />
          </el-form-item>
          <el-form-item label="充电效率 ηc" required><el-input-number v-model="config.storage.eta_c" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="放电效率 ηd" required><el-input-number v-model="config.storage.eta_d" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="SOC 下限" required><el-input-number v-model="config.storage.soc_lb" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="SOC 上限" required><el-input-number v-model="config.storage.soc_ub" :min="0" :max="1" :step="0.01" :precision="4" /></el-form-item>
          <el-form-item label="期初 SOC 人工指定">
            <el-input-number v-model="config.storage.soci_override" :min="0" :max="1" :step="0.01" :precision="4" placeholder="留空按 SOC 下限" />
          </el-form-item>
          <el-form-item label="期末估值 vT (元/kWh)">
            <el-input-number v-model="config.storage.terminal_value_vt" :controls="false" :precision="4" placeholder="未约定留空" />
            <div class="field-tip">
              用于计算 <b>J余量 = (实际期末电量 − 基准期末电量) × ηd × vT</b>，其中期末电量 = 额定容量 × 电池侧 SOC（实际侧取实测 SOC，基准侧取仿真接口返回的 socEnd）。
              留空时 J余量 与 J总 一律标「不可核验」，系统不会用默认值或 0 兜底。
            </div>
          </el-form-item>
        </el-form>
        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> prat 与 charge/discharge 分设上限互斥；期初 SOC 越限时接口会返回 400，本系统直接提示人工确认，不钳制。
          <b>期初 SOC 取值顺序：人工指定 → 区间首点实测 SOC（运行曲线）→ 上面配置的 SOC 下限。</b>
        </p>
      </el-card>

      <!-- 计费与电价 -->
      <el-card shadow="never" class="section-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">计费与电价</span>
            <span class="card-desc">需量按账单窗口从仿真/实测关口功率取值</span>
          </div>
        </template>
        <el-form label-position="top" class="cfg-grid">
          <el-form-item label="计费周期">
            <el-select v-model="config.billing.cycle" style="width: 100%" placeholder="未配置">
              <el-option label="自然月" value="natural_month" />
              <el-option label="自定义起始日" value="custom" />
            </el-select>
          </el-form-item>
          <el-form-item label="计费起始日">
            <el-input-number v-model="config.billing.start_day" :min="1" :max="28" />
          </el-form-item>
          <el-form-item label="计费方式">
            <el-select v-model="config.billing.type" style="width: 100%" placeholder="未配置">
              <el-option label="需量" value="demand" />
              <el-option label="容量" value="capacity" />
              <el-option label="不计" value="none" />
            </el-select>
          </el-form-item>
          <el-form-item label="需量单价 (元/kW·月)">
            <el-input-number v-model="config.billing.demand_price" :controls="false" :precision="4" />
          </el-form-item>
          <el-form-item label="核定需量 H (kW)">
            <el-input-number v-model="config.billing.contract_demand_h" :controls="false" :precision="3" />
          </el-form-item>
          <el-form-item label="阈值比例 α">
            <el-input-number v-model="config.billing.threshold_alpha" :controls="false" :precision="4" />
          </el-form-item>
          <el-form-item label="超限倍率 β">
            <el-input-number v-model="config.billing.over_limit_beta" :controls="false" :precision="4" />
          </el-form-item>
          <el-form-item label="保底需量 B (kW)">
            <el-input-number v-model="config.billing.min_demand_b" :controls="false" :precision="3" />
          </el-form-item>
          <el-form-item label="计费窗口起">
            <el-input v-model="config.billing.window_start" placeholder="HH:mm" />
          </el-form-item>
          <el-form-item label="计费窗口止">
            <el-input v-model="config.billing.window_end" placeholder="HH:mm / 24:00" />
          </el-form-item>
          <el-form-item label="按 15 分钟平均">
            <el-select v-model="config.billing.use_15min_avg" style="width: 100%" placeholder="未配置">
              <el-option label="是（15 分钟平均功率）" :value="true" />
              <el-option label="否" :value="false" />
            </el-select>
          </el-form-item>
          <el-form-item label="需量控制目标 md_target_kw (kW)">
            <el-input-number v-model="config.billing.md_target_kw" :controls="false" :precision="3" />
          </el-form-item>
        </el-form>

        <p class="cfg-hint">
          <i class="bi bi-info-circle" /> 分时电价（购电/上网）已改为「分时电价方案」：全省通用、按月生效，请到左侧菜单「分时电价方案」维护。
        </p>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const weekdayOptions = [
  { label: "周一", value: 1 },
  { label: "周二", value: 2 },
  { label: "周三", value: 3 },
  { label: "周四", value: 4 },
  { label: "周五", value: 5 },
  { label: "周六", value: 6 },
  { label: "周日", value: 7 },
];

const emptyConfig = () => ({
  enabled: true,
  remark: "",
  pv_mode: null,
  pv_input_source: null,
  allow_battery_export: false,
  grid_min_kw: null,
  grid_min_discharge_kw: null,
  grid_max_kw: null,
  grid_max_charge_kw: null,
  charge_windows: null,
  discharge_windows: null,
  schedule_overrides: [],
  unavailable_intervals: [],
  storage: {
    erat_kwh: null,
    prat_kw: null,
    charge_max_kw: null,
    discharge_max_kw: null,
    eta_c: null,
    eta_d: null,
    soc_lb: null,
    soc_ub: null,
    soci_override: null,
    terminal_value_vt: null,
  },
  billing: {
    cycle: null,
    start_day: null,
    type: null,
    demand_price: null,
    contract_demand_h: null,
    threshold_alpha: null,
    over_limit_beta: null,
    min_demand_b: null,
    window_start: null,
    window_end: null,
    use_15min_avg: null,
    md_target_kw: null,
  },
  scope: { have_load_meter: null, pv_neg_tol_kw: null, load_neg_tol_kw: null },
});

const rows = ref([]);
const siteId = ref("");
const loading = ref(false);
const saving = ref(false);
const config = reactive(emptyConfig());

const currentRow = computed(() => rows.value.find((r) => r.site_id === siteId.value) || null);

function applyConfig(row) {
  const base = emptyConfig();
  const src = row || {};
  Object.assign(config, base, {
    enabled: src.enabled === undefined ? true : !!src.enabled,
    remark: src.remark || "",
    pv_mode: src.pv_mode ?? null,
    pv_input_source: src.pv_input_source ?? null,
    allow_battery_export: false,
    grid_min_kw: src.grid_min_kw ?? null,
    grid_min_discharge_kw: src.grid_min_discharge_kw ?? null,
    grid_max_kw: src.grid_max_kw ?? null,
    grid_max_charge_kw: src.grid_max_charge_kw ?? null,
    charge_windows: Array.isArray(src.charge_windows) ? src.charge_windows : null,
    discharge_windows: Array.isArray(src.discharge_windows) ? src.discharge_windows : null,
    schedule_overrides: (Array.isArray(src.schedule_overrides) ? src.schedule_overrides : []).map((rule) => ({
      start_date: rule.start_date || "",
      end_date: rule.end_date || "",
      weekdays: Array.isArray(rule.weekdays) ? rule.weekdays : [],
      charge_windows: Array.isArray(rule.charge_windows) ? rule.charge_windows : [],
      discharge_windows: Array.isArray(rule.discharge_windows) ? rule.discharge_windows : [],
    })),
    unavailable_intervals: (Array.isArray(src.unavailable_intervals) ? src.unavailable_intervals : []).map((item) => ({
      start: item.start || "",
      end: item.end || "",
    })),
    storage: { ...base.storage, ...(src.storage || {}) },
    billing: { ...base.billing, ...(src.billing || {}) },
    scope: { ...base.scope, ...(src.scope || {}) },
  });
}

function applySelected() {
  const row = rows.value.find((r) => r.site_id === siteId.value);
  applyConfig(row);
}

async function loadRows() {
  loading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-config");
    rows.value = res.data?.data || [];
    if (!siteId.value && rows.value.length) siteId.value = rows.value[0].site_id;
    applySelected();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取园区配置失败");
  } finally {
    loading.value = false;
  }
}

async function reload() {
  await loadRows();
  ElMessage.success("已重新加载");
}

function addWindow(key) {
  if (!Array.isArray(config[key])) config[key] = [];
  config[key].push({ start: "", end: "" });
}
function addOverride() {
  config.schedule_overrides.push({
    start_date: "",
    end_date: "",
    weekdays: [],
    charge_windows: [],
    discharge_windows: [],
  });
}
function addUnavailable() {
  config.unavailable_intervals.push({ start: "", end: "" });
}
const ruleRange = (rule) => (rule.start_date && rule.end_date ? [rule.start_date, rule.end_date] : []);
function setRuleRange(rule, value) {
  rule.start_date = Array.isArray(value) && value[0] ? value[0] : "";
  rule.end_date = Array.isArray(value) && value[1] ? value[1] : "";
}
const unavailableRange = (item) => (item.start && item.end ? [item.start, item.end] : []);
function setUnavailableRange(item, value) {
  item.start = Array.isArray(value) && value[0] ? value[0] : "";
  item.end = Array.isArray(value) && value[1] ? value[1] : "";
}

function validateForm() {
  const issues = [];
  const s = config.storage;
  const b = config.billing;
  if (config.charge_windows === null) issues.push("允许充电时段未配置（全天不充电请设为空数组）");
  if (config.discharge_windows === null) issues.push("允许放电时段未配置（全天不放电请设为空数组）");
  if (s.eta_c != null && (s.eta_c <= 0 || s.eta_c > 1)) issues.push("充电效率 ηc 须在 (0,1]");
  if (s.eta_d != null && (s.eta_d <= 0 || s.eta_d > 1)) issues.push("放电效率 ηd 须在 (0,1]");
  if (s.prat_kw != null && (s.charge_max_kw != null || s.discharge_max_kw != null)) {
    issues.push("prat 与 charge/discharge 分设上限只能填一组");
  }
  if ((s.charge_max_kw != null) !== (s.discharge_max_kw != null)) {
    issues.push("charge_max_kw 与 discharge_max_kw 须成对填写");
  }
  if (config.grid_min_kw != null && config.grid_max_kw != null && config.grid_min_kw > config.grid_max_kw) {
    issues.push("并网下限不能大于常规购电上限");
  }
  if (
    config.grid_min_discharge_kw != null &&
    (config.grid_min_discharge_kw < 0 ||
      (config.grid_max_kw != null && config.grid_min_discharge_kw > config.grid_max_kw))
  ) {
    issues.push("放电保留购电功率须在 0 ~ 常规购电上限之间");
  }
  if (
    config.grid_max_charge_kw != null &&
    config.grid_max_kw != null &&
    (config.grid_max_charge_kw > config.grid_max_kw ||
      (config.grid_min_kw != null && config.grid_max_charge_kw < config.grid_min_kw))
  ) {
    issues.push("充电时段购电上限须在并网下限与常规上限之间");
  }
  if (b.type === "demand" && (b.demand_price == null || !b.window_start || !b.window_end)) {
    issues.push("需量计费须填写需量单价与计费窗口");
  }
  return issues;
}

async function save() {
  if (!siteId.value) {
    ElMessage.warning("请先选择园区");
    return;
  }
  const issues = validateForm();
  if (issues.length) {
    ElMessage.error(issues.join("；"));
    return;
  }
  saving.value = true;
  try {
    const payload = JSON.parse(JSON.stringify(config));
    const res = await request.put("/api/microgrid-revenue-config", {
      site_id: siteId.value,
      config_json: payload,
    });
    const saved = res.data?.data;
    const idx = rows.value.findIndex((r) => r.site_id === siteId.value);
    if (idx >= 0 && saved) rows.value[idx] = { ...rows.value[idx], ...saved };
    if (saved) applyConfig(saved);
    ElMessage.success(saved?.missing?.length ? `已保存，仍有 ${saved.missing.length} 项必填未完成` : "配置已保存");
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "保存失败");
  } finally {
    saving.value = false;
  }
}

onMounted(loadRows);
</script>

<style scoped>
.rev-config-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.filter-card {
  margin-bottom: 14px;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 13px;
  font-weight: 700;
  color: #1e3a8a;
}

.park-select {
  width: 300px;
}

.option-sub {
  float: right;
  color: #a3adbb;
  font-size: 12px;
}

.missing-alert {
  margin-top: 12px;
  border-radius: 8px;
}

.missing-list {
  margin: 4px 0 0;
  padding-left: 18px;
  line-height: 1.8;
  font-size: 12.5px;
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

.cfg-hint {
  font-size: 12px;
  color: #8a97a8;
  line-height: 1.8;
  padding: 0 2px 10px;
}

.cfg-item-hint {
  font-size: 12px;
  color: #8a97a8;
  line-height: 1.6;
  margin-top: 2px;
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
  align-items: flex-start;
  gap: 6px;
  margin: 6px 0 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.7;
}

.field-tip {
  width: 100%;
  margin-top: 6px;
  padding: 8px 10px;
  border-left: 3px solid #bfdbfe;
  border-radius: 4px;
  background: #f5f9ff;
  font-size: 12px;
  color: #64748b;
  line-height: 1.7;
}

.field-tip b {
  color: #334155;
}

.cfg-empty {
  padding: 14px;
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

.cfg-row.compact {
  padding: 4px 8px;
  margin-bottom: 6px;
}

.row-sep {
  color: #94a3b8;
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

.window-block {
  margin-bottom: 8px;
}

.inline-alert {
  margin-bottom: 8px;
  border-radius: 8px;
}

.override-card {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
  background: #fbfcfe;
}

.override-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 6px;
}

.override-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(220px, 1fr);
  gap: 10px;
  margin-bottom: 6px;
}

.override-windows {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 6px;
}

.win-label {
  font-size: 12px;
  color: #64748b;
  line-height: 32px;
  min-width: 28px;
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
  .cfg-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .cfg-span2 {
    grid-column: span 1;
  }
  .override-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .park-select {
    width: 100%;
  }
}
</style>

<style>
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
</style>
