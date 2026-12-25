<template>
  <div class="mg-monitor-page">
    <PageHeader
      title="微电网监控"
      subtitle="微电网园区实时盯盘 · 仅内部可见"
      icon="bi bi-broadcast-pin"
    >
      <template #actions>
        <span v-if="hasRound" class="round-meta">
          轮次 {{ round.round_id }} · {{ round.now }} · 园区 {{ round.parks.length }} 个 · 当日
          {{ round.round_count || 1 }} 轮
        </span>
        <span v-else class="round-meta">{{ refDate }} 暂无数据</span>
        <el-tag v-if="round.data_mode === 'REAL'" type="success" effect="plain" size="small">
          实时数据
        </el-tag>
        <el-date-picker
          v-model="refDate"
          type="date"
          size="small"
          value-format="YYYY-MM-DD"
          :clearable="false"
          :disabled-date="disabledRefDate"
          class="ref-date"
        />
        <el-tooltip :disabled="canDelete" :content="deleteTip" placement="bottom">
          <span>
            <el-button size="small" :disabled="!canDelete" :loading="deleting" @click="handleDeleteDay">
              <i class="bi bi-trash" /> 删除该日数据
            </el-button>
          </span>
        </el-tooltip>
        <el-tooltip :disabled="canRefetch" :content="refetchTip" placement="bottom">
          <span>
            <el-button
              type="primary"
              size="small"
              :disabled="!canRefetch"
              :loading="refetching"
              @click="handleRefetchDay"
            >
              <i class="bi bi-cloud-download" /> 重新获取
            </el-button>
          </span>
        </el-tooltip>
      </template>
    </PageHeader>

    <div v-if="!hasRound" class="empty-banner">
      <i class="bi bi-info-circle" />
      <span>
        {{ refDate }} 暂无盯盘数据。系统由服务器计划任务（宝塔 crontab →
        <code>scripts/run-microgrid-round.js</code>）按时点取数；如需补抓该日，请先确认已删除再点右上角「重新获取」。
      </span>
    </div>

    <div class="overview-grid">
      <el-card shadow="never">
        <template #header>
          <div class="card-head">
            <span>园区总览</span>
            <span class="hint">{{ filterHint }}</span>
          </div>
        </template>

        <div class="kpis">
          <div class="kpi">
            <b class="p1">{{ counts.P1 }}</b>
            <span>P1 紧急</span>
          </div>
          <div class="kpi">
            <b class="p2">{{ counts.P2 }}</b>
            <span>P2 重要</span>
          </div>
          <div class="kpi">
            <b class="p3">{{ counts.P3 }}</b>
            <span>P3 提示</span>
          </div>
          <div class="kpi">
            <b>{{ round.stats.with_data }}</b>
            <span>有效取数园区</span>
          </div>
          <div class="kpi">
            <b>{{ round.stats.missing }}</b>
            <span>数据缺失园区</span>
          </div>
        </div>

        <div class="park-grid">
          <div
            v-for="park in parkCards"
            :key="park.site_id"
            class="park-card"
            :class="[park.cls, { active: park.site_id === selectedSiteId }]"
            @click="toggleFilter(park.site_id)"
          >
            <span class="pill" :class="park.pillCls">{{ park.label }}</span>
            <div class="park-name">{{ park.name }}</div>
            <div class="park-meta">
              {{ park.platform }} · {{ park.province }} · {{ park.valid_points }} 点
              <template v-if="park.coverage != null">
                · 覆盖 {{ Math.round(park.coverage * 100) }}%
              </template>
            </div>
          </div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>
          <div class="card-head"><span>触发 P1 / P2 的园区</span></div>
        </template>
        <div class="chips">
          <span v-for="park in highParks" :key="park.id" class="chip" :class="park.lv">
            {{ park.lv }} {{ park.name }}
          </span>
          <span v-if="!highParks.length" class="chip">本轮无 P1 / P2 触发园区</span>
        </div>
        <p class="note">
          按模块九分级；下方告警列表按<strong>当日全部轮次累计去重</strong>，可在列表上方按级别筛选。
        </p>
      </el-card>
    </div>

    <el-card shadow="never" class="section-card">
      <template #header>
        <div class="card-head">
          <span>当日告警（累计去重）</span>
          <div class="alert-tools">
            <el-select v-model="alertLevel" size="small" class="level-select">
              <el-option label="全部级别" value="ALL" />
              <el-option label="仅 P1" value="P1" />
              <el-option label="仅 P2" value="P2" />
              <el-option label="仅 P3" value="P3" />
            </el-select>
            <el-checkbox v-model="hideResolved" size="small">不看已恢复</el-checkbox>
            <span class="hint">
              共 {{ alertRows.length }} 条 · 当前未恢复 {{ round.open_count ?? 0 }} 条<template v-if="selectedSiteId">
                （已按园区筛选，点击总览卡片可取消）</template>
            </span>
          </div>
        </div>
      </template>

      <el-table
        :data="pagedAlertRows"
        size="small"
        empty-text="本轮无 P1 / P2 异常报警。"
        @row-click="openDrawer"
      >
        <el-table-column label="级别" width="72">
          <template #default="{ row }">
            <span class="level-tag" :class="row.level">{{ row.level }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="park" label="园区" min-width="140" show-overflow-tooltip />
        <el-table-column prop="platform" label="平台" width="100" />
        <el-table-column label="来源模块" min-width="160">
          <template #default="{ row }">{{ moduleText(row) }}</template>
        </el-table-column>
        <el-table-column label="告警内容" min-width="340">
          <template #default="{ row }">
            <div class="alert-title">{{ row.title }}</div>
            <div class="alert-detail">{{ row.detail }}</div>
          </template>
        </el-table-column>
        <el-table-column label="发生时段" width="130">
          <template #default="{ row }">{{ row.evidence?.period || "—" }}</template>
        </el-table-column>
        <el-table-column label="时间" width="72">
          <template #default="{ row }">{{ String(row.at || "").slice(11, 16) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="132">
          <template #default="{ row }">
            <el-tag
              :type="row.status === '未恢复' ? 'danger' : row.status === '已恢复' ? 'info' : 'warning'"
              effect="plain"
              size="small"
            >
              {{ row.status }}<template v-if="row.resolved_at"> {{ row.resolved_at.slice(11, 16) }}</template>
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="" width="72">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click.stop="openDrawer(row)">
              展开
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-if="alertRows.length > ALERT_PAGE_SIZE"
        v-model:current-page="alertPage"
        :page-size="ALERT_PAGE_SIZE"
        :total="alertRows.length"
        layout="prev, pager, next, total"
        small
        class="alert-pager"
      />
    </el-card>

    <el-card shadow="never" class="section-card">
      <template #header>
        <div class="card-head">
          <span>当日运行情况分析（模块十 · 负荷 / 光伏传参）</span>
          <span class="hint">
            传参异常 {{ module10BadCount }} 项｜已分析 {{ module10Rows.length }} 项
          </span>
        </div>
      </template>

      <p class="note">
        微网预测 → 负荷预测 / 光伏预测（分钟）：近 2 小时已收盘 15min 点实际值全为「--」→ P2
        传参异常；接口整体失败按数据缺失处理，不误判。
      </p>

      <el-table :data="module10Rows" size="small" empty-text="本轮未执行模块十（预测接口未启用）">
        <el-table-column prop="park" label="园区" min-width="140" />
        <el-table-column prop="label" label="预测项" width="90" />
        <el-table-column prop="window" label="近 2 小时窗口" width="150" />
        <el-table-column prop="blank" label="「--」点数" width="110" />
        <el-table-column label="判定" width="130">
          <template #default="{ row }">
            <span v-if="row.abnormal" class="level-tag P2">传参异常 P2</span>
            <span v-else class="text-ok">正常</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never" class="section-card">
      <template #header>
        <div class="card-head">
          <span>同类型日负荷对比{{ currentPark8 ? `（${currentPark8.name}）` : "" }}</span>
          <el-select
            v-model="selectedPark8Id"
            size="small"
            placeholder="选择园区"
            style="width: 200px"
          >
            <el-option
              v-for="park in parksWithModule8"
              :key="park.site_id"
              :label="park.name"
              :value="park.site_id"
            />
          </el-select>
        </div>
      </template>

      <template v-if="currentPark8">
        <div class="two-col">
          <div>
            <div class="block-title">{{ currentPark8.module8?.anchor1?.title }}</div>
            <el-table :data="currentPark8.module8?.anchor1?.rows || []" size="small">
              <el-table-column prop="slot" label="时段" min-width="130" />
              <el-table-column label="上周实际" width="100">
                <template #default="{ row }">{{ num(row.last_actual) }}</template>
              </el-table-column>
              <el-table-column label="当天实际" width="100">
                <template #default="{ row }">{{ num(row.today_actual) }}</template>
              </el-table-column>
              <el-table-column label="实际变化%" width="100">
                <template #default="{ row }">{{ pct(row.act_chg) }}</template>
              </el-table-column>
              <el-table-column label="标识" width="80">
                <template #default="{ row }">
                  <span v-if="row.abnormal" class="level-tag P2">异常</span>
                  <span v-else class="text-muted">—</span>
                </template>
              </el-table-column>
            </el-table>
            <p class="note">{{ currentPark8.module8?.anchor1?.conclusion }}</p>
          </div>

          <div>
            <div class="block-title">{{ currentPark8.module8?.anchor2?.title }}</div>
            <LoadCompareChart
              :hours="chartHours"
              :today="chartToday"
              :baseline="chartBaseline"
            />
            <el-table :data="currentPark8.module8?.anchor2?.slots || []" size="small">
              <el-table-column prop="slot" label="时段" min-width="130" />
              <el-table-column label="平均变化%" width="110">
                <template #default="{ row }">{{ pct(row.avg_change) }}</template>
              </el-table-column>
            </el-table>
          </div>
        </div>
        <p class="note">{{ predNote }}</p>
      </template>
      <el-empty
        v-else
        :description="
          parksWithModule8.length
            ? '请选择上方园区查看同类型日负荷对比'
            : '该园区平台未提供同构负荷预测接口，或本轮数据缺失'
        "
      />
    </el-card>

    <p class="foot-note">
      数据来源：{{ round.data_mode }} ｜ 告警流水 alerts.jsonl ｜ Token：{{ round.token_summary }}
      ｜ 本页仅展示 P1/P2 告警。
      <template v-if="round.platform_alarms?.length">
        ｜ 平台级未归属告警 {{ round.platform_alarms.length }} 条
      </template>
      ｜ 微网监控告警窗口 近 {{ round.alarm_window?.days || 3 }} 天：窗口内
      {{ round.alarm_records?.length || 0 }} 条
      <template v-if="round.stale_alarms?.length">
        ｜ 窗口外历史未恢复 {{ round.stale_alarms.length }} 条
      </template>
    </p>

    <el-drawer v-model="drawerVisible" :title="drawerTitle" size="460px">
      <el-descriptions v-if="activeAlert" :column="1" border size="small">
        <el-descriptions-item label="园区">{{ activeAlert.park }}</el-descriptions-item>
        <el-descriptions-item label="平台">{{ activeAlert.platform }}</el-descriptions-item>
        <el-descriptions-item label="站点 ID">{{ activeAlert.site_id }}</el-descriptions-item>
        <el-descriptions-item label="来源模块">{{ moduleText(activeAlert) }}</el-descriptions-item>
        <el-descriptions-item label="规则编号">{{ activeAlert.rule }}</el-descriptions-item>
        <el-descriptions-item label="级别">
          {{ activeAlert.level }}（{{ LEVEL_CN[activeAlert.level] || "" }}）
        </el-descriptions-item>
        <el-descriptions-item label="状态">{{ activeAlert.status }}</el-descriptions-item>
        <el-descriptions-item label="发生时段">
          {{ activeAlert.evidence?.period || "—" }}
        </el-descriptions-item>
        <el-descriptions-item label="检出时间">{{ activeAlert.at }}</el-descriptions-item>
        <el-descriptions-item label="告警内容">{{ activeAlert.detail }}</el-descriptions-item>
      </el-descriptions>
      <div class="block-title">取证字段 evidence</div>
      <pre class="evidence">{{ drawerEvidence }}</pre>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import LoadCompareChart from "./components/LoadCompareChart.vue";
import {
  deleteMonitorDay,
  getMonitorDay,
  getMonitorDays,
  refetchMonitorDay,
} from "./api";

const LEVEL_RANK = { P1: 3, P2: 2, P3: 1 };
const LEVEL_CN = { P1: "紧急", P2: "重要", P3: "提示" };
const MODULE10_LABELS = { load: "负荷", pv: "光伏" };

const emptyRound = {
  round_id: "—",
  now: "—",
  data_mode: "",
  token_summary: "—",
  parks: [],
  alerts: [],
  stats: { with_data: 0, missing: 0, total: 0 },
  round_count: 0,
  alert_counts: { P1: 0, P2: 0, P3: 0 },
  open_count: 0,
  platform_alarms: [],
  alarm_window: { days: 3 },
  alarm_records: [],
  stale_alarms: [],
};

const round = ref(emptyRound);
const hasRound = ref(false);
const selectedSiteId = ref("");
const selectedPark8Id = ref("");
const drawerVisible = ref(false);
const activeAlert = ref(null);

/* ---------------- 按日删除 / 重新获取 ---------------- */

const formatDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const refDate = ref(formatDate(new Date()));
const dayStat = ref({ rounds: 0, alerts: 0, last_round_at: null });
const deleting = ref(false);
const refetching = ref(false);

const canDelete = computed(
  () => dayStat.value.rounds > 0 && !deleting.value && !refetching.value,
);
const canRefetch = computed(
  () => dayStat.value.rounds === 0 && !deleting.value && !refetching.value,
);
const deleteTip = computed(() =>
  dayStat.value.rounds > 0 ? "" : "该日期没有数据，无需删除",
);
const refetchTip = computed(() =>
  dayStat.value.rounds > 0 ? "该日期已有数据，请先删除后再重新获取" : "",
);

// 只允许最近 7 天（含今天）
const disabledRefDate = (date) => {
  const min = new Date();
  min.setHours(0, 0, 0, 0);
  min.setDate(min.getDate() - 6);
  const max = new Date();
  max.setHours(23, 59, 59, 999);
  return date < min || date > max;
};

const loadDayStat = async () => {
  try {
    const res = await getMonitorDays({ from: refDate.value, to: refDate.value });
    const row = res.data?.data?.days?.[0];
    dayStat.value = row || { rounds: 0, alerts: 0, last_round_at: null };
  } catch (error) {
    dayStat.value = { rounds: 0, alerts: 0, last_round_at: null };
  }
};

watch(refDate, () => {
  loadDayStat();
  loadRound();
});

const handleDeleteDay = async () => {
  try {
    await ElMessageBox.confirm(
      `将删除 ${refDate.value} 的全部盯盘数据（${dayStat.value.rounds} 轮 / ${dayStat.value.alerts} 条告警），数据库记录与快照文件同时删除，且不可恢复。`,
      "确认删除",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
    );
  } catch (error) {
    return;
  }
  deleting.value = true;
  try {
    const res = await deleteMonitorDay(refDate.value);
    const data = res.data?.data;
    ElMessage.success(
      `已删除 ${refDate.value}：${data?.rounds ?? 0} 轮 / ${data?.alerts ?? 0} 条告警`,
    );
    await Promise.all([loadDayStat(), loadRound()]);
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "删除失败");
  } finally {
    deleting.value = false;
  }
};

