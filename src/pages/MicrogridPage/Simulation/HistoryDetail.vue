<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <div class="page-container">
            <section class="detail-hero">
                <div class="detail-row">
                    <button class="btn-back" @click="goBack">
                        <i class="bi bi-arrow-left"></i>返回历史记录
                    </button>
                    <div class="detail-meta" v-if="detail">
                        <span class="pill">任务 #{{ detail.id }}</span>
                        <span class="pill">{{ detail.name }}</span>
                        <span class="pill">{{ detail.createdAt }}</span>
                        <span class="status-tag" :class="detail.status">{{ statusText }}</span>
                        <span class="demo-badge"><i class="bi bi-eye"></i>演示数据</span>
                    </div>
                </div>
            </section>

            <section class="detail-section">
                <div class="detail-container">
                    <!-- 成功：完整报告 -->
                    <ReportView v-if="detail && detail.report" :report="detail.report" />

                    <!-- 测算中 -->
                    <div class="state-panel" v-else-if="detail && detail.status === 'running'">
                        <div class="spinner"></div>
                        <h3>测算中</h3>
                        <p>任务 #{{ detail.id }} 正在执行 MINLP 优化调度测算，完成后可在此查看报告。</p>
                        <button class="btn btn-primary" @click="goBack">返回列表</button>
                    </div>

                    <!-- 失败 -->
                    <div class="state-panel fail" v-else-if="detail && detail.status === 'failed'">
                        <i class="bi bi-exclamation-triangle-fill"></i>
                        <h3>测算失败</h3>
                        <p>{{ detail.failReason || "未知原因" }}</p>
                        <div class="state-actions">
                            <button class="btn btn-primary" @click="goNew">重新测算</button>
                            <button class="btn btn-outline" @click="goBack">返回列表</button>
                        </div>
                    </div>

                    <!-- 不存在 -->
                    <div class="state-panel fail" v-else>
                        <i class="bi bi-question-circle"></i>
                        <h3>记录不存在</h3>
                        <p>未找到该任务的测算记录。</p>
                        <button class="btn btn-primary" @click="goBack">返回列表</button>
                    </div>
                </div>
            </section>

            <SiteFooter />
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import SiteFooter from "../components/SiteFooter.vue";
import ReportView from "./ReportView.vue";
import { getHistoryDetail } from "./historyMock";

const route = useRoute();
const router = useRouter();

const detail = computed(() => getHistoryDetail(route.params.id));
const statusText = computed(
    () => ({ success: "成功", running: "测算中", failed: "失败" }[detail.value?.status] || "")
);

const goBack = () => router.push("/microgrid/simulation/history");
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
.detail-hero {
    padding: 90px 40px 20px;
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}
.detail-row {
    max-width: 1200px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
}
.btn-back {
    border: 1px solid #dbe4f0;
    background: #fff;
    color: #13294b;
    border-radius: 10px;
    padding: 9px 16px;
    font-size: 0.92rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}
.btn-back:hover {
    border-color: #0066ff;
    color: #0066ff;
}
.detail-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}
.pill {
    padding: 5px 14px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid #e2e8f0;
    color: #475569;
    font-size: 0.85rem;
}
.status-tag {
    padding: 5px 14px;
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
.demo-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 14px;
    border-radius: 999px;
    font-size: 0.82rem;
    color: #b45309;
    background: rgba(251, 191, 36, 0.15);
    border: 1px solid rgba(251, 191, 36, 0.45);
}
.detail-section {
    padding: 30px 40px 60px;
}
.detail-container {
    max-width: 1200px;
    margin: 0 auto;
}

/* 状态面板 */
.state-panel {
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.95);
    border-radius: 18px;
    padding: 70px 30px;
    text-align: center;
    color: #475569;
    box-shadow: 0 14px 36px -20px rgba(0, 60, 130, 0.3);
}
.state-panel h3 {
    color: #13294b;
    margin: 14px 0 8px;
}
.state-panel > i {
    font-size: 2.4rem;
    color: #dc2626;
}
.state-actions {
    display: flex;
    justify-content: center;
    gap: 12px;
    margin-top: 18px;
}
.spinner {
    width: 44px;
    height: 44px;
    margin: 0 auto;
    border: 4px solid rgba(0, 102, 255, 0.15);
    border-top-color: #0066ff;
    border-radius: 50%;
    animation: spin 0.9s linear infinite;
}
@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}
.btn {
    border: none;
    border-radius: 12px;
    padding: 11px 22px;
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    margin-top: 14px;
}
.btn-primary {
    color: #fff;
    background: linear-gradient(135deg, #0066ff, #00b4ff);
}
.btn-outline {
    color: #13294b;
    background: #fff;
    border: 1px solid #dbe4f0;
}

@media (max-width: 900px) {
    .detail-hero {
        padding: 80px 20px 16px;
    }
    .detail-section {
        padding: 20px;
    }
}
</style>
