<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <div class="page-container">
            <!-- 页头 -->
            <section class="his-hero">
                <div class="hero-row">
                    <div>
                        <h1 class="hero-title">历史<span class="gradient-text">测算记录</span></h1>
                        <p class="hero-subtitle">全部收益模拟任务一目了然，点击查看完整测算报告</p>
                    </div>
                    <div class="hero-actions">
                        <span class="demo-badge"><i class="bi bi-eye"></i>演示数据</span>
                        <button class="btn btn-primary btn-glow" @click="goNew">
                            <i class="bi bi-plus-lg"></i>新建测算
                        </button>
                    </div>
                </div>
            </section>

            <!-- 统计 -->
            <section class="his-section">
                <div class="his-container">
                    <div class="stat-grid">
                        <div class="stat-card">
                            <div class="stat-num">{{ stats.total }}</div>
                            <div class="stat-label">累计测算</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-num success">{{ stats.success }}</div>
                            <div class="stat-label">成功完成</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-num">{{ money(stats.totalIncrement) }}</div>
                            <div class="stat-label">累计新增收益（元）</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-num">{{ stats.avgDuration }}s</div>
                            <div class="stat-label">平均测算耗时</div>
                        </div>
                    </div>

                    <!-- 筛选 -->
                    <div class="filter-bar">
                        <div class="filter-item grow">
                            <i class="bi bi-search"></i>
                            <input v-model="keyword" placeholder="搜索站点名称" />
                        </div>
                        <select v-model="statusFilter" class="filter-item">
                            <option value="">全部状态</option>
                            <option value="success">成功</option>
                            <option value="running">测算中</option>
                            <option value="failed">失败</option>
                        </select>
                        <input v-model="dateFrom" type="date" class="filter-item" />
                        <span class="filter-sep">至</span>
                        <input v-model="dateTo" class="filter-item" type="date" />
                    </div>

                    <!-- 列表 -->
                    <div class="table-card">
                        <table class="his-table" v-if="pagedRecords.length">
                            <thead>
                                <tr>
                                    <th>任务</th>
                                    <th>站点名称</th>
                                    <th>测算天数</th>
                                    <th>储能规模</th>
                                    <th>新增收益</th>
                                    <th>耗时</th>
                                    <th>状态</th>
                                    <th>创建时间</th>
                                    <th>操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="item in pagedRecords" :key="item.id">
                                    <td class="mono">#{{ item.id }}</td>
                                    <td class="site">{{ item.name }}</td>
                                    <td>{{ item.days }} 天</td>
                                    <td>{{ item.powerKw }} kW / {{ item.energyKwh }} kWh</td>
                                    <td>
                                        <span v-if="item.status === 'success'" class="increment">
                                            +{{ money(incrementOf(item)) }} 元
                                        </span>
                                        <span v-else class="muted">—</span>
                                    </td>
                                    <td>
                                        <span v-if="item.durationSeconds">{{ item.durationSeconds }}s</span>
                                        <span v-else class="muted">—</span>
                                    </td>
                                    <td>
                                        <span class="status-tag" :class="item.status">
                                            {{ statusText(item.status) }}
                                        </span>
                                    </td>
                                    <td class="mono">{{ item.createdAt }}</td>
                                    <td>
                                        <button class="btn-view" @click="goDetail(item.id)">
                                            查看<i class="bi bi-arrow-right"></i>
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div class="empty-state" v-else>
                            <i class="bi bi-inbox"></i>
                            <p>没有符合条件的测算记录</p>
                            <button class="btn btn-primary" @click="goNew">立即开始测算</button>
                        </div>
                    </div>

                    <!-- 分页 -->
                    <div class="pager" v-if="totalPages > 1">
                        <button :disabled="page === 1" @click="page--">
                            <i class="bi bi-chevron-left"></i>
                        </button>
                        <span>{{ page }} / {{ totalPages }}</span>
                        <button :disabled="page === totalPages" @click="page++">
                            <i class="bi bi-chevron-right"></i>
                        </button>
                    </div>
                </div>
            </section>

            <SiteFooter />
        </div>
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import SiteFooter from "../components/SiteFooter.vue";
import { historyRecords, getHistoryDetail } from "./historyMock";

const router = useRouter();

const keyword = ref("");
const statusFilter = ref("");
const dateFrom = ref("");
const dateTo = ref("");
const page = ref(1);
const PAGE_SIZE = 5;

const stats = computed(() => {
    const success = historyRecords.filter((r) => r.status === "success");
    const totalIncrement = success.reduce((sum, r) => sum + incrementOf(r), 0);
    const durations = success.map((r) => r.durationSeconds);
    const avgDuration = durations.length
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0;
    return {
        total: historyRecords.length,
        success: success.length,
        totalIncrement,
        avgDuration,
    };
});

/* 成功记录的新增收益从模拟报告中读取，保证与详情页一致 */
function incrementOf(record) {
    if (record.status !== "success") return 0;
    const detail = getHistoryDetail(record.id);
    return detail?.report?.metrics?.increment_yuan || 0;
}

const filteredRecords = computed(() =>
    historyRecords.filter((item) => {
        if (keyword.value && !item.name.includes(keyword.value.trim())) return false;
        if (statusFilter.value && item.status !== statusFilter.value) return false;
        const date = item.createdAt.slice(0, 10);
        if (dateFrom.value && date < dateFrom.value) return false;
        if (dateTo.value && date > dateTo.value) return false;
        return true;
    })
);

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRecords.value.length / PAGE_SIZE)));
const pagedRecords = computed(() =>
    filteredRecords.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
);

