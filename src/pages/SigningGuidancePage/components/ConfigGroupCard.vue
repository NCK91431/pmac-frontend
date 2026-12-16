<template>
  <div
    class="group-card"
    :class="{ 'is-locked': locked }"
    :style="{ '--gc': color }"
  >
    <div class="group-head">
      <span class="color-bar" />
      <span class="group-name">{{ group.name }}</span>
      <el-tag
        :type="locked ? 'success' : 'warning'"
        size="small"
        effect="light"
      >
        {{ locked ? "已锁定" : "草稿" }}
      </el-tag>
      <div class="spacer" />
      <el-popconfirm
        :title="
          locked
            ? '该组已锁定，删除后成员将回到配置池，确认删除？'
            : '删除后成员将回到配置池，确认删除？'
        "
        width="270"
        confirm-button-text="删除"
        cancel-button-text="取消"
        @confirm="handleDelete"
      >
        <template #reference>
          <el-button size="small" class="danger-btn">删除组</el-button>
        </template>
      </el-popconfirm>

      <el-button
        v-if="!locked"
        type="primary"
        size="small"
        :disabled="members.length === 0"
        @click="handleLock"
      >
        锁定配置
      </el-button>
      <el-button v-else size="small" @click="handleUnlock">
        解锁修改
      </el-button>
      <el-button
        size="small"
        :class="{ 'pool-btn-active': inPool }"
        class="pool-btn"
        :disabled="!inPool && !locked"
        :title="!inPool && !locked ? '请先锁定配置后再加入测算池' : ''"
        @click="handleTogglePool"
      >
        <i :class="inPool ? 'bi bi-check-circle-fill' : 'bi bi-plus-circle'" />
        {{ inPool ? "移出测算池" : "加入测算池" }}
      </el-button>
    </div>

    <div class="group-body">
      <div class="members">
        <div class="members-head">
          <span>组内客户</span>
          <b>{{ members.length }} 家</b>
          <span class="members-hint">归属本组，统一使用下方套餐参数</span>
        </div>
        <div v-if="members.length" class="members-grid">
          <div
            v-for="m in members"
            :key="m.id"
            class="member-card"
            :class="{ 'is-locked': locked }"
          >
            <button
              v-if="!locked"
              type="button"
              class="member-x"
              @click.stop="handleRelease(m)"
            >
              ×
            </button>
            <div class="member-name">{{ m.name }}</div>
            <div class="member-meta">
              {{ m.code }} · {{ typeLabel(m.type) }}
            </div>
            <div class="member-q">{{ annualQ(m) }} MWh</div>
            <div class="member-plan">
              <span>实际采用：</span>
              <b class="plan-tag" :class="planKey(m.id)">{{
                planText(m.id)
              }}</b>
              <span class="member-std">标平：{{ stdTypeText(m.id) }}</span>
              <span class="member-pv">峰谷：{{ pvText(m.id) }}</span>
              <el-popover
                trigger="click"
                placement="bottom"
                :width="250"
                :disabled="locked"
              >
                <template #reference>
                  <button
                    type="button"
                    class="member-plan-link"
                    :disabled="locked"
                  >
                    {{ hasPlanOverride(m.id) ? "已单独设置" : "单独设置" }}
                  </button>
                </template>
                <div class="plan-pop">
                  <p class="plan-pop-title">「{{ m.name }}」签约套餐</p>
                  <el-radio-group
                    :model-value="planOverride(m.id)"
                    size="small"
                    @update:model-value="(v) => setCustomerPlan(m.id, v)"
                  >
                    <el-radio value="inherit"
                      >跟随组默认（{{ defaultPlanText }}）</el-radio
                    >
                    <el-radio value="follow">自动择优</el-radio>
                    <el-radio value="std">固定签标准平价</el-radio>
                    <el-radio value="bid">固定签竞价配置</el-radio>
                  </el-radio-group>

                  <p class="plan-pop-title sub">「{{ m.name }}」标平口径</p>
                  <el-radio-group
                    :model-value="stdTypeValue(m.id)"
                    size="small"
                    @update:model-value="(v) => setCustomerStdType(m.id, v)"
                  >
                    <el-radio value="inherit"
                      >跟随配置组（{{ defaultStdTypeText }}）</el-radio
                    >
                    <el-radio value="year">年度标准平价</el-radio>
                    <el-radio value="month">月度标准平价</el-radio>
                  </el-radio-group>
                </div>
              </el-popover>
            </div>
          </div>
        </div>
        <div v-else class="members-empty">暂无成员，请从配置池分配</div>
      </div>

      <!-- 客户签约套餐：组级默认，客户卡片可单独覆盖 -->
      <div class="plan-default">
        <div class="plan-default-head">
          <span class="plan-title">默认签约套餐</span>
          <span class="plan-hint">组内客户默认使用；可在客户卡片单独设置</span>
        </div>
        <el-radio-group
          v-model="group.config.plan"
          size="small"
          :disabled="locked"
        >
          <el-radio value="follow"
            >自动择优（标平 / 竞价按年度电费取高）</el-radio
          >
          <el-radio value="std">固定签标准平价</el-radio>
          <el-radio value="bid">固定签竞价配置</el-radio>
        </el-radio-group>
      </div>

      <!-- 一键折叠：蓝色虚线分隔，中间为图标+文字 -->
      <div class="cfg-toggle-row">
        <span class="cfg-toggle-line" />
        <span
          class="cfg-toggle-ctrl"
          role="button"
          tabindex="0"
          :title="collapsed ? '展开配置' : '收起配置'"
          @click="toggleCollapsed"
          @keydown.enter.prevent="toggleCollapsed"
          @keydown.space.prevent="toggleCollapsed"
        >
          <i :class="collapsed ? 'bi bi-chevron-down' : 'bi bi-chevron-up'" />
          {{ collapsed ? "展开配置" : "收起配置" }}
        </span>
        <span class="cfg-toggle-line" />
      </div>

      <el-collapse-transition>
        <div v-show="!collapsed" class="cfg-collapsible">
          <!-- 标准平价 -->
          <section class="cfg-sec cfg-blue">
            <div class="sub-h"><span class="dot dot-blue" />标准平价</div>
            <div class="std-row">
              <div class="field">
                <label>套餐类型</label>
                <el-radio-group
                  :model-value="group.config.std.type"
                  size="small"
                  :disabled="locked"
                  @update:model-value="handleStdTypeChange"
                >
                  <el-radio-button value="month">月度</el-radio-button>
                  <el-radio-button value="year">年度</el-radio-button>
                </el-radio-group>
              </div>
              <template v-if="group.config.std.type === 'month'">
                <div class="field">
                  <label>标准平价比例</label>
                  <div class="std-ratio-readonly">
                    月度集中 {{ stdMonRatio }}% + 现货 {{ stdSpotRatio }}%
                  </div>
                  <span class="hint">政策口径固定，不可调整</span>
                </div>
              </template>
              <div v-else class="field">
                <label>年度批发市场结算均价（逐月）</label>
                <div class="std-ratio-readonly">按当月批发市场结算均价逐月计算</div>
                <span class="hint">
                  每月标平价 = 当月结算均价 × 当月日前分时曲线比例；当月数据缺失时回退年度加权均价（{{ annualSettle.text }}）
                </span>
              </div>
            </div>
            <div class="formula">
              {{
                group.config.std.type === "month"
                  ? `月基准价 × 曲线比例 × ${stdMonRatio}% + 日前价 × ${stdSpotRatio}%`
                  : "当月批发市场结算均价 × 当月日前分时曲线比例"
              }}
            </div>
          </section>

          <!-- 电量与价格调整 -->
          <div class="cfg-row">
            <section class="cfg-sec cfg-slate">
              <div class="sub-h">
                <span class="dot dot-slate" />电量与价格调整
              </div>
              <div class="row3">
                <div class="field">
                  <label>电量整体调整<span class="unit">%</span></label>
                  <el-input-number
                    v-model="group.config.adjust.qtyScale"
                    :min="qtyScaleMin"
                    :max="qtyScaleMax"
                    :step="qtyScaleStep"
                    :precision="0"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 140px"
                  />
                  <span class="hint">{{ qtyScaleDefault }} = 按实际电量</span>
                </div>
              </div>
            </section>

            <!-- 浮动价差 -->
            <section class="cfg-sec cfg-blue">
              <div class="sub-h"><span class="dot dot-blue" />浮动价差</div>
              <div class="row2">
                <div class="field">
                  <label>约定价差<span class="unit">元/MWh</span></label>
                  <el-input-number
                    v-model="group.config.adjust.spread"
                    :min="spreadMin"
                    :max="spreadMax"
                    :step="0.5"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 100%"
                  />
                  <span class="hint"
                    >限值 {{ spreadMin }} ~ {{ spreadMax }}</span
                  >
                </div>
                <div class="field">
                  <label>批发分摊传导单价</label>
                  <el-input-number
                    v-model="group.config.adjust.wholesale"
                    :min="0"
                    :max="999"
                    :step="1"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 100%"
                  />
                </div>
              </div>
            </section>
          </div>

          <!-- 竞价配置 -->
          <section class="cfg-sec cfg-teal">
            <div class="sub-h"><span class="dot dot-teal" />竞价配置</div>
            <div class="ratio-row">
              <div class="ratio-item">
                <label>固定价格占比<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.bid.fixRatio"
                  :min="BID_RATIO_RULES.fixRatio.min"
                  :max="BID_RATIO_RULES.fixRatio.max"
                  :step="1"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 130px"
                  @change="handleRatioChange('fixRatio')"
                />
              </div>
              <span class="ratio-op">+</span>
              <div class="ratio-item">
                <label>联动月度占比<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.bid.bidMonRatio"
                  :min="BID_RATIO_RULES.bidMonRatio.min"
                  :max="BID_RATIO_RULES.bidMonRatio.max"
                  :step="1"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 130px"
                  @change="handleRatioChange('bidMonRatio')"
                />
              </div>
              <span class="ratio-op">+</span>
              <div class="ratio-item">
                <label>联动现货占比<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.bid.spotRatio"
                  :min="BID_RATIO_RULES.spotRatio.min"
                  :max="BID_RATIO_RULES.spotRatio.max"
                  :step="1"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 130px"
                  @change="handleRatioChange('spotRatio')"
                />
              </div>
              <span class="ratio-eq">=</span>
              <span class="ratio-total" :class="{ bad: ratioSum !== 100 }">
                {{ Math.round(ratioSum) }}%
              </span>
            </div>
            <p class="ratio-tips">
              只能设置：固定价格
              {{ BID_RATIO_RULES.fixRatio.rangeText }}、联动月度
              {{ BID_RATIO_RULES.bidMonRatio.rangeText }}、联动现货
              {{ BID_RATIO_RULES.spotRatio.rangeText }}
            </p>

            <div class="coal-line">
              <div class="field">
                <label>煤电联动</label>
                <el-radio-group
                  v-model="group.config.bid.coalOn"
                  size="small"
                  :disabled="locked"
                >
                  <el-radio-button :value="false">关闭</el-radio-button>
                  <el-radio-button :value="true">开启</el-radio-button>
                </el-radio-group>
              </div>
              <template v-if="group.config.bid.coalOn">
                <div class="field">
                  <label>CECI 签约指数<span class="unit">点</span></label>
                  <el-input-number
                    v-model="group.config.bid.ceciSign"
                    :min="0"
                    :max="9999"
                    :step="10"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 140px"
                  />
                </div>
                <div class="field">
                  <label>CECI 结算指数<span class="unit">点</span></label>
                  <el-input-number
                    v-model="group.config.bid.ceciSettle"
                    :min="0"
                    :max="9999"
                    :step="10"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 140px"
                  />
                </div>
                <div class="field">
                  <label
                    >煤电联动浮动单价<span class="unit">元/MWh</span></label
                  >
                  <el-input-number
                    v-model="group.config.bid.coalUnit"
                    :min="0"
                    :max="50"
                    :step="1"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 140px"
                  />
                </div>
              </template>
            </div>

            <div class="fp-sec-head">
              <span class="fp-sec-title">竞价套餐配置</span>
              <el-button
                size="small"
                :disabled="locked"
                @click="resetWithConfirm('bid')"
              >
                设为默认值
              </el-button>
            </div>
            <p v-if="optimizedCount" class="opt-active">
              已为 {{ optimizedCount }} 家客户生成最优曲线。
              {{
                curveSource === "best"
                  ? "当前按每家各自最优曲线测算，未生成的客户回退公共曲线。"
                  : "当前按基准曲线测算；切换到「每家各自最优」后才会使用这些结果。"
              }}各家的最优曲线请点「查看每家曲线」查看。
            </p>

            <div class="fp-block cap-block">
              <div class="fp-head">
                <div class="fp-title">封顶上限：</div>
                <el-switch
                  v-model="group.config.bid.capEnabled"
                  :disabled="locked"
                  active-text="开启"
                  inactive-text="关闭"
                />
              </div>
              <template v-if="group.config.bid.capEnabled !== false">
                <div class="fp-head">
                  <div class="fp-title">上限来源：</div>
                  <el-radio-group
                    v-model="group.config.bid.capMode"
                    size="small"
                    :disabled="locked"
                  >
                    <el-radio value="policy"
                      >按政策（标平 × {{ capRatio }}% + 批发分摊）</el-radio
                    >
                    <el-radio value="manual">手动逐月</el-radio>
                  </el-radio-group>
                </div>
                <template v-if="group.config.bid.capMode === 'policy'">
                  <div class="fix-grid cap-grid">
                    <div v-for="i in 12" :key="i" class="fix-cell cap-cell">
                      <span class="fix-month">{{ i }} 月</span>
                      <span class="cap-value">{{ capText(policyCaps[i - 1]) }}</span>
                    </div>
                  </div>
                  <p class="fp-hint">
                    当月上限 = 标平价 × {{ capRatio }}% + 批发分摊传导单价（元/MWh）；按组内客户当月电量加权展示，测算时逐客户计算。
                  </p>
                </template>
                <template v-if="group.config.bid.capMode === 'manual'">
                  <p class="fp-hint">
                    手动上限按 12 个月分别填写（元/MWh，含批发分摊传导单价），直接作为当月套餐价格上限；缺月不能锁定配置或参与测算。
                  </p>
                  <div class="fix-grid">
                    <div v-for="i in 12" :key="i" class="fix-cell">
                      <span class="fix-month">{{ i }} 月</span>
                      <el-input-number
                        v-model="group.config.bid.capPrices[i - 1]"
                        :min="0"
                        :step="5"
                        :precision="2"
                        :disabled="locked"
                        controls-position="right"
                        size="small"
                        style="width: 100%"
                      />
                    </div>
                  </div>
                  <p v-if="capMissingMonths.length" class="fp-hint cap-missing">
                    缺少 {{ capMissingMonths.join("、") }} 月上限价
                  </p>
                </template>
              </template>
              <p v-else class="fp-hint">
                不封顶仅用于测算；竞价配置合同须约定价格上限。
              </p>
            </div>

            <div class="fp-block">
              <div class="fp-head">
                <div class="fp-title">分时曲线模式：</div>
                <el-radio-group
                  v-model="group.config.bid.curveMode"
                  size="small"
                  :disabled="locked"
                >
                  <el-radio value="std">标准曲线</el-radio>
                  <el-radio value="custom">自定义曲线</el-radio>
                </el-radio-group>
              </div>

              <div class="fp-head fp-head-source">
                <div class="fp-title">曲线来源：</div>
                <el-radio-group
                  v-model="group.config.bid.curveSource"
                  size="small"
                  :disabled="locked"
                >
                  <el-radio value="base">
                    {{
                      group.config.bid.curveMode === "std"
                        ? "基准关联曲线（可手动调整）"
                        : "基准曲线（可手动调整）"
                    }}
                  </el-radio>
                  <el-radio value="best">
                    {{
                      group.config.bid.curveMode === "std"
                        ? "每家各自最优关联曲线（只可查看）"
                        : "每家各自最优曲线（只可查看）"
                    }}
                  </el-radio>
                </el-radio-group>
              </div>

              <!-- 基准曲线：可手动调整 -->
              <template v-if="curveSource === 'base'">
                <template v-if="group.config.bid.curveMode === 'std'">
                  <div class="curve-head">
                    <span v-for="n in 6" :key="n" class="curve-head-cell">
                      <i>月份</i><i>关联曲线</i>
                    </span>
                  </div>
                  <div class="fix-grid">
                    <div
                      v-for="(refItem, i) in group.config.bid.fixCurveRefs"
                      :key="i"
                      class="fix-cell"
                      :class="{ 'is-prev': refItem === 'prev' }"
                    >
                      <span class="fix-month">{{ i + 1 }} 月</span>
                      <el-select
                        v-model="group.config.bid.fixCurveRefs[i]"
                        size="small"
                        :disabled="locked"
                        style="width: 100%"
                      >
                        <el-option label="上月" value="prev" />
                        <el-option label="本月" value="cur" />
                      </el-select>
                    </div>
                  </div>
                  <p class="fp-hint">
                    关联曲线选「本月」= 当月日前分时比例曲线；「上月」=
                    上月日前分时比例曲线（标幺化，24 点之和 =
                    24）。固定价与联动月度价格均按此曲线分解到 24 小时。1
                    月或上月数据缺失时自动回退本月。
                  </p>
                  <div class="curve-foot std-foot">
                    <span class="std-foot-tip"
                      >本月 {{ 12 - prevCount }} 个月 · 上月
                      {{ prevCount }} 个月</span
                    >
                    <div class="fp-actions">
                      <el-button
                        size="small"
                        :disabled="locked || !prevCount"
                        @click="handleResetStdRefs"
                        >恢复全部本月</el-button
                      >
                    </div>
                  </div>
                </template>
                <template v-else>
                  <p class="fp-hint">
                    基准曲线：24 点，每点限基准 ±0.1，24 点之和须 = 24，保留 2
                    位小数；修改后请手动配平，合计 ≠ 24 时该配置组不参与测算。
                  </p>
                  <!-- 基准曲线可视化：随手动调整实时更新 -->
                  <div class="curve-preview">
                    <div class="bc-peak">
                      {{ curveSummary(group.config.bid.customCurve) }}
                    </div>
                    <div class="bc-plot">
                      <svg
                        class="bc-svg"
                        viewBox="0 0 600 56"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label="基准曲线预览"
                      >
                        <polygon
                          :points="curveArea(group.config.bid.customCurve)"
                          class="bc-area"
                        />
                        <line
                          x1="0"
                          :y1="baseY(group.config.bid.customCurve)"
                          x2="600"
                          :y2="baseY(group.config.bid.customCurve)"
                          class="bc-base"
                        />
                        <polyline
                          :points="
                            curvePointsText(group.config.bid.customCurve)
                          "
                          class="bc-line"
                          vector-effect="non-scaling-stroke"
                        />
                        <circle
                          v-for="(pt, h) in curvePoints(
                            group.config.bid.customCurve,
                          )"
                          :key="h"
                          :cx="pt.x"
                          :cy="pt.y"
                          r="2.2"
                          class="bc-dot"
                        >
                          <title>{{ h }}时 {{ pt.value.toFixed(2) }}</title>
                        </circle>
                      </svg>
                    </div>
                    <div class="bc-axis">
                      <span>0</span><span>6</span><span>12</span><span>18</span
                      ><span>23 时</span>
                    </div>
                  </div>
                  <div class="curve-grid">
                    <div
                      v-for="(v, i) in group.config.bid.customCurve"
                      :key="i"
                      class="curve-cell"
                    >
                      <span class="curve-hour">{{ i }} 时</span>
                      <el-input-number
                        :model-value="v"
                        :min="curveBounds[i].min"
                        :max="curveBounds[i].max"
                        :step="0.01"
                        :precision="2"
                        :disabled="locked"
                        controls-position="right"
                        size="small"
                        style="width: 100%"
                        @change="(val) => handleCurvePoint(i, val)"
                      />
                    </div>
                  </div>
                  <div class="curve-foot">
                    <span
                      >24 点之和：<b
                        :class="{ bad: Math.abs(customSum - 24) > 0.001 }"
                        >{{ customSum.toFixed(2) }}</b
                      >（须 = 24）</span
                    >
                    <span v-if="!curveBalanced" class="curve-invalid"
                      >未配平：该组暂不参与测算，请手动调整其他时点使合计回到
                      24</span
                    >
                    <div class="fp-actions">
                      <el-button
                        size="small"
                        :disabled="locked"
                        @click="handleResetBaseCurve"
                        >恢复初始基准曲线</el-button
                      >
                    </div>
                  </div>
                  <p class="bp-note">
                    逐家独立优化：每家客户用自己的电量，在合同 ±0.1 约束内优化
                    24 点比例。<br />基准曲线来自参数配置页的年度配置（存数据库）；未配置时无法使用自定义最优曲线。
                  </p>
                </template>
              </template>
              <!-- 每家各自最优：选择后自动计算并内联展示，只读 -->
              <template v-else>
                <p class="fp-hint best-note">
                  当前按每家各自最优{{
                    group.config.bid.curveMode === "std" ? "关联曲线" : "曲线"
                  }}测算（未生成的客户回退公共曲线）。结果只可查看、不能手动修改；需要调整请切换到「基准{{
                    group.config.bid.curveMode === "std" ? "关联曲线" : "曲线"
                  }}」。
                </p>
                <div class="best-actions">
                  <el-button
                    size="small"
                    type="primary"
                    :loading="computingBest"
                    :disabled="!canComputeBest"
                    @click="computeBestNow"
                  >
                    {{ optData ? "重新测算" : "计算每家最优曲线" }}
                  </el-button>
                  <el-radio-group
                    v-if="group.config.bid.curveMode === 'custom'"
                    v-model="curveIntensity"
                    size="small"
                    :disabled="locked"
                  >
                    <el-radio-button value="best">最优</el-radio-button>
                    <el-radio-button value="half">次优（50%）</el-radio-button>
                  </el-radio-group>
                  <span v-if="bestReadyHint" class="fp-hint best-ready-hint">
                    {{ bestReadyHint }}
                  </span>
                </div>
                <p v-if="halfMissingCount" class="fp-hint best-stale">
                  有 {{ halfMissingCount }} 家客户的旧数据未生成次优曲线，当前暂按最优曲线测算；请点击「重新测算」生成。
                </p>
                <p v-if="computingBest" class="fp-hint">
                  正在按当前参数计算每家最优曲线…
                </p>
                <template v-else-if="optData">
                  <p v-if="bestStale" class="fp-hint best-stale">
                    参数已变化，请点击「重新测算」获取最新结果。
                  </p>
                  <div class="best-summary">
                    <div class="bs-cell">
                      <span class="bs-label">基准曲线（竞价）</span>
                      <b class="bs-value">{{ wan(optData.totalBefore) }}</b>
                      <i>万元</i>
                    </div>
                    <i class="bi bi-arrow-right bs-arrow" />
                    <template
                      v-if="optData.mode === 'custom' && optData.totalHalf != null"
                    >
                      <div class="bs-cell">
                        <span class="bs-label">次优（50%）（竞价）</span>
                        <b class="bs-value">{{ wan(optData.totalHalf) }}</b>
                        <i>万元</i>
                      </div>
                      <i class="bi bi-arrow-right bs-arrow" />
                    </template>
                    <div class="bs-cell">
                      <span class="bs-label">最优曲线（竞价）</span>
                      <b class="bs-value">{{ wan(optData.totalAfter) }}</b>
                      <i>万元</i>
                    </div>
                    <div class="bs-cell bs-diff">
                      <span class="bs-label">{{
                        curveIntensity === "half" ? "次优收益" : "优化收益"
                      }}</span>
                      <b class="bs-value">{{ signedWan(summaryGain) }}</b>
                      <i>万元</i>
                    </div>
                    <span v-if="optData.missingStd?.length" class="bs-warn"
                      >{{ optData.missingStd.join("、") }} 为固定标平套餐，曲线不影响电费，未参与优化</span
                    >
                    <span v-if="optData.missingData?.length" class="bs-warn"
                      >{{ optData.missingData.join("、") }} 无用电数据，未参与优化</span
                    >
                    <span v-if="optData.missingHours?.length" class="bs-warn"
                      >缺少 {{ optData.missingHours.join("、") }} 的 24 点分时电量，未参与优化</span
                    >
                  </div>

                  <div class="best-list">
                    <div
                      v-for="row in optData.results"
                      :key="row.customerId"
                      class="best-row"
                    >
                      <div class="best-row-head">
                        <div class="best-name">
                          {{ row.customerName }}
                          <el-tag
                            v-if="!row.hasData"
                            size="small"
                            type="info"
                            effect="plain"
                            >无用电数据</el-tag
                          >
                          <el-tag
                            v-else-if="row.skippedReason === 'std'"
                            size="small"
                            type="success"
                            effect="plain"
                            >固定标平</el-tag
                          >
                          <el-tag
                            v-else-if="row.skippedReason === 'no-hours'"
                            size="small"
                            type="warning"
                            effect="plain"
                            >无 24 点数据</el-tag
                          >
                          <el-tag
                            v-else-if="row.optimized && row.beatsStd === false"
                            size="small"
                            type="info"
                            effect="plain"
                            >标平更优</el-tag
                          >
                        </div>
                        <div class="best-figures">
                          <template v-if="optData.mode === 'custom'">
                            <span class="bf-item">
                              <em>基准</em>{{ wan(row.before) }}
                            </span>
                            <span
                              class="bf-item"
                              :class="{ active: curveIntensity === 'half' }"
                            >
                              <em>次优</em
                              >{{ row.halfFee != null ? wan(row.halfFee) : "—" }}
                              <small v-if="row.halfRatio != null"
                                >{{ Math.round(row.halfRatio * 100) }}%</small
                              >
                            </span>
                            <span
                              class="bf-item"
                              :class="{ active: curveIntensity === 'best' }"
                            >
                              <em>最优</em>{{ wan(row.after) }}
                            </span>
                          </template>
                          <template v-else>
                            <span class="bf-before">{{ wan(row.before) }}</span>
                            <i class="bi bi-arrow-right" />
                            <span class="bf-after">{{ wan(row.after) }}</span>
                          </template>
                          <span
                            class="bf-diff"
                            :class="{ up: activeGain(row) > 0.005 }"
                            :title="
                              curveIntensity === 'half'
                                ? '当前按次优曲线测算的收益'
                                : '当前按最优曲线测算的收益'
                            "
                            >{{ signedWan(activeGain(row)) }}</span
                          >
                          <span class="bf-unit">万元</span>
                          <el-button
                            v-if="optData.mode === 'std'"
                            class="best-copy-btn"
                            link
                            type="primary"
                            size="small"
                            title="复制该客户 12 个月关联曲线，粘贴到 Excel 自动横向展开"
                            @click="copyBestLinks(row)"
                            >复制</el-button
                          >
                        </div>
                      </div>

                      <div v-if="rowReason(row)" class="best-reason">
                        {{ rowReason(row) }}
                      </div>

                      <!-- 标准曲线：12 个月选择 -->
                      <div v-if="optData.mode === 'std'" class="best-months">
                        <span
                          v-for="(refItem, i) in row.links"
                          :key="i"
                          class="best-month"
                          :class="refItem === 'prev' ? 'prev' : 'cur'"
                        >
                          <b>{{ i + 1 }}</b
                          >{{ refItem === "prev" ? "上月" : "本月" }}
                        </span>
                      </div>

                      <!-- 自定义曲线：24 点迷你柱状图 -->
                      <div v-else class="best-chart">
                        <div class="bc-peak">
                          {{ curveSummary(row.customCurve) }}
                        </div>
                        <div class="bc-legend">
                          <span><i class="lg-before" />优化前（基准）</span>
                          <span><i class="lg-half" />次优（50%）</span>
                          <span><i class="lg-after" />最优</span>
                        </div>
                        <div class="bc-plot">
                          <svg
                            class="bc-svg"
                            viewBox="0 0 600 56"
                            preserveAspectRatio="none"
                            role="img"
                            :aria-label="`${row.customerName} 优化前后 24 点曲线`"
                          >
                            <polygon
                              :points="curveArea(row.customCurve, rowCurveStats(row))"
                              class="bc-area"
                            />
                            <line
                              x1="0"
                              :y1="baseY(row.customCurve, rowCurveStats(row))"
                              x2="600"
                              :y2="baseY(row.customCurve, rowCurveStats(row))"
                              class="bc-base"
                            />
                            <polyline
                              v-if="row.beforeCurve"
                              :points="
                                curvePointsText(
                                  row.beforeCurve,
                                  rowCurveStats(row),
                                )
                              "
                              class="bc-line bc-line-before"
                              vector-effect="non-scaling-stroke"
                            />
                            <polyline
                              v-if="row.customCurveHalf"
                              :points="
                                curvePointsText(
                                  row.customCurveHalf,
                                  rowCurveStats(row),
                                )
                              "
                              class="bc-line bc-line-half"
                              :class="
                                curveIntensity === 'half'
                                  ? 'bc-line-active'
                                  : 'bc-line-dim'
                              "
                              vector-effect="non-scaling-stroke"
                            />
                            <polyline
                              :points="
                                curvePointsText(
                                  row.customCurve,
                                  rowCurveStats(row),
                                )
                              "
                              class="bc-line"
                              :class="
                                curveIntensity === 'half'
                                  ? 'bc-line-dim'
                                  : 'bc-line-active'
                              "
                              vector-effect="non-scaling-stroke"
                            />
                            <circle
                              v-for="(pt, h) in curvePoints(
                                activeCurveOf(row),
                                rowCurveStats(row),
                              )"
                              :key="h"
                              :cx="pt.x"
                              :cy="pt.y"
                              r="2.2"
                              class="bc-dot"
                            >
                              <title>{{ h }}时 {{ pt.value.toFixed(2) }}</title>
                            </circle>
                          </svg>
                        </div>
                        <div class="bc-axis">
                          <span>0</span><span>6</span><span>12</span
                          ><span>18</span><span>23 时</span>
                        </div>
                        <!-- 24 点数值：图表之外必须能直接读到每个数 -->
                        <div class="bc-values">
                          <div
                            v-for="(v, h) in activeCurveOf(row)"
                            :key="h"
                            class="bc-value"
                          >
                            <span class="bv-hour">{{ h }}时</span>
                            <b class="bv-num" :class="{ hot: v >= 1 }">{{
                              Number(v).toFixed(2)
                            }}</b>
                            <span
                              v-if="curveDelta(row, h, activeCurveOf(row))"
                              class="bv-delta"
                              :class="curveDelta(row, h, activeCurveOf(row)).dir"
                              >{{
                                curveDelta(row, h, activeCurveOf(row)).text
                              }}</span
                            >
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <p class="opt-tip best-hint">
                    按竞价口径比较：基准曲线 → 最优曲线；次优曲线目标为最优增量的一半。曲线只影响竞价套餐。标平更优的客户即使曲线有收益，实际仍按标平计费；收益为
                    0 表示在基准 ±0.1 约束内没有找到更优曲线。折线图灰色虚线为基准曲线，绿色实线为最优曲线，橙色实线为次优（50%）曲线，共用同一纵轴；水平虚线为均值
                    1.0。下方数值为当前力度生效曲线的 24 点原值。
                  </p>
                </template>
                <p v-else-if="bestError" class="fp-hint best-error">
                  {{ bestError }}
                </p>
                <p v-else class="fp-hint">点击上方按钮开始测算每家最优曲线。</p>
                <p v-if="group.config.bid.curveMode === 'std'" class="bp-note">
                  逐家独立优化：每家客户用自己的电量，为 12
                  个月各自选择本月/上月曲线。曲线只进入竞价分时价；标平更优的客户最终仍按标平计费。
                </p>
                <p v-else class="bp-note">
                  逐家独立优化：每家客户用自己的电量，在合同 ±0.1 约束内优化 24
                  点比例。<br />基准曲线来自参数配置页的年度配置（存数据库）；未配置时无法使用自定义最优曲线。
                </p>
              </template>
              <el-divider class="fp-divider" />

              <div class="fp-head">
                <div class="fp-title">固定价方式：</div>
                <el-radio-group
                  v-model="group.config.bid.fixMode"
                  size="small"
                  :disabled="locked"
                >
                  <el-radio value="monthly">逐月固定价</el-radio>
                  <el-radio value="batch">批量价 · 日前标幺</el-radio>
                  <el-radio value="breakeven"
                    >逐月签约底价（保本求解）</el-radio
                  >
                </el-radio-group>
              </div>

              <template v-if="group.config.bid.fixMode === 'monthly'">
                <p class="fp-hint">
                  逐月填报固定价，按下方关联曲线分解到 24 小时。
                </p>
                <div class="fix-bulk">
                  <span class="fix-bulk-label">统一价格</span>
                  <el-input-number
                    v-model="bulkFixPrice"
                    :min="fixMin"
                    :max="fixMax"
                    :step="5"
                    :disabled="locked || !store.settings"
                    controls-position="right"
                    size="small"
                    style="width: 130px"
                    @keyup.enter="applyBulkFixPrice"
                  />
                  <span class="fix-bulk-unit">元/MWh</span>
                  <el-button
                    size="small"
                    :disabled="locked || !store.settings"
                    @click="applyBulkFixPrice"
                  >
                    一键填充 12 个月
                  </el-button>
                  <span class="fp-hint fix-bulk-hint">
                    填充后仍可单独调整某个月
                  </span>
                </div>
                <div class="fix-grid">
                  <div
                    v-for="(price, i) in group.config.bid.fixPrices"
                    :key="i"
                    class="fix-cell"
                  >
                    <span class="fix-month">{{ i + 1 }} 月</span>
                    <el-input-number
                      v-model="group.config.bid.fixPrices[i]"
                      :min="fixMin"
                      :max="fixMax"
                      :step="5"
                      :disabled="locked"
                      controls-position="right"
                      size="small"
                      style="width: 100%"
                    />
                  </div>
                </div>
              </template>
              <div
                v-else-if="group.config.bid.fixMode === 'batch'"
                class="fp-batch"
              >
                <div class="bp-inline">
                  <label>固定价格（批量套用）</label>
                  <el-input-number
                    v-model="group.config.bid.fixPrice"
                    :min="fixMin"
                    :max="fixMax"
                    :step="5"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 120px"
                  />
                  <span class="unit">元/MWh</span>
                  <span class="hint">范围 {{ fixMin }} ~ {{ fixMax }}</span>
                </div>
                <p class="fp-hint">
                  批量价 ×（该月日前均价 ÷
                  全年日均价）自动生成每月固定价，高电价月份固定价高、低电价月份低，按
                  {{ fixMin }}~{{ fixMax }} 截断。
                </p>
                <table class="bp-table">
                  <thead>
                    <tr>
                      <th>月份</th>
                      <th>日前均价<span>元/MWh</span></th>
                      <th>÷全年均价<span>系数</span></th>
                      <th>标幺固定价<span>元/MWh</span></th>
                      <th>煤电联动后<span>元/MWh</span></th>
                      <th>
                        最终固定价<span>{{ fixMin }}~{{ fixMax }}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in batchPreview" :key="row.month">
                      <td>
                        {{ row.month }} 月
                        <span v-if="row.extrapolated" class="bp-tag">外推</span>
                      </td>
                      <td>{{ fmtPrice(row.avg) }}</td>
                      <td>{{ fmtCoeff(row.coeff) }}</td>
                      <td>{{ fmtPrice(row.std) }}</td>
                      <td class="bp-na">
                        {{ row.coal == null ? "—" : fmtPrice(row.coal) }}
                      </td>
                      <td>
                        {{ fmtPrice(row.final) }}
                        <span v-if="row.clamped" class="bp-tag warn">截断</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p class="bp-note">
                  全年日均价按 12 个月月均价简单平均（含外推月份），为
                  {{ fmtPrice(annualAvg) }} 元/MWh；「最终固定价」= 标幺固定价 +
                  煤电联动（若启用），再按 {{ fixMin }}~{{ fixMax }} 截断。
                </p>
              </div>
              <div v-else class="fp-breakeven">
                <div class="be-head">
                  <div class="be-desc">
                    <b>逐月签约底价（保本求解）</b>
                    <span
                      >曲线固定，逐客户逐月求解固定价，使当月毛利（零售收入 −
                      购电成本）趋近于 0。</span
                    >
                  </div>
                  <el-button
                    size="small"
                    type="primary"
                    :disabled="locked || !members.length"
                    :loading="solvingBe"
                    @click="runSolveBreakEven"
                    >立即求解</el-button
                  >
                </div>
                <p v-if="beData" class="be-meta">
                  最近求解：{{ beTimeText }}，成功
                  {{ beData.solved }} 个「客户-月」，未求解
                  {{ beData.unsolved }} 个；价格区间 {{ beData.fixMin }}~{{
                    beData.fixMax
                  }}
                  元/MWh{{ beCapText }}。切换曲线来源或修改曲线后请重新求解；点击单元格查看求解过程，悬停可查看套餐上限与返还单价。
                </p>
                <p v-else class="fp-hint">
                  尚未求解。点击「立即求解」后，每家客户按自己的底价参与测算。
                </p>
                <div v-if="beData" class="be-scroll">
                  <table class="be-table">
                    <thead>
                      <tr>
                        <th>客户</th>
                        <th
                          title="各月「负荷加权曲线系数」相对 1 的最大偏差；无影响表示切换曲线不改变该客户收入"
                        >
                          曲线影响
                        </th>
                        <th v-for="m in 12" :key="m">{{ m }} 月</th>
                        <th class="be-copy-col">复制</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in beData.results" :key="row.customerId">
                        <td class="be-customer">{{ row.customerName }}</td>
                        <td
                          class="be-impact"
                          :class="{ hit: row.curveImpact > 0.0005 }"
                        >
                          {{ impactText(row.curveImpact) }}
                        </td>
                        <td v-for="item in row.months" :key="item.month">
                          <button
                            v-if="item.price !== null"
                            type="button"
                            class="be-cell"
                            :class="{
                              warn: item.note !== 'solved',
                              capped: item.capAdjusted,
                              danger: item.capUnavoidable,
                              'rollback-failed': item.capRollbackFailed,
                            }"
                            :title="beCellTip(item)"
                            @click="openBeCell(row, item)"
                          >
                            {{ item.price.toFixed(2) }}
                          </button>
                          <span
                            v-else
                            class="be-na"
                            :title="beNoteText(item.note)"
                            >{{
                              item.note === "no-data" ? "无数据" : "—"
                            }}</span
                          >
                        </td>
                        <td class="be-copy-col">
                          <el-button
                            link
                            type="primary"
                            size="small"
                            title="复制该客户 12 月底价，粘贴到 Excel 自动横向展开"
                            @click="copyBeRow(row)"
                            >复制</el-button
                          >
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-if="beData" class="be-actions">
                  <el-button
                    size="small"
                    plain
                    type="primary"
                    @click="openBeProcess"
                    >查看计算过程</el-button
                  >
                  <span class="be-actions-hint"
                    >含公式、代入值与数据来源</span
                  >
                </div>
              </div>
              <el-dialog
                v-model="beVisible"
                :title="beTitle"
                width="760px"
                append-to-body
              >
                <template v-if="beCell">
                  <p class="be-dialog-note">{{ beNoteText(beCell.note) }}</p>
                  <p v-if="beCell.curveFactor != null" class="be-dialog-note">
                    曲线影响度：{{ Number(beCell.curveFactor).toFixed(4) }}
                    <span v-if="Math.abs(beCell.curveFactor - 1) < 0.0005"
                      >（= 1，曲线不改变该月收入）</span
                    >
                  </p>
                  <p v-if="beCell.capAdjusted" class="be-dialog-note">
                    已回退至封顶边界：原保本价
                    {{ beCell.rollbackFrom == null ? "—" : Number(beCell.rollbackFrom).toFixed(2) }}
                    →
                    {{ beCell.price == null ? "—" : Number(beCell.price).toFixed(2) }}
                    元/MWh。
                  </p>
                  <p v-else-if="beCell.capUnavoidable" class="be-dialog-note">
                    最低固定价仍触顶，无法同时保本且无返还（已取最低价）。
                  </p>
                  <p v-else-if="beCell.capRollbackFailed" class="be-dialog-note">
                    回退失败：回退后毛利变化超过 1 元，已保留原保本价。
                  </p>
                  <el-table
                    :data="beCell.iterations"
                    size="small"
                    border
                    max-height="360"
                  >
                    <el-table-column type="index" label="#" width="46" />
                    <el-table-column
                      label="试算固定价(元/MWh)"
                      width="140"
                      align="right"
                    >
                      <template #default="{ row }">
                        {{ Number(row.price).toFixed(2) }}
                      </template>
                    </el-table-column>
                    <el-table-column label="当月收入(万元)" align="right">
                      <template #default="{ row }">{{ wan(row.fee) }}</template>
                    </el-table-column>
                    <el-table-column label="当月毛利(元)" align="right">
                      <template #default="{ row }">
                        {{ Number(row.gross).toFixed(2) }}
                      </template>
                    </el-table-column>
                    <el-table-column
                      label="套餐上限(元/MWh)"
                      width="130"
                      align="right"
                    >
                      <template #default="{ row }">
                        {{ row.cap == null ? "—" : Number(row.cap).toFixed(2) }}
                      </template>
                    </el-table-column>
                    <el-table-column
                      label="返还单价(元/MWh)"
                      width="130"
                      align="right"
                    >
                      <template #default="{ row }">
                        {{ Number(row.refundPer || 0).toFixed(2) }}
                      </template>
                    </el-table-column>
                  </el-table>
                  <p class="be-dialog-note">
                    最终：固定价
                    {{ beCell.price === null ? "—" : beCell.price.toFixed(2) }}
                    元/MWh，当月收入 {{ wan(beCell.income) }} 万元，当月成本
                    {{ wan(beCell.cost) }} 万元，毛利
                    {{ Number(beCell.gross).toFixed(2) }} 元。
                  </p>
                  <p class="be-dialog-note">
                    套餐上限：{{
                      beCell.cap == null
                        ? "—"
                        : `${Number(beCell.cap).toFixed(2)} 元/MWh`
                    }}；返还单价：{{ Number(beCell.refundPer || 0).toFixed(2) }}
                    元/MWh。
                  </p>
                </template>
              </el-dialog>

              <el-dialog
                v-model="beProcessVisible"
                title="逐月签约底价 · 计算过程"
                width="1080px"
                append-to-body
                class="be-process-dialog"
              >
                <template v-if="beData">
                  <div class="bp-summary">
                    <span>求解时间：{{ beTimeText }}</span>
                    <span
                      >成功 {{ beData.solved }} 个「客户-月」，未求解
                      {{ beData.unsolved }} 个</span
                    >
                    <span
                      >价格区间 {{ beData.fixMin }}~{{ beData.fixMax }}
                      元/MWh</span
                    >
                    <span v-if="beCapText">{{ beCapText }}</span>
                  </div>

                  <div class="bp-src-card">
                    <div class="bp-src-title">计算口径与数据来源</div>
                    <ul class="bp-src-list">
                      <li>
                        <b>固定价区间</b>{{ beData.fixMin }}~{{
                          beData.fixMax
                        }}
                        元/MWh｜来源：参数配置页「竞价固定价上下限」
                      </li>
                      <li v-if="beCtx && beCtx.capEnabled">
                        <b>封顶上限</b>
                        <template v-if="beCtx.capMode === 'manual'"
                          >手动逐月上限价｜来源：本配置组封顶设置</template
                        >
                        <template v-else
                          >当月标平电能量价 × {{ beCtx.capRatio }}% +
                          批发分摊单价｜来源：参数配置页「竞价上限比例」</template
                        >
                      </li>
                      <li v-else>
                        <b>封顶上限</b>已关闭｜来源：本配置组封顶设置
                      </li>
                      <li>
                        <b>返还单价</b>max(竞价电能量价 + 约定价差 + 批发分摊
                        − 封顶上限, 0)｜来源：引擎封顶口径
                      </li>
                      <li>
                        <b>标准平价</b>{{ beCtx?.stdRatios?.monRatio }}% 月基准价
                        + {{ beCtx?.stdRatios?.spotRatio }}%
                        日前价（客户可切换年度口径）｜来源：参数配置页政策比例
                      </li>
                      <li>
                        <b>竞价占比</b>固定价
                        {{ beCtx?.bidRatios?.fixRatio }}% + 月度
                        {{ beCtx?.bidRatios?.bidMonRatio }}% + 现货
                        {{ beCtx?.bidRatios?.spotRatio }}%｜来源：本配置组竞价配置
                      </li>
                      <li>
                        <b>成本参数</b>年度覆盖率
                        {{ beCtx?.cost?.covAnnual }}%、月度覆盖率
                        {{ beCtx?.cost?.covMonth }}%、双边占比
                        {{ beCtx?.cost?.bilShare }}%、灵活价格比例
                        {{ beCtx?.cost?.flexRatio }}%｜来源：配置组中长期合约设置
                      </li>
                      <li>
                        <b>电量</b>客户档案月度 24 点电量 × 电量整体调整（客户级覆盖优先）｜来源：客户档案
                        + 参数配置页
                      </li>
                      <li>
                        <b>市场价</b>日前 24 点均价来自市场月度日均价；月基准价 /
                        结算均价来自月度电价接口｜来源：overview / monthly-price
                      </li>
                    </ul>
                  </div>

                  <div class="bp-body">
                    <aside class="bp-customers">
                      <button
                        v-for="row in beData.results"
                        :key="row.customerId"
                        type="button"
                        class="bp-customer-btn"
                        :class="{
                          active: row.customerId === beActiveCustomer,
                        }"
                        @click="pickBeCustomer(row.customerId)"
                      >
                        <span class="bp-customer-name">{{
                          row.customerName
                        }}</span>
                        <span class="bp-customer-meta"
                          >{{ beSolvedCount(row) }}/12 月已求解</span
                        >
                      </button>
                    </aside>

                    <section v-if="beProcessCustomer" class="bp-detail">
                      <header class="bp-customer-head">
                        <b>{{ beProcessCustomer.customerName }}</b>
                        <span
                          >套餐：{{ bePlanText(beProcessCustomer.plan) }}</span
                        >
                        <span
                          >标平口径：{{
                            beProcessCustomer.stdType === "year"
                              ? "年度"
                              : "月度"
                          }}</span
                        >
                        <span
                          >峰谷：{{
                            beProcessCustomer.pvOn ? "是" : "否"
                          }}</span
                        >
                        <span
                          >电量调整：{{ beProcessCustomer.qtyScale }}%</span
                        >
                        <span
                          >曲线影响：{{
                            impactText(beProcessCustomer.curveImpact)
                          }}</span
                        >
                      </header>

                      <el-collapse v-model="beOpenMonths">
                        <el-collapse-item
                          v-for="m in beProcessCustomer.months"
                          :key="m.month"
                          :name="m.month"
                        >
                          <template #title>
                            <span class="bp-month-title">{{
                              beMonthTitle(m)
                            }}</span>
                            <el-tag
                              v-if="m.note !== 'solved'"
                              size="small"
                              type="warning"
                              effect="plain"
                              class="bp-month-tag"
                              >{{ beNoteShort(m.note) }}</el-tag
                            >
                          </template>

                          <div v-if="!m.detail" class="bp-empty">
                            {{ beNoteText(m.note) }}
                          </div>
                          <div v-else class="bp-month-body">
                            <div class="bp-block">
                              <div class="bp-block-h">① 数据来源</div>
                              <table class="bp-kv">
                                <tbody>
                                  <tr>
                                    <th>当月电量 Q</th>
                                    <td>{{ beNumber(m.detail.q) }} MWh</td>
                                    <td>
                                      客户档案月度 24 点电量 × 电量整体调整
                                      {{ beProcessCustomer.qtyScale }}%
                                    </td>
                                  </tr>
                                  <tr>
                                    <th>日前 24 点均价</th>
                                    <td>
                                      {{ beNumber(m.detail.spotAvg) }} 元/MWh
                                    </td>
                                    <td>市场月度日均价（overview）</td>
                                  </tr>
                                  <tr>
                                    <th>月基准价</th>
                                    <td>
                                      {{ beNumber(m.detail.monthBasePrice) }}
                                      元/MWh
                                    </td>
                                    <td>月度电价接口 curve</td>
                                  </tr>
                                  <tr>
                                    <th>月结算均价</th>
                                    <td>
                                      {{ beNumber(m.detail.marketSettle) }}
                                      元/MWh
                                    </td>
                                    <td>月度电价接口 settle（年度标平用）</td>
                                  </tr>
                                  <tr>
                                    <th>竞价曲线</th>
                                    <td>
                                      {{ beCurveRefText(m.detail) }}
                                      <span v-if="m.detail.curveFallback"
                                        >（回退）</span
                                      >
                                    </td>
                                    <td>配置组 fixCurveRefs / customCurve</td>
                                  </tr>
                                  <tr>
                                    <th>曲线影响系数</th>
                                    <td>
                                      {{ beNumber(m.detail.curveFactor, 4) }}
                                    </td>
                                    <td>
                                      Σ(当月电量[h] × 曲线系数[h]) ÷
                                      Σ当月电量[h]
                                    </td>
                                  </tr>
                                  <tr>
                                    <th>峰谷净调节</th>
                                    <td>
                                      {{ beNumber(m.detail.pvUnitNet) }} 元/MWh
                                    </td>
                                    <td>
                                      {{
                                        beProcessCustomer.pvOn
                                          ? "客户档案峰谷 + 参数配置区域比价"
                                          : "未启用峰谷"
                                      }}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>

                            <div class="bp-block">
                              <div class="bp-block-h">
                                ② 零售收入（两套套餐分别测算，再自动择优）
                              </div>
                              <div class="bp-formula">
                                <p>
                                  <b>标准平价</b>（{{
                                    beProcessCustomer.stdType === "year"
                                      ? "年度"
                                      : "月度"
                                  }}）
                                </p>
                                <p v-if="beProcessCustomer.stdType === 'year'">
                                  标平分时价[h] = 月结算均价 × 日前分时比例[h]
                                </p>
                                <p v-else>
                                  标平分时价[h] = 月基准价 × 日前分时比例[h] ×
                                  {{ beCtx?.stdRatios?.monRatio }}% + 日前价[h]
                                  × {{ beCtx?.stdRatios?.spotRatio }}%
                                </p>
                                <p>
                                  标平电能量单价 = Σ(标平分时价[h] × 电量[h]) ÷
                                  Q =
                                  <b>{{ beNumber(m.detail.stdPrice) }}</b>
                                  元/MWh
                                </p>
                                <p>
                                  标平结算单价 = 电能量单价 + 批发分摊
                                  {{ beNumber(beCtx?.adjust?.wholesale) }} +
                                  约定价差 {{ beNumber(beCtx?.adjust?.spread) }}
                                  + 峰谷 {{ beNumber(m.detail.pvUnitNet) }} =
                                  <b>{{ beNumber(m.detail.stdUnit) }}</b>
                                </p>
                                <p>
                                  标平收入 = {{ beNumber(m.detail.q) }} ×
                                  {{ beNumber(m.detail.stdUnit) }} =
                                  <b>{{
                                    wan(
                                      (m.detail.q || 0) *
                                        (m.detail.stdUnit || 0),
                                    )
                                  }}</b>
                                  万元
                                </p>
                              </div>
                              <div class="bp-formula">
                                <p><b>竞价配置</b></p>
                                <p>
                                  固定价 = {{ beNumber(m.detail.fixBase) }} +
                                  煤电联动 {{ beNumber(m.detail.coalAdj) }} =
                                  {{
                                    beNumber(
                                      (m.detail.fixBase || 0) +
                                        (m.detail.coalAdj || 0),
                                    )
                                  }}（按 {{ beData.fixMin }}~{{ beData.fixMax }}
                                  截断后 {{ beNumber(m.detail.effFix) }}）
                                </p>
                                <p>
                                  竞价为：固定价占比
                                  {{ beCtx?.bidRatios?.fixRatio }}% × 固定价 ×
                                  曲线系数[h] + 月度占比
                                  {{ beCtx?.bidRatios?.bidMonRatio }}% × 月基准价
                                  × 曲线系数[h] + 现货占比
                                  {{ beCtx?.bidRatios?.spotRatio }}% × 日前价[h]
                                </p>
                                <p>
                                  竞价电能量单价 =
                                  <b>{{ beNumber(m.detail.bidPrice) }}</b>
                                  元/MWh
                                </p>
                                <p>
                                  封顶返还单价 = max({{
                                    beNumber(m.detail.bidPrice)
                                  }}
                                  + 价差 {{ beNumber(beCtx?.adjust?.spread) }}
                                  + 批发分摊
                                  {{ beNumber(beCtx?.adjust?.wholesale) }} −
                                  上限 {{ beNumber(m.detail.cap) }}, 0) =
                                  <b>{{ beNumber(m.detail.refundPer) }}</b>
                                </p>
                                <p>
                                  竞价结算单价 = 电能量单价 + 批发分摊 + 价差 −
                                  返还 + 峰谷 =
                                  <b>{{ beNumber(m.detail.bidUnit) }}</b>
                                </p>
                                <p>
                                  竞价收入 = {{ beNumber(m.detail.q) }} ×
                                  {{ beNumber(m.detail.bidUnit) }} =
                                  <b>{{
                                    wan(
                                      (m.detail.q || 0) *
                                        (m.detail.bidUnit || 0),
                                    )
                                  }}</b>
                                  万元
                                </p>
                              </div>
                              <p class="bp-adopt">
                                自动择优采用：<b>{{
                                  bePlanText(m.detail.plan)
                                }}</b
                                >（两套收入取高）
                              </p>
                            </div>

                            <div v-if="m.detail.cost" class="bp-block">
                              <div class="bp-block-h">
                                ③ 购电成本（与固定价无关，求解前已确定）
                              </div>
                              <div class="bp-formula">
                                <p>
                                  年度双边：
                                  {{ beNumber(m.detail.cost.bilQ) }} ×
                                  {{ beNumber(m.detail.cost.bilPrice) }} =
                                  {{ wan(m.detail.cost.bilCost) }} 万元
                                </p>
                                <p>
                                  年度集中：
                                  {{ beNumber(m.detail.cost.centQ) }} ×
                                  {{ beNumber(m.detail.cost.centPrice) }} =
                                  {{ wan(m.detail.cost.centCost) }} 万元
                                </p>
                                <p>
                                  月度集中：
                                  {{ beNumber(m.detail.cost.monthCentQ) }} ×
                                  {{ beNumber(m.detail.cost.monthCentPrice) }}
                                  = {{ wan(m.detail.cost.monthCentCost) }}
                                  万元
                                </p>
                                <p>
                                  现货：{{ wan(m.detail.cost.spotCost) }}
                                  万元（逐 24 点：未覆盖电量 × 日前价）
                                </p>
                                <p>
                                  分摊：{{ beNumber(m.detail.cost.q) }} ×
                                  {{ beNumber(m.detail.cost.adjustPrice) }} =
                                  {{ wan(m.detail.cost.allocCost) }} 万元
                                </p>
                                <p>
                                  合计成本 =
                                  <b>{{ wan(m.detail.cost.cost) }}</b>
                                  万元（{{ beNumber(m.detail.cost.cost) }} 元）
                                </p>
                                <p class="bp-adopt">
                                  数据口径：{{
                                    m.detail.cost.dailyBasis
                                      ? "逐日系数曲线（年度双边按日分解）"
                                      : "月度典型曲线（整客户回退口径）"
                                  }}
                                </p>
                              </div>
                            </div>

                            <div class="bp-block bp-gross">
                              <div class="bp-block-h">④ 当月毛利</div>
                              <p>
                                毛利 = 零售收入 {{ wan(m.income) }} − 购电成本
                                {{ wan(m.cost) }} =
                                <b>{{ beNumber(m.gross) }} 元</b>
                              </p>
                              <p>求解目标：|毛利| ≤ 1 元（保本）</p>
                            </div>

                            <div class="bp-block">
                              <div class="bp-block-h">
                                ⑤ 二分迭代（固定价 P ∈ [{{ beData.fixMin }},
                                {{ beData.fixMax }}]）
                              </div>
                              <el-table
                                :data="m.iterations"
                                size="small"
                                border
                                max-height="260"
                              >
                                <el-table-column
                                  type="index"
                                  label="#"
                                  width="44"
                                />
                                <el-table-column
                                  label="试算价"
                                  width="96"
                                  align="right"
                                >
                                  <template #default="{ row }">{{
                                    beNumber(row.price)
                                  }}</template>
                                </el-table-column>
                                <el-table-column label="区间 [lo, hi]" width="150">
                                  <template #default="{ row }">
                                    [{{ beNumber(row.lo) }},
                                    {{ beNumber(row.hi) }}]
                                  </template>
                                </el-table-column>
                                <el-table-column label="收入(万元)" align="right">
                                  <template #default="{ row }">{{
                                    wan(row.fee)
                                  }}</template>
                                </el-table-column>
                                <el-table-column label="毛利(元)" align="right">
                                  <template #default="{ row }">{{
                                    beNumber(row.gross)
                                  }}</template>
                                </el-table-column>
                                <el-table-column
                                  label="上限"
                                  width="90"
                                  align="right"
                                >
                                  <template #default="{ row }">{{
                                    beNumber(row.cap)
                                  }}</template>
                                </el-table-column>
                                <el-table-column
                                  label="返还单价"
                                  width="96"
                                  align="right"
                                >
                                  <template #default="{ row }">{{
                                    beNumber(row.refundPer)
                                  }}</template>
                                </el-table-column>
                                <el-table-column label="判定" width="120">
                                  <template #default="{ row }">
                                    {{
                                      row.final
                                        ? row.rollback
                                          ? "回退后最终"
                                          : "最终"
                                        : row.side === "profit"
                                          ? "盈利→上界"
                                          : row.side === "loss"
                                            ? "亏损→下界"
                                            : "命中"
                                    }}
                                  </template>
                                </el-table-column>
                              </el-table>
                              <p class="bp-tip">
                                每步取区间中点试算：毛利 &gt; 0 说明价格偏高，上界收缩到中点；毛利
                                &lt; 0 下界抬到中点；|毛利| ≤ 1 元或区间宽度 ≤ 0.01
                                元时停止。
                              </p>
                            </div>

                            <div
                              v-if="
                                m.capAdjusted ||
                                m.capUnavoidable ||
                                m.capRollbackFailed
                              "
                              class="bp-block"
                            >
                              <div class="bp-block-h">⑥ 封顶返还回退</div>
                              <p v-if="m.capAdjusted">
                                原保本价 {{ beNumber(m.rollbackFrom) }}
                                触顶（返还 {{ beNumber(m.refundPer) }}
                                元/MWh），在 [{{ beData.fixMin }},
                                {{ beNumber(m.rollbackFrom) }}]
                                内二分找到最大「返还 ≤ 0.005」的边界价
                                <b>{{ beNumber(m.price) }}</b
                                >，回退后毛利变化 ≤ 1 元。
                              </p>
                              <p v-else-if="m.capUnavoidable">
                                最低固定价仍触顶，区间内无法同时保本且无返还，已取最低价
                                {{ beNumber(m.price) }}。
                              </p>
                              <p v-else>
                                回退后毛利变化超过 1 元，已保留原保本价
                                {{ beNumber(m.price) }}。
                              </p>
                            </div>

                            <div class="bp-block bp-conclusion">
                              <div class="bp-block-h">⑦ 结论</div>
                              <p>{{ beNoteText(m.note) }}</p>
                              <p>
                                最终底价：<b>{{ beNumber(m.price) }} 元/MWh</b
                                >；当月收入 {{ wan(m.income) }} 万元，成本
                                {{ wan(m.cost) }} 万元，毛利
                                {{ beNumber(m.gross) }} 元。
                              </p>
                            </div>
                          </div>
                        </el-collapse-item>
                      </el-collapse>
                    </section>
                  </div>
                </template>
              </el-dialog>
            </div>
          </section>

          <!-- 成本侧参数 -->
          <section class="cfg-sec cfg-amber">
            <div class="sub-h">
              <span class="dot dot-amber" />中长期合约设置
              <span class="variant-tag">三个品种</span>
            </div>
            <div class="lt-cover">
              <div class="field">
                <label>年度合约覆盖率<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.cost.covAnnual"
                  :min="0"
                  :max="100"
                  :step="1"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 140px"
                  @change="handleCovAnnualChange"
                />
              </div>
              <div class="field">
                <label>月度合约覆盖率<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.cost.covMonth"
                  :min="0"
                  :max="100"
                  :step="5"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 140px"
                />
              </div>
            </div>

            <div class="lt-flex">
              <div class="field">
                <label>灵活价格电量比例<span class="unit">%</span></label>
                <el-input-number
                  v-model="group.config.cost.flexRatio"
                  :min="0"
                  :max="100"
                  :step="5"
                  :precision="0"
                  :disabled="locked"
                  controls-position="right"
                  size="small"
                  style="width: 140px"
                />
              </div>
              <span class="hint">
                {{ store.targetYear }} 年通知：年度双边 / 年度集中各 25%
                电量执行灵活价格，取当月月度集中（典型曲线）均价；设 0
                恢复全额固定价（双边 {{ fmtPrice(fixedAnnualPrices.bil) }}、集中
                {{ fmtPrice(fixedAnnualPrices.cent) }}
                元/MWh，已按参数配置的年度固定价上下限截断）。
              </span>
            </div>

            <div class="lt-cards">
              <div class="lt-card">
                <div class="lt-card-h">
                  <span class="lt-idx">1</span>年度集中竞争
                </div>
                <div class="lt-field">
                  <label>集中占比</label>
                  <span class="lt-readonly-value">{{ centShare }}<small>%</small></span>
                </div>
                <div class="lt-field">
                  <label
                    >集中价<span class="unit">元/MWh</span
                    ><span class="lt-limit"
                      >限 {{ fmtPrice(annualLimits.min) }}~{{
                        fmtPrice(annualLimits.max)
                      }}</span
                    ></label
                  >
                  <el-input-number
                    v-model="group.config.cost.priceCent"
                    :min="annualLimits.min"
                    :max="annualLimits.max"
                    :step="1"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 110px"
                  />
                </div>
              </div>

              <div class="lt-card">
                <div class="lt-card-h plain">年度双边协商</div>
                <div class="lt-field">
                  <label>双边占比（≤40%）<span class="unit">%</span></label>
                  <el-input-number
                    v-model="group.config.cost.bilShare"
                    :min="0"
                    :max="40"
                    :step="5"
                    :precision="0"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 90px"
                    @change="handleBilShareChange"
                  />
                </div>
                <div class="lt-field">
                  <label
                    >双边价<span class="unit">元/MWh</span
                    ><span class="lt-limit"
                      >限 {{ fmtPrice(annualLimits.min) }}~{{
                        fmtPrice(annualLimits.max)
                      }}</span
                    ></label
                  >
                  <el-input-number
                    v-model="group.config.cost.priceBil"
                    :min="annualLimits.min"
                    :max="annualLimits.max"
                    :step="1"
                    :disabled="locked"
                    controls-position="right"
                    size="small"
                    style="width: 110px"
                  />
                </div>
                <div class="lt-field">
                  <label>双边分解曲线</label>
                  <div class="lt-curve-select">
                    <el-select
                      v-model="group.config.cost.bilCurve"
                      size="small"
                      :disabled="locked"
                      style="width: 190px"
                    >
                      <el-option label="统调曲线" value="tiao" />
                      <el-option label="市场用户自定义贴近曲线" value="custom" />
                      <el-option label="剩余贴近" value="residual" />
                    </el-select>
                    <span
                      class="lt-curve-year"
                      :class="{ invalid: bilCurveYearInvalid }"
                    >
                      {{ bilCurveYearText }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="lt-card">
                <div class="lt-card-h plain">月度集中竞争（典型曲线）</div>
                <div class="lt-price-src">
                  <span>价格来源</span>
                  <b>市场表 curve 字段（逐月，含外推）</b>
                </div>
              </div>
            </div>

            <p class="lt-note">
              年度双边价 / 年度集中价即固定价部分，输入受「年度固定价上下限
              {{ fmtPrice(annualLimits.min) }}~{{ fmtPrice(annualLimits.max) }}
              元/MWh」约束（参数配置页可调），越界自动截断；测算时再按灵活价格电量比例叠加当月月度集中（典型曲线）均价，形成逐月有效价。
            </p>
          </section>
        </div>
      </el-collapse-transition>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useSigningGuidanceStore, groupColor } from "@/store/signingGuidance";
