<template>
  <div class="microgrid-page">
    <AnimatedBackground />
    <div class="page-container">
      <!-- 页头 -->
      <section class="sim-hero">
        <h1 class="hero-title">
          微电网<span class="gradient-text">收益模拟</span>
        </h1>
        <p class="hero-subtitle">
          填写储能参数并上传电费单与负荷数据，一键测算储能优化调度的收益提升
        </p>
        <div class="hero-actions">
          <button class="btn btn-outline hero-link" @click="goHistory">
            <i class="bi bi-clock-history"></i>历史测算记录
          </button>
        </div>
      </section>

      <!-- 步骤条 -->
      <section class="mg-section steps-section">
        <div class="mg-container">
          <div class="steps-bar">
            <div
              v-for="(s, i) in steps"
              :key="s.title"
              class="step-item"
              :class="{
                done: activeStep > i + 1,
                active: activeStep === i + 1,
              }"
            >
              <div class="step-index">
                <i v-if="activeStep > i + 1" class="bi bi-check-lg"></i>
                <span v-else>{{ i + 1 }}</span>
              </div>
              <div class="step-copy">
                <div class="step-name">{{ s.title }}</div>
                <div class="step-hint">{{ s.hint }}</div>
              </div>
              <i
                v-if="i < steps.length - 1"
                class="bi bi-chevron-right step-arrow"
              ></i>
            </div>
          </div>
        </div>
      </section>

      <!-- Step 1 参数配置 -->
      <section class="mg-section" id="sim-params">
        <div class="mg-container">
          <h2 class="mg-title">
            STEP 1 · <span class="gradient-text">参数配置</span>
          </h2>
          <p class="mg-subtitle">储能与电价参数，默认值可参考示例站点</p>
          <div class="panel">
            <div class="form-grid">
              <div class="form-item" v-for="f in fields" :key="f.key">
                <label class="form-label">{{ f.label }}</label>
                <select
                  v-if="f.type === 'select'"
                  v-model="form[f.key]"
                  class="form-input"
                >
                  <option
                    v-for="opt in f.options"
                    :key="opt.value"
                    :value="opt.value"
                  >
                    {{ opt.label }}
                  </option>
                </select>
                <input
                  v-else
                  v-model="form[f.key]"
                  class="form-input"
                  type="number"
                  :step="f.step || 'any'"
                  :min="f.min"
                  :max="f.max"
                />
              </div>
            </div>
            <div class="check-row">
              <label class="check-item">
                <input type="checkbox" v-model="form.allowPooling" />
                <span>多路市电共同结算，且允许按汇总功率互济优化</span>
              </label>
              <label class="check-item">
                <input type="checkbox" v-model="form.dailyTerminal" />
                <span>每日末 SOC 回到日初 SOC</span>
              </label>
            </div>
            <div class="check-row">
              <div class="check-title">
                <i class="bi bi-clipboard-check"></i>
                数据处理确认
                <span>数据异常时算法要求显式确认，未勾选可能返回 422</span>
              </div>
              <label class="check-item">
                <input
                  type="checkbox"
                  v-model="confirmations.use_common_date_range"
                />
                <span>多路数据按共同日期范围测算</span>
              </label>
            </div>
            <p class="form-tip">
              容量从收资表自动读取；已确认站点优先使用记忆参数。<br />
              不将变压器kVA直接视为市电kW上限。
            </p>
            <button
              class="btn btn-primary btn-glow save-btn"
              @click="saveParams"
            >
              保存参数
            </button>
            <p class="status-tip" v-if="saveTip">
              <i class="bi bi-check-circle-fill"></i>{{ saveTip }}
            </p>
          </div>
        </div>
      </section>

      <!-- Step 2 上传资料 -->
      <section class="mg-section section-alt" id="sim-upload">
        <div class="mg-container">
          <h2 class="mg-title">
            STEP 2 · <span class="gradient-text">上传资料</span>
          </h2>
          <p class="mg-subtitle">
            电费单自动识别平段电价并回填参数；负荷数据包由算法服务读取并测算
          </p>
          <div class="sample-bar">
            <div class="sample-info">
              <i class="bi bi-folder2-open"></i>
              <div>
                <strong>数据资料示例</strong>
                <p>首次使用建议先查看示例电费单、下载负荷数据示例，确认格式</p>
              </div>
            </div>
            <div class="sample-links">
              <a
                class="sample-link"
                :href="SAMPLE_BILL_VIEW_URL"
                target="_blank"
                rel="noopener"
              >
                <i class="bi bi-eye"></i>查看电费单示例
              </a>
              <button
                class="sample-link"
                type="button"
                :disabled="!!sampleLoading"
                @click="downloadSample"
              >
                <i class="bi bi-download"></i>
                {{ sampleLoading === "zip" ? "下载中…" : "下载负荷数据示例（ZIP）" }}
              </button>
              <span class="sample-tip" v-if="sampleTip">{{ sampleTip }}</span>
            </div>
          </div>
          <div class="upload-grid">
            <!-- 电费单图片 -->
            <div class="upload-card" :class="{ filled: billFile }">
              <div class="upload-head">
                <div class="upload-icon"><i class="bi bi-receipt"></i></div>
                <div>
                  <h3 class="upload-title">电费单图片</h3>
                  <p class="upload-desc">
                    仅支持上传 1 张 JPG / PNG（≤5MB），上传后自动识别平段电价
                  </p>
                </div>
              </div>
              <div class="bill-preview" v-if="billPreview">
                <img :src="billPreview" alt="电费单预览" />
              </div>

              <div
                class="recognize-state"
                v-if="recognition.status === 'parsing'"
              >
                <i class="bi bi-arrow-repeat spin"></i>
                <span>正在识别电费单平段电价…</span>
              </div>
              <div
                class="recognize-state error"
                v-else-if="recognition.status === 'failed'"
              >
                <i class="bi bi-exclamation-triangle-fill"></i>
                <span>{{ recognition.error }}</span>
                <button
                  class="link-btn"
                  v-if="billFile"
                  @click="sim.recognizeBill()"
                >
                  重新识别
                </button>
              </div>
              <div
                class="recognize-result"
                v-else-if="recognition.status === 'success'"
              >
                <div class="recognize-summary">
                  <span>电能电费(平)</span>
                  <strong>{{
                    formatPrice(recognition.result.energy_price_flat)
                  }}</strong>
                </div>
                <table class="bill-table">
                  <thead>
                    <tr>
                      <th>项目</th>
                      <th>电价（元/kWh）</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="(row, i) in billPriceRows"
                      :key="`${row.item_name}-${i}`"
                    >
                      <td>{{ row.item_name }}</td>
                      <td>{{ formatPrice(row.price) }}</td>
                    </tr>
                  </tbody>
                </table>
                <div class="recognize-summary total">
                  <span>平段电价合计</span>
                  <strong>{{
                    formatPrice(recognition.result.flat_total_price)
                  }}</strong>
                </div>
                <p class="recognize-backfill">
                  <i class="bi bi-check-circle-fill"></i>
                  已回填 STEP 1：用户平段电价、平衡机制平段基准价
                </p>
              </div>

              <label class="upload-drop" v-if="!billFile">
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  @change="onBillChange"
                />
                <i class="bi bi-cloud-arrow-up"></i>
                <span>点击选择电费单图片</span>
              </label>
              <p class="upload-status" v-if="billFile">
                <i class="bi bi-check-circle-fill"></i>已上传 1 张：{{
                  billFile.name
                }}
                <button class="link-btn danger" @click="removeBill">
                  移除
                </button>
              </p>
            </div>

            <!-- 负荷数据 ZIP -->
            <div class="upload-card" :class="{ filled: zipFile }">
              <div class="upload-head">
                <div class="upload-icon green">
                  <i class="bi bi-file-earmark-zip"></i>
                </div>
                <div>
                  <h3 class="upload-title">负荷监测数据包</h3>
                  <p class="upload-desc">
                    仅支持上传 1 个
                    .zip（≤100MB），内容由算法服务读取，本站不解压、不校验结构
                  </p>
                </div>
              </div>
              <div class="excel-preview" v-if="zipFile">
                <div class="excel-row">
                  <i class="bi bi-file-earmark-zip"></i>
                  <div class="excel-meta">
                    <div class="excel-name">{{ zipFile.name }}</div>
                    <div class="excel-size">
                      {{ formatSize(zipFile.size) }} · 上传后由算法服务读取
                    </div>
                  </div>
                </div>
              </div>
              <label class="upload-drop" v-if="!zipFile">
                <input type="file" accept=".zip" @change="onZipChange" />
                <i class="bi bi-cloud-arrow-up"></i>
                <span>点击选择负荷监测数据包（ZIP）</span>
              </label>
              <p class="upload-status" v-if="zipFile">
                <i class="bi bi-check-circle-fill"></i>已上传 1 个：{{
                  zipFile.name
                }}
                <button class="link-btn danger" @click="removeZip">移除</button>
              </p>
              <p class="upload-status error" v-if="zipTip">
                <i class="bi bi-exclamation-triangle-fill"></i>{{ zipTip }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Step 3 生成报告 -->
      <section class="mg-section" id="sim-report">
        <div class="mg-container">
          <h2 class="mg-title">
            STEP 3 · <span class="gradient-text">收益报告</span>
          </h2>
          <p class="mg-subtitle">生成后可查看完整测算明细，并支持打印留档</p>

          <div
            class="generate-bar"
            v-if="task.status === 'idle' || task.status === 'submitting'"
          >
            <button
              class="btn btn-primary btn-glow"
              @click="generateReport"
              :disabled="!canGenerate"
            >
              <i class="bi bi-stars"></i>
              {{ task.status === "submitting" ? "上传中..." : "生成收益报告" }}
            </button>
            <p class="generate-tip" v-if="generateTip">
              <i class="bi bi-info-circle"></i>{{ generateTip }}
            </p>
          </div>

          <div class="processing-panel" v-else-if="task.status === 'running'">
            <div class="processing-spinner"></div>
            <h3 class="processing-title">算法测算中</h3>
            <p class="processing-desc">
              已提交负荷数据包（任务 #{{ task.id }}），正在执行 MINLP
              优化调度测算，最长约 40 分钟，请稍候…
            </p>
            <p class="processing-time">已用时 {{ task.elapsed }} 秒</p>
          </div>

          <template v-else-if="task.status === 'success'">
            <div class="report-toolbar">
              <span class="done-tip">
                <i class="bi bi-check-circle-fill"></i>报告已生成（任务 #{{
                  task.id
                }}）
              </span>
              <div class="toolbar-btns">
                <button class="btn btn-outline" @click="resetReport">
                  重新测算
                </button>
                <button class="btn btn-outline" @click="printReport">
                  <i class="bi bi-printer"></i>打印报告
                </button>
              </div>
            </div>

            <ReportView ref="reportRef" :report="task.report" />
          </template>

          <div class="fail-panel" v-if="task.status === 'failed'">
            <i class="bi bi-exclamation-triangle-fill"></i>
            <div>
              <h3>测算失败</h3>
              <p>{{ task.errorMessage }}</p>
            </div>
            <button class="btn btn-outline" @click="generateReport">
              重新测算
            </button>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import SiteFooter from "../components/SiteFooter.vue";
