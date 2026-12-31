<template>
  <div class="rev-page">
    <PageHeader
      title="收益归因"
      subtitle="平台微网报表的 15 分钟实测电量为实际情景，甲方定时充放电仿真接口为基准情景，按 V1.2 口径拆解收益"
      icon="bi bi-graph-up-arrow"
    >
      <template #actions>
        <el-button size="small" @click="router.push('/microgrid-revenue-sync')">
          <i class="bi bi-cloud-arrow-down"></i> 实测数据同步
        </el-button>
        <el-button
          size="small"
          @click="router.push('/microgrid-revenue-config')"
        >
          <i class="bi bi-sliders"></i> 园区核算配置
        </el-button>
        <el-tag v-if="result" type="success" effect="plain" size="small">
          {{ result.source.parkName }} · {{ result.source.start }} ~
          {{ result.source.end }}
        </el-tag>
      </template>
    </PageHeader>

    <el-card class="section-card filter-card" shadow="never">
      <div class="filter-row">
        <el-select
          v-model="siteId"
          filterable
          placeholder="选择园区"
          class="filter-park"
          :loading="parksLoading"
        >
          <el-option
            v-for="p in parks"
            :key="p.site_id"
            :label="p.name"
            :value="p.site_id"
          >
            <span>{{ p.name }}</span>
            <span class="option-sub">{{ p.province }} · {{ p.platform }}</span>
          </el-option>
        </el-select>
        <el-date-picker
          v-model="range"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :disabled-date="disabledDate"
          class="filter-range"
        />
        <el-button type="primary" :loading="loading" @click="query">
          <i class="bi bi-play-fill"></i> 开始计算
        </el-button>
        <span class="filter-tip"
          >单次最多 60 天；整段一次提交仿真，接口失败只重试不回退</span
        >
      </div>
    </el-card>

    <el-card v-if="loading" class="rev-loading" shadow="never">
      <div class="rev-loading-head">
        <span class="rev-loading-spinner"></span>
        <div class="rev-loading-copy">
          <div class="rev-loading-title">
            正在拉取实测数据并调用定时充放电仿真
          </div>
          <div class="rev-loading-sub">
            共 {{ dayCount }} 天 · 接口求解 + 需量与分项计算，请勿关闭页面
          </div>
        </div>
        <div class="rev-loading-time">
          已用时 <b>{{ elapsed }}</b> 秒
        </div>
      </div>
      <el-progress
        :percentage="progress"
        :stroke-width="14"
        :show-text="false"
        striped
        striped-flow
        color="#2f6fed"
      />
      <div class="rev-loading-pct">{{ progress }}%</div>
      <div class="rev-loading-steps">
        <div
          v-for="(s, i) in loadingSteps"
          :key="s"
          class="rev-loading-step"
          :class="{
            active: loadingStepIndex === i,
            done: loadingStepIndex > i,
          }"
        >
          <span class="rev-step-dot">{{
            loadingStepIndex > i ? "✓" : i + 1
          }}</span>
          <span>{{ s }}</span>
        </div>
      </div>
    </el-card>

    <el-empty
      v-if="!result && !loading"
      description="选择园区与统计区间后点击「开始计算」"
    />

    <template v-if="result">
      <el-card class="section-card accent-blue" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">数据来源</span>
            <span class="card-sub"
              >平台微网报表 report/form/data 的 15 分钟实测电量（{{
                result.source.platform
              }}）</span
            >
          </div>
        </template>

        <div class="meta-grid">
          <div class="meta-item">
            <label>园区</label><b>{{ result.source.parkName }}</b>
          </div>
          <div class="meta-item">
            <label>site_id</label><b>{{ result.source.siteId }}</b>
          </div>
          <div class="meta-item">
            <label>平台</label><b>{{ result.source.platform }}</b>
          </div>
          <div class="meta-item">
            <label>省份/地区</label><b>{{ result.source.province }}</b>
          </div>
          <div class="meta-item">
            <label>统计期间</label
            ><b>{{ result.source.start }} ~ {{ result.source.end }}</b>
          </div>
          <div class="meta-item">
            <label>实际覆盖</label
            ><b
              >{{ result.source.rangeStart }} ~ {{ result.source.rangeEnd }}</b
            >
          </div>
          <div class="meta-item">
            <label>采样间隔</label
            ><b>{{ result.source.intervalMinutes }} 分钟</b>
          </div>
          <div class="meta-item">
            <label>数据点数</label><b>{{ result.source.pointCount }}</b>
          </div>
        </div>

        <div class="totals-grid">
          <div class="total-item">
            <span>负荷电量</span
            ><b>{{ fmt(result.dataSource.totals.loadKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>光伏发电（实测）</span
            ><b>{{ fmt(result.dataSource.totals.pvKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>储能充电</span
            ><b>{{ fmt(result.dataSource.totals.chargeKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>储能放电</span
            ><b>{{ fmt(result.dataSource.totals.dischargeKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>购电量</span
            ><b>{{ fmt(result.dataSource.totals.importKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>上网电量</span
            ><b>{{ fmt(result.dataSource.totals.exportKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>SOC 区间</span><b>{{ socText }}</b
            ><i>%</i>
          </div>
          <div class="total-item">
            <span>基准光伏注入</span
            ><b>{{ fmt(result.dataSource.totals.basePvInjectedKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>基准限发量</span
            ><b>{{ fmt(result.dataSource.totals.pvCurtailedKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>基准充电</span
            ><b>{{ fmt(result.dataSource.totals.baseChargeKwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>基准放电</span
            ><b>{{ fmt(result.dataSource.totals.baseDischargeKwh) }}</b
            ><i>kWh</i>
          </div>
        </div>

        <div class="sub-title">字段来源</div>
        <el-table
          :data="result.dataSource.fields"
          size="small"
          class="mini-table"
        >
          <el-table-column prop="key" label="字段" width="110" />
          <el-table-column prop="name" label="名称" width="140" />
          <el-table-column prop="unit" label="单位" width="90" />
          <el-table-column prop="desc" label="来源说明" />
        </el-table>

        <div class="sub-title">日汇总</div>
        <el-table :data="result.dataSource.daily" size="small" max-height="280">
          <el-table-column prop="date" label="日期" width="110" />
          <el-table-column label="负荷 kWh"
            ><template #default="{ row }">{{
              fmt(row.loadKwh)
            }}</template></el-table-column
          >
          <el-table-column label="光伏 kWh"
            ><template #default="{ row }">{{
              fmt(row.pvKwh)
            }}</template></el-table-column
          >
          <el-table-column label="充电 kWh"
            ><template #default="{ row }">{{
              fmt(row.chargeKwh)
            }}</template></el-table-column
          >
          <el-table-column label="放电 kWh"
            ><template #default="{ row }">{{
              fmt(row.dischargeKwh)
            }}</template></el-table-column
          >
          <el-table-column label="购电 kWh"
            ><template #default="{ row }">{{
              fmt(row.importKwh)
            }}</template></el-table-column
          >
          <el-table-column label="上网 kWh"
            ><template #default="{ row }">{{
              fmt(row.exportKwh)
            }}</template></el-table-column
          >
          <el-table-column label="基准充电 kWh"
            ><template #default="{ row }">{{
              fmt(row.baseChargeKwh)
            }}</template></el-table-column
          >
          <el-table-column label="基准放电 kWh"
            ><template #default="{ row }">{{
              fmt(row.baseDischargeKwh)
            }}</template></el-table-column
          >
          <el-table-column label="基准限发 kWh"
            ><template #default="{ row }">{{
              fmt(row.pvCurtailedKwh)
            }}</template></el-table-column
          >
          <el-table-column label="均价 元/kWh" width="120"
            ><template #default="{ row }">{{
              fmt(row.avgPrice, 4)
            }}</template></el-table-column
          >
        </el-table>

        <div class="sub-title">
          最近一日 15 分钟明细
          <span v-if="previewDate" class="sub-badge"
            >{{ previewDate }} · {{ result.dataSource.preview.length }} 点</span
          >
        </div>
        <el-table
          :data="result.dataSource.preview"
          size="small"
          max-height="300"
        >
          <el-table-column prop="t" label="时刻" width="90" />
          <el-table-column label="负荷 kW"
            ><template #default="{ row }">{{
              fmt(row.loadKw)
            }}</template></el-table-column
          >
          <el-table-column label="光伏实测 kW"
            ><template #default="{ row }">{{
              fmt(row.pvKw)
            }}</template></el-table-column
          >
          <el-table-column label="光伏注入（基准）kW"
            ><template #default="{ row }">{{
              fmt(row.pvInjectedKw)
            }}</template></el-table-column
          >
          <el-table-column label="储能 kW"
            ><template #default="{ row }">{{
              fmt(row.storageKw)
            }}</template></el-table-column
          >
          <el-table-column label="储能（基准）kW"
            ><template #default="{ row }">{{
              fmt(row.storageBaseKw)
            }}</template></el-table-column
          >
          <el-table-column label="关口 kW"
            ><template #default="{ row }">{{
              fmt(row.gridKw)
            }}</template></el-table-column
          >
          <el-table-column label="关口（基准）kW"
            ><template #default="{ row }">{{
              fmt(row.gridBaseKw)
            }}</template></el-table-column
          >
          <el-table-column :label="`SOC（${socShortLabel}）%`"
            ><template #default="{ row }">{{
              row.soc == null ? "—" : fmt(row.soc)
            }}</template></el-table-column
          >
          <el-table-column label="SOC（基准）%"
            ><template #default="{ row }">{{
              row.socBase == null ? "—" : fmt(row.socBase)
            }}</template></el-table-column
          >
          <el-table-column label="购电电价"
            ><template #default="{ row }">{{
              fmt(row.price, 4)
            }}</template></el-table-column
          >
        </el-table>

        <el-alert
          v-if="result.source.failedDays && result.source.failedDays.length"
          type="warning"
          :closable="false"
          class="tip-alert"
          :title="`${result.source.failedDays.length} 天取数失败：${result.source.failedDays.map((d) => d.date).join('、')}`"
        />
      </el-card>

      <el-card class="section-card accent-blue" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">基准仿真（定时充放电接口）</span>
            <el-tag :type="baselineTag.type" effect="plain" size="small">{{
              baselineTag.text
            }}</el-tag>
          </div>
        </template>
        <div class="meta-grid">
          <div class="meta-item">
            <label>接口地址</label
            ><b class="wrap">{{ result.baseline.endpoint }}</b>
          </div>
          <div class="meta-item">
            <label>api_version</label
            ><b>{{ result.baseline.apiVersion || "—" }}</b>
          </div>
          <div class="meta-item">
            <label>model_version</label
            ><b>{{ result.baseline.modelVersion || "—" }}</b>
          </div>
          <div class="meta-item">
            <label>HTTP 状态</label
            ><b>{{ result.baseline.httpStatus ?? "—" }}</b>
          </div>
          <div class="meta-item">
            <label>尝试次数</label><b>{{ result.baseline.attempts || "—" }}</b>
          </div>
          <div class="meta-item">
            <label>调用耗时</label
            ><b>{{
              result.baseline.elapsedMs == null
                ? "—"
                : `${result.baseline.elapsedMs} ms`
            }}</b>
          </div>
          <div class="meta-item">
            <label>仿真区间</label
            ><b
              >{{ result.baseline.dateStart || "—" }} ~
              {{ result.baseline.dateEnd || "—" }}</b
            >
          </div>
          <div class="meta-item">
            <label>留痕记录</label
            ><b>{{
              result.baseline.logId ? `#${result.baseline.logId}` : "—"
            }}</b>
          </div>
        </div>

        <div v-if="result.baseline.status === 'skipped'" class="skip-box">
          <div class="skip-title">
            <i class="bi bi-exclamation-triangle-fill"></i>
            为什么没有调用第三方仿真接口
          </div>
          <ul class="skip-list">
            <li
              v-for="(reason, idx) in result.baseline.skipReasons || []"
              :key="idx"
            >
              {{ reason }}
            </li>
          </ul>
          <div class="skip-note">
            按与甲方确认的口径：负荷、光伏必须为连续非负值，负值或缺测不得置零、不得插值，因此本期不提交仿真，相关分项标「不可核验」。需由平台补数后，到「实测数据同步」页重新拉取该日并重算。
          </div>
        </div>

        <div v-if="result.baseline.summary" class="totals-grid">
          <div class="total-item">
            <span>基准总充电</span
            ><b>{{ fmt(result.baseline.summary.charge_kwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>基准总放电</span
            ><b>{{ fmt(result.baseline.summary.discharge_kwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>总吞吐量</span
            ><b>{{ fmt(result.baseline.summary.throughput_kwh) }}</b
            ><i>kWh</i>
          </div>
          <div class="total-item">
            <span>峰值市电</span
            ><b>{{ fmt(result.baseline.summary.peak_grid_kw) }}</b
            ><i>kW</i>
          </div>
          <div class="total-item">
            <span>期末 SOC</span
            ><b>{{ pct(result.baseline.summary.final_soc) }}</b
            ><i>%</i>
          </div>
          <div class="total-item">
            <span>限发电量</span
            ><b>{{ fmt(result.baseline.summary.pv_curtailed_kwh) }}</b
            ><i>kWh</i>
          </div>
        </div>

        <el-alert
          v-if="result.baseline.error"
          type="error"
          :closable="false"
          class="tip-alert"
          :title="`仿真失败：${result.baseline.error.code} — ${result.baseline.error.message}`"
        >
          <div v-if="result.baseline.error.details" class="err-detail">
            {{ JSON.stringify(result.baseline.error.details) }}
          </div>
        </el-alert>
        <div class="hint-line">
          基准为接口在整个统计区间内求得的「定时策略下最大充放电量」调度；接口失败按约定只重试、不回退自研回放。
        </div>
      </el-card>

      <el-card class="section-card accent-blue" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">实际 vs 基准曲线</span>
            <span class="card-sub">15 分钟 · 实线=实测，虚线=仿真基准</span>
            <el-select
              v-model="curveDate"
              size="small"
              class="curve-date"
              placeholder="选择日期"
              @change="renderCurve"
            >
              <el-option
                v-for="d in curveDates"
                :key="d"
                :label="d"
                :value="d"
              />
            </el-select>
          </div>
        </template>
        <div ref="curveRef" class="rev-chart"></div>
        <div class="hint-line">
          光伏基准取接口返回的「限发后注入功率」；SOC 基准为接口返回的储能 SOC
          曲线。实测 SOC 取自运行曲线（overview/running/curve）{{ socLegendSuffix }}。
        </div>
      </el-card>

      <el-card class="section-card accent-green" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">收益归因结果</span>
            <span class="card-sub">实测运行相对基准仿真的运行增益（元）</span>
          </div>
        </template>

        <el-alert
          v-if="result.baseline.status !== 'ok'"
          type="warning"
          :closable="false"
          show-icon
          class="tip-alert"
          title="本期不出具收益结果：基准仿真未提交，全部分项与总收益均标为「不可核验」"
          :description="(result.baseline.skipReasons || []).join('；')"
        />

        <div v-if="skippedDays.length" class="skipped-block">
          <div class="skipped-title">
            <i class="bi bi-info-circle"></i>
            本期跳过 {{ skippedDays.length }} 天，仅按剩余
            {{ keptDays }} 天计算收益（跳过日不计入任何分项）
          </div>
          <el-table
            :data="skippedDays"
            size="small"
            border
            class="skipped-table"
          >
            <el-table-column prop="date" label="日期" width="130" />
            <el-table-column prop="reason" label="跳过原因" />
          </el-table>
        </div>

        <div class="kpi-grid">
          <div
            v-for="k in kpis"
            :key="k.label"
            class="kpi-item"
            :class="`kpi-${k.accent}`"
          >
            <div class="kpi-label">
              {{ k.label }}
              <el-tag
                v-if="k.tag"
                :type="k.tag.type"
                effect="plain"
                size="small"
                >{{ k.tag.text }}</el-tag
              >
            </div>
            <div class="kpi-value-row">
              <div class="kpi-value">{{ money(k.value) }}<span>元</span></div>
              <el-button
                v-if="hasDetail(k.key)"
                link
                size="small"
                class="calc-btn"
                @click="openDetail(k.key)"
                >计算过程</el-button
              >
            </div>
            <div v-if="k.desc" class="kpi-desc">{{ k.desc }}</div>
          </div>
        </div>

        <div class="sub-title">分项与账单口径</div>
        <div class="breakdown-grid">
          <div v-for="b in breakdowns" :key="b.key" class="breakdown-item">
            <div class="bk-label">
              <span class="bk-name">{{ b.label }}</span>
              <el-button
                v-if="hasDetail(b.key)"
                link
                size="small"
                class="calc-btn"
                @click="openDetail(b.key)"
                >计算过程</el-button
              >
            </div>
            <div class="bk-value">
              <b>{{ money(b.value) }}</b>
              <el-tag v-if="b.tag" :type="b.tag.type" size="small" effect="plain">{{
                b.tag.text
              }}</el-tag>
            </div>
          </div>
        </div>
        <div class="hint-line">
          购电成本节省 = 光伏消纳收益 + 储能套利收益；账单收益 = 购电成本节省 +
          上网收益变化 + 需量费用节省； 总收益 = 账单收益 +
          期末储能余量价值。储能套利收益相对于「定时策略下的最大充放电量基准」高于或低于基准，符号不能只凭充放电量判断。
        </div>
        <div v-if="result.results.endEnergyActual != null" class="hint-line">
          期末电池侧电量：实际 {{ fmt(result.results.endEnergyActual) }} kWh ·
          基准 {{ fmt(result.results.endEnergyBaseline) }} kWh （均为额定容量 ×
          电池侧 SOC）
        </div>

        <div class="sub-title">月度需量削减</div>
        <el-table
          :data="result.results.demandMonths"
          size="small"
          empty-text="区间内无计费月数据"
        >
          <el-table-column prop="month" label="计费期" width="120" />
          <el-table-column label="基准最大需量 kW"
            ><template #default="{ row }">{{
              fmt(row.maxDemand0)
            }}</template></el-table-column
          >
          <el-table-column label="实际最大需量 kW"
            ><template #default="{ row }">{{
              fmt(row.maxDemand1)
            }}</template></el-table-column
          >
          <el-table-column label="基准需量费 元"
            ><template #default="{ row }">{{
              money(row.fee0)
            }}</template></el-table-column
          >
          <el-table-column label="实际需量费 元"
            ><template #default="{ row }">{{
              money(row.fee1)
            }}</template></el-table-column
          >
          <el-table-column label="削减收益 元"
            ><template #default="{ row }"
              ><b>{{ money(row.saving) }}</b></template
            ></el-table-column
          >
          <el-table-column label="完整计费期" width="110">
            <template #default="{ row }">
              <el-tag
                :type="row.complete ? 'success' : 'warning'"
                size="small"
                effect="plain"
              >
                {{ row.complete ? "是" : "否" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div class="sub-title">计算校验</div>
        <el-table
          :data="result.checks"
          size="small"
          empty-text="基准不可用时不做校验"
        >
          <el-table-column prop="name" label="校验项" />
          <el-table-column label="结果" width="180"
            ><template #default="{ row }"
              >{{ fmt(row.value, 6) }} {{ row.unit }}</template
            ></el-table-column
          >
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag
                :type="row.pass ? 'success' : 'danger'"
                effect="plain"
                size="small"
              >
                {{ row.pass ? "通过" : "未通过" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div class="sub-title">口径与提示</div>
        <div class="snapshot-line">
          pv_mode={{ result.configSnapshot.pvMode || "—" }} · 并网下限={{
            result.configSnapshot.gridMinKw ?? "—"
          }}kW · 常规上限={{ result.configSnapshot.gridMaxKw ?? "—" }}kW · ηc={{
            result.configSnapshot.etaC
          }}
          · ηd={{ result.configSnapshot.etaD }} · erat={{
            fmt(result.configSnapshot.erat)
          }}kWh · 功率上限={{ powerLimitText }} · SOC=[{{
            pct(result.configSnapshot.socLb)
          }}, {{ pct(result.configSnapshot.socUb) }}]% · 期初 SOC={{
            pct(result.configSnapshot.soci)
          }}%{{
            result.configSnapshot.sociSource === "soc_lb"
              ? "（配置未指定，按 SOC 下限起算）"
              : result.configSnapshot.sociSource === "measured"
                ? "（配置未指定，取区间首点实测 SOC）"
                : "（人工指定）"
          }}
          · vT={{
            result.configSnapshot.terminalValue == null
              ? "未约定"
              : `${result.configSnapshot.terminalValue} 元/kWh`
          }}
          · 日型规则={{ result.configSnapshot.scheduleOverrideCount }} 条 ·
          停机={{ result.configSnapshot.unavailableCount }} 段 · 负值容差={{
            negTolText
          }}
        </div>
        <ul v-if="result.quality.notes.length" class="notes">
          <li v-for="(n, i) in result.quality.notes" :key="i">{{ n }}</li>
        </ul>
      </el-card>

      <el-card
        v-if="result.results.daily && result.results.daily.length"
        shadow="never"
        class="daily-card"
      >
        <div class="card-head">
          <span class="dot"></span>
          <span class="card-title">每日收益归因</span>
          <span class="card-sub">按日拆分（元 / kWh），跳过日期不在此表中</span>
        </div>
        <el-table
          :data="result.results.daily"
          size="small"
          border
          max-height="460"
          show-summary
          :summary-method="dailySummary"
        >
          <el-table-column prop="date" label="日期" width="108" fixed />
          <el-table-column prop="importKwh" label="实际购电 kWh" width="112"
            ><template #default="{ row }">{{
              fmt(row.importKwh)
            }}</template></el-table-column
          >
          <el-table-column prop="baseImportKwh" label="基准购电 kWh" width="112"
            ><template #default="{ row }">{{
              fmt(row.baseImportKwh)
            }}</template></el-table-column
          >
          <el-table-column prop="chargeKwh" label="实际充电 kWh" width="112"
            ><template #default="{ row }">{{
              fmt(row.chargeKwh)
            }}</template></el-table-column
          >
          <el-table-column prop="baseChargeKwh" label="基准充电 kWh" width="112"
            ><template #default="{ row }">{{
              fmt(row.baseChargeKwh)
            }}</template></el-table-column
          >
          <el-table-column prop="dischargeKwh" label="实际放电 kWh" width="112"
            ><template #default="{ row }">{{
              fmt(row.dischargeKwh)
            }}</template></el-table-column
          >
          <el-table-column
            prop="baseDischargeKwh"
            label="基准放电 kWh"
            width="112"
            ><template #default="{ row }">{{
              fmt(row.baseDischargeKwh)
            }}</template></el-table-column
          >
          <el-table-column prop="buy" label="购电节省 元" width="106"
            ><template #default="{ row }">{{
              fmt(row.buy)
            }}</template></el-table-column
          >
          <el-table-column prop="pvSelf" label="光伏消纳 元" width="106"
            ><template #default="{ row }">{{
              fmt(row.pvSelf)
            }}</template></el-table-column
          >
          <el-table-column
            prop="storageArbitrage"
            label="储能套利 元"
            width="106"
            ><template #default="{ row }">{{
              fmt(row.storageArbitrage)
            }}</template></el-table-column
          >
          <el-table-column prop="feedin" label="上网收益 元" width="106"
            ><template #default="{ row }">{{
              fmt(row.feedin)
            }}</template></el-table-column
          >
          <el-table-column prop="energy" label="小计 元" width="98"
            ><template #default="{ row }">{{
              fmt(row.energy)
            }}</template></el-table-column
          >
          <el-table-column
            prop="maxDemandKw"
            label="当日最大需量 kW"
            width="130"
            ><template #default="{ row }">{{
              fmt(row.maxDemandKw)
            }}</template></el-table-column
          >
        </el-table>
        <div class="hint-line">
          需量按整月最大值计费，不能按日累加，「当日最大需量」仅供定位尖峰；「小计」仅含购电与上网收益，不含需量与期末余量。
        </div>
      </el-card>
    </template>

    <el-dialog
      v-model="detailVisible"
      :title="detailItem ? `计算过程 · ${detailItem.title}` : '计算过程'"
      width="860px"
      top="6vh"
      class="calc-dialog"
    >
      <template v-if="detailItem">
        <div class="calc-head">
          <div class="calc-value">
            {{ money(detailItem.value) }}<span>元</span>
          </div>
          <el-tag
            :type="detailItem.verified ? 'success' : 'warning'"
            effect="plain"
            size="small"
            >{{ detailItem.verified ? "可核验" : "不可核验" }}</el-tag
          >
        </div>

        <div class="calc-block">
          <div class="calc-block-title">公式</div>
          <div class="calc-formula">{{ detailItem.formula }}</div>
          <div class="calc-explain">{{ detailItem.explain }}</div>
        </div>

        <div class="calc-block">
          <div class="calc-block-title">公式中各因素的取值与数据来源</div>
          <el-table :data="detailItem.factors" size="small" border>
            <el-table-column prop="name" label="因素" width="170" />
            <el-table-column label="取值" width="130" align="right">
              <template #default="{ row }">{{ row.value }}</template>
            </el-table-column>
            <el-table-column prop="unit" label="单位" width="100" />
            <el-table-column prop="source" label="数据来源" />
          </el-table>
        </div>

        <div v-if="detailItem.touRows && detailItem.touRows.length" class="calc-block">
          <div class="calc-block-title">分时段拆解（看正负抵消）</div>
          <el-table :data="detailItem.touRows" size="small" border>
            <el-table-column prop="name" label="时段" width="90" />
            <el-table-column label="电量差 I₀−I₁ (kWh)" width="160" align="right">
              <template #default="{ row }">{{ row.diffKwh }}</template>
            </el-table-column>
            <el-table-column label="加权金额 (元)" width="140" align="right">
              <template #default="{ row }">{{ row.amount }}</template>
            </el-table-column>
            <el-table-column label="占 J购" width="100" align="right">
              <template #default="{ row }">{{ row.share == null ? "—" : `${row.share}%` }}</template>
            </el-table-column>
            <el-table-column prop="points" label="点数" align="right" />
          </el-table>
          <div class="calc-explain">
            某段电量差为正（实际少买）是省钱，为负（实际多买）是抵钱；净额 J购 就是各段金额之和。
          </div>
        </div>

        <div class="calc-block">
          <div class="calc-block-title">代入过程</div>
          <div v-for="(s, i) in detailItem.steps" :key="i" class="calc-step">
            <span class="calc-step-no">{{ i + 1 }}</span>
            <span>{{ s }}</span>
          </div>
        </div>

        <div class="calc-foot">
          所有分项均按 15 分钟逐点计算后累加，不是用总量乘平均电价；跳过日不计入任何分项。
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import * as echarts from "echarts";
import { useRouter } from "vue-router";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const router = useRouter();

