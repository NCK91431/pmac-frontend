<template>
  <div class="contract-upload-page">
    <PageHeader
      title="合同上传"
      subtitle="上传零售交易合同 PDF，识别附件一「双方签署信息」"
      icon="bi bi-cloud-arrow-up"
    />

    <el-card shadow="never" class="upload-card" :class="{ 'is-locked': busy }">
      <el-upload
        drag
        accept=".pdf"
        :auto-upload="false"
        :show-file-list="false"
        :disabled="uploading || busy"
        :on-change="handleFileChange"
      >
        <i class="bi bi-file-earmark-pdf upload-icon" />
        <div class="el-upload__text">将合同 PDF 拖到此处，或<em>点击选择</em></div>
        <template #tip>
          <div class="el-upload__tip">
            {{ busy ? "识别进行中，完成后再上传下一份合同" : "仅支持 PDF，单个文件不超过 20MB；识别完成后需人工确认才入库" }}
          </div>
        </template>
      </el-upload>
    </el-card>

    <el-card v-if="tasks.length" shadow="never" class="task-card">
      <template #header>
        <div class="task-header">
          <span>识别任务</span>
          <el-button link type="primary" @click="goList">去合同列表</el-button>
        </div>
      </template>

      <div v-for="task in tasks" :key="task.upload_id" class="task-item">
        <div class="task-main">
          <div class="task-name">{{ task.file_name }}</div>
          <el-tag :type="statusTagType(task.status)" size="small">
            {{ statusLabel(task.status) }}
          </el-tag>
        </div>

        <div v-if="isActive(task.status)" class="task-progress">
          <el-progress
            :percentage="100"
            :indeterminate="true"
            :show-text="false"
            :stroke-width="6"
          />
          <span class="progress-tip">
            {{ task.status === "pending" ? "排队中，即将开始识别…" : "正在识别附件一「双方签署信息」，请稍候…" }}
          </span>
          <div class="task-actions">
            <el-button size="small" @click="handleCancel(task)">取消识别</el-button>
          </div>
        </div>

        <div v-if="task.error_message" class="task-error">{{ task.error_message }}</div>

        <div v-if="task.status === 'failed'" class="task-actions">
          <el-button size="small" :disabled="busy" @click="handleRetry(task)">
            重新识别
          </el-button>
          <el-button size="small" :disabled="busy" @click="handleCancel(task)">
            取消
          </el-button>
        </div>

        <div v-if="task.status === 'success'" class="task-preview">
          <ContractDetailContent :contract="task.extracted" />
          <div class="preview-actions">
            <span v-if="missingFields(task).length" class="preview-hint">
              缺少{{ missingFields(task).join("、") }}，无法入库
            </span>
            <el-button size="small" :disabled="busy" @click="handleCancel(task)">
              取消入库
            </el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="busy || missingFields(task).length > 0"
              @click="handleConfirm(task)"
            >
              确认入库
            </el-button>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import ContractDetailContent from "./components/ContractDetailContent.vue";
import {
  createUpload,
  getUpload,
  retryUpload,
  confirmUpload,
  cancelUpload,
} from "./api";

const router = useRouter();

const tasks = ref([]);
const uploading = ref(false);

let timer = null;

const STATUS_LABELS = {
  pending: "排队中",
  processing: "识别中",
  success: "识别完成",
  failed: "识别失败",
  cancelled: "已取消",
  confirmed: "已入库",
};

const STATUS_TAG_TYPES = {
  pending: "info",
  processing: "warning",
  success: "success",
  failed: "danger",
  cancelled: "info",
  confirmed: "success",
};

const statusLabel = (status) => STATUS_LABELS[status] || status;
const statusTagType = (status) => STATUS_TAG_TYPES[status] || "info";

const isActive = (status) => status === "pending" || status === "processing";

/* 有任务在识别时，除「取消识别」外其他操作一律锁住 */
const busy = computed(() => tasks.value.some((item) => isActive(item.status)));

const missingFields = (task) => {
  const data = task.extracted || {};
  const missing = [];
  if (!data.customer_code) missing.push("电力用户编码");
  if (!data.valid_from) missing.push("合同有效期起");
  if (!data.valid_to) missing.push("合同有效期止");
  return missing;
};

const stopPolling = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

const startPolling = () => {
  stopPolling();
  timer = setInterval(async () => {
    const active = tasks.value.filter((item) => isActive(item.status));
    if (!active.length) {
      stopPolling();
      return;
    }
    await Promise.all(
      active.map(async (task) => {
        try {
          const res = await getUpload(task.upload_id);
          const data = res.data?.data || {};
          Object.assign(task, {
            status: data.status,
            error_message: data.error_message,
            extracted: data.extracted,
          });
        } catch (error) {
          task.status = "failed";
          task.error_message =
            error.response?.data?.error || "查询识别状态失败";
        }
      })
    );
    if (!tasks.value.some((item) => isActive(item.status))) stopPolling();
  }, 2000);
};

const handleFileChange = async (uploadFile) => {
  if (busy.value) return;
  const file = uploadFile?.raw;
  if (!file) return;
  if (!/\.pdf$/i.test(file.name)) {
    ElMessage.error("仅支持 PDF 文件");
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    ElMessage.error("合同文件不能超过 20MB");
    return;
  }

  uploading.value = true;
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await createUpload(formData);
    const data = res.data?.data || {};
    tasks.value.unshift({
      upload_id: data.upload_id,
      file_name: file.name,
      status: data.status || "pending",
      error_message: "",
      extracted: null,
    });
    startPolling();
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "上传合同失败");
  } finally {
    uploading.value = false;
  }
};

const handleConfirm = async (task) => {
  if (!task || busy.value) return;
  try {
    await confirmUpload(task.upload_id);
    task.status = "confirmed";
    task.error_message = "";
    ElMessage.success("合同已入库");
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "确认入库失败");
  }
};

const removeTask = (uploadId) => {
  tasks.value = tasks.value.filter((item) => item.upload_id !== uploadId);
};

const handleCancel = async (task) => {
  if (!task) return;
  try {
    await cancelUpload(task.upload_id);
    removeTask(task.upload_id);
    ElMessage.success("已取消");
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "取消失败");
  }
};

const handleRetry = async (task) => {
  if (busy.value) return;
  try {
    await retryUpload(task.upload_id);
    task.status = "pending";
    task.error_message = "";
    startPolling();
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "重试失败");
  }
};

const goList = () => router.push("/retail-contracts");

onUnmounted(stopPolling);
</script>

<style scoped>
.contract-upload-page {
  padding: 16px;
}
.upload-card {
  margin-bottom: 16px;
}
.upload-card.is-locked {
  opacity: 0.7;
}
.upload-icon {
  font-size: 40px;
  color: #c0c4cc;
  margin-bottom: 8px;
  display: block;
}
.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.task-item {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 12px;
}
.task-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.task-name {
  font-size: 13px;
  color: #303133;
  word-break: break-all;
}
.task-progress {
  margin-top: 12px;
  padding: 12px;
  background: #f5f7fa;
  border-radius: 4px;
}
.progress-tip {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
}
.task-error {
  margin-top: 8px;
  font-size: 12px;
  color: #f56c6c;
}
.task-actions {
  margin-top: 10px;
  display: flex;
  gap: 8px;
}
.task-preview {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #ebeef5;
}
.preview-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.preview-hint {
  font-size: 12px;
  color: #f56c6c;
}
</style>