import { BID_RATIO_RULES, clampBidRatio } from "@/utils/bidRatioRules";

const props = defineProps({
  group: { type: Object, required: true },
  index: { type: Number, default: 0 },
  result: { type: Object, default: null },
  inPool: { type: Boolean, default: false },
});

const store = useSigningGuidanceStore();

// 年度固定价上下限（参数配置页可调）：输入与测算均受此约束
const annualLimits = computed(() => {
  const limits = store.settings?.cost || {};
  const min = Number(limits.annualFixMin);
  const max = Number(limits.annualFixMax);
  return Number.isFinite(min) && Number.isFinite(max) && min <= max
    ? { min, max }
    : { min: 0, max: 9999 };
});

// 双边分解曲线：展示当前选择实际取用的曲线年份
const bilCurveMode = computed(() => props.group?.config?.cost?.bilCurve || "tiao");
const bilCurveYearText = computed(() => {
  if (bilCurveMode.value === "custom") {
    const source = store.bilateralCurveSource;
    if (!source?.valid) return "未取用自定义贴近曲线";
    return `取用 ${source.year} 年自定义曲线`;
  }
  const year = store.year || store.yearConfig?.usage_year;
  if (!year) return "取用年份待加载";
  return bilCurveMode.value === "residual"
    ? `取用 ${year} 年统调曲线（残差分解）`
    : `取用 ${year} 年统调曲线`;
});
const bilCurveYearInvalid = computed(
  () => bilCurveMode.value === "custom" && !store.bilateralCurveSource?.valid,
);

