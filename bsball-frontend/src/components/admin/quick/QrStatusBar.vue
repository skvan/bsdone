<template>
  <section class="qsb" :aria-label="t('admin.quickRecord.statusAria')">
    <!-- 左列：球数灯直排（S→B→O，label 在圆点左侧） -->
    <div class="qsb__counts">
      <div
        v-for="group in countGroups"
        :key="group.key"
        class="qsb__count"
        :class="`qsb__count--${group.key}`"
      >
        <span class="qsb__count-label">{{ group.label }}</span>
        <span class="qsb__dots" role="img" :aria-label="group.aria">
          <i
            v-for="i in group.total"
            :key="i"
            class="qsb__dot"
            :class="{ 'is-on': i <= group.current }"
          ></i>
        </span>
      </div>
    </div>

    <!-- 右列：比分行（客队 · 局数 chip 单行）+ 垒包 -->
    <div class="qsb__main">
      <div class="qsb__score">
        <div class="qsb__team" :class="{ 'qsb__team--bat': isTop }">
          <span class="qsb__team-name">{{ teamNames.away }}</span>
          <span class="qsb__team-runs">{{ scores.away }}</span>
        </div>
        <div class="qsb__inning">
          <span class="qsb__inning-label">{{ isTop ? t('admin.quickRecord.statusInningTopHalf', { n: inning }) : t('admin.quickRecord.statusInningBottomHalf', { n: inning }) }}</span>
        </div>
        <!-- T4：守备失误 chip（当前防守侧本场累计 E；E 为通用棒球记号，无障碍文案走五语 i18n）；
             Minor5：专属修饰类供窄屏压缩样式钩子 -->
        <div
          v-if="defErrors > 0"
          class="qsb__inning qsb__inning--error"
          role="img"
          :aria-label="t('admin.quickRecord.statusErrorsN', { n: defErrors })"
        >
          <span class="qsb__inning-label">E {{ defErrors }}</span>
        </div>
        <div class="qsb__team qsb__team--home" :class="{ 'qsb__team--bat': !isTop }">
          <span class="qsb__team-runs">{{ scores.home }}</span>
          <span class="qsb__team-name">{{ teamNames.home }}</span>
        </div>
      </div>

      <div class="qsb__diamond" :aria-label="diamondAria">
        <span
          class="qsb__base qsb__base--second"
          :class="{ 'is-on': !!bases[2] }"
        ><b v-if="bases[2]">{{ baseNumber(bases[2]) }}</b></span>
        <span
          class="qsb__base qsb__base--third"
          :class="{ 'is-on': !!bases[3] }"
        ><b v-if="bases[3]">{{ baseNumber(bases[3]) }}</b></span>
        <span
          class="qsb__base qsb__base--first"
          :class="{ 'is-on': !!bases[1] }"
        ><b v-if="bases[1]">{{ baseNumber(bases[1]) }}</b></span>
        <span class="qsb__plate" aria-hidden="true"></span>
      </div>
    </div>
  </section>
</template>

<script setup>
// #770 快速记录·状态条：左列球数灯直排（S→B→O，绿=坏球 金=好球 红=出局），
// 右列比分/局数 chip（单行「{n}上／{n}下」）/垒包菱形。
// 样式只消费 --bs-* 令牌；管理台蓝主色沿用页面级 --qr-accent 变量（CSS 变量随 DOM 树继承）。
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  scores: { type: Object, default: () => ({ away: 0, home: 0 }) },
  teamNames: { type: Object, default: () => ({ away: '', home: '' }) },
  inning: { type: Number, default: 1 },
  isTop: { type: Boolean, default: true },
  balls: { type: Number, default: 0 },
  strikes: { type: Number, default: 0 },
  outs: { type: Number, default: 0 },
  bases: { type: Object, default: () => ({ 1: null, 2: null, 3: null }) },
  // T4：各队失误总数（engine getView.teamErrors）；E chip 显示当前防守侧本场累计
  teamErrors: { type: Object, default: () => ({ away: 0, home: 0 }) }
});

const { t } = useI18n();

// 直排自上而下 S→B→O；格数取「可显示状态」上限：
// 三好球即三振不显示、三出局即换局不显示，故 S=2/O=2；三坏球仍是可显示状态，故 B=3。
const countGroups = computed(() => [
  {
    key: 'strikes',
    label: 'S',
    total: 2,
    current: Math.min(2, props.strikes),
    aria: t('admin.quickRecord.statusStrikesN', { n: props.strikes })
  },
  {
    key: 'balls',
    label: 'B',
    total: 3,
    current: Math.min(3, props.balls),
    aria: t('admin.quickRecord.statusBallsN', { n: props.balls })
  },
  {
    key: 'outs',
    label: 'O',
    total: 2,
    current: Math.min(2, props.outs),
    aria: t('admin.quickRecord.statusOutsN', { n: props.outs })
  }
]);

