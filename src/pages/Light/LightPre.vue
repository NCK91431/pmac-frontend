<template>
    <main class="container my-4 flex-grow-1">
        <!-- 预测表单 -->
        <div class="card shadow-sm mb-4">
            <div class="card-header bg-white">
                <ul class="nav nav-tabs card-header-tabs">
                    <li class="nav-item">
                        <button
                            class="nav-link"
                            :class="{ active: activeTab === 'upload' }"
                            @click="switchTab('upload')"
                        >
                            <i class="bi bi-cloud-arrow-up me-2"></i>新建测算
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            class="nav-link"
                            :class="{ active: activeTab === 'history' }"
                            @click="onClickHistoryTab"
                        >
                            <i class="bi bi-clock-history me-2"></i>历史测算
                        </button>
                    </li>
                </ul>
            </div>
            <div class="card-body p-4">
                <ConfigSection
                    v-if="activeTab === 'upload'"
                    @submit="handleSubmit"
                    @new-predictiton="onNewPrediction"
                    :record="record"
                    :stage="stage"
                />
                <HistoryRecordsList
                    v-if="activeTab === 'history'"
                    :processingTasks="processingTasks"
                />
            </div>
        </div>

        <!-- 当前测算结果 -->
        <ResultSection
            v-if="activeTab == 'upload' && stage == 2"
            :record="record"
        />

        <!-- 历史记录详情 -->
        <template v-if="activeTab == 'history' && activeHistoryRecordId">
            <ConfigDisplay />
            <RecordDetail />
        </template>
    </main>
</template>

<script setup>
import { ref, inject, computed } from "vue";
import request from "@/utils/request";
import ConfigSection from "./ConfigSection/ConfigSection.vue";
import HistoryRecordsList from "./HistorySection/HistoryRecordsList.vue";
import ResultSection from "./ResultSection/ResultSection.vue";
import RecordDetail from "./HistorySection/RecordDetail.vue";
import ConfigDisplay from "./HistorySection/ConfigDisplay.vue";
import moment from "moment";
import { ElMessage, ElNotification, ElMessageBox } from "element-plus";
import { useRouter } from "vue-router";
import { useLightStore } from "@/store/light"; // 使用新的综合Store

const forecastStore = useLightStore(); // 使用新的综合Store

const activeHistoryRecordId = computed(
    () => forecastStore.activeHistoryRecordId
); //用户选中的某条负荷预测记录

const activeTab = computed(() => forecastStore.activeTab); // 从 store 获取标签状态

const record = computed(() => forecastStore.responseData); //后端返回的完整数据；
const stage = computed(() => forecastStore.stage); // 0:初始状态 1:处理中 2:处理完成

const user = inject("user"); //注入全局用户状态
const router = useRouter();

/* ---------------- 切换Tab -----------------*/
function switchTab(tabName) {
    forecastStore.setActiveTab(tabName); // 更新 store 状态
}
/* ---------------- 执行模型预测过程中 -----------------*/
const processingTasks = ref([]); //任务队列

async function handleSubmit(formData, loadFile, priceFile) {
    forecastStore.setStageOne(); // 设置为处理中状态 stage = 1
    const post_data = new FormData();

    // 添加所有表单数据
    Object.keys(formData).forEach((key) => {
        post_data.append(key, formData[key]);
    });
    // 添加两个文件
    post_data.append("load_file", loadFile);
    post_data.append("price_file", priceFile);

    // 如果有用户ID
    if (user.value) {
        post_data.append("user_id", user.value.id);
    }

    const now_moment = moment(new Date()).format("YYYY-MM-DD HH:mm");
    processingTasks.value.push(now_moment);
    try {
        // 调用算法预测
        const res = await request.post("/api/light_forecast", post_data, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
        forecastStore.setStageTwo(); // 确保状态为完成 stage = 2
        forecastStore.setCompleted(res.data); // 设置为完成状态 stage = 2
        if (res.data.success) {
            ElNotification({
                type: "success",
                title: "光储定容测算完成",
                message: "测算任务已完成，您可以查看结果",
            });
        }
    } catch (error) {
        forecastStore.setStageZero(); // 出错时重置状态 stage = 0
        if (error.response?.status === 400 || error.response?.status === 500) {
            console.log(error.response);
            ElMessageBox.alert(
                error.response.data.details,
                error.response.data.error,
                {
                    confirmButtonText: "知道了",
                    type: "warning",
                }
            );
        } else if (
            error.code === "ECONNABORTED" ||
            (error.message && /timeout/i.test(error.message))
        ) {
            ElMessage.error("测算超时，请稍后重试或联系管理员");
        } else {
            ElMessage.error(
                error.response?.data?.details ||
                    error.response?.data?.error ||
                    error.message ||
                    "测算请求失败，请稍后重试"
            );
        }
    } finally {
        // 隐藏加载状态
        processingTasks.value = []; //清空任务队列
    }
}

function onNewPrediction() {
    forecastStore.resetFileOnly(); // 只删除文件，保留表单配置
    forecastStore.setStageZero(); // 重置为初始状态
}

function onClickHistoryTab() {
    console.log(user.value);
    if (!user.value) {
        // 显示登录提示框
        ElMessageBox.confirm(
            "查看历史记录需要登录账号，是否立即登录？",
            "登录提示",
            {
                confirmButtonText: "去登录",
                cancelButtonText: "取消",
                type: "warning",
                customClass: "login-prompt-box",
                showClose: false,
                closeOnClickModal: false,
                closeOnPressEscape: false,
            }
        )
            .then(() => {
                // 用户点击确认，跳转到登录页面
                router.push("/login");
            })
            .catch(() => {
                // 用户取消，不执行任何操作
                // 可以重置为上传标签
                forecastStore.setActiveTab("upload");
            });
    } else {
        // 用户已登录或切换到上传标签，直接切换
        forecastStore.setActiveTab("history");
    }
}
</script>

<style lang="scss" scoped>
.card {
    border-radius: 8px;
    border: 1px solid #dee2e6;
}

.nav-tabs {
    border-bottom: none;

    .nav-link {
        padding: 12px 20px;
        color: #6c757d;
        font-weight: 500;

        &.active {
            color: #2c6fbb;
            background-color: transparent;
            border-bottom: 3px solid #2c6fbb;
        }

        &:hover:not(.active) {
            //   color: #0d6efd;
            color: #2c6fbb;
        }
    }
}
.login-prompt-box {
    .el-message-box__header {
        background-color: #f0f7ff;
        padding: 15px 20px;
        border-bottom: 1px solid #e4e7ed;
    }

    .el-message-box__title {
        color: #0d6efd;
        font-weight: 600;
    }

    .el-message-box__content {
        padding: 20px;
        font-size: 16px;
    }

    .el-message-box__btns {
        padding: 10px 20px 20px;
        text-align: center;

        .el-button {
            padding: 10px 25px;
            border-radius: 6px;

            &:first-child {
                background-color: #0d6efd;
                border-color: #0d6efd;

                &:hover {
                    background-color: #0b5ed7;
                    border-color: #0b5ed7;
                }
            }
        }
    }
}
</style>