const handleRefetchDay = async () => {
  refetching.value = true;
  try {
    const res = await refetchMonitorDay(refDate.value);
    if (res.data?.success) {
      const data = res.data.data;
      ElMessage.success(
        `已重新获取 ${refDate.value}：园区 ${data?.parks ?? 0} 个，告警 ${data?.alerts ?? 0} 条`,
      );
      await Promise.all([loadDayStat(), loadRound()]);
    } else {
      ElMessage.error(res.data?.error || "重新获取失败");
    }
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "重新获取失败");
  } finally {
    refetching.value = false;
  }
};

/** 当前仍有效的告警（排除已恢复；P3 的 status 为“提示”，天然保留） */
const activeAlerts = computed(() =>
  round.value.alerts.filter((alert) => alert.status !== "已恢复"),
);

const counts = computed(() => {
  const result = { P1: 0, P2: 0, P3: 0 };
  activeAlerts.value.forEach((alert) => {
    if (result[alert.level] != null) result[alert.level] += 1;
  });
  return result;
});

const filterHint = computed(() =>
  selectedSiteId.value
    ? "已筛选 · 再次点击卡片取消"
    : "点击园区卡片可筛选告警",
);

const parkLevels = computed(() => {
  const map = {};
  activeAlerts.value.forEach((alert) => {
    const rank = LEVEL_RANK[alert.level] || 0;
    if (rank > (LEVEL_RANK[map[alert.site_id]] || 0)) {
      map[alert.site_id] = alert.level;
    }
  });
  return map;
});