const parks = ref([]);
const parksLoading = ref(false);
const siteId = ref("");
const range = ref([]);
const loading = ref(false);
const result = ref(null);
const elapsed = ref(0);
const progress = ref(0);
const loadingSteps = [
  "拉取实测 15 分钟数据",
  "调用定时充放电仿真",
  "需量与分项计算",
  "汇总与核验标记",
];
let progressTimer = null;

const dayCount = computed(() => {
  if (!Array.isArray(range.value) || range.value.length !== 2) return 0;
  const a = new Date(range.value[0]).getTime();
  const b = new Date(range.value[1]).getTime();
  return Math.max(0, Math.round((b - a) / 86400000) + 1);
});

const loadingStepIndex = computed(() => {
  const p = progress.value;
  if (p >= 95) return 3;
  if (p >= 85) return 2;
  if (p >= 55) return 1;
  return 0;
});

function startLoadingProgress() {
  stopLoadingProgress();
  elapsed.value = 0;
  progress.value = 2;
  const est = 25;
  const t0 = Date.now();
  progressTimer = setInterval(() => {
    const sec = (Date.now() - t0) / 1000;
    elapsed.value = Math.floor(sec);
    progress.value = Math.min(94, Math.max(2, Math.round((sec / est) * 100)));
  }, 500);
}