import ReportView from "./ReportView.vue";
import { useMicrogridSimulationStore } from "@/store/microgridSimulation";
import { downloadSampleFile } from "./api";

gsap.registerPlugin(ScrollTrigger);

const router = useRouter();
/* 页头入口：历史测算记录（演示数据页面） */
const goHistory = () => router.push("/microgrid/simulation/history");

const steps = [
  { title: "参数配置", hint: "储能 / 电价参数" },
  { title: "上传资料", hint: "电费单 + 负荷数据包" },
  { title: "生成报告", hint: "收益汇总与明细" },
];

const fields = [
  { key: "powerKw", label: "储能额定功率（kW）" },
  { key: "energyKwh", label: "储能额定容量（kWh）" },
  { key: "gridLimitKw", label: "市电功率上限（kW）" },
  { key: "efficiency", label: "往返效率（0~1）", step: "0.01", min: 0, max: 1 },
  { key: "initialSoc", label: "初始SOC（0~1）", step: "0.01", min: 0, max: 1 },
  { key: "socMin", label: "SOC下限（0~1）", step: "0.01", min: 0, max: 1 },
  { key: "socMax", label: "SOC上限（0~1）", step: "0.01", min: 0, max: 1 },
  { key: "userFlat", label: "用户平段电价（元/kWh）", step: "0.00001" },
  { key: "balanceFlat", label: "平衡机制平段基准价", step: "0.00001" },
  { key: "annualPrice", label: "年度交易均价", step: "0.00001" },
  { key: "exportPrice", label: "上网电价（元/kWh）", step: "0.00001", min: 0 },
  {
    key: "maxGapMinutes",
    label: "允许线性补齐的最长空缺（分钟）",
    step: "0.1",
  },
  {
    key: "limitMode",
    label: "市电上限适用范围",
    type: "select",
    options: [
      { label: "仅充电时", value: "charging" },
      { label: "全时段", value: "always" },
    ],
  },
];