const parkCards = computed(() =>
  round.value.parks.map((park) => {
    const level =
      parkLevels.value[park.site_id] ||
      (park.missing && park.missing.length ? "NA" : "OK");
    const cls =
      level === "NA" ? "is-missing" : level === "OK" ? "is-ok" : `is-${level.toLowerCase()}`;
    const label = level === "OK" ? "正常" : level === "NA" ? "缺失" : level;
    return { ...park, level, cls, label, pillCls: level };
  }),
);

const highParks = computed(() => {
  const ids = [
    ...new Set(
      activeAlerts.value
        .filter((alert) => alert.level === "P1" || alert.level === "P2")
        .map((alert) => alert.site_id),
    ),
  ];
  return ids
    .map((id) => {
      const park = round.value.parks.find((item) => item.site_id === id) || { name: id };
      const level = activeAlerts.value
        .filter(
          (alert) =>
            alert.site_id === id && (alert.level === "P1" || alert.level === "P2"),
        )
        .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level])[0].level;
      return { id, name: park.name, lv: level };
    })
    .sort((a, b) => LEVEL_RANK[b.lv] - LEVEL_RANK[a.lv]);
});

const alertLevel = ref("ALL");
const hideResolved = ref(true);
const alertPage = ref(1);
const ALERT_PAGE_SIZE = 20;