function stopLoadingProgress() {
  if (progressTimer) clearInterval(progressTimer);
  progressTimer = null;
}

onUnmounted(stopLoadingProgress);

const curveRef = ref(null);
const curveDate = ref("");
const curveDates = computed(() =>
  (result.value?.dataSource?.curves || []).map((c) => c.date),
);
let curveChart = null;

function handleResize() {
  if (curveChart) curveChart.resize();
}

function renderCurve() {
  if (!curveRef.value) return;
  const curves = result.value?.dataSource?.curves || [];
  const day =
    curves.find((c) => c.date === curveDate.value) || curves[curves.length - 1];
  const rows = day?.points || [];
  if (!rows.length) return;
  if (!curveChart) curveChart = echarts.init(curveRef.value);
  const x = rows.map((r) => r.t);
  const line = (name, data, color, dashed = false) => ({
    name,
    type: "line",
    smooth: true,
    showSymbol: false,
    lineStyle: { width: 2, type: dashed ? "dashed" : "solid", color },
    itemStyle: { color },
    data,
  });
  curveChart.setOption(
    {
      tooltip: { trigger: "axis" },
      legend: { top: 0, type: "scroll" },
      grid: { left: 52, right: 56, top: 42, bottom: 30 },
      xAxis: {
        type: "category",
        data: x,
        boundaryGap: false,
        axisLabel: { interval: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "kW",
          splitLine: { lineStyle: { color: "#eef2f7" } },
        },
        {
          type: "value",
          name: "SOC %",
          min: 0,
          max: 100,
          splitLine: { show: false },
        },
      ],
      series: [
        line(
          "负荷 kW",
          rows.map((r) => r.loadKw),
          "#8a97a8",
        ),
        line(
          "光伏实测 kW",
          rows.map((r) => r.pvKw),
          "#12a06a",
        ),
        line(
          "光伏注入（基准）kW",
          rows.map((r) => r.pvInjectedKw),
          "#86efac",
          true,
        ),
        line(
          "实测储能 kW",
          rows.map((r) => r.storageKw),
          "#2f6fed",
        ),
        line(
          "基准储能 kW",
          rows.map((r) => r.storageBaseKw),
          "#f59e0b",
          true,
        ),
        line(
          "实测关口 kW",
          rows.map((r) => r.gridKw),
          "#dc2626",
        ),
        line(
          "基准关口 kW",
          rows.map((r) => r.gridBaseKw),
          "#f87171",
          true,
        ),
        {
          ...line(
            `${socShortLabel.value} SOC %`,
            rows.map((r) => r.soc),
            "#7c3aed",
          ),
          yAxisIndex: 1,
        },
        {
          ...line(
            "基准 SOC %",
            rows.map((r) => r.socBase),
            "#c4b5fd",
            true,
          ),
          yAxisIndex: 1,
        },
      ],
    },
    true,
  );
  curveChart.resize();
}

