<template>
  <div class="park-page">
    <PageHeader
      title="园区录入"
      subtitle="维护微电网监控园区参数，停用后不参与盯盘轮次"
      icon="bi bi-hdd-network"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">
          <i class="bi bi-plus-lg" />新建园区
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="filter-card">
      <div class="filters">
        <div class="field">
          <label>关键字</label>
          <el-input
            v-model="filters.keyword"
            placeholder="搜索园区名称 / 站点标识"
            clearable
            style="width: 280px"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #prefix>
              <i class="bi bi-search" />
            </template>
          </el-input>
        </div>
        <div class="field">
          <label>启用状态</label>
          <el-select
            v-model="filters.enabled"
            placeholder="全部状态"
            clearable
            style="width: 160px"
            @change="handleSearch"
          >
            <el-option
              v-for="item in ENABLED_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="filter-actions">
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">
            <i class="bi bi-arrow-counterclockwise" />重置
          </el-button>
        </div>
      </div>
    </el-card>

    <el-card shadow="never" class="table-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">园区配置</span>
          <span class="card-desc">共 {{ total }} 个园区</span>
        </div>
      </template>

      <el-table
        v-if="loading || rows.length"
        v-loading="loading"
        :data="rows"
        size="small"
        empty-text="暂无园区配置"
      >
        <el-table-column prop="id" label="园区ID" width="84" />
        <el-table-column
          prop="name"
          label="园区名称"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column label="园区类型" width="104">
          <template #default="{ row }">
            <el-tag
              :type="PARK_TYPE_TAGS[row.type] || 'info'"
              size="small"
              effect="light"
            >
              {{ PARK_TYPE_LABELS[row.type] || row.type || "—" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="province" label="省份" width="96" />
        <el-table-column prop="platform" label="接入平台" width="116" />
        <el-table-column
          prop="site_id"
          label="站点标识"
          width="180"
          show-overflow-tooltip
        />
        <el-table-column label="储能功率(kW)" width="120" align="right">
          <template #default="{ row }">
            {{ formatAmount(row.ess_kw) }}
          </template>
        </el-table-column>
        <el-table-column label="储能容量(kWh)" width="132" align="right">
          <template #default="{ row }">
            {{ formatAmount(row.ess_kwh) }}
          </template>
        </el-table-column>
        <el-table-column label="光伏容量(kWp)" width="132" align="right">
          <template #default="{ row }">
            {{ formatAmount(row.pv_kwp) }}
          </template>
        </el-table-column>
        <el-table-column label="需量控制(kW)" width="126" align="right">
          <template #default="{ row }">
            {{ formatAmount(row.md_ctrl) }}
          </template>
        </el-table-column>
        <el-table-column label="防逆流" width="146">
          <template #default="{ row }">
            <span :class="row.anti_backflow ? 'state-on' : 'muted'">
              {{ row.anti_backflow ? "是" : "否" }}
            </span>
            <span v-if="row.anti_backflow" class="cell-sub">
              {{ formatBackflowLimit(row.backflow_limit) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="防过载" width="146">
          <template #default="{ row }">
            <span :class="row.anti_overload ? 'state-on' : 'muted'">
              {{ row.anti_overload ? "是" : "否" }}
            </span>
            <span v-if="row.anti_overload" class="cell-sub">
              {{ formatOverloadLimit(row.overload_kw) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="动态扩容" width="104">
          <template #default="{ row }">
            <span :class="row.dynamic_expand ? 'state-on' : 'muted'">
              {{ row.dynamic_expand ? "是" : "否" }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="光储联动" width="104">
          <template #default="{ row }">
            <span :class="row.pv_lt_load ? 'state-on' : 'muted'">
              {{ row.pv_lt_load ? "是" : "否" }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="豁免" width="88">
          <template #default="{ row }">
            <el-tooltip
              v-if="exemptionCount(row)"
              placement="top"
              popper-class="exemption-tip"
            >
              <template #content>
                <div
                  v-for="(item, index) in row.alert_exemptions"
                  :key="index"
                  class="exemption-line"
                >
                  <span class="exemption-rule">{{ item.rule }}</span>
                  <span class="exemption-time">{{ item.start }}–{{ item.end }}</span>
                  <span v-if="item.reason" class="exemption-reason">{{ item.reason }}</span>
                </div>
              </template>
              <span class="exemption-count">{{ exemptionCount(row) }} 条</span>
            </el-tooltip>
            <span v-else class="muted">0 条</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="94">
          <template #default="{ row }">
            <el-switch
              :model-value="Boolean(row.enabled)"
              :loading="togglingId === row.id"
              :disabled="Boolean(togglingId) && togglingId !== row.id"
              @change="(value) => handleToggleEnabled(row, value)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="132" align="right" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button
              link
              type="danger"
              size="small"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-else
        :image-size="96"
        description="暂无园区配置，点击右上角「新建园区」开始录入"
      />
    </el-card>

    <ParkFormDialog
      v-model:visible="dialogVisible"
      :park="editingPark"
      :meta="meta"
      :rules="ruleOptions"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import ParkFormDialog from "./components/ParkFormDialog.vue";
import {
  ENABLED_OPTIONS,
  PARK_TYPE_LABELS,
  PARK_TYPE_TAGS,
  getMicrogridParkMeta,
  listMicrogridParks,
  updateMicrogridPark,
  deleteMicrogridPark,
} from "./api";

const loading = ref(false);
const rows = ref([]);
const total = ref(0);
const togglingId = ref(0);

const filters = reactive({
  keyword: "",
  enabled: "",
});

const meta = ref({
  platforms: [],
  provinces: [],
  type_by_province: {},
  rules: [],
});

// 可豁免规则号选项，透传给弹窗的规则号下拉
const ruleOptions = computed(() => meta.value?.rules || []);

const dialogVisible = ref(false);
const editingPark = ref(null);

const formatAmount = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : "—";
};

// 防逆流阈值为空时按全局 50kW 判定
const formatBackflowLimit = (value) => {
  if (value === null || value === undefined || value === "") {
    return "按全局 50kW";
  }
  const number = Number(value);
  return Number.isFinite(number) ? `${number} kW` : "按全局 50kW";
};

// 防过载阈值为空时回退成最大需量控制值
const formatOverloadLimit = (value) => {
  if (value === null || value === undefined || value === "") {
    return "回退需量值";
  }
  const number = Number(value);
  return Number.isFinite(number) ? `${number} kW` : "回退需量值";
};

const exemptionCount = (row) =>
  Array.isArray(row.alert_exemptions) ? row.alert_exemptions.length : 0;

const loadMeta = async () => {
  try {
    const res = await getMicrogridParkMeta();
    const data = res.data?.data || {};
    meta.value = {
      platforms: data.platforms || [],
      provinces: data.provinces || [],
      type_by_province: data.type_by_province || {},
      rules: data.rules || [],
    };
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "加载枚举选项失败");
  }
};

const loadParks = async () => {
  loading.value = true;
  try {
    const res = await listMicrogridParks({
      keyword: filters.keyword.trim(),
      enabled: filters.enabled || undefined,
    });
    const data = res.data?.data || {};
    rows.value = Array.isArray(data.items) ? data.items : [];
    total.value = Number(data.total || 0);
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "加载园区列表失败");
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  loadParks();
};

const handleReset = () => {
  filters.keyword = "";
  filters.enabled = "";
  loadParks();
};

// 整行字段映射成提交体（不带 id / type / created_at / updated_at，豁免不带 id）
const toSubmitBody = (row, overrides = {}) => ({
  name: row.name,
  platform: row.platform,
  site_id: row.site_id,
  province: row.province,
  ess_kw: row.ess_kw,
  ess_kwh: row.ess_kwh,
  pv_kwp: row.pv_kwp,
  md_ctrl: row.md_ctrl,
  overload_kw: row.overload_kw,
  // 四个开关必须显式传布尔值，缺失后端会直接拒绝
  anti_backflow: Boolean(row.anti_backflow),
  backflow_limit: row.backflow_limit,
  anti_overload: Boolean(row.anti_overload),
  dynamic_expand: Boolean(row.dynamic_expand),
  pv_lt_load: Boolean(row.pv_lt_load),
  sort_order: Number(row.sort_order) || 0,
  enabled: Boolean(row.enabled),
  remark: row.remark || "",
  alert_exemptions: (Array.isArray(row.alert_exemptions)
    ? row.alert_exemptions
    : []
  ).map((item) => ({
    rule: item.rule,
    start: item.start,
    end: item.end,
    reason: item.reason || "",
  })),
  ...overrides,
});

// 列表内直接切换启用状态：提交整行数据，失败回滚开关
const handleToggleEnabled = async (row, value) => {
  if (togglingId.value) return;
  togglingId.value = row.id;
  const previous = Boolean(row.enabled);
  row.enabled = value;
  try {
    await updateMicrogridPark(row.id, toSubmitBody(row, { enabled: value }));
    ElMessage.success(
      value ? "园区已启用" : "园区已停用，后续盯盘轮次将跳过该园区",
    );
  } catch (error) {
    row.enabled = previous;
    ElMessage.error(error?.response?.data?.error || "切换启用状态失败");
  } finally {
    togglingId.value = 0;
  }
};

const openCreate = () => {
  editingPark.value = null;
  dialogVisible.value = true;
};

const openEdit = (row) => {
  editingPark.value = { ...row };
  dialogVisible.value = true;
};

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认删除园区「${row.name}」？删除后该园区不再参与盯盘，且历史轮次快照中的园区名将无法再与本页配置关联，确认删除？`,
      "删除园区",
      {
        type: "warning",
        confirmButtonText: "删除",
        cancelButtonText: "取消",
        confirmButtonClass: "el-button--danger",
      },
    );
  } catch (error) {
    return;
  }

  try {
    await deleteMicrogridPark(row.id);
    ElMessage.success("园区已删除");
    loadParks();
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "删除园区失败");
  }
};

const handleSaved = () => {
  loadParks();
};

onMounted(() => {
  loadMeta();
  loadParks();
});
</script>

<style scoped>
.park-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(
      900px 340px at 0% 0%,
      rgba(219, 234, 254, 0.6),
      rgba(219, 234, 254, 0) 70%
    ),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.filter-card {
  margin-bottom: 14px;
}

.table-card {
  --el-table-header-bg-color: #f7f9fc;
  --el-table-header-text-color: #64748b;
  --el-table-row-hover-bg-color: #f8fbff;
  --el-table-border-color: #eef2f7;
  --el-table-text-color: #374151;
}

.table-card :deep(.el-table) {
  font-size: 14px;
}

.table-card :deep(.el-table th.el-table__cell) {
  font-size: 13.5px;
  font-weight: 600;
}

.table-card :deep(.el-table td.el-table__cell) {
  padding: 10px 0;
}

.table-card :deep(.el-table .cell) {
  line-height: 1.6;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field > label {
  font-size: 13.5px;
  color: #6b7280;
}

.filter-actions {
  display: flex;
  gap: 8px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
}

.card-desc {
  font-size: 13px;
  color: #6b7280;
}

.cell-sub {
  display: block;
  font-size: 12px;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}

.state-on {
  color: #15803d;
  font-weight: 600;
}

.muted {
  color: #94a3b8;
}

/* 豁免条数：虚线提示可悬浮查看明细 */
.exemption-count {
  color: #1d4ed8;
  font-weight: 600;
  border-bottom: 1px dashed #93b4f7;
  cursor: help;
}

.bi {
  margin-right: 4px;
}

:deep(.el-card) {
  border: 1px solid #dfe7f1;
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 8px 24px -12px rgba(15, 23, 42, 0.18);
}

:deep(.el-card__header) {
  padding: 13px 18px;
  background: linear-gradient(180deg, #fbfcfe 0%, #f7f9fc 100%);
  border-bottom: 1px solid #edf1f6;
}
</style>

<style>
/* 豁免明细 tooltip 挂载在 body 下，scoped 不生效，故单独用 popper-class 定义 */
.exemption-tip.el-popper {
  max-width: 320px;
}

.exemption-tip .exemption-line {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  line-height: 1.6;
  padding: 2px 0;
}

.exemption-tip .exemption-line + .exemption-line {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px dashed rgba(255, 255, 255, 0.22);
}

.exemption-tip .exemption-rule {
  font-weight: 600;
  color: #fbbf24;
}

.exemption-tip .exemption-time {
  color: #e2e8f0;
}

.exemption-tip .exemption-reason {
  flex-basis: 100%;
  color: #cbd5e1;
}
</style>