const alertRows = computed(() => {
  let list = round.value.alerts.filter(
    (alert) => alertLevel.value === "ALL" || alert.level === alertLevel.value,
  );
  if (hideResolved.value) {
    list = list.filter((alert) => alert.status !== "已恢复");
  }
  if (selectedSiteId.value) {
    list = list.filter((alert) => alert.site_id === selectedSiteId.value);
  }
  return list
    .slice()
    .sort(
      (a, b) =>
        LEVEL_RANK[b.level] - LEVEL_RANK[a.level] ||
        String(b.at).localeCompare(String(a.at)),
    );
});

const pagedAlertRows = computed(() => {
  const start = (alertPage.value - 1) * ALERT_PAGE_SIZE;
  return alertRows.value.slice(start, start + ALERT_PAGE_SIZE);
});

watch([alertLevel, hideResolved, selectedSiteId, () => round.value.round_id], () => {
  alertPage.value = 1;
});

const module10Rows = computed(() => {
  const rows = [];
  round.value.parks.forEach((park) => {
    if (!park.module10) return;
    Object.entries(MODULE10_LABELS).forEach(([key, label]) => {
      const info = park.module10[key];
      if (!info) return;
      rows.push({
        park: park.name,
        label,
        window: `${String(info.first || "").slice(11, 16)}–${String(info.last || "").slice(11, 16)}`,
        blank: `${info.blank}/${info.points}`,
        abnormal: Boolean(info.all_blank),
      });
    });
  });
  return rows;
});