// 灵活价格电量比例设 0 时的全额固定价（已按上下限截断）
const fixedAnnualPrices = computed(() => {
  const clampPrice = (value) =>
    Math.min(
      annualLimits.value.max,
      Math.max(annualLimits.value.min, Number(value) || 0),
    );
  return {
    bil: clampPrice(props.group?.config?.cost?.priceBil),
    cent: clampPrice(props.group?.config?.cost?.priceCent),
  };
});

// 实际采用套餐：锁定组直接用测算结果，草稿组实时预览
const actualPlans = computed(() => {
  const list = props.result?.clientYears;
  if (Array.isArray(list) && list.length) {
    const map = {};
    list.forEach((year) => {
      map[year.customerId] =
        year.q > 0 ? { plan: year.plan, label: year.planLabel } : null;
    });
    return map;
  }
  return store.previewGroupPlans(props.group.id);
});
const planText = (id) => {
  const item = actualPlans.value[id];
  if (!item) return "无数据";
  return item.plan === "std" ? "标准平价" : "竞价配置";
};
const planKey = (id) => {
  const item = actualPlans.value[id];
  return item ? item.plan : "none";
};
const defaultPlanText = computed(() => {
  const plan = props.group.config?.plan;
  if (plan === "std") return "固定标平";
  if (plan === "bid") return "固定竞价";
  return "自动择优";
});
const planOverride = (id) =>
  props.group.config?.customerPlans?.[id] || "inherit";