const sim = useMicrogridSimulationStore();
const {
  activeStep,
  form,
  confirmations,
  billFile,
  billPreview,
  recognition,
  zipFile,
  task,
  canGenerate,
  billPriceRows,
} = storeToRefs(sim);

const saveTip = ref("");
const zipTip = ref("");
const reportRef = ref(null);

/* 电费单示例：新标签页直接查看图片 */
const SAMPLE_BILL_VIEW_URL =
  "https://energyun.com.cn/downloads/excample/电费单示例.png";

/* 负荷数据示例：经后端以附件形式返回，点击直接下载（不会在新标签预览） */
const sampleTip = ref("");
const sampleLoading = ref("");

const downloadSample = async () => {
  if (sampleLoading.value) return;
  sampleTip.value = "";
  sampleLoading.value = "zip";
  try {
    const { data } = await downloadSampleFile("zip");
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "负荷数据包示例.zip";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    sampleTip.value =
      err.response && err.response.status === 404
        ? "示例资料暂未提供，请稍后再试"
        : "示例资料下载失败，请稍后再试";
  } finally {
    sampleLoading.value = "";
  }
};

const formatSize = (size) =>
  size >= 1024 * 1024
    ? `${(size / 1024 / 1024).toFixed(2)} MB`
    : `${(size / 1024).toFixed(1)} KB`;