const module10BadCount = computed(
  () => module10Rows.value.filter((row) => row.abnormal).length,
);

const parksWithModule8 = computed(() =>
  round.value.parks.filter((park) => park.module8 && park.module8.available),
);

const currentPark8 = computed(() => {
  const list = parksWithModule8.value;
  if (!list.length) return null;
  return list.find((park) => park.site_id === selectedPark8Id.value) || null;
});

// 进入页面 / 轮次刷新后，默认选中第一个有模块八数据的园区
watch(
  parksWithModule8,
  (list) => {
    if (!list.length) {
      selectedPark8Id.value = "";
      return;
    }
    if (!list.some((park) => park.site_id === selectedPark8Id.value)) {
      selectedPark8Id.value = list[0].site_id;
    }
  },
  { immediate: true },
);

const chartHours = computed(
  () => (currentPark8.value?.module8?.anchor2?.rows || []).map((row) => row.hour),
);
const chartToday = computed(() =>
  (currentPark8.value?.module8?.anchor2?.rows || []).map((row) => row.today ?? null),
);
const chartBaseline = computed(() =>
  (currentPark8.value?.module8?.anchor2?.rows || []).map((row) => row.other ?? null),
);

const predNote = computed(() => {
  const anchor1 = currentPark8.value?.module8?.anchor1;
  const anchor2 = currentPark8.value?.module8?.anchor2;
  if (!anchor1) return "";
  const pred = (anchor1.rows || [])
    .map((row) => `${row.slot} ${pct(row.pred_chg)}`)
    .join("；");
  const baseline = (anchor2?.baseline_dates || []).join("、") || "—";
  return `预测对比：${pred} ｜ 基线工作日：${baseline}`;
});