const hasPlanOverride = (id) =>
  Boolean(props.group.config?.customerPlans?.[id]);
const setCustomerPlan = (id, value) => {
  if (!props.group.config.customerPlans) props.group.config.customerPlans = {};
  if (value === "inherit") delete props.group.config.customerPlans[id];
  else props.group.config.customerPlans[id] = value;
};

// 标平口径：客户级覆盖优先，否则跟随配置组
const stdTypeValue = (id) =>
  props.group.config?.customerStdTypes?.[id] || "inherit";
const defaultStdTypeText = computed(() =>
  props.group.config?.std?.type === "year" ? "年度" : "月度",
);
const stdTypeText = (id) => {
  const value = stdTypeValue(id);
  if (value === "year") return "年度";
  if (value === "month") return "月度";
  return `${defaultStdTypeText.value}（跟随）`;
};
const pvText = (id) => {
  const customer = store.customers.find((item) => item.id === id);
  if (!customer || !Number(customer.is_peak_valley)) return "非峰谷";
  const region = store.signingParams?.pv?.regions?.[customer.pv_region];
  return region?.[2] || customer.pv_region || "未设置";
};
const setCustomerStdType = (id, value) => {
  if (!props.group.config.customerStdTypes) {
    props.group.config.customerStdTypes = {};
  }
  if (value === "inherit") delete props.group.config.customerStdTypes[id];
  else props.group.config.customerStdTypes[id] = value;
  // 切到年度时按最新月度数据重算年度均价，避免沿用旧缓存
  if (value === "year") store.refreshAnnualSettle();
};