const formatPrice = (value) =>
  value === null || value === undefined ? "—" : Number(value).toFixed(8);

const saveParams = () => {
  saveTip.value = "参数已保存，将用于本次收益测算";
  sim.setActiveStep(2);
  setTimeout(() => (saveTip.value = ""), 3000);
};

const onBillChange = (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  zipTip.value = "";
  sim.setBillFile(file);
};

const onZipChange = (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  zipTip.value = sim.setZipFile(file);
};

const removeBill = () => sim.clearBillFile();

const removeZip = () => {
  zipTip.value = "";
  sim.clearZipFile();
};

const generateTip = computed(() => {
  if (recognition.value.status === "parsing") return "电费单识别中，请稍候…";
  if (!sim.recognitionValid) return "请先上传电费单并完成平段电价识别";
  if (!zipFile.value) return "请先上传负荷监测数据包（ZIP）";
  return "";
});

const scrollToReport = () => {
  nextTick(() => {
    const el = reportRef.value?.$el;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    ScrollTrigger.refresh();
  });
};

const generateReport = () => sim.generateReport();

const resetReport = () => {
  sim.resetReport();
  document.getElementById("sim-params")?.scrollIntoView({ behavior: "smooth" });
};

const printReport = () => window.print();

watch(
  () => task.value.status,
  (status) => {
    if (status === "success") scrollToReport();
  },
);