const drawerTitle = computed(() =>
  activeAlert.value
    ? `${activeAlert.value.level} · ${activeAlert.value.title}`
    : "告警详情",
);

const drawerEvidence = computed(() =>
  activeAlert.value
    ? JSON.stringify(activeAlert.value.evidence || {}, null, 2)
    : "",
);

const moduleText = (alert) => (alert.modules || [alert.module]).join(" / ");
const num = (value) => (value == null ? "—" : Number(value).toFixed(1));
const pct = (value) =>
  value == null
    ? "—"
    : `${value * 100 >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;

const toggleFilter = (siteId) => {
  selectedSiteId.value = selectedSiteId.value === siteId ? "" : siteId;
};

const openDrawer = (alert) => {
  activeAlert.value = alert;
  drawerVisible.value = true;
};

// 接口返回 null 表示服务器还没有任何轮次快照（等待计划任务执行），此时展示空态
const applyRound = (data) => {
  if (data) {
    round.value = data;
    hasRound.value = true;
    return;
  }
  round.value = emptyRound;
  hasRound.value = false;
};

// 按所选日期加载该日期最后一条轮次；该日期无数据则清空看板
const loadRound = async () => {
  try {
    const res = await getMonitorDay(refDate.value);
    if (res.data?.success) applyRound(res.data.data);
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "加载盯盘数据失败");
  }
};

onMounted(() => {
  loadRound();
  loadDayStat();
});
</script>

<style scoped>
.mg-monitor-page {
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

.round-meta {
  font-size: 12px;
  color: #6b7a8c;
}

.ref-date {
  width: 132px;
}

.empty-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px 14px;
  border: 1px solid #d8e3f4;
  border-radius: 8px;
  background: #f2f7ff;
  color: #3d5675;
  font-size: 13px;
  line-height: 1.6;
}

.empty-banner i {
  color: #2f6fd0;
  font-size: 15px;
  line-height: 1.5;
}

.empty-banner code {
  padding: 1px 4px;
  border-radius: 3px;
  background: #e3edfd;
  color: #1f4f9c;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-weight: 600;
  color: #1f2937;
}

.card-head .hint {
  font-size: 12px;
  font-weight: 400;
  color: #8a97a6;
}

.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  margin-bottom: 16px;
}

.kpis {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin-bottom: 14px;
}

.kpi b {
  display: block;
  font-size: 22px;
  line-height: 1.2;
  color: #1f2937;
}

.kpi b.p1 {
  color: #dc2626;
}

.kpi b.p2 {
  color: #ea580c;
}

.kpi b.p3 {
  color: #0891b2;
}

.kpi span {
  font-size: 12px;
  color: #8a97a6;
}

.park-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 10px;
}

.park-card {
  position: relative;
  padding: 10px 11px;
  border: 1px solid #e3e8ef;
  border-left: 4px solid #16a34a;
  border-radius: 9px;
  background: #fff;
  cursor: pointer;
  transition: all 0.15s;
}

.park-card:hover {
  box-shadow: 0 4px 12px rgba(16, 24, 40, 0.09);
  transform: translateY(-1px);
}

.park-card.active {
  box-shadow: 0 0 0 2px rgba(47, 111, 208, 0.35);
}

.park-card.is-p1 {
  border-left-color: #dc2626;
  background: #fef2f2;
}

.park-card.is-p2 {
  border-left-color: #ea580c;
  background: #fff7ed;
}

.park-card.is-p3 {
  border-left-color: #0891b2;
}

.park-card.is-missing {
  border-left-color: #9ca3af;
  background: #f9fafb;
}

.park-name {
  font-size: 13px;
  font-weight: 650;
  color: #1f2937;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.park-meta {
  margin-top: 3px;
  font-size: 11px;
  color: #8a97a6;
}

.pill {
  float: right;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
}

.pill.P1 {
  background: #dc2626;
  color: #fff;
}

.pill.P2 {
  background: #ea580c;
  color: #fff;
}

.pill.P3 {
  background: #e0f2fe;
  color: #0369a1;
}

.pill.OK {
  background: #dcfce7;
  color: #15803d;
}

.pill.NA {
  background: #f3f4f6;
  color: #6b7280;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.chip {
  padding: 4px 9px;
  border: 1px solid #e3e8ef;
  border-radius: 8px;
  background: #fff;
  font-size: 11px;
  color: #4b5563;
}

.chip.P1 {
  border-color: #fecaca;
  background: #fef2f2;
  color: #dc2626;
}

.chip.P2 {
  border-color: #fed7aa;
  background: #fff7ed;
  color: #ea580c;
}

.note {
  margin: 12px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: #8a97a6;
}

.section-card {
  margin-bottom: 16px;
}

.alert-tools {
  display: flex;
  align-items: center;
  gap: 10px;
}

.level-select {
  width: 118px;
}

.alert-pager {
  margin-top: 12px;
  justify-content: flex-end;
}

.level-tag {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 700;
}

.level-tag.P1 {
  background: #fef2f2;
  color: #dc2626;
}

.level-tag.P2 {
  background: #fff7ed;
  color: #ea580c;
}

.level-tag.P3 {
  background: #e0f2fe;
  color: #0369a1;
}

.alert-title {
  font-weight: 600;
  color: #1f2937;
}

.alert-detail {
  font-size: 12px;
  color: #8a97a6;
  line-height: 1.6;
}

.text-ok {
  color: #16a34a;
  font-size: 12px;
}

.text-muted {
  color: #9ca3af;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}

.block-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
}

.evidence {
  margin: 0;
  padding: 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e3e8ef;
  font-size: 12px;
  line-height: 1.6;
  color: #4b5563;
  white-space: pre-wrap;
  word-break: break-word;
}

.foot-note {
  margin: 0;
  padding: 0 4px 8px;
  font-size: 11px;
  line-height: 1.8;
  color: #8a97a6;
}

@media (max-width: 1180px) {
  .overview-grid,
  .two-col {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