// 组默认口径切换：切到年度时重新拉取并计算年度结算均价
const handleStdTypeChange = (value) => {
  props.group.config.std.type = value;
  if (value === "year") store.refreshAnnualSettle();
};

// 逐月签约底价：求解结果与过程
const solvingBe = ref(false);
const beVisible = ref(false);
const beCell = ref(null);
const beData = computed(() => {
  const data = store.lastBreakEven;
  return data && data.groupId === props.group.id ? data : null;
});
const beTimeText = computed(() =>
  beData.value
    ? new Date(beData.value.at).toLocaleString("zh-CN", { hour12: false })
    : "",
);
const beTitle = computed(() =>
  beCell.value
    ? `${beCell.value.customerName} · ${beCell.value.month} 月求解过程`
    : "求解过程",
);
const beCapText = computed(() => {
  const data = beData.value;
  if (!data) return "";
  const parts = [];
  if (data.capAdjusted) parts.push(`${data.capAdjusted} 个月回退至封顶边界`);
  if (data.capUnavoidable) parts.push(`${data.capUnavoidable} 个月无法避免返还`);
  if (data.capRollbackFailed) {
    parts.push(`${data.capRollbackFailed} 个月回退失败保留原价`);
  }
  return parts.length ? `；封顶处理：${parts.join("，")}` : "";
});
const beNoteText = (note) => {
  switch (note) {
    case "solved":
      return "二分求解成功，当月毛利接近 0。";
    case "min-profit":
      return "无法保本：按最低固定价仍然盈利，已取最低价。";
    case "max-loss":
      return "无法保本：按最高固定价仍然亏损，已取最高价。";
    case "std":
      return "该客户按标准平价计费，固定价不影响收入。";
    case "flat":
      return "固定价不影响收入（竞价已封顶，或自动择优落在标准平价）。";
    case "no-data":
      return "该月无用电数据，未求解。";
    default:
      return "";
  }
};
const beCellTip = (item) => {
  if (!item) return "";
  const cap = item.cap == null ? "—" : `${Number(item.cap).toFixed(2)} 元/MWh`;
  const refund = `${Number(item.refundPer || 0).toFixed(2)} 元/MWh`;
  const parts = [`套餐上限：${cap}`, `返还单价：${refund}`];
  if (item.capAdjusted) parts.push("已回退至封顶边界，返还≈0");
  if (item.capUnavoidable) parts.push("最低固定价仍触顶，无法同时保本且无返还（已取最低价）");
  if (item.capRollbackFailed) parts.push("回退失败：回退后毛利变化超过 1 元，已保留原保本价");
  return parts.join("；");
};
// 曲线影响度：各月负荷加权曲线系数相对 1 的最大偏差
const impactText = (value) => {
  const pct = (Number(value) || 0) * 100;
  return pct < 0.05 ? "无影响" : `±${pct.toFixed(1)}%`;
};
const openBeCell = (row, item) => {
  beCell.value = { ...item, customerName: row.customerName };
  beVisible.value = true;
};
const runSolveBreakEven = () => {
  if (!props.group.members.length) {
    ElMessage.warning("配置组暂无客户，无法求解");
    return;
  }
  solvingBe.value = true;
  try {
    const result = store.solveBreakEven(props.group.id);
    if (!result) return;
    if (result.error) {
      ElMessage.warning(result.error);
      return;
    }
    ElMessage.success(
      `已求解 ${result.solved} 个「客户-月」底价${
        result.unsolved ? `，${result.unsolved} 个未求解` : ""
      }`,
    );
  } finally {
    solvingBe.value = false;
  }
};

// 计算过程弹窗：左侧客户 + 逐月折叠
const beProcessVisible = ref(false);
const beActiveCustomer = ref(null);
const beOpenMonths = ref([]);
const beCtx = computed(() => beData.value?.context || null);
const beProcessCustomer = computed(() => {
  const data = beData.value;
  if (!data) return null;
  return (
    data.results.find((row) => row.customerId === beActiveCustomer.value) ||
    data.results[0] ||
    null
  );
});
const openBeProcess = () => {
  const data = beData.value;
  if (!data) return;
  beActiveCustomer.value = data.results[0]?.customerId ?? null;
  beOpenMonths.value = [];
  beProcessVisible.value = true;
};
const pickBeCustomer = (id) => {
  beActiveCustomer.value = id;
  beOpenMonths.value = [];
};
const beSolvedCount = (row) =>
  (row?.months || []).filter((m) => m.price !== null).length;
const beNumber = (value, digits = 2) =>
  value === null || value === undefined || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toFixed(digits);
const beMonthTitle = (row) =>
  row.price === null
    ? `${row.month} 月 · 未求解`
    : `${row.month} 月 · 底价 ${row.price.toFixed(2)} 元/MWh · 毛利 ${Number(
        row.gross,
      ).toFixed(2)} 元`;
const bePlanText = (plan) =>
  plan === "std" ? "标准平价" : plan === "bid" ? "竞价配置" : "自动择优";
const beCurveRefText = (detail) =>
  detail?.curveRef === "prev"
    ? "上月曲线"
    : detail?.curveRef === "custom"
      ? "自定义曲线"
      : "本月曲线";
const beNoteShort = (note) =>
  ({
    solved: "二分求解",
    "min-profit": "最低价仍盈利",
    "max-loss": "最高价仍亏损",
    std: "标准平价",
    flat: "价格不影响收入",
    "no-data": "无数据",
  })[note] || note;

const computingBest = ref(false);
const bestError = ref("");
const bestStale = ref(false);
const canComputeBest = computed(
  () =>
    !computingBest.value &&
    !store.loading &&
    !store.monthWeightSourceError &&
    Boolean(store.settings) &&
    props.group.members.length > 0 &&
    props.group.status !== "locked" &&
    !capMissingMonths.value.length,
);
const bestReadyHint = computed(() => {
  if (computingBest.value) return "";
  if (store.loading) return "基础数据加载中…";
  if (!store.settings) return store.loadError || "基础数据尚未加载完成";
  if (store.monthWeightSourceError) return store.monthWeightSourceError;
  if (!props.group.members.length) return "组内暂无客户，无法测算";
  if (props.group.status === "locked") return "已锁定，需先解锁才能重新测算最优曲线";
  if (capMissingMonths.value.length) {
    return `手动封顶上限缺少 ${capMissingMonths.value.join("、")} 月，请补齐后再测算`;
  }
  return "";
});
const optData = computed(() => {
  const data = store.lastCurveOpt?.[props.group.id];
  return data && data.groupId === props.group.id ? data : null;
});
const optimizedCount = computed(
  () => Object.keys(props.group.config?.customerCurves || {}).length,
);
// 每个配置组独立记忆折叠状态：折叠后只展示组内客户
// 折叠状态放在配置组对象上，便于顶部按钮一键控制全部配置组
const collapsed = computed({
  get: () => Boolean(props.group.collapsed),
  set: (value) => {
    props.group.collapsed = value;
  },
});
const toggleCollapsed = () => {
  collapsed.value = !collapsed.value;
};

// 与后端 USER_TYPES 保持一致：医院 / 充电桩 / 商业 / 制造业 / 其他
const TYPE_LABELS = {
  hospital: "医院",
  charging_station: "充电桩",
  commercial: "工商业",
  manufacturing: "制造业",
  other: "其他",
};

const typeLabel = (type) => TYPE_LABELS[type] || "其他";
const annualQ = (c) => (Number(c.annual_q) || 0).toFixed(1);

const resolvedMonths = computed(() => {
  const map = store.resolveMarket();
  return Array.from({ length: 12 }, (_, i) => map.get(i + 1));
});

// 全年日均价来自数据源（12 个月月均价的简单平均）
const annualAvg = computed(() => store.yearSpotAvg);

// 标准平价 80/20 来自全局配置，页面只读展示
const stdMonRatio = computed(() => {
  const value = Number(store.settings?.std?.monRatio);
  return Number.isFinite(value)
    ? value
    : Number(store.signingParams?.std?.monRatio ?? 0);
});
const stdSpotRatio = computed(() => {
  const value = Number(store.settings?.std?.spotRatio);
  return Number.isFinite(value)
    ? value
    : Number(store.signingParams?.std?.spotRatio ?? 0);
});