onMounted(() => {
  sim.resumePolling();
  gsap.utils.toArray(".mg-section").forEach((el) => {
    gsap.from(el, {
      scrollTrigger: {
        trigger: el,
        start: "top 85%",
        toggleActions: "play none none reverse",
      },
      y: 50,
      opacity: 0,
      duration: 0.9,
    });
  });
});

onUnmounted(() => {
  sim.dispose();
});
</script>

<style scoped>
.microgrid-page {
  position: relative;
  overflow-x: hidden;
  background: #ffffff;
  color: #1e293b;
  min-height: 100vh;
}

.page-container {
  position: relative;
  z-index: 10;
  padding-top: 64px;
}

/* ===== 通用 ===== */
.mg-section {
  padding: 90px 40px;
  position: relative;
}

.section-alt {
  background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.mg-container {
  max-width: 1400px;
  margin: 0 auto;
}

.mg-title {
  font-size: 2.4rem;
  font-weight: 800;
  color: #13294b;
  text-align: center;
  margin-bottom: 16px;
}

.gradient-text {
  background: linear-gradient(120deg, #0072ff, #00c6ff, #667eea);
  background-size: 200% auto;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  animation: gradientShift 4s ease infinite;
}

@keyframes gradientShift {
  0% {
    background-position: 0% center;
  }
  50% {
    background-position: 100% center;
  }
  100% {
    background-position: 0% center;
  }
}

.mg-subtitle {
  text-align: center;
  color: #5a6b8c;
  margin-bottom: 48px;
  font-size: 1.1rem;
}

/* ===== 页头 ===== */
.sim-hero {
  padding: 100px 40px 20px;
  text-align: center;
  background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.hero-title {
  font-size: 3rem;
  font-weight: 800;
  color: #13294b;
  margin-bottom: 18px;
}

.hero-subtitle {
  font-size: 1.1rem;
  color: #475569;
  line-height: 1.8;
  max-width: 760px;
  margin: 0 auto;
}

.hero-actions {
  margin-top: 22px;
}

.hero-link {
  border-radius: 12px;
  padding: 10px 20px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/* ===== 步骤条 ===== */
.steps-section {
  padding: 40px 40px 0;
}

.steps-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 20px;
  padding: 18px 26px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.step-item {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.step-index {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #e8eff9;
  color: #5a6b8c;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.3s;
}

.step-item.active .step-index {
  background: linear-gradient(135deg, #00c6ff, #0072ff);
  color: #fff;
  box-shadow: 0 10px 20px -8px rgba(0, 114, 255, 0.6);
}

.step-item.done .step-index {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #fff;
}

.step-name {
  font-weight: 700;
  color: #13294b;
  font-size: 0.98rem;
}

.step-hint {
  font-size: 0.82rem;
  color: #8a9bb0;
  margin-top: 2px;
}

.step-arrow {
  color: #c3d0e0;
  margin-left: auto;
}

/* ===== 面板 ===== */
.panel {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 25px;
  padding: 36px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 18px 32px;
  max-width: 1100px;
  margin: 0 auto;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 0.92rem;
  font-weight: 600;
  color: #2d4a74;
}

.form-input {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #dbe4f0;
  border-radius: 10px;
  background: #fff;
  color: #13294b;
  font-size: 0.95rem;
  outline: none;
  transition:
    border-color 0.25s,
    box-shadow 0.25s;
}

.form-input:focus {
  border-color: #0072ff;
  box-shadow: 0 0 0 3px rgba(0, 114, 255, 0.12);
}

.check-row {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1100px;
  margin: 24px auto 0;
  padding-top: 22px;
  border-top: 1px dashed rgba(0, 114, 255, 0.18);
}

.check-item {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #2d4a74;
  font-size: 0.92rem;
  cursor: pointer;
}

.check-item input {
  width: 16px;
  height: 16px;
  accent-color: #0072ff;
}

.check-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: #13294b;
  font-weight: 700;
  font-size: 0.92rem;
  margin-bottom: 2px;
}

.check-title > span {
  color: #8a9bb0;
  font-weight: 500;
  font-size: 0.82rem;
}

.form-tip {
  max-width: 1100px;
  margin: 18px auto 0;
  color: #8a9bb0;
  font-size: 0.85rem;
  line-height: 1.7;
}

.save-btn {
  display: block;
  width: 100%;
  max-width: 1100px;
  margin: 24px auto 0;
  justify-content: center;
}

.status-tip {
  text-align: center;
  color: #10b981;
  font-weight: 600;
  font-size: 0.9rem;
  margin: 12px 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

/* ===== 上传 ===== */
.upload-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 25px;
}

.upload-card {
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 25px;
  padding: 28px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
  transition: all 0.3s;
}

.upload-card.filled {
  border-color: rgba(0, 160, 255, 0.45);
}

.upload-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.upload-icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: linear-gradient(135deg, #00c6ff, #0072ff);
  color: #fff;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 12px 22px -8px rgba(0, 114, 255, 0.5);
}

.upload-icon.green {
  background: linear-gradient(135deg, #34d399, #059669);
  box-shadow: 0 12px 22px -8px rgba(16, 185, 129, 0.5);
}

.upload-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #13294b;
  margin: 0 0 6px;
}

.upload-desc {
  color: #8a9bb0;
  font-size: 0.85rem;
  line-height: 1.6;
  margin: 0;
}

.sample-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 18px;
  margin-bottom: 18px;
  border-radius: 14px;
  background: #f4f9ff;
  border: 1px solid #dbeafe;
}

.sample-info {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #0f172a;
}

.sample-info i {
  color: #0072ff;
  font-size: 1.25rem;
}

.sample-info strong {
  font-size: 0.92rem;
}

.sample-info p {
  margin: 2px 0 0;
  color: #8a9bb0;
  font-size: 0.8rem;
}

.sample-links {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.sample-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #cfe3ff;
  color: #0072ff;
  font-size: 0.82rem;
  font-weight: 600;
  font-family: inherit;
  text-decoration: none;
  cursor: pointer;
}

.sample-link:hover {
  background: #eaf3ff;
}

.sample-link:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sample-tip {
  align-self: center;
  color: #b45309;
  font-size: 0.78rem;
}

.bill-preview {
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 16px;
  border: 1px solid #e0e7ed;
  max-height: 220px;
}

.bill-preview img {
  width: 100%;
  max-height: 220px;
  object-fit: cover;
  display: block;
}

.excel-preview {
  margin-bottom: 16px;
  background: #f7fafc;
  border-radius: 14px;
  padding: 18px;
  border: 1px solid #e0e7ed;
}

.excel-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.excel-row > i {
  font-size: 1.8rem;
  color: #059669;
}

.excel-name {
  font-weight: 700;
  color: #13294b;
  font-size: 0.92rem;
  word-break: break-all;
}

.excel-size {
  color: #8a9bb0;
  font-size: 0.82rem;
  margin-top: 4px;
}

.upload-drop {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 18px;
  border: 1.5px dashed #b9cbe0;
  border-radius: 14px;
  color: #0072ff;
  font-weight: 600;
  font-size: 0.92rem;
  cursor: pointer;
  transition: all 0.3s;
  text-align: center;
}

.upload-drop:hover {
  border-color: #0072ff;
  background: rgba(0, 114, 255, 0.04);
}

.upload-drop input {
  display: none;
}

.upload-drop i {
  font-size: 1.2rem;
  flex-shrink: 0;
}

.upload-status {
  margin: 14px 0 0;
  color: #10b981;
  font-size: 0.85rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}

.upload-status.error {
  color: #b45309;
}

.recognize-state {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #eef6ff;
  color: #0072ff;
  font-size: 0.88rem;
  font-weight: 600;
}

.recognize-state.error {
  background: #fff7ed;
  color: #b45309;
}

.recognize-state .spin {
  animation: mgSpin 1s linear infinite;
}

.link-btn {
  margin-left: auto;
  border: none;
  background: transparent;
  color: #0072ff;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  padding: 0;
}

.link-btn.danger {
  color: #b45309;
}

.recognize-result {
  margin-bottom: 16px;
  padding: 14px;
  border: 1px solid #dbe4f0;
  border-radius: 14px;
  background: #f8fbff;
}

.recognize-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.9rem;
  color: #2d4a74;
}

.recognize-summary strong {
  color: #0072ff;
  font-size: 1.05rem;
}

.recognize-summary.total {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed rgba(0, 114, 255, 0.25);
}

.recognize-summary.total strong {
  color: #10b981;
}

.bill-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 10px;
  font-size: 0.85rem;
}

.bill-table th,
.bill-table td {
  padding: 7px 6px;
  border-bottom: 1px solid #e6edf7;
  text-align: left;
}

.bill-table th {
  color: #5a6b8c;
  font-weight: 600;
}

.bill-table th:last-child,
.bill-table td:last-child {
  text-align: right;
}

.recognize-backfill {
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #10b981;
  font-size: 0.82rem;
  font-weight: 600;
}

/* ===== 生成 ===== */
.generate-bar {
  text-align: center;
}

.generate-bar .btn {
  padding: 16px 40px;
  font-size: 1.05rem;
}

.generate-tip {
  margin-top: 16px;
  color: #f59e0b;
  font-weight: 600;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.report-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 28px;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 18px;
  padding: 16px 24px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.15);
}

.done-tip {
  color: #10b981;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-btns {
  display: flex;
  gap: 12px;
}

/* ===== 测算中 / 失败 ===== */
.processing-panel {
  text-align: center;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 25px;
  padding: 48px 32px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.processing-spinner {
  width: 46px;
  height: 46px;
  margin: 0 auto 20px;
  border: 4px solid rgba(0, 114, 255, 0.15);
  border-top-color: #0072ff;
  border-radius: 50%;
  animation: mgSpin 0.9s linear infinite;
}

@keyframes mgSpin {
  to {
    transform: rotate(360deg);
  }
}

.processing-title {
  margin: 0 0 12px;
  font-size: 1.4rem;
  font-weight: 800;
  color: #13294b;
}

.processing-desc {
  margin: 0;
  color: #5a6b8c;
  line-height: 1.7;
}

.processing-time {
  margin: 16px 0 0;
  color: #0072ff;
  font-weight: 700;
}

.fail-panel {
  margin-top: 24px;
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 18px;
  padding: 20px 24px;
  color: #b45309;
}

.fail-panel > i {
  font-size: 1.6rem;
  color: #f59e0b;
}

.fail-panel h3 {
  margin: 0 0 4px;
  font-size: 1rem;
}

.fail-panel p {
  margin: 0;
  font-size: 0.9rem;
}

.fail-panel .btn {
  margin-left: auto;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ===== 按钮 ===== */
.btn {
  padding: 12px 26px;
  border-radius: 50px;
  font-weight: 600;
  font-size: 0.95rem;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
  border: none;
  cursor: pointer;
}

.btn-primary {
  background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
  color: #fff;
  box-shadow: 0 12px 24px -10px rgba(0, 114, 255, 0.6);
}

.btn-primary:hover {
  transform: translateY(-3px);
  box-shadow: 0 18px 32px -12px rgba(0, 114, 255, 0.7);
}

.btn-outline {
  background: transparent;
  color: #0072ff;
  border: 2px solid #0072ff;
}

.btn-outline:hover {
  background: rgba(0, 114, 255, 0.05);
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
  .form-grid,
  .upload-grid {
    grid-template-columns: 1fr;
  }
  .steps-bar {
    flex-direction: column;
    align-items: flex-start;
  }
  .step-item {
    width: 100%;
  }
  .step-arrow {
    display: none;
  }
}

@media (max-width: 768px) {
  .mg-section {
    padding: 60px 20px;
  }
  .mg-title {
    font-size: 1.8rem;
  }
  .sim-hero {
    padding: 70px 20px 10px;
  }
  .hero-title {
    font-size: 2rem;
  }
  .steps-section {
    padding: 30px 20px 0;
  }
  .panel {
    padding: 22px 18px;
  }
  .report-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