watch(result, async () => {
  const curves = result.value?.dataSource?.curves || [];
  curveDate.value = curves.length ? curves[0].date : "";
  await nextTick();
  renderCurve();
});

onMounted(() => window.addEventListener("resize", handleResize));
onUnmounted(() => {
  window.removeEventListener("resize", handleResize);
  if (curveChart) {
    curveChart.dispose();
    curveChart = null;
  }
});

const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const disabledDate = (time) => {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return time.getTime() > today.getTime();
};

const fmt = (v, d = 2) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(d);
const money = (v) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(2);
const pct = (v) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : (Number(v) * 100).toFixed(2);

const socText = computed(() => {
  const t = result.value?.dataSource?.totals;
  if (!t || t.socMin == null) return "—";
  return `${fmt(t.socMin)} ~ ${fmt(t.socMax)}`;
});

// SOC 来源：measured（全部实测）/ mixed（实测+缺点补齐）/ modeled（全程推算）
const socInfo = computed(() => result.value?.results?.soc || null);
const socShortLabel = computed(() => {
  const src = socInfo.value?.source;
  if (src === "measured") return "实测";
  if (src === "mixed") return "实测/补齐";
  return "推算";
});
const socLegendSuffix = computed(() => {
  const info = socInfo.value;
  if (!info) return "";
  if (info.source === "measured") return `，${info.measuredPoints} 点全部为实测`;
  if (info.source === "mixed")
    return `，实测 ${info.measuredPoints} 点、按充放电量补齐 ${info.modeledPoints} 点`;
  return "，本次未取到实测 SOC，按实测充放电量与配置效率库伦积分推算";
});