watch([keyword, statusFilter, dateFrom, dateTo], () => (page.value = 1));

const statusText = (s) => ({ success: "成功", running: "测算中", failed: "失败" }[s] || s);
const money = (v) => Number(v || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const goDetail = (id) => router.push(`/microgrid/simulation/history/${id}`);
const goNew = () => router.push("/microgrid/simulation");
</script>

<style scoped>
.microgrid-page {
    min-height: 100vh;
}
/* 内容层需高于固定背景（z-index: 1），否则整页被白色背景盖住 */
.page-container {
    position: relative;
    z-index: 10;
}
.his-hero {
    padding: 100px 40px 30px;
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}
.hero-row {
    max-width: 1200px;
    margin: 0 auto;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    flex-wrap: wrap;
}
.hero-title {
    font-size: 2.6rem;
    font-weight: 800;
    color: #13294b;
    margin-bottom: 10px;
}
.gradient-text {
    background: linear-gradient(135deg, #0066ff, #00b4ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}
.hero-subtitle {
    color: #475569;
    margin: 0;
}
.hero-actions {
    display: flex;
    align-items: center;
    gap: 14px;
}
.demo-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 0.85rem;
    color: #b45309;
    background: rgba(251, 191, 36, 0.15);
    border: 1px solid rgba(251, 191, 36, 0.45);
}
.btn {
    border: none;
    border-radius: 12px;
    padding: 12px 22px;
    font-size: 0.98rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
}
.btn-primary {
    color: #fff;
    background: linear-gradient(135deg, #0066ff, #00b4ff);
    box-shadow: 0 8px 20px -8px rgba(0, 102, 255, 0.6);
}
.btn-primary:hover {
    transform: translateY(-1px);
}
.his-section {
    padding: 30px 40px 60px;
}
.his-container {
    max-width: 1200px;
    margin: 0 auto;
}

/* 统计卡 */
.stat-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 18px;
    margin-bottom: 24px;
}
.stat-card {
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 16px;
    padding: 20px 22px;
    box-shadow: 0 10px 30px -18px rgba(0, 60, 130, 0.25);
}
.stat-num {
    font-size: 1.7rem;
    font-weight: 800;
    color: #13294b;
    font-variant-numeric: tabular-nums;
}
.stat-num.success {
    color: #059669;
}
.stat-label {
    margin-top: 4px;
    font-size: 0.88rem;
    color: #64748b;
}

/* 筛选 */
.filter-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 18px;
}
.filter-item {
    border: 1px solid #dbe4f0;
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 0.92rem;
    background: #fff;
    color: #13294b;
    outline: none;
}
.filter-item:focus {
    border-color: #0066ff;
}
.filter-item.grow {
    flex: 1;
    min-width: 220px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: #94a3b8;
}
.filter-item.grow input {
    border: none;
    outline: none;
    flex: 1;
    font-size: 0.95rem;
    color: #13294b;
    background: transparent;
}
.filter-sep {
    color: #94a3b8;
}

/* 表格 */
.table-card {
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.95);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 0 14px 36px -20px rgba(0, 60, 130, 0.3);
}
.his-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92rem;
}
.his-table th {
    text-align: left;
    padding: 14px 16px;
    background: rgba(240, 245, 254, 0.8);
    color: #475569;
    font-weight: 600;
    white-space: nowrap;
}
.his-table td {
    padding: 14px 16px;
    border-top: 1px solid #eef2f7;
    color: #1e293b;
    white-space: nowrap;
}
.his-table tbody tr:hover {
    background: rgba(0, 102, 255, 0.04);
}
.mono {
    font-variant-numeric: tabular-nums;
    color: #64748b;
}
.site {
    font-weight: 600;
    color: #13294b;
}
.increment {
    color: #059669;
    font-weight: 700;
}
.muted {
    color: #cbd5e1;
}
.status-tag {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 0.82rem;
    font-weight: 600;
}
.status-tag.success {
    color: #059669;
    background: rgba(16, 185, 129, 0.12);
}
.status-tag.running {
    color: #2563eb;
    background: rgba(37, 99, 235, 0.1);
}
.status-tag.failed {
    color: #dc2626;
    background: rgba(239, 68, 68, 0.1);
}
.btn-view {
    border: 1px solid rgba(0, 102, 255, 0.35);
    background: #fff;
    color: #0066ff;
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 0.86rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.btn-view:hover {
    background: rgba(0, 102, 255, 0.08);
}

/* 空状态 */
.empty-state {
    padding: 70px 20px;
    text-align: center;
    color: #94a3b8;
}
.empty-state i {
    font-size: 2.6rem;
    display: block;
    margin-bottom: 12px;
}
.empty-state .btn {
    margin-top: 14px;
}

/* 分页 */
.pager {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    margin-top: 20px;
    color: #64748b;
}
.pager button {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    border: 1px solid #dbe4f0;
    background: #fff;
    color: #13294b;
    cursor: pointer;
}
.pager button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

@media (max-width: 900px) {
    .stat-grid {
        grid-template-columns: repeat(2, 1fr);
    }
    .his-hero {
        padding: 80px 20px 20px;
    }
    .his-section {
        padding: 20px;
    }
    .table-card {
        overflow-x: auto;
    }
}
</style>
