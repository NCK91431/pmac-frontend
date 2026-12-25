<template>
  <el-dialog
    :model-value="visible"
    :title="isEdit ? '编辑园区' : '新建园区'"
    width="880px"
    top="6vh"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:visible', $event)"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-position="top"
      class="park-form"
    >
      <el-divider content-position="left">基础信息</el-divider>
      <div class="form-grid">
        <el-form-item label="园区名称" prop="name" class="full">
          <el-input
            v-model="form.name"
            placeholder="请输入园区名称"
            maxlength="64"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="省份" prop="province">
          <el-select
            v-model="form.province"
            placeholder="请选择省份"
            style="width: 100%"
          >
            <el-option
              v-for="item in provinceOptions"
              :key="item"
              :label="item"
              :value="item"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="园区类型">
          <el-input
            :model-value="parkTypeLabel"
            placeholder="由省份自动推导"
            disabled
          />
          <span class="form-tip">由省份自动推导，决定走哪套判定模块</span>
        </el-form-item>
        <el-form-item label="接入平台" prop="platform">
          <el-select
            v-model="form.platform"
            placeholder="请选择接入平台"
            style="width: 100%"
          >
            <el-option
              v-for="item in platformOptions"
              :key="item"
              :label="item"
              :value="item"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="站点标识" prop="site_id">
          <el-input
            v-model="form.site_id"
            placeholder="4~32 位字母、数字、下划线或短横线"
            maxlength="32"
          />
        </el-form-item>
      </div>

      <el-divider content-position="left">容量与阈值</el-divider>
      <div class="form-grid">
        <el-form-item label="储能额定功率 (kW)" prop="ess_kw">
          <el-input-number
            v-model="form.ess_kw"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="必填，需大于 0"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="储能额定容量 (kWh)" prop="ess_kwh">
          <el-input-number
            v-model="form.ess_kwh"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="选填"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="光伏容量 (kWp)" prop="pv_kwp">
          <el-input-number
            v-model="form.pv_kwp"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="选填"
            style="width: 100%"
          />
          <span class="form-tip">当前规则不消费，仅作展示</span>
        </el-form-item>
        <el-form-item label="最大需量控制值 (kW)" prop="md_ctrl">
          <el-input-number
            v-model="form.md_ctrl"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="必填，需大于 0"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="过载阈值 (kW)" prop="overload_kw">
          <el-input-number
            v-model="form.overload_kw"
            :min="0"
            :precision="2"
            :controls="false"
            :placeholder="form.anti_overload ? '开启防过载时必填' : '选填'"
            style="width: 100%"
          />
          <span class="form-tip">9.1 专用；为空会回退成最大需量控制值</span>
        </el-form-item>
      </div>

      <el-divider content-position="left">运行开关</el-divider>
      <div class="form-grid">
        <el-form-item label="防逆流要求" prop="anti_backflow">
          <el-switch
            v-model="form.anti_backflow"
            active-text="是"
            inactive-text="否"
          />
        </el-form-item>
        <el-form-item
          v-if="form.anti_backflow"
          label="防逆流阈值 (kW)"
          prop="backflow_limit"
        >
          <el-input-number
            v-model="form.backflow_limit"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="留空则按全局 50kW 判定"
            style="width: 100%"
          />
          <span class="form-tip">
            正数 = 允许倒送上限（kW）；留空则按全局 50kW 判定
          </span>
        </el-form-item>
        <el-form-item label="防过载要求" prop="anti_overload">
          <el-switch
            v-model="form.anti_overload"
            active-text="是"
            inactive-text="否"
            @change="handleAntiOverloadChange"
          />
        </el-form-item>
        <el-form-item label="动态扩容要求" prop="dynamic_expand">
          <el-switch
            v-model="form.dynamic_expand"
            active-text="是"
            inactive-text="否"
          />
        </el-form-item>
        <el-form-item label="光储联动（光伏&lt;负载）" prop="pv_lt_load">
          <el-switch
            v-model="form.pv_lt_load"
            active-text="是"
            inactive-text="否"
          />
          <span class="form-tip">影响 5.8 定级：是→P1，否→P2</span>
        </el-form-item>
      </div>

      <el-divider content-position="left">报警豁免</el-divider>
      <el-table
        :data="form.alert_exemptions"
        size="small"
        border
        class="exemption-table"
        empty-text="暂无豁免规则"
      >
        <el-table-column label="规则号" width="132">
          <template #default="{ row }">
            <el-select
              v-model="row.rule"
              size="small"
              filterable
              placeholder="选择规则号"
              style="width: 100%"
            >
              <el-option
                v-for="rule in ruleOptions"
                :key="rule"
                :label="rule"
                :value="rule"
              />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="开始时间" width="120">
          <template #default="{ row }">
            <el-time-picker
              v-model="row.start"
              size="small"
              format="HH:mm"
              value-format="HH:mm"
              :clearable="false"
              placeholder="开始"
              style="width: 100%"
            />
          </template>
        </el-table-column>
        <el-table-column label="结束时间" width="120">
          <template #default="{ row }">
            <el-time-picker
              v-model="row.end"
              size="small"
              format="HH:mm"
              value-format="HH:mm"
              :clearable="false"
              placeholder="结束"
              style="width: 100%"
            />
          </template>
        </el-table-column>
        <el-table-column label="豁免原因" min-width="190">
          <template #default="{ row }">
            <el-input
              v-model="row.reason"
              size="small"
              maxlength="255"
              placeholder="选填"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="78" align="center">
          <template #default="{ $index }">
            <el-button
              link
              type="danger"
              size="small"
              @click="handleRemoveExemption($index)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="exemption-actions">
        <el-button size="small" type="primary" plain @click="handleAddExemption">
          <i class="bi bi-plus-lg" /> 添加豁免
        </el-button>
      </div>

      <el-divider content-position="left">其他</el-divider>
      <div class="form-grid">
        <el-form-item label="排序号" prop="sort_order">
          <el-input-number
            v-model="form.sort_order"
            :min="0"
            :step="1"
            :precision="0"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="是否启用" prop="enabled">
          <el-switch
            v-model="form.enabled"
            active-text="启用"
            inactive-text="停用"
          />
        </el-form-item>
        <el-form-item label="备注" class="full">
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="2"
            maxlength="255"
            show-word-limit
            placeholder="选填"
          />
        </el-form-item>
      </div>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import {
  PARK_TYPE_LABELS,
  createMicrogridPark,
  updateMicrogridPark,
} from "../api";