const previewDate = computed(
  () => result.value?.dataSource?.daily?.slice(-1)[0]?.date || "",
);

const baselineTag = computed(() => {
  const status = result.value?.baseline?.status;
  if (status === "ok") return { text: "仿真成功", type: "success" };
  if (status === "failed")
    return { text: "仿真失败 · 不可核验", type: "danger" };
  return { text: "未提交仿真 · 不可核验", type: "warning" };
});

const powerLimitText = computed(() => {
  const s = result.value?.configSnapshot;
  if (!s) return "—";
  if (s.chargeMaxKw != null || s.dischargeMaxKw != null) {
    return `充 ${s.chargeMaxKw ?? "—"} / 放 ${s.dischargeMaxKw ?? "—"} kW`;
  }
  return `prat ${s.pratResolved ?? "—"} kW`;
});

const dailySummary = ({ columns, data }) =>
  columns.map((col, index) => {
    if (index === 0) return "合计";
    if (col.property === "maxDemandKw") return "—";
    const total = data.reduce(
      (acc, row) => acc + (Number(row[col.property]) || 0),
      0,
    );
    return total.toFixed(2);
  });

const skippedDays = computed(() => result.value?.quality?.skippedDays || []);
const keptDays = computed(() => (result.value?.dataSource?.daily || []).length);