// 年度批发用户电能量结算均价：全局按取数年份 12 个月 settle 按电量加权，配置组只读
const annualSettle = computed(() => {
  const info = store.annualSettle || {};
  const raw = info.value;
  const value =
    raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  if (!Number.isFinite(value)) {
    return {
      empty: true,
      text: "数据不足",
      hint: info.year
        ? `${info.year} 年缺少有效的月度结算均价或月电量权重`
        : "请检查参数配置的年度结算均价取数年份",
    };
  }
  const notes = [];
  if (Number(info.extrapolatedMonths))
    notes.push(`${info.extrapolatedMonths} 个月为外推值`);
  if (Number(info.missingMonths))
    notes.push(`${info.missingMonths} 个月无有效数据`);
  return {
    empty: false,
    text: `${value.toFixed(2)} 元/MWh（${info.year} 年 ${Number(info.months) || 0} 个月，按电量加权）`,
    hint: notes.length
      ? notes.join("，")
      : "来源：月度电价接口（结算月批发均价 × 月电量权重）",
  };
});

// 封顶上限（组级）：政策系数来自参数配置页，仅用于展示
const capRatio = computed(() => {
  const value = Number(store.settings?.bid?.capRatio);
  return Number.isFinite(value) ? value : 100;
});

// 手动逐月上限缺失月份（1~12）；关闭封顶或政策口径时不需要校验
const capMissingMonths = computed(() => {
  const bid = props.group.config?.bid || {};
  if (bid.capEnabled === false || bid.capMode !== "manual") return [];
  const prices = Array.isArray(bid.capPrices) ? bid.capPrices : [];
  const missing = [];
  for (let i = 0; i < 12; i += 1) {
    const value = prices[i];
    const num =
      value === null || value === undefined || value === "" ? NaN : Number(value);
    if (!Number.isFinite(num) || num <= 0) missing.push(i + 1);
  }
  return missing;
});

// 政策口径逐月上限：组内客户按当月电量加权，用于展示与手动模式预填
const policyCaps = computed(() => store.policyCapsForGroup(props.group.id));
const capText = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : "—";
};

// 切到手动模式时补齐 12 个月数组，并用政策口径上限预填缺失月份
watch(
  () => props.group.config.bid?.capMode,
  (mode, prevMode) => {
    const bid = props.group.config.bid;
    if (!bid) return;
    const base = Array.isArray(bid.capPrices) ? bid.capPrices : [];
    if (base.length !== 12) {
      bid.capPrices = new Array(12).fill(null).map((_, i) => base[i] ?? null);
    }
    // 仅用户主动切到手动时预填；加载已有手动配置不覆盖
    if (mode !== "manual" || prevMode === undefined) return;
    const prices = new Array(12).fill(null).map((_, i) => {
      const value = Array.isArray(bid.capPrices) ? bid.capPrices[i] : base[i];
      return value === undefined ? null : value;
    });
    const caps = policyCaps.value;
    bid.capPrices = prices.map((value, i) => {
      const num =
        value === null || value === undefined || value === "" ? NaN : Number(value);
      if (Number.isFinite(num) && num > 0) return value;
      const cap = Number(caps[i]);
      return Number.isFinite(cap) && cap > 0 ? cap : value;
    });
  },
  { immediate: true },
);

const fixMin = computed(() => Number(store.settings?.bid?.fixMin ?? 0));
const fixMax = computed(() => {
  const value = Number(store.settings?.bid?.fixMax);
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
});
const bulkFixPrice = ref(
  Number(props.group.config.bid?.fixPrices?.[0]) ||
    Number(props.group.config.bid?.fixPrice) ||
    0,
);
const applyBulkFixPrice = () => {
  const value = Number(bulkFixPrice.value);
  if (!Number.isFinite(value)) return;
  const clamped = Math.min(fixMax.value, Math.max(fixMin.value, value));
  props.group.config.bid.fixPrices = new Array(12).fill(clamped);
  bulkFixPrice.value = clamped;
};

const qtyCfg = computed(() => store.signingParams?.qtyScale || {});
const qtyScaleMin = computed(() => {
  const value = Number(qtyCfg.value.min);
  return Number.isFinite(value) ? value : 0;
});
const qtyScaleMax = computed(() => {
  const value = Number(qtyCfg.value.warnMax);
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
});
const qtyScaleStep = computed(() => {
  const value = Number(qtyCfg.value.step);
  return Number.isFinite(value) && value > 0 ? value : 1;
});
const qtyScaleDefault = computed(() => Number(qtyCfg.value.default));

const spreadMin = computed(() => {
  const value = Number(store.signingParams?.validation?.spreadMin);
  return Number.isFinite(value) ? value : Number.MIN_SAFE_INTEGER;
});
const spreadMax = computed(() => {
  const value = Number(store.signingParams?.validation?.spreadMax);
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
});

const batchPreview = computed(() => {
  const batch = Number(props.group.config.bid.fixPrice) || 0;
  return resolvedMonths.value.map((m, i) => {
    const avg = Number(m?.avg_price) || null;
    const coeff = avg && annualAvg.value ? avg / annualAvg.value : null;
    const std = coeff == null ? null : batch * coeff;
    const final =
      std == null ? null : Math.min(fixMax.value, Math.max(fixMin.value, std));
    return {
      month: i + 1,
      avg,
      coeff,
      std,
      coal: null,
      final,
      clamped: std != null && (std < fixMin.value || std > fixMax.value),
      extrapolated: Boolean(m?.extrapolated),
    };
  });
});

const fmtPrice = (v) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(2);
const fmtCoeff = (v) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(4);

const color = computed(() => groupColor(props.index));
const locked = computed(() => props.group.status === "locked");

const members = computed(() =>
  props.group.members
    .map((id) => store.customers.find((c) => c.id === id))
    .filter(Boolean),
);

const ratioSum = computed(() => {
  const bid = props.group.config.bid;
  return (
    (Number(bid.fixRatio) || 0) +
    (Number(bid.spotRatio) || 0) +
    (Number(bid.bidMonRatio) || 0)
  );
});

// 越界输入立即拉回规定区间
const handleRatioChange = (key) => {
  props.group.config.bid[key] = clampBidRatio(key, props.group.config.bid[key]);
};

const coverageSum = computed(
  () =>
    (Number(props.group.config.cost.covAnnual) || 0) +
    (Number(props.group.config.cost.covMonth) || 0),
);

// 年度集中竞争占比 = 年度合约覆盖率 − 双边占比，只读展示
const centShare = computed(() =>
  Math.max(
    0,
    (Number(props.group.config.cost.covAnnual) || 0) -
      (Number(props.group.config.cost.bilShare) || 0),
  ),
);

// 双边占比上限 40%；覆盖率不得低于双边占比
const handleBilShareChange = () => {
  const cost = props.group.config.cost;
  const value = Number(cost.bilShare);
  if (!Number.isFinite(value) || value < 0) {
    cost.bilShare = 0;
  } else if (value > 40) {
    cost.bilShare = 40;
    ElMessage.warning("年度双边占比已按上限 40% 修正");
  }
  if ((Number(cost.covAnnual) || 0) < cost.bilShare) {
    cost.covAnnual = cost.bilShare;
    ElMessage.warning("年度合约覆盖率已抬升至双边占比，集中占比为 0");
  }
};

const handleCovAnnualChange = () => {
  const cost = props.group.config.cost;
  const bil = Number(cost.bilShare) || 0;
  let cov = Number(cost.covAnnual);
  if (!Number.isFinite(cov)) {
    cost.covAnnual = bil;
    return;
  }
  if (cov > 100) {
    cov = 100;
    cost.covAnnual = 100;
  }
  if (cov < bil) {
    cost.covAnnual = bil;
    ElMessage.warning("年度合约覆盖率不得低于双边占比，已自动抬升，集中占比为 0");
  }
};

const handleLock = () => {
  const res = store.lockGroup(props.group.id);
  if (!res.ok) {
    ElMessage.warning(res.message);
    return;
  }
  // 锁定后自动收起组内配置
  props.group.collapsed = true;
};

const handleTogglePool = async () => {
  if (store.calculating) return;
  const res = await store.toggleCalcPool(props.group.id);
  if (!res.ok) {
    ElMessage.warning(res.message || "测算池操作失败");
    return;
  }
  ElMessage.success(
    res.added ? "已加入测算池并完成测算" : "已移出测算池，结果已刷新",
  );
};

const handleUnlock = async () => {
  const res = await store.unlockGroup(props.group.id);
  // 解锁后自动展开，方便修改
  props.group.collapsed = false;
  if (!res.ok) {
    ElMessage.warning(res.message || "解锁失败");
    return;
  }
  if (res.removedFromPool) {
    ElMessage.info("已解锁并移出测算池，结果已刷新");
  }
};

const handleDelete = async () => {
  const res = await store.deleteGroup(props.group.id);
  if (!res.ok) {
    ElMessage.warning(res.message || "配置组已删除，但测算结果刷新失败");
    return;
  }
  ElMessage.success("配置组已删除");
};

const handleRelease = async (member) => {
  try {
    await ElMessageBox.confirm(
      `确定将「${member.name}」移出本组并放回配置池？`,
      "释放客户",
      {
        type: "warning",
        confirmButtonText: "释放",
        cancelButtonText: "取消",
      },
    );
  } catch {
    return;
  }
  store.releaseMember(props.group.id, member.id);
};

const resetBidDefaults = () => {
  const bid = props.group.config.bid;
  const defaults = store.signingParams?.bid || {};
  const price = Number(defaults.fixPrice);
  const fix = Number.isFinite(price) ? price : 0;
  bid.fixPrices = new Array(12).fill(fix);
  bid.fixCurveRefs = new Array(12).fill("cur");
  bid.fixPrice = fix;
  bid.fixMode = defaults.fixMode || "monthly";
  bid.curveMode = defaults.curveMode || "std";
  bid.curveSource = "base";
  bid.curveIntensity = "best";
};

const handleSaveCurve = (curve) => {
  props.group.config.bid.customCurve = curve;
};

const customSum = computed(() =>
  (props.group.config.bid.customCurve || []).reduce(
    (s, v) => s + (Number(v) || 0),
    0,
  ),
);
// 24 点之和必须为 24，未配平不参与测算
const curveBalanced = computed(() => Math.abs(customSum.value - 24) <= 0.005);
// 标准曲线：被改成「上月」的月份数量
const prevCount = computed(
  () =>
    (props.group.config.bid.fixCurveRefs || []).filter((v) => v === "prev")
      .length,
);
const handleResetStdRefs = () => {
  props.group.config.bid.fixCurveRefs = new Array(12).fill("cur");
  ElMessage.success("已恢复为全部本月");
};

// 曲线来源：base = 基准曲线（可手动调整），best = 每家各自最优曲线（只读）
const curveSource = computed(() =>
  props.group.config.bid?.curveSource === "best" ? "best" : "base",
);
// 曲线力度：在最优与次优（50%）之间切换；只影响测算取哪条曲线，不触发重新优化
const curveIntensity = computed({
  get: () =>
    props.group.config.bid?.curveIntensity === "half" ? "half" : "best",
  set: (value) => {
    props.group.config.bid.curveIntensity = value === "half" ? "half" : "best";
  },
});
// 旧数据缺少次优曲线时的提示数量
const halfMissingCount = computed(() => {
  if (
    props.group.config.bid?.curveMode !== "custom" ||
    props.group.config.bid?.curveSource !== "best"
  ) {
    return 0;
  }
  return Object.values(props.group.config.customerCurves || {}).filter(
    (item) =>
      item?.curveMode === "custom" && !Array.isArray(item.customCurveHalf),
  ).length;
});
// 每点的可调范围 = 初始基准 ±0.1
const curveBounds = computed(() => {
  const base = props.group.config.bid?.baseCurve0;
  return Array.from({ length: 24 }, (_, i) => {
    const b =
      Array.isArray(base) && base.length === 24 ? Number(base[i]) || 1 : 1;
    return {
      min: Math.round((b - 0.1) * 100) / 100,
      max: Math.round((b + 0.1) * 100) / 100,
    };
  });
});
// 手动改一点：只改该点，不自动联动其他时点
const handleCurvePoint = (index, value) => {
  const ok = store.setCurvePoint(props.group.id, index, value);
  if (!ok) {
    ElMessage.warning("尚未生成基准曲线，无法调整");
    props.group.config.bid.customCurve = [
      ...props.group.config.bid.customCurve,
    ];
  }
};
// 清空手动调整，恢复最初计算好的基准曲线
const handleResetBaseCurve = () => {
  if (
    !store.ensureBaseCurve(props.group.id) ||
    !store.resetBaseCurve(props.group.id)
  ) {
    ElMessage.warning("尚未生成基准曲线（请先在参数配置页配置年度基准曲线）");
    return;
  }
  ElMessage.success("已恢复初始基准曲线");
};
// 基础数据就绪后再补建基准曲线；最优曲线改为手动点击测算，不再自动触发
watch(
  () => store.loaded,
  (loaded) => {
    if (loaded && props.group.config.bid?.curveMode === "custom") {
      store.ensureBaseCurve(props.group.id);
    }
  },
  { immediate: true },
);
watch(
  () => props.group.config.bid?.curveMode,
  (mode, prevMode) => {
    if (mode === "custom") store.ensureBaseCurve(props.group.id);
    // 标准/自定义的优化结果结构不同，切换后清空旧结果与旧模式下的客户级覆盖
    delete store.lastCurveOpt[props.group.id];
    if (
      prevMode &&
      prevMode !== mode &&
      Object.keys(props.group.config.customerCurves || {}).length
    ) {
      props.group.config.customerCurves = {};
      ElMessage.info("曲线模式已切换，原「每家各自最优」结果需重新测算");
    }
    bestError.value = "";
    bestStale.value = false;
  },
);
// 竞价参数、客户套餐或成员变化后，已有结果标记为过期；力度切换只换曲线，不算参数变化
const bidSignature = computed(() => {
  const bid = { ...(props.group.config.bid || {}) };
  delete bid.curveIntensity;
  return JSON.stringify(bid);
});
watch(bidSignature, () => {
  if (optData.value) bestStale.value = true;
});
watch(
  () => [
    props.group.config.plan,
    JSON.stringify(props.group.config.customerPlans || {}),
    JSON.stringify(props.group.config.customerStdTypes || {}),
    props.group.members.join(","),
  ],
  () => {
    if (optData.value) bestStale.value = true;
  },
);

const resetCustomCurve = () => {
  if (
    !store.ensureBaseCurve(props.group.id) ||
    !store.resetBaseCurve(props.group.id)
  ) {
    ElMessage.warning("参数配置页未配置该年度的基准曲线，无法重置");
    return;
  }
  ElMessage.success("已重置为基准曲线");
};

const wan = (value) => ((Number(value) || 0) / 10000).toFixed(2);
const signedWan = (value) => {
  const amount = Number(value) || 0;
  return `${amount > 0 ? "+" : ""}${(amount / 10000).toFixed(2)}`;
};
// 优化收益为 0 或被跳过时，必须说明原因
const rowReason = (row) => {
  if (!row) return "";
  if (!row.hasData) return "无用电数据，未参与优化";
  if (row.skippedReason === "std") {
    return "固定标平套餐，曲线只影响竞价，未参与优化";
  }
  if (row.skippedReason === "no-hours") {
    return "缺少 24 点分时电量，未参与优化";
  }
  if (!row.optimized) return "";
  const gain = Number(row.after) - Number(row.before);
  if (!row.improved) {
    return "基准 ±0.1 范围内未找到更优曲线，已按基准曲线";
  }
  if (Math.abs(gain) < 50) {
    return `优化收益约 ${Math.round(gain)} 元，不足 0.01 万元`;
  }
  if (row.beatsStd === false) {
    return "标平更优：曲线有收益，但实际仍按标平计费";
  }
  return "";
};

// 复制一行结果：制表符分隔，粘贴到 Excel 自动横向展开
const copyRowText = (values, label) => {
  const text = values
    .map((value) => (value === null || value === undefined ? "" : String(value)))
    .join("\t");
  const done = () => ElMessage.success(`已复制${label}，可直接粘贴到 Excel`);
  const fallback = () => {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      done();
    } catch {
      ElMessage.error("复制失败，请手动复制");
    }
    document.body.removeChild(area);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else {
    fallback();
  }
};