const onBase = computed(() =>
  [1, 2, 3].filter((b) => !!props.bases[b]).length
);

// T4：当前防守侧本场累计 E（上半局主队守 / 下半局客队守）；有失误才出现（最小 chip，不挤比分行）
const defErrors = computed(() =>
  Math.max(0, Number(props.teamErrors?.[props.isTop ? 'home' : 'away']) || 0)
);

const diamondAria = computed(() =>
  t('admin.quickRecord.statusOnBase', { n: onBase.value })
);

function baseNumber(runner) {
  return runner?.number ?? '?';
}
</script>

<style scoped>
.qsb {
  display: flex;
  align-items: center;
  gap: var(--bs-space-md);
  padding: var(--bs-space-sm) var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
}

/* ── 比分行 ── */
.qsb__score {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
}

.qsb__team {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: var(--bs-space-xs);
  color: var(--bs-text-muted);
}

.qsb__team--home {
  justify-content: flex-end;
}

.qsb__team-name {
  font-size: 0.8125rem;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qsb__team-runs {
  font-family: var(--bs-font-num);
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1;
  color: var(--bs-text);
}

/* 进攻方高亮（沿用本页蓝主色） */
.qsb__team--bat .qsb__team-runs {
  color: var(--qr-accent, var(--bs-chart-2));
}

.qsb__team--bat .qsb__team-name {
  color: var(--bs-text);
}

.qsb__inning {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  border: 1px solid var(--bs-hairline-soft);
}

/* 单行「{n}上／{n}下」chip */
.qsb__inning-label {
  font-family: var(--bs-font-num);
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--bs-ink);
  white-space: nowrap;
}

/* Minor5（#814 评审）：≤430px 窄屏（含 390px）压缩比分行——E chip 出现时两个
   flex:1 队名区被挤压，缩 padding/字号/间距把空间还给队名（ellipsis 优先保队名可读） */
@media (max-width: 430px) {
  .qsb__score {
    gap: var(--bs-space-xs);
  }

  .qsb__inning {
    padding: 3px 6px;
  }

  .qsb__inning--error .qsb__inning-label {
    font-size: 0.8125rem;
  }
}

/* ── 右列：比分 + 垒包 ── */
.qsb__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

/* ── 左列：球数灯直排 ── */
.qsb__counts {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 7px;
}

.qsb__count {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qsb__count-label {
  font-family: var(--bs-font-num);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1;
  width: 10px;
  text-align: center;
  color: var(--bs-text-faint);
}

.qsb__dots {
  display: inline-flex;
  gap: 4px;
}

.qsb__dot {
  width: 11px;
  height: 11px;
  border-radius: var(--bs-radius-full);
  border: 1.5px solid var(--bs-hairline);
  background: transparent;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

/* 绿=坏球 / 金=好球 / 红=出局 */
.qsb__count--balls .qsb__dot.is-on {
  background: var(--bs-success);
  border-color: var(--bs-success);
}

.qsb__count--strikes .qsb__dot.is-on {
  background: var(--bs-chart-1);
  border-color: var(--bs-chart-1);
}

.qsb__count--outs .qsb__dot.is-on {
  background: var(--bs-danger);
  border-color: var(--bs-danger);
}

/* 垒包菱形：二垒在上、一垒右下、三垒左下（比分行下方居中） */
.qsb__diamond {
  position: relative;
  flex: 0 0 auto;
  align-self: center;
  width: 62px;
  height: 50px;
}

.qsb__base {
  position: absolute;
  width: 19px;
  height: 19px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--bs-hairline);
  border-radius: 3px;
  background: var(--bs-surface-elevated);
  transform: rotate(45deg);
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

.qsb__base.is-on {
  background: var(--bs-success);
  border-color: var(--bs-success);
}

.qsb__base b {
  transform: rotate(-45deg);
  font-family: var(--bs-font-num);
  font-size: 0.625rem;
  font-weight: 700;
  line-height: 1;
  color: var(--bs-on-hero);
}

.qsb__base--second {
  top: 0;
  left: 50%;
  margin-left: -9.5px;
}

.qsb__base--first {
  right: 5px;
  bottom: 3px;
}

.qsb__base--third {
  left: 5px;
  bottom: 3px;
}

.qsb__plate {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  border: 1.5px solid var(--bs-hairline-soft);
  transform: rotate(45deg);
}
</style>