const negTolText = computed(() => {
  const s = result.value?.configSnapshot;
  if (!s || s.pvNegTolKw == null) return "—";
  const source = (src) =>
    src === "default" ? "默认值，待甲方确认" : "园区配置";
  return `光伏 ${s.pvNegTolKw} kW（${source(s.pvNegTolSource)}）/ 负荷 ${s.loadNegTolKw} kW（${source(s.loadNegTolSource)}）`;
});

const pvSelfTag = computed(() => {
  const q = result.value?.quality;
  if (!q) return null;
  if (q.pvSelfPrecision === "approximate")
    return { text: "不可精确核验", type: "warning" };
  return q.verified?.pvSelf ? null : { text: "不可核验", type: "warning" };
});

function tagOf(verified, label = "不可核验") {
  return verified ? null : { text: label, type: "warning" };
}

const kpis = computed(() => {
  const r = result.value?.results;
  const v = result.value?.quality?.verified || {};
  if (!r) return [];
  const skipped = result.value?.baseline?.status !== "ok";
  const totalDesc =
    r.total != null
      ? "账单收益 + 期末储能余量价值"
      : r.billTotal != null
        ? "暂按账单收益计：期末余量价值待 vT 约定"
        : "基准仿真未提交，分项均未计算（原因见上方「基准仿真」）";
  return [
    {
      key: "total",
      label: "总收益",
      value: r.total ?? r.billTotal,
      accent: "blue",
      tag:
        r.total == null && r.billTotal != null
          ? { text: "未含期末余量", type: "warning" }
          : tagOf(v.total),
      desc: totalDesc,
    },
    {
      key: "billTotal",
      label: "账单收益",
      value: r.billTotal,
      accent: "green",
      tag: tagOf(v.buy && v.feedin && v.demand),
      desc: "购电成本节省 + 上网收益变化 + 需量费用节省",
    },
    {
      key: "buy",
      label: "购电成本节省",
      value: r.buy,
      accent: "cyan",
      tag: tagOf(v.buy),
      desc: "（基准购电量 − 实际购电量）× 购电电价",
    },
    {
      key: "feedin",
      label: "上网收益变化",
      value: r.feedin,
      accent: "orange",
      tag: tagOf(v.feedin),
      desc: "（实际上网电量 − 基准上网电量）× 上网电价",
    },
    {
      key: "demand",
      label: "需量费用节省",
      value: r.demand,
      accent: "purple",
      tag: tagOf(v.demand),
      desc: "各计费月最大需量费差额，需完整计费月",
    },
    {
      key: "residual",
      label: "期末储能余量价值",
      value: r.residual,
      accent: "slate",
      tag:
        r.residual == null
          ? skipped
            ? { text: "不可核验", type: "warning" }
            : { text: "待 vT 约定", type: "warning" }
          : tagOf(v.residual),
      desc: "（实际期末电量 − 基准期末电量）× 放电效率 × vT",
    },
  ];
});

const breakdowns = computed(() => {
  const r = result.value?.results;
  if (!r) return [];
  return [
    { key: "pvSelf", label: "光伏消纳收益", value: r.pvSelf, tag: pvSelfTag.value },
    { key: "storageArbitrage", label: "储能套利收益", value: r.storageArbitrage },
    { key: "buy", label: "购电成本节省", value: r.buy },
    { key: "feedin", label: "上网收益变化", value: r.feedin },
    { key: "energy", label: "电能收益（购电 + 上网）", value: r.energy },
    { key: "residual", label: "期末储能余量价值", value: r.residual },
  ];
});