// 逐月签约底价：复制某客户 12 个月价格（空值留空单元格）
const copyBeRow = (row) => {
  copyRowText(
    (row.months || []).map((item) =>
      item.price === null ? "" : item.price.toFixed(2),
    ),
    `「${row.customerName}」12 月底价`,
  );
};

// 每家各自最优关联曲线：复制某客户 12 个月的「本月/上月」选择
const copyBestLinks = (row) => {
  copyRowText(
    (row.links || []).map((item) => (item === "prev" ? "上月" : "本月")),
    `「${row.customerName}」12 个月关联曲线`,
  );
};
// 24 点曲线：统计极值，用于图注与柱高缩放
const curveStats = (curve) => {
  const values = (curve || []).map((v) => Number(v) || 0);
  if (!values.length) return { min: 0.9, max: 1.1, span: 0.2, values };
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max, span: max - min || 0.01, values };
};
const curveSummary = (curve) => {
  const { min, max, values } = curveStats(curve);
  if (!values.length) return "";
  return `最高 ${max.toFixed(2)} @${values.indexOf(max)} 时 · 最低 ${min.toFixed(
    2,
  )} @${values.indexOf(min)} 时`;
};
// 基准/最优/次优三条曲线共用同一套纵轴缩放，便于直接比较
const rowCurveStats = (row) =>
  curveStats([
    ...(row?.beforeCurve || []),
    ...(row?.customCurve || []),
    ...(row?.customCurveHalf || []),
  ]);
// 当前力度下实际展示的曲线（缺次优时回退最优）
const activeCurveOf = (row) => {
  if (curveIntensity.value === "half" && Array.isArray(row?.customCurveHalf)) {
    return row.customCurveHalf;
  }
  return row?.customCurve || [];
};
// 当前力度下的收益：次优按次优收入与基准的差额，最优按最优收入与基准的差额
const activeGain = (row) => {
  const after =
    curveIntensity.value === "half" && Number.isFinite(row?.halfFee)
      ? row.halfFee
      : row?.after;
  return (Number(after) || 0) - (Number(row?.before) || 0);
};
// 汇总区当前力度下的收益
const summaryGain = computed(() => {
  const data = optData.value;
  if (!data) return 0;
  const after =
    data.mode === "custom" && curveIntensity.value === "half"
      ? data.totalHalf
      : data.totalAfter;
  return (Number(after) || 0) - (Number(data.totalBefore) || 0);
});
// 相对优化前基准曲线的调整量：只返回确实发生变化的时点
const curveDelta = (row, hour, curve = row?.customCurve) => {
  const before = Number(row?.beforeCurve?.[hour]);
  const after = Number(curve?.[hour]);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  const diff = Math.round((after - before) * 100) / 100;
  if (Math.abs(diff) < 0.005) return null;
  return {
    dir: diff > 0 ? "up" : "down",
    text: `${diff > 0 ? "↑" : "↓"}${Math.abs(diff).toFixed(2)}`,
  };
};
// 折线图：把 24 点映射到 600×56 的 SVG 坐标系（纵向按本行最小/最大值缩放）
const curvePoints = (curve, stats = null) => {
  const { min, span } = stats || curveStats(curve);
  return (curve || []).map((v, h) => {
    const value = Number(v) || 0;
    return {
      x: (h / 23) * 600,
      y: 50 - ((value - min) / span) * 44,
      value,
    };
  });
};
const curvePointsText = (curve, stats = null) =>
  curvePoints(curve, stats)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
const curveArea = (curve, stats = null) => {
  const points = curvePoints(curve, stats);
  return `0,50 ${points.map((p) => `${p.x},${p.y}`).join(" ")} 600,50`;
};
// 均值 1.0 基准线的纵坐标
const baseY = (curve, stats = null) => {
  const { min, span } = stats || curveStats(curve);
  return 50 - ((1 - min) / span) * 44;
};

// 每家各自最优：仅在用户点击按钮时测算
const computeBestNow = () => {
  bestError.value = "";
  if (curveSource.value !== "best" || !props.group.members.length) return;
  if (!store.settings) {
    bestError.value = "基础数据尚未加载完成，请稍后再试";
    return;
  }
  computingBest.value = true;
  try {
    const result = store.optimizeCurves(
      props.group.id,
      props.group.config.bid.curveMode,
      { persist: !locked.value },
    );
    if (!result) {
      bestError.value = store.loadError || "无法测算，请检查基础数据后重试";
      return;
    }
    if (result.error) {
      bestError.value = result.error;
      return;
    }
    if (
      result.empty ||
      !Array.isArray(result.results) ||
      !result.results.length
    ) {
      bestError.value = "组内暂无可优化客户";
      return;
    }
    if (result.missingHours?.length) {
      ElMessage.warning(
        `缺少${result.missingHours.join("、")}的24点分时电量，已跳过该客户`,
      );
    }
    if (result.missingStd?.length) {
      ElMessage.warning(
        `${result.missingStd.join("、")}为固定标平套餐，曲线不影响电费，已跳过`,
      );
    }
    if (result.missingData?.length) {
      ElMessage.warning(
        `${result.missingData.join("、")}无用电数据，已跳过该客户`,
      );
    }
    bestStale.value = false;
  } finally {
    computingBest.value = false;
  }
};

// 重置：有客户级优化结果时，询问"仅重置公共默认"或"同时清除客户曲线"
const resetWithConfirm = async (kind) => {
  const doReset = () => {
    if (kind === "bid") resetBidDefaults();
    else resetCustomCurve();
  };
  const count = optimizedCount.value;
  if (!count) {
    doReset();
    return;
  }
  try {
    await ElMessageBox.confirm(
      `是否同时清除 ${count} 家客户的专属优化曲线？`,
      "重置确认",
      {
        confirmButtonText: "同时清除",
        cancelButtonText: "仅重置公共默认",
        distinguishCancelAndClose: true,
        type: "warning",
      },
    );
    props.group.config.customerCurves = {};
    delete store.lastCurveOpt[props.group.id];
    doReset();
  } catch (action) {
    if (action === "cancel") doReset();
  }
};
</script>