const props = defineProps({
  visible: { type: Boolean, default: false },
  park: { type: Object, default: null },
  meta: { type: Object, default: null },
  rules: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:visible", "saved"]);

const SITE_ID_PATTERN = /^[A-Za-z0-9_-]{4,32}$/;

const formRef = ref(null);
const submitting = ref(false);

const isEdit = computed(() => Boolean(props.park && props.park.id));

const provinceOptions = computed(() => props.meta?.provinces || []);
const platformOptions = computed(() => props.meta?.platforms || []);
const ruleOptions = computed(() =>
  props.rules?.length ? props.rules : props.meta?.rules || [],
);

const form = reactive({
  name: "",
  province: "",
  platform: "",
  site_id: "",
  ess_kw: null,
  ess_kwh: null,
  pv_kwp: null,
  md_ctrl: null,
  overload_kw: null,
  // 四个开关必须是布尔值（不能是 undefined），否则后端会拒绝
  anti_backflow: false,
  backflow_limit: null,
  anti_overload: false,
  dynamic_expand: false,
  pv_lt_load: false,
  sort_order: 0,
  enabled: true,
  remark: "",
  alert_exemptions: [],
});

// 园区类型只读：由省份自动推导
const parkType = computed(
  () => props.meta?.type_by_province?.[form.province] || "",
);
const parkTypeLabel = computed(() => PARK_TYPE_LABELS[parkType.value] || "—");

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const isBlank = (value) =>
  value === null || value === undefined || value === "";

const positiveRule = (label) => (rule, value, callback) => {
  const number = Number(value);
  if (isBlank(value) || !Number.isFinite(number) || number <= 0) {
    callback(new Error(`${label}必须大于 0`));
    return;
  }
  callback();
};

const nonNegativeRule = (label) => (rule, value, callback) => {
  if (isBlank(value)) {
    callback();
    return;
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    callback(new Error(`${label}必须是不小于 0 的数字`));
    return;
  }
  callback();
};

const formRules = {
  name: [
    { required: true, message: "请输入园区名称", trigger: "blur" },
    { max: 64, message: "园区名称不能超过 64 个字符", trigger: "blur" },
  ],
  province: [{ required: true, message: "请选择省份", trigger: "change" }],
  platform: [{ required: true, message: "请选择接入平台", trigger: "change" }],
  site_id: [
    { required: true, message: "请输入站点标识", trigger: "blur" },
    {
      pattern: SITE_ID_PATTERN,
      message: "站点标识只能是 4~32 位字母、数字、下划线或短横线",
      trigger: "blur",
    },
  ],
  ess_kw: [{ validator: positiveRule("储能额定功率"), trigger: "blur" }],
  ess_kwh: [{ validator: nonNegativeRule("储能额定容量"), trigger: "blur" }],
  pv_kwp: [{ validator: nonNegativeRule("光伏容量"), trigger: "blur" }],
  md_ctrl: [{ validator: positiveRule("最大需量控制值"), trigger: "blur" }],
  overload_kw: [
    {
      validator: (rule, value, callback) => {
        // 开启防过载时阈值必填，否则会回退成最大需量控制值导致 9.1 口径错误
        if (form.anti_overload) {
          const number = Number(value);
          if (isBlank(value) || !Number.isFinite(number) || number <= 0) {
            callback(new Error("已开启防过载，过载阈值必填且需大于 0"));
            return;
          }
        }
        callback();
      },
      trigger: "blur",
    },
  ],
  backflow_limit: [
    { validator: nonNegativeRule("防逆流阈值"), trigger: "blur" },
  ],
};

const resetForm = () => {
  const park = props.park;
  form.name = park?.name || "";
  form.province = park?.province || "";
  form.platform = park?.platform || "";
  form.site_id = park?.site_id || "";
  form.ess_kw = numberOrNull(park?.ess_kw);
  form.ess_kwh = numberOrNull(park?.ess_kwh);
  form.pv_kwp = numberOrNull(park?.pv_kwp);
  form.md_ctrl = numberOrNull(park?.md_ctrl);
  form.overload_kw = numberOrNull(park?.overload_kw);
  form.anti_backflow = Boolean(park?.anti_backflow);
  form.backflow_limit = numberOrNull(park?.backflow_limit);
  form.anti_overload = Boolean(park?.anti_overload);
  form.dynamic_expand = Boolean(park?.dynamic_expand);
  form.pv_lt_load = Boolean(park?.pv_lt_load);
  form.sort_order = Number(park?.sort_order || 0);
  form.enabled = typeof park?.enabled === "boolean" ? park.enabled : true;
  form.remark = park?.remark || "";
  form.alert_exemptions = (Array.isArray(park?.alert_exemptions)
    ? park.alert_exemptions
    : []
  ).map((item) => ({
    rule: item.rule || "",
    // 时间选择器不接受空字符串，统一用 null 表示未选
    start: item.start || null,
    end: item.end || null,
    reason: item.reason || "",
  }));
  formRef.value?.clearValidate();
};

watch(
  () => props.visible,
  (visible) => {
    if (visible) resetForm();
  },
);

// 开启防过载且过载阈值为空时，自动用最大需量控制值填充
const handleAntiOverloadChange = (value) => {
  if (value && numberOrNull(form.overload_kw) === null) {
    form.overload_kw = numberOrNull(form.md_ctrl);
  }
};

const handleAddExemption = () => {
  form.alert_exemptions.push({ rule: "", start: null, end: null, reason: "" });
};

const handleRemoveExemption = (index) => {
  form.alert_exemptions.splice(index, 1);
};

// 豁免行校验：规则号、起止时间必填，结束时间须晚于开始时间
const validateExemptions = () => {
  for (let index = 0; index < form.alert_exemptions.length; index += 1) {
    const item = form.alert_exemptions[index];
    const label = `第 ${index + 1} 条豁免`;
    if (!item.rule) return `${label}未选择规则号`;
    if (!item.start || !item.end) return `${label}的起止时间必填`;
    if (String(item.start) >= String(item.end)) {
      return `${label}的结束时间必须晚于开始时间`;
    }
  }
  return "";
};

// 与后端一致的前端兜底校验
const checkBeforeSubmit = () => {
  const name = form.name.trim();
  if (!name) return "园区名称必填";
  if (name.length > 64) return "园区名称不能超过 64 个字符";
  if (!form.province) return "请选择省份";
  if (!form.platform) return "请选择接入平台";
  if (!SITE_ID_PATTERN.test(form.site_id.trim())) {
    return "站点标识只能是 4~32 位字母、数字、下划线或短横线";
  }
  if (!(numberOrNull(form.ess_kw) > 0)) return "储能额定功率必须大于 0";
  if (!(numberOrNull(form.md_ctrl) > 0)) return "最大需量控制值必须大于 0";
  if (form.anti_overload && !(numberOrNull(form.overload_kw) > 0)) {
    return "已开启防过载，过载阈值必填（否则会回退成最大需量控制值）";
  }
  if (
    form.anti_backflow &&
    numberOrNull(form.backflow_limit) !== null &&
    numberOrNull(form.backflow_limit) <= 0
  ) {
    return "防逆流阈值需为正数（单位 kW）";
  }
  return validateExemptions();
};

const buildPayload = () => ({
  name: form.name.trim(),
  platform: form.platform,
  site_id: form.site_id.trim(),
  province: form.province,
  ess_kw: form.ess_kw,
  ess_kwh: form.ess_kwh,
  pv_kwp: form.pv_kwp,
  md_ctrl: form.md_ctrl,
  overload_kw: form.overload_kw,
  // 四个开关显式传布尔值
  anti_backflow: Boolean(form.anti_backflow),
  backflow_limit: form.backflow_limit,
  anti_overload: Boolean(form.anti_overload),
  dynamic_expand: Boolean(form.dynamic_expand),
  pv_lt_load: Boolean(form.pv_lt_load),
  sort_order: Number(form.sort_order) || 0,
  enabled: Boolean(form.enabled),
  remark: form.remark || "",
  alert_exemptions: form.alert_exemptions.map((item) => ({
    rule: item.rule,
    start: item.start,
    end: item.end,
    reason: item.reason || "",
  })),
});

const handleSubmit = async () => {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  const error = checkBeforeSubmit();
  if (error) {
    ElMessage.warning(error);
    return;
  }

  submitting.value = true;
  try {
    if (isEdit.value) {
      await updateMicrogridPark(props.park.id, buildPayload());
      ElMessage.success("园区配置已更新");
    } else {
      await createMicrogridPark(buildPayload());
      ElMessage.success("园区创建成功");
    }
    emit("update:visible", false);
    emit("saved");
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "保存园区失败");
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.park-form {
  padding-right: 4px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.form-grid .full {
  grid-column: 1 / -1;
}

.form-tip {
  display: block;
  width: 100%;
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.5;
  color: #94a3b8;
}

.exemption-table {
  width: 100%;
}

.exemption-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.park-form :deep(.el-divider--horizontal) {
  margin: 4px 0 16px;
}

.park-form :deep(.el-divider__text) {
  padding: 0 10px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}

.park-form :deep(.el-form-item) {
  margin-bottom: 16px;
}

:deep(.el-dialog__body) {
  max-height: 68vh;
  overflow-y: auto;
}
</style>