// 结果项「计算过程」弹窗：公式、各因素取值与数据来源、逐步代入
const detailVisible = ref(false);
const detailKey = ref("");
const detailItem = computed(() => {
  const list = result.value?.results?.details;
  if (!Array.isArray(list)) return null;
  return list.find((d) => d.key === detailKey.value) || null;
});
function hasDetail(key) {
  const list = result.value?.results?.details;
  return Array.isArray(list) && list.some((d) => d.key === key);
}
function openDetail(key) {
  detailKey.value = key;
  detailVisible.value = true;
}

async function loadParks() {
  parksLoading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-attribution/parks");
    parks.value = res.data?.data || [];
    if (!siteId.value && parks.value.length)
      siteId.value = parks.value[0].site_id;
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取园区列表失败");
  } finally {
    parksLoading.value = false;
  }
}

async function query() {
  if (!siteId.value) {
    ElMessage.warning("请先选择园区");
    return;
  }
  if (!Array.isArray(range.value) || range.value.length !== 2) {
    ElMessage.warning("请选择统计区间");
    return;
  }
  loading.value = true;
  startLoadingProgress();
  try {
    const res = await request.get("/api/microgrid-revenue-attribution", {
      params: {
        site_id: siteId.value,
        start: range.value[0],
        end: range.value[1],
      },
    });
    result.value = res.data?.data || null;
    if (!result.value) ElMessage.warning("未返回计算结果");
    else if (!result.value.source.pointCount)
      ElMessage.warning("区间内未拉取到数据，请检查日期或平台数据");
  } catch (e) {
    result.value = null;
    ElMessage.error(e.response?.data?.error || "计算失败");
  } finally {
    stopLoadingProgress();
    progress.value = 100;
    loading.value = false;
  }
}

onMounted(async () => {
  const today = new Date();
  const start = new Date(today.getTime() - 6 * 24 * 3600 * 1000);
  range.value = [fmtDate(start), fmtDate(today)];
  await loadParks();
});
</script>

<style scoped>
.rev-page {
  padding: 18px 24px 44px;
  min-height: 100%;
  background: linear-gradient(180deg, #f7fafd 0%, #eef4fa 100%);
}

.section-card {
  margin-bottom: 18px;
  border-radius: 12px;
  border: 1px solid #e3ebf4;
  background: #fff;
  box-shadow: 0 6px 18px rgba(31, 74, 122, 0.06);
  border-top: 3px solid transparent;
}
.section-card.accent-blue {
  border-top-color: #2f6fed;
}
.section-card.accent-green {
  border-top-color: #12a06a;
}
.filter-card {
  border-top-color: #2f6fed;
}

.card-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.card-head .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2f6fed;
}
.section-card.accent-green .card-head .dot {
  background: #12a06a;
}
.card-title {
  font-size: 15px;
  font-weight: 700;
  color: #17233a;
}
.card-sub {
  font-size: 12px;
  color: #8a97a8;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.filter-park {
  width: 240px;
}
.filter-range {
  width: 300px;
}
.filter-tip {
  font-size: 12px;
  color: #93a0b1;
}
.option-sub {
  float: right;
  color: #a3adbb;
  font-size: 12px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}
.meta-item {
  background: #f6f9fd;
  border: 1px solid #e7eef7;
  border-radius: 8px;
  padding: 8px 10px;
}
.meta-item label {
  display: block;
  font-size: 12px;
  color: #8a97a8;
  margin-bottom: 2px;
}
.meta-item b {
  font-size: 13px;
  color: #1e2b40;
}
.meta-item b.wrap {
  word-break: break-all;
}