<style scoped>
.group-card {
  background: #fff;
  border: 1px solid #dfe7f1;
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 8px 24px -12px rgba(15, 23, 42, 0.18);
  margin-bottom: 16px;
  overflow: hidden;
}
.group-card.is-locked {
  border-color: #bfe6dc;
}
.group-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 12px 20px;
  background: linear-gradient(180deg, #fbfcfe 0%, #f7f9fc 100%);
  border-bottom: 1px solid #edf1f6;
  position: relative;
  flex-wrap: wrap;
}
.group-card.is-locked .group-head {
  background: linear-gradient(180deg, #f7fdfa, #eefaf5);
}
.color-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--gc, #94a3b8);
}
.group-name {
  font-size: 14px;
  font-weight: 700;
  color: #1f2937;
}
.spacer {
  flex: 1;
}
.danger-btn {
  color: #dc2626;
  border-color: #f3c4c4;
  background: #fef2f2;
}
.pool-btn-active {
  color: #2f6fed;
  border-color: #9ec0f7;
  background: #eef4ff;
}
.pool-btn i {
  margin-right: 4px;
}
.group-body {
  padding: 16px 18px;
}
.members {
  background: #f8fafd;
  border: 1px solid #edf1f6;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 16px;
}
.members-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 650;
  color: #1f2937;
}
.members-head b {
  font-size: 14px;
  color: var(--gc, #2563eb);
}
.members-hint {
  margin-left: auto;
  font-size: 11px;
  font-weight: 400;
  color: #8b95a5;
}
.members-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}
.member-card {
  position: relative;
  min-width: 0;
  padding: 7px 26px 7px 9px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid var(--gc, #2563eb);
  border-left-width: 3px;
}
.member-card.is-locked {
  border-style: dashed;
  border-left-style: solid;
}
.member-name {
  font-size: 12px;
  font-weight: 650;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.member-meta {
  margin-top: 2px;
  font-size: 10.5px;
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.member-q {
  margin-top: 3px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--gc, #2563eb);
}
.member-plan {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
  padding-top: 5px;
  border-top: 1px dashed #e6ebf2;
  font-size: 10.5px;
  color: #6b7280;
}
.plan-tag {
  font-weight: 650;
}
.plan-tag.std {
  color: #1f8a72;
}
.plan-tag.bid {
  color: #2563eb;
}
.plan-tag.none {
  color: #94a3b8;
}
.member-std {
  padding: 0 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 10px;
  line-height: 16px;
}
.member-pv {
  padding: 0 6px;
  border-radius: 999px;
  background: #f5f3ff;
  color: #7c3aed;
  font-size: 10px;
  line-height: 16px;
}
.member-plan-link {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: #2563eb;
  font-size: 10.5px;
  cursor: pointer;
}
.member-plan-link:disabled {
  color: #b6c0cd;
  cursor: not-allowed;
}
.plan-pop-title {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 650;
  color: #1f2937;
}
.plan-pop-title.sub {
  margin-top: 12px;
}
.plan-pop :deep(.el-radio-group) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.plan-default {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafd;
  border: 1px solid #e6edf6;
}
.plan-default-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 6px;
}
.plan-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #1f2937;
}
.plan-hint {
  font-size: 11px;
  color: #8b95a5;
}
.plan-default :deep(.el-radio) {
  margin-right: 14px;
}
.member-x {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.8);
  color: #6b7280;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.member-x:hover {
  background: #fee2e2;
  color: #dc2626;
}
.members-empty {
  font-size: 11.5px;
  color: #8b95a5;
}
.cfg-toggle-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 14px 0;
}
.cfg-toggle-line {
  flex: 1;
  border-top: 1px dashed #9ec0f7;
}
.cfg-toggle-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 6px;
  border-radius: 6px;
  color: #2f6fed;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  transition:
    color 0.15s,
    background 0.15s;
}
.cfg-toggle-ctrl:hover {
  color: #1d4ed8;
  background: #f0f6ff;
}
.cfg-collapsible {
  margin-top: 12px;
}
.cfg-sec {
  border: 1px solid transparent;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 12px;
}
.cfg-sec:last-of-type {
  margin-bottom: 0;
}
.cfg-row {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 12px;
  margin-bottom: 12px;
}
.cfg-row .cfg-sec {
  margin-bottom: 0;
}
.row2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
.region-field {
  grid-column: 1 / -1;
}
.region-radios {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 16px;
  align-items: center;
}
.region-radios :deep(.el-radio) {
  margin-right: 0;
  height: 24px;
  padding: 0;
  font-size: 12px;
}
.cfg-blue {
  background: linear-gradient(135deg, #eef5ff 0%, #f8fbff 55%, #fff 100%);
  border-color: #dbe7f8;
}
.cfg-slate {
  background: linear-gradient(135deg, #f3f6fb 0%, #fafcfe 55%, #fff 100%);
  border-color: #e3eaf3;
}
.cfg-teal {
  background: linear-gradient(135deg, #ecfaf6 0%, #f7fdfb 55%, #fff 100%);
  border-color: #d3eee7;
}
.cfg-violet {
  background: linear-gradient(135deg, #f6f2ff 0%, #fbf8ff 55%, #fff 100%);
  border-color: #e8dcfb;
}
.cfg-amber {
  background: linear-gradient(135deg, #fff8ee 0%, #fffdf8 55%, #fff 100%);
  border-color: #f6e4c9;
}
.sub-h {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #0f172a;
}
.dot {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  flex: none;
  background: #2563eb;
}
.dot-blue {
  background: #2563eb;
}
.dot-slate {
  background: #94a3b8;
}
.dot-teal {
  background: #0f766e;
}
.dot-violet {
  background: #7c3aed;
}
.dot-amber {
  background: #f59e0b;
}
.cfg-blue .sub-h {
  color: #1d4ed8;
}
.cfg-slate .sub-h {
  color: #475569;
}
.cfg-teal .sub-h {
  color: #0f766e;
}
.cfg-violet .sub-h {
  color: #7c3aed;
}
.cfg-amber .sub-h {
  color: #b45309;
}
.variant-tag {
  padding: 1px 8px;
  border-radius: 999px;
  background: #eef4ff;
  color: #2563eb;
  font-size: 11px;
  font-weight: 600;
}
.lt-cover {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 220px));
  gap: 18px;
  margin-bottom: 14px;
}
.lt-flex {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 18px;
  margin-bottom: 14px;
}
.lt-flex .hint {
  max-width: 640px;
  margin-top: 0;
}
.lt-note {
  margin: 10px 0 0;
  font-size: 11px;
  color: #8b95a5;
  line-height: 1.6;
}
.lt-limit {
  margin-left: 6px;
  font-size: 11px;
  font-weight: 400;
  color: #c2410c;
}
.lt-curve-select {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.lt-curve-year {
  font-size: 11px;
  font-weight: 600;
  color: #2563eb;
  white-space: nowrap;
}
.lt-curve-year.invalid {
  color: #dc2626;
}
.lt-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.lt-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid #f0e2c8;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.72);
}
.lt-card-h {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #b45309;
}
.lt-card-h.plain {
  color: #1f2937;
}
.lt-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #f59e0b;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}
.lt-field {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.lt-field label {
  font-size: 12px;
  color: #374151;
}
.lt-readonly-value {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  font-variant-numeric: tabular-nums;
}
.lt-readonly-value small {
  margin-left: 2px;
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
}
.lt-price-src {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12px;
  color: #374151;
}
.lt-price-src b {
  color: #1f2937;
  font-weight: 600;
}
.fp-block {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #e2e8f0;
}
.fp-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 14px 0 8px;
  padding-top: 10px;
  border-top: 1px dashed #e5ecf6;
}
.fp-sec-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.opt-active {
  margin: 0 0 6px;
  font-size: 11.5px;
  color: #0f766e;
}
.opt-note {
  margin: 0 0 6px;
  font-size: 12.5px;
  color: #334155;
}
.opt-warn {
  color: #b45309;
}
.opt-tip {
  margin: 0 0 10px;
  font-size: 11.5px;
  color: #94a3b8;
}
.best-summary {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  margin: 8px 0 10px;
  padding: 9px 14px;
  border: 1px solid #e3ecf7;
  border-radius: 10px;
  background: linear-gradient(180deg, #f8fbff, #f2f7fe);
}
.bs-cell {
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.bs-label {
  font-size: 11px;
  color: #64748b;
}
.bs-value {
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}
.bs-cell i {
  font-style: normal;
  font-size: 10px;
  color: #94a3b8;
}
.bs-arrow {
  font-size: 12px;
  color: #94a3b8;
}
.bs-diff {
  padding-left: 14px;
  border-left: 1px dashed #d7e2f0;
}
.bs-diff .bs-value {
  color: #0f766e;
}
.bs-warn {
  margin-left: auto;
  font-size: 11px;
  color: #b45309;
}
.best-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.best-row {
  padding: 9px 12px 8px;
  border: 1px solid #edf2f8;
  border-radius: 10px;
  background: #fff;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.best-row:hover {
  border-color: #cfe0f4;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.06);
}
.best-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.best-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 650;
  color: #1f2937;
}
.best-reason {
  margin-top: 4px;
  font-size: 12px;
  color: #94a3b8;
}
.best-figures {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}
.bf-before {
  font-size: 12px;
  color: #94a3b8;
  text-decoration: line-through;
  text-decoration-color: #d8e0ea;
}
.best-figures .bi {
  font-size: 10px;
  color: #b6c0cd;
}
.bf-after {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.bf-diff {
  padding: 0 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 11px;
  font-weight: 600;
}
.bf-diff.up {
  background: #e7f7f2;
  color: #0f766e;
}
.bf-unit {
  font-size: 10px;
  color: #94a3b8;
}
.best-figures .bf-item {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 12px;
  color: #475569;
  font-variant-numeric: tabular-nums;
}
.best-figures .bf-item em {
  font-style: normal;
  font-size: 10px;
  color: #94a3b8;
}
.best-figures .bf-item small {
  font-size: 10px;
  color: #0f766e;
}
.best-figures .bf-item.active {
  background: #ecfdf5;
  color: #0f172a;
  font-weight: 700;
}
.best-months {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 4px;
  margin-top: 8px;
}
.best-month {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 3px 0;
  border-radius: 6px;
  font-size: 9.5px;
  line-height: 1.15;
}
.best-month b {
  font-size: 10.5px;
}
.best-month.cur {
  background: #eef4ff;
  color: #1d4ed8;
}
.best-month.prev {
  background: #fff7e6;
  color: #b45309;
}
.best-chart {
  margin-top: 8px;
}
.bc-peak {
  margin-bottom: 4px;
  font-size: 10.5px;
  color: #64748b;
}
.bc-legend {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 2px;
  font-size: 10.5px;
  color: #64748b;
}
.bc-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.bc-legend i {
  display: inline-block;
  width: 16px;
  border-top: 2px dashed #94a3b8;
}
.bc-legend .lg-after {
  border-top-style: solid;
  border-top-color: #0d9488;
}
.bc-legend .lg-half {
  border-top-style: solid;
  border-top-color: #ea580c;
}
.bc-plot {
  height: 56px;
  border-bottom: 1px solid #eef2f7;
}
.bc-svg {
  display: block;
  width: 100%;
  height: 56px;
  overflow: visible;
}
.bc-area {
  fill: rgba(13, 148, 136, 0.08);
}
.bc-base {
  stroke: #cbd5e1;
  stroke-width: 1;
  stroke-dasharray: 3 3;
  vector-effect: non-scaling-stroke;
}
.bc-line {
  fill: none;
  stroke: #0d9488;
  stroke-width: 1.8;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.bc-line-before {
  stroke: #94a3b8;
  stroke-width: 1.6;
  stroke-dasharray: 5 4;
}
.bc-line-half {
  stroke: #ea580c;
}
.bc-line-active {
  opacity: 1;
}
.bc-line-dim {
  opacity: 0.35;
}
.bc-dot {
  fill: #fff;
  stroke: #0d9488;
  stroke-width: 1.6;
  transition: fill 0.12s ease;
}
.bc-dot:hover {
  fill: #0d9488;
}
.bc-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 9.5px;
  color: #94a3b8;
}
.bc-values {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 3px;
  margin-top: 6px;
}
.bc-value {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 5px;
  background: #f6f9fd;
  font-variant-numeric: tabular-nums;
}
.bv-hour {
  font-size: 9.5px;
  color: #94a3b8;
}
.bv-num {
  font-size: 11px;
  font-weight: 650;
  color: #334155;
}
.bv-num.hot {
  color: #0f766e;
}
.bv-delta {
  font-size: 9px;
  font-weight: 650;
  white-space: nowrap;
}
.bv-delta.up {
  color: #dc2626;
}
.bv-delta.down {
  color: #059669;
}
.best-hint {
  margin: 6px 0 0;
}
.curve-preview {
  margin: 4px 0 10px;
  padding: 8px 10px 2px;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  background: #fbfdff;
}
.curve-preview .bc-plot {
  border-bottom: none;
}
.curve-invalid {
  color: #b91c1c;
  font-size: 11px;
  font-weight: 500;
}
.cap-block {
  margin-top: 8px;
}
.cap-missing {
  color: #b91c1c;
}
.best-error {
  color: #b91c1c;
}
.best-stale {
  color: #b45309;
}
.best-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0 4px;
}
.best-ready-hint {
  margin: 0;
}
.opt-month {
  display: inline-block;
  margin: 1px 4px 1px 0;
  padding: 0 5px;
  border-radius: 4px;
  background: #eef4ff;
  color: #1d4ed8;
  font-size: 11px;
  line-height: 16px;
}
.opt-month.prev {
  background: #fff7e6;
  color: #b45309;
}
.opt-curve {
  font-size: 11px;
  color: #475569;
  line-height: 1.5;
  word-break: break-all;
}
.fp-head {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.fp-head :deep(.el-radio) {
  margin-right: 16px;
}
.fp-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.fp-note {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #94a3b8;
}
.fp-hint {
  margin: 8px 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: #8b95a5;
}
.fix-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px 10px;
  margin-top: 8px;
}
.fix-bulk {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.fix-bulk-label {
  font-size: 12px;
  color: #475569;
}
.fix-bulk-unit {
  font-size: 12px;
  color: #94a3b8;
}
.fix-bulk-hint {
  margin: 0;
}
.fix-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.fix-month {
  flex: none;
  font-size: 12px;
  color: #475569;
}
/* 政策口径逐月上限只读展示 */
.cap-value {
  flex: 1;
  min-width: 0;
  padding: 3px 6px;
  border-radius: 5px;
  background: #f6f9fd;
  color: #1f2937;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
/* 被改为「上月」的月份使用橙色区分 */
.fix-cell.is-prev .fix-month {
  color: #b45309;
  font-weight: 600;
}
.fix-cell.is-prev :deep(.el-select__wrapper) {
  background: #fff7e6;
  box-shadow: 0 0 0 1px #fcd9a2 inset;
}
.fix-cell.is-prev :deep(.el-select__wrapper .el-select__selected-item) {
  color: #b45309;
}
.std-foot {
  margin-top: 8px;
}
.std-foot-tip {
  font-size: 11px;
  color: #94a3b8;
}
.fix-cell :deep(.el-input-number),
.fix-cell :deep(.el-select) {
  flex: 1;
  min-width: 0;
}
.fp-divider {
  margin: 14px 0;
}
.fp-actions {
  margin-top: 10px;
}
.bp-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.bp-inline label {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}
.bp-inline .unit {
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
}
.bp-inline .hint {
  margin-top: 0;
  margin-left: 4px;
  color: #8b95a5;
}
.fp-breakeven {
  margin-top: 4px;
}
.be-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.be-desc {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11.5px;
  color: #64748b;
}
.be-desc b {
  font-size: 12.5px;
  color: #0f766e;
}
.be-head .el-button {
  margin-left: auto;
  flex: none;
}
.be-meta {
  margin: 8px 0 0;
  font-size: 11.5px;
  color: #64748b;
}
.be-scroll {
  margin-top: 8px;
  overflow-x: auto;
  border: 1px solid #e8eef6;
  border-radius: 8px;
  background: #fff;
}
.be-impact {
  font-size: 11px;
  color: #94a3b8;
  white-space: nowrap;
}
.be-impact.hit {
  color: #b45309;
  font-weight: 600;
}
.be-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  white-space: nowrap;
}
.be-table th,
.be-table td {
  padding: 5px 6px;
  border-bottom: 1px solid #eef2f7;
  text-align: right;
}
.be-table th {
  background: #f4f7fb;
  color: #64748b;
  font-weight: 600;
}
.be-table th:first-child,
.be-table td:first-child {
  text-align: left;
  position: sticky;
  left: 0;
  background: #fff;
}
.be-table th:first-child {
  background: #f4f7fb;
}
.be-copy-col {
  width: 48px;
}
.be-copy-col :deep(.el-button) {
  padding: 0;
  height: auto;
}
.be-customer {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 600;
  color: #1f2937;
}
.be-cell {
  padding: 1px 4px;
  border: 0;
  border-radius: 4px;
  background: #ecfdf5;
  color: #0f766e;
  font-size: 11px;
  cursor: pointer;
}
.be-cell.warn {
  background: #fff7ed;
  color: #b45309;
}
.be-cell.capped {
  box-shadow: inset 0 -2px 0 #0ea5e9;
}
.be-cell.danger {
  background: #fef2f2;
  color: #b91c1c;
}
.be-cell.rollback-failed {
  outline: 1px dashed #b45309;
  outline-offset: -2px;
}
.be-na {
  color: #b6c0cd;
}
.be-dialog-note {
  margin: 0 0 10px;
  font-size: 12px;
  color: #475569;
}
.be-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.be-actions-hint {
  font-size: 11px;
  color: #94a3b8;
}
.bp-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f1f5f9;
  font-size: 12px;
  color: #475569;
}
.bp-src-card {
  margin-top: 10px;
  padding: 10px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fbfdff;
}
.bp-src-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #0f172a;
  margin-bottom: 6px;
}
.bp-src-list {
  margin: 0;
  padding-left: 18px;
  font-size: 11.5px;
  line-height: 1.8;
  color: #475569;
}
.bp-src-list b {
  margin-right: 6px;
  color: #0f766e;
}
.bp-body {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 14px;
  margin-top: 12px;
}
.bp-customers {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 540px;
  overflow-y: auto;
  padding-right: 4px;
}
.bp-customer-btn {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  text-align: left;
  cursor: pointer;
}
.bp-customer-btn:hover {
  border-color: #93c5fd;
}
.bp-customer-btn.active {
  border-color: #2563eb;
  background: #eff6ff;
}
.bp-customer-name {
  font-size: 12px;
  font-weight: 600;
  color: #0f172a;
}
.bp-customer-meta {
  font-size: 11px;
  color: #94a3b8;
}
.bp-detail {
  min-width: 0;
  max-height: 540px;
  overflow-y: auto;
  padding-right: 4px;
}
.bp-customer-head {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f8fafc;
  font-size: 11.5px;
  color: #475569;
}
.bp-month-title {
  margin-right: 8px;
  font-size: 12.5px;
  color: #0f172a;
}
.bp-month-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bp-block {
  padding: 8px 12px;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  background: #fff;
  font-size: 12px;
  color: #334155;
}
.bp-block-h {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #0f766e;
}
.bp-formula {
  padding: 6px 10px;
  margin-bottom: 6px;
  border-radius: 6px;
  background: #f8fafc;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.9;
  overflow-x: auto;
}
.bp-formula p {
  margin: 0;
}
.bp-adopt {
  margin: 0;
  font-size: 11.5px;
  color: #475569;
}
.bp-kv {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
}
.bp-kv th,
.bp-kv td {
  padding: 4px 6px;
  border-bottom: 1px solid #f1f5f9;
  text-align: left;
  vertical-align: top;
}
.bp-kv th {
  width: 120px;
  color: #64748b;
  font-weight: 500;
}
.bp-kv td:nth-child(2) {
  width: 150px;
  color: #0f172a;
  font-weight: 600;
}
.bp-kv td:last-child {
  color: #94a3b8;
}
.bp-gross {
  background: #f0fdf4;
  border-color: #bbf7d0;
}
.bp-conclusion {
  background: #eff6ff;
  border-color: #bfdbfe;
}
.bp-tip {
  margin: 6px 0 0;
  font-size: 11px;
  color: #94a3b8;
}
.bp-empty {
  padding: 10px 12px;
  font-size: 12px;
  color: #94a3b8;
}
.curve-head {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0 10px;
  margin-top: 8px;
  border: 1px solid #e8eef6;
  border-radius: 6px 6px 0 0;
  background: #f4f7fb;
}
.curve-head-cell {
  display: flex;
  padding: 6px 0;
}
.curve-head-cell i {
  flex: 1;
  text-align: center;
  font-style: normal;
  font-size: 11.5px;
  color: #64748b;
}
.curve-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 10px 12px;
}
.curve-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.curve-hour {
  font-size: 11px;
  color: #94a3b8;
  text-align: center;
}
.curve-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 10px;
  font-size: 12px;
  color: #475569;
}
.curve-foot b {
  color: #0f766e;
}
.curve-foot b.bad {
  color: #b45309;
}
.fp-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.curve-foot .fp-actions {
  margin-top: 0;
}
.fp-actions-note {
  font-size: 11.5px;
  color: #8b95a5;
}
.bp-table {
  width: 100%;
  margin-top: 10px;
  border-collapse: collapse;
  font-size: 12px;
  color: #1f2937;
}
.bp-table th {
  padding: 8px 10px;
  background: #f4f7fb;
  border: 1px solid #e8eef6;
  font-weight: 600;
  color: #475569;
  white-space: nowrap;
}
.bp-table th span {
  display: block;
  font-size: 10.5px;
  font-weight: 500;
  color: #94a3b8;
}
.bp-table td {
  padding: 7px 10px;
  border: 1px solid #eef2f7;
  text-align: center;
  white-space: nowrap;
}
.bp-table tbody tr:nth-child(even) {
  background: #fafbfd;
}
.bp-table td.bp-na {
  color: #94a3b8;
}
.bp-tag {
  display: inline-block;
  margin-left: 4px;
  padding: 0 6px;
  border-radius: 4px;
  background: #fff4e5;
  color: #b45309;
  font-size: 10px;
  line-height: 16px;
}
.bp-tag.warn {
  background: #fef2f2;
  color: #b91c1c;
}
.bp-note {
  margin: 8px 0 0;
  font-size: 11px;
  line-height: 1.6;
  color: #8b95a5;
}
.std-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
.row3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
.row4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
.row4 + .row4 {
  margin-top: 14px;
}
.row4 :deep(.el-radio-button__inner) {
  padding: 7px 8px;
  font-size: 12px;
}
.coal-line {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
  margin: 4px 0 10px;
  padding-top: 10px;
  border-top: 1px dashed #dbe3ec;
}
.coal-line > .field {
  min-width: 0;
}
.field {
  min-width: 0;
}
.field label {
  display: block;
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
  line-height: 1.4;
}
.field label .unit,
.lt-field label .unit {
  margin-left: 4px;
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
}
.hint {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #8b95a5;
  line-height: 1.5;
}
.std-ratio-readonly {
  padding: 5px 10px;
  border: 1px dashed #d6e4ff;
  border-radius: 6px;
  background: #f5f9ff;
  color: #1e3a8a;
  font-size: 12.5px;
  font-weight: 600;
}
.std-ratio-readonly.is-empty {
  border-color: #f3d19e;
  background: #fdf6ec;
  color: #b45309;
}
.pv-mode-readonly {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border: 1px dashed #e4d8ff;
  border-radius: 6px;
  background: #faf7ff;
  color: #6d28d9;
  font-size: 12.5px;
  font-weight: 600;
}
.formula {
  margin-top: 10px;
  font-size: 11px;
  color: #8b95a5;
  line-height: 1.6;
}
.ratio-row {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-bottom: 10px;
}
.ratio-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ratio-item label {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}
.ratio-item label .unit {
  margin-left: 4px;
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
}
.ratio-tips {
  margin: -4px 0 10px;
  font-size: 10.5px;
  color: #94a3b8;
  line-height: 1.4;
}
.ratio-op,
.ratio-eq,
.ratio-total {
  display: inline-flex;
  align-items: center;
  height: 24px;
  line-height: 1;
}
.ratio-op {
  font-size: 16px;
  font-weight: 500;
  color: #8bb8b1;
}
.ratio-eq {
  font-size: 15px;
  font-weight: 500;
  color: #8bb8b1;
}
.ratio-total {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #0f766e;
}
.ratio-total.bad {
  color: #b45309;
}
.warn-note {
  margin-top: 10px;
  font-size: 11.5px;
  color: #b45309;
}
@media (max-width: 1100px) {
  .row4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .cfg-row {
    grid-template-columns: 1fr;
  }
  .region-radios {
    grid-template-columns: 1fr;
  }
  .fix-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .curve-head {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .curve-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .lt-cards {
    grid-template-columns: 1fr;
  }
}
</style>