.totals-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}
.total-item {
  background: linear-gradient(180deg, #f4f8ff, #eef4fe);
  border: 1px solid #e0eaf8;
  border-radius: 10px;
  padding: 10px 12px;
}
.total-item span {
  display: block;
  font-size: 12px;
  color: #7d8ba0;
}
.total-item b {
  font-size: 18px;
  color: #1b3a6b;
  margin-right: 4px;
}
.total-item i {
  font-style: normal;
  font-size: 12px;
  color: #93a0b1;
}

.sub-title {
  font-size: 13px;
  font-weight: 700;
  color: #24344d;
  margin: 16px 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.sub-title::before {
  content: "";
  width: 4px;
  height: 14px;
  border-radius: 2px;
  background: #2f6fed;
}
.section-card.accent-green .sub-title::before {
  background: #12a06a;
}
.sub-badge {
  font-weight: 400;
  font-size: 12px;
  color: #8a97a8;
}

.mini-table {
  margin-bottom: 4px;
}
.tip-alert {
  margin-top: 14px;
  border-radius: 8px;
}
.err-detail {
  margin-top: 6px;
  font-size: 12px;
  color: #7f1d1d;
  word-break: break-all;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
}
.kpi-item {
  border-radius: 12px;
  padding: 12px 14px;
  background: #f6f9fd;
  border: 1px solid #e6eef8;
}
.kpi-label {
  font-size: 12px;
  color: #7d8ba0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}
.kpi-value-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
/* 结果项「计算过程」小按钮 */
.calc-btn {
  font-size: 11px;
  padding: 0;
  height: auto;
  line-height: 1.4;
  white-space: nowrap;
  color: #2f6fed;
}
.calc-btn:hover {
  color: #1b52c4;
  text-decoration: underline;
}
.calc-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.calc-value {
  font-size: 26px;
  font-weight: 700;
  color: #17233a;
}
.calc-value span {
  font-size: 13px;
  font-weight: 400;
  color: #7d8ba0;
  margin-left: 4px;
}
.calc-block {
  margin-bottom: 16px;
}
.calc-block-title {
  font-size: 13px;
  font-weight: 600;
  color: #17233a;
  padding-left: 8px;
  border-left: 3px solid #2f6fed;
  margin-bottom: 8px;
}
.calc-formula {
  font-family: Menlo, Consolas, monospace;
  font-size: 14px;
  color: #1b52c4;
  background: #f2f7ff;
  border: 1px solid #dbe8fb;
  border-radius: 6px;
  padding: 10px 12px;
  word-break: break-all;
}
.calc-explain {
  font-size: 12px;
  color: #5b6b82;
  line-height: 1.7;
  margin-top: 8px;
}
.calc-step {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: #33415c;
  line-height: 1.9;
  font-family: Menlo, Consolas, monospace;
}
.calc-step-no {
  flex: 0 0 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 50%;
  background: #eaf1fd;
  color: #2f6fed;
  font-size: 11px;
  margin-top: 4px;
}
.calc-foot {
  font-size: 12px;
  color: #8a97a8;
  border-top: 1px dashed #e2e9f2;
  padding-top: 10px;
}
.kpi-value {
  font-size: 22px;
  font-weight: 700;
  color: #17233a;
}
.kpi-desc {
  margin-top: 6px;
  font-size: 11.5px;
  color: #8a97a8;
  line-height: 1.6;
}
.kpi-value span {
  font-size: 12px;
  font-weight: 400;
  color: #8a97a8;
  margin-left: 4px;
}
.kpi-blue {
  background: linear-gradient(180deg, #f2f7ff, #e9f2ff);
  border-color: #d8e6fb;
}
.kpi-green {
  background: linear-gradient(180deg, #f1fbf6, #e8f8f0);
  border-color: #d3efe1;
}
.kpi-cyan {
  background: linear-gradient(180deg, #f0fbfd, #e6f7fb);
  border-color: #d2eef5;
}
.kpi-orange {
  background: linear-gradient(180deg, #fff8f0, #fff1e3);
  border-color: #f7e2cb;
}
.kpi-purple {
  background: linear-gradient(180deg, #f8f5ff, #f1ecfd);
  border-color: #e4daf8;
}
.kpi-slate {
  background: linear-gradient(180deg, #f6f8fa, #eef2f6);
  border-color: #e1e7ee;
}

.breakdown-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}
.breakdown-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: #f6f9fd;
  border: 1px solid #e7eef7;
  border-radius: 8px;
  padding: 10px 12px;
}
.bk-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.bk-name {
  font-size: 12px;
  color: #7d8ba0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bk-value {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.breakdown-item b {
  font-size: 16px;
  color: #17233a;
}
.skipped-block {
  margin-top: 12px;
  margin-bottom: 16px;
  padding: 12px 14px;
  background: #f4f8ff;
  border: 1px solid #d6e4ff;
  border-radius: 10px;
}
.daily-card {
  margin-top: 16px;
}
.skipped-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #1d4ed8;
}
.skipped-table {
  background: #fff;
  border-radius: 8px;
}
.skip-box {
  margin-top: 12px;
  padding: 12px 14px;
  background: #fff7e6;
  border: 1px solid #ffd591;
  border-radius: 10px;
}
.skip-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #ad6800;
}
.skip-list {
  margin: 8px 0 0;
  padding-left: 18px;
  color: #7a4b00;
  font-size: 12.5px;
  line-height: 1.8;
}
.skip-list li {
  margin-bottom: 2px;
}
.skip-note {
  margin-top: 8px;
  padding: 7px 9px;
  background: #fffbe6;
  border-radius: 6px;
  font-size: 12px;
  color: #8c6a2a;
  line-height: 1.8;
}
.hint-line {
  margin-top: 8px;
  font-size: 12px;
  color: #8a97a8;
  line-height: 1.8;
}

.snapshot-line {
  font-size: 12px;
  color: #5c6b80;
  background: #f6f9fd;
  border: 1px dashed #dfe8f3;
  border-radius: 8px;
  padding: 10px 12px;
  line-height: 1.9;
}
.notes {
  margin: 10px 0 0;
  padding-left: 18px;
  color: #8a6d3b;
  font-size: 12px;
  line-height: 1.8;
}

.rev-chart {
  width: 100%;
  height: 340px;
}
.curve-date {
  margin-left: auto;
  width: 132px;
}

.rev-loading {
  margin-bottom: 16px;
  border: 1px solid #d8e6fb;
  border-radius: 14px;
  background: linear-gradient(135deg, #f7faff 0%, #eef5ff 55%, #f4f9ff 100%);
  box-shadow: 0 8px 24px rgba(47, 111, 237, 0.1);
  position: relative;
  overflow: hidden;
}
.rev-loading::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 4px;
  background: linear-gradient(90deg, #2f6fed, #38bdf8, #2f6fed);
  background-size: 200% 100%;
  animation: revFlow 1.6s linear infinite;
}
.rev-loading-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
}
.rev-loading-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid #d8e6fb;
  border-top-color: #2f6fed;
  animation: revSpin 0.9s linear infinite;
  flex: none;
}
.rev-loading-copy {
  flex: 1;
  min-width: 0;
}
.rev-loading-title {
  font-size: 16px;
  font-weight: 700;
  color: #17233a;
}
.rev-loading-sub {
  font-size: 12px;
  color: #7d8ba0;
  margin-top: 4px;
}
.rev-loading-time {
  font-size: 13px;
  color: #5c6b80;
  white-space: nowrap;
}
.rev-loading-time b {
  font-size: 20px;
  color: #2f6fed;
}
.rev-loading-pct {
  margin-top: 6px;
  text-align: right;
  font-size: 13px;
  font-weight: 700;
  color: #2f6fed;
}
.rev-loading-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
.rev-loading-step {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: #8a97a8;
  background: #fff;
  border: 1px solid #e6eef8;
  border-radius: 999px;
  padding: 5px 12px 5px 6px;
}
.rev-step-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #eef3fa;
  color: #8a97a8;
  font-size: 11px;
  font-weight: 700;
}
.rev-loading-step.active {
  color: #1f5fd0;
  border-color: #bcd4f7;
  background: #f2f7ff;
}
.rev-loading-step.active .rev-step-dot {
  background: #2f6fed;
  color: #fff;
  box-shadow: 0 0 0 4px rgba(47, 111, 237, 0.14);
}
.rev-loading-step.done {
  color: #12a06a;
  border-color: #c9ecda;
  background: #f2fbf7;
}
.rev-loading-step.done .rev-step-dot {
  background: #12a06a;
  color: #fff;
}
@keyframes revSpin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes revFlow {
  to {
    background-position: -200% 0;
  }
}

@media (max-width: 720px) {
  .rev-page {
    padding: 12px 12px 32px;
  }
  .filter-park,
  .filter-range {
    width: 100%;
  }
  .rev-loading-head {
    flex-wrap: wrap;
  }
  .rev-loading-time {
    width: 100%;
    text-align: right;
  }
}
</style>
