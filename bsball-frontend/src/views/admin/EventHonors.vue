<template>
  <div class="order-book-page event-honors-page">
    <el-card v-loading="loading" shadow="never" class="honors-card">
      <div class="page-head">
        <el-button link type="primary" class="back-btn" @click="goBack">{{ t('honors.back') }}</el-button>
        <span class="page-title">{{ t('honors.title') }}</span>
        <span v-if="data?.eventName" class="page-sub">· {{ data.eventName }}</span>
        <el-tag v-if="data" size="small" effect="plain" class="mode-chip">{{ modeLabel }}</el-tag>
        <el-tag v-if="data" size="small" :type="canEdit ? 'success' : 'info'" effect="light">{{ statusLabel }}</el-tag>
        <span v-if="dirty" class="dirty-hint">{{ t('honors.dirtyHint') }}</span>
        <div class="head-actions">
          <div v-if="data" class="share-switch" :title="t('honors.share.switchHint')">
            <span class="share-switch-label">{{ t('honors.share.switchLabel') }}</span>
            <el-switch
              :model-value="shareEnabled"
              :loading="shareSaving"
              :disabled="shareSaving || !canEdit"
              :aria-label="t('honors.share.switchLabel')"
              data-testid="honors-share-switch"
              @change="onToggleShare"
            />
            <el-button
              v-if="shareEnabled"
              link
              type="primary"
              class="share-copy-btn"
              data-testid="honors-share-copy"
              @click="copyShareLink"
            >
              {{ t('honors.share.copyLink') }}
            </el-button>
          </div>
          <el-button :disabled="loading || !data" @click="refreshRecommend">{{ t('honors.refresh') }}</el-button>
          <el-button type="primary" :loading="submitting" :disabled="!dirty || !canEdit" @click="save">
            {{ t('honors.save') }}
          </el-button>
        </div>
      </div>

      <div v-if="loadError" class="load-error">
        <p>{{ t('honors.loadFailed') }}</p>
        <el-button type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </div>

      <div v-else-if="notEnded" class="load-error" data-testid="honors-not-ended">
        <p>{{ t('honors.errors.notEnded') }}</p>
        <el-button type="primary" @click="goBack">{{ t('honors.back') }}</el-button>
      </div>

      <template v-else-if="data">
        <el-alert v-if="!canEdit" type="warning" :closable="false" show-icon :title="t('honors.errors.notEnded')" />

        <el-tabs v-model="activeTab" class="honors-tabs">
          <el-tab-pane :label="t('honors.tabs.lineup')" name="lineup">
            <div class="rule-bar">
              <span class="rule-title">{{ t('honors.ruleTitle') }}</span>
              <span v-if="data.maxTeamScheduledGames" class="rule-item">
                {{ t('honors.ruleGames', { n: data.maxTeamScheduledGames }) }}
              </span>
              <span class="rule-item">{{ t('honors.ruleLineupScore') }}</span>
              <span class="rule-item">{{ t('honors.rulePitching', { minIp: data.minIp ?? 0 }) }}</span>
              <span class="rule-item">{{ t('honors.ruleLineupScope') }}</span>
            </div>

            <div class="lineup-overview">
              <div class="field-panel">
                <div class="panel-caption">{{ t('honors.fieldTitle') }}</div>
                <div class="field-canvas">
                  <svg class="field-svg" viewBox="0 0 420 330" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                    <defs>
                      <linearGradient id="honors-grass" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#2f7d5c" />
                        <stop offset="1" stop-color="#1d5a42" />
                      </linearGradient>
                      <linearGradient id="honors-dirt" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#c99565" />
                        <stop offset="1" stop-color="#a9744a" />
                      </linearGradient>
                    </defs>
                    <path class="field-outfield" d="M210 20 C302 28 390 118 398 252 L22 252 C30 118 118 28 210 20 Z" fill="url(#honors-grass)" />
                    <path class="field-foul" d="M210 302 L40 118 M210 302 L380 118" />
                    <path class="field-infield" d="M210 148 L312 232 L210 318 L108 232 Z" fill="url(#honors-dirt)" />
                    <path class="field-infield-grass" d="M210 174 L286 232 L210 292 L134 232 Z" />
                    <path class="field-bases" d="M210 150 L216 156 L210 162 L204 156 Z M306 232 L312 238 L306 244 L300 238 Z M210 306 L216 312 L210 318 L204 312 Z M114 232 L120 238 L114 244 L108 238 Z" />
                    <circle class="field-mound" cx="210" cy="238" r="15" />
                    <path class="field-plate" d="M203 300 L217 300 L217 306 L210 311 L203 306 Z" />
                  </svg>
                  <button
                    v-for="slot in fieldSlots"
                    :key="slot.position"
                    type="button"
                    class="field-marker"
                    :class="{ 'is-manual': isSlotManual(slot), 'is-empty': !slotPlayer(slot) }"
                    :style="fieldMarkerStyle(slot.position)"
                    @click="openSlot(slot)"
                  >
                    <span class="marker-badge">{{ slot.position }}</span>
                    <span class="marker-name">{{ slotPlayer(slot)?.playerName || t('honors.noPlayer') }}</span>
                    <span class="marker-metric">
                      <StatGlossaryTip v-if="slotPlayer(slot)" :glossary-key="markerMetricInfo(slot).glossaryKey">
                        {{ markerMetricInfo(slot).text }}
                      </StatGlossaryTip>
                    </span>
                  </button>
                </div>
              </div>

              <aside class="field-aside">
                <div class="panel-caption">{{ t('honors.summary') }}</div>
                <div class="summary-grid">
                  <div class="summary-box">
                    <span class="summary-num">{{ determinedCount }}<em>/{{ slots.length }}</em></span>
                    <span class="summary-label">{{ t('honors.determined') }}</span>
                  </div>
                  <div class="summary-box accent">
                    <span class="summary-num">{{ manualCount }}</span>
                    <span class="summary-label">{{ t('honors.manualCount') }}</span>
                  </div>
                  <div class="summary-box">
                    <span class="summary-num">{{ recommendedCount }}</span>
                    <span class="summary-label">{{ t('honors.recommendedCount') }}</span>
                  </div>
                </div>

                <button v-if="dhSlot" type="button" class="dh-card" @click="openSlot(dhSlot)">
                  <div class="dh-head">
                    <span class="pos-badge">DH</span>
                    <span class="dh-title">{{ t('honors.pos.DH') }}</span>
                    <el-tag v-if="isSlotManual(dhSlot)" size="small" effect="light" type="primary">
                      {{ t('honors.manual') }}
                    </el-tag>
                  </div>
                  <div class="dh-body">
                    <span class="dh-name">{{ slotPlayer(dhSlot)?.playerName || t('honors.noPlayer') }}</span>
                    <span class="dh-metric">
                      <StatGlossaryTip v-if="slotPlayer(dhSlot)" :glossary-key="markerMetricInfo(dhSlot).glossaryKey">
                        {{ markerMetricInfo(dhSlot).text }}
                      </StatGlossaryTip>
                    </span>
                  </div>
                  <span class="link-text">{{ t('honors.replace') }}</span>
                </button>

                <div class="legend">
                  <span><i class="dot dot-manual" />{{ t('honors.legendManual') }}</span>
                  <span><i class="dot dot-rec" />{{ t('honors.legendRecommended') }}</span>
                  <span><i class="dot dot-sample" />{{ t('honors.legendSample') }}</span>
                </div>
                <p class="field-tip">{{ t('honors.dhHint') }}</p>
              </aside>
            </div>

            <div class="section-head">
              <span class="section-bar" />
              <span class="section-title">{{ t('honors.positionsTitle') }}</span>
              <span class="section-hint">{{ t('honors.positionsHint', { total: slots.length }) }}</span>
            </div>
            <div class="slot-grid">
              <article v-for="slot in slots" :key="slot.position" class="slot-card">
                <header class="card-head">
                  <span class="pos-badge">{{ slot.position }}</span>
                  <span class="pos-name">{{ positionLabel(slot.position) }}</span>
                  <span class="card-chips">
                    <el-tag v-if="isSlotManual(slot)" size="small" effect="light" type="primary">
                      {{ t('honors.manual') }}
                    </el-tag>
                    <el-tag v-else-if="slot.recommended" size="small" effect="plain" type="success">
                      {{ t('honors.systemRecommended') }}
                    </el-tag>
                    <el-tag v-if="isSample(slotPlayer(slot))" size="small" effect="light" type="warning">
                      {{ t('honors.sampleSmall') }}
                    </el-tag>
                  </span>
                </header>

                <div v-if="slotPlayer(slot)" class="player-line">
                  <span class="avatar-circle">{{ slotPlayer(slot).number || '-' }}</span>
                  <span class="player-meta">
                    <span class="player-name">{{ slotPlayer(slot).playerName }}</span>
                    <span class="player-sub">{{ playerSub(slotPlayer(slot)) }}</span>
                  </span>
                </div>
                <div v-else class="empty-player">{{ t('honors.noPlayer') }}</div>

                <template v-if="slotPlayer(slot)">
                  <div class="stat-grid">
                    <div
                      v-for="item in statBlocks(slotStatsKind(slot), slotStats(slot))"
                      :key="item.key"
                      class="stat-cell"
                      :class="{ emphasis: item.emphasis }"
                    >
                      <StatGlossaryTip :glossary-key="item.glossaryKey">
                        <span class="stat-label">{{ item.label }}</span>
                        <span class="stat-value">{{ item.value }}</span>
                      </StatGlossaryTip>
                    </div>
                  </div>
                  <div class="extra-line">
                    <template v-for="(token, index) in slotLineTokens(slot)" :key="token.key">
                      <span v-if="index" class="line-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="lineupWeightedGroups(slot)" />
                </template>

                <footer class="card-actions">
                  <el-button link type="primary" @click="openSlot(slot)">{{ t('honors.replace') }}</el-button>
                  <el-button v-if="isSlotManual(slot)" link @click="resetSlot(slot)">{{ t('honors.restore') }}</el-button>
                </footer>
              </article>
            </div>
          </el-tab-pane>

          <el-tab-pane :label="t('honors.tabs.awards')" name="awards">
            <div class="rule-bar">
              <span class="rule-title">{{ t('honors.ruleTitle') }}</span>
              <span class="rule-item">{{ t('honors.ruleAwards') }}</span>
              <span class="rule-item">{{ t('honors.ruleGoldGlove', { minInnings: goldGloveInningFloor, minGames: data.goldGloveMinGames ?? 0 }) }}</span>
              <span class="rule-item">{{ t('honors.ruleSilver', { minPa: data.minPa ?? 0 }) }}</span>
            </div>

            <div class="award-heroes">
              <article class="mvp-card">
                <header class="hero-head">
                  <span class="mvp-label">MVP</span>
                  <span class="hero-title">{{ t('awards.mvp') }}</span>
                  <span class="card-chips">
                    <el-tag v-if="isAwardManual(mvpAward)" size="small" effect="dark" type="warning">
                      {{ t('honors.manual') }}
                    </el-tag>
                    <el-tag v-if="isSample(mvpPlayer)" size="small" effect="light" type="warning">
                      {{ t('honors.sampleSmall') }}
                    </el-tag>
                  </span>
                </header>
                <template v-if="mvpPlayer">
                  <div class="player-line on-dark">
                    <span class="avatar-circle">{{ mvpPlayer.number || '-' }}</span>
                    <span class="player-meta">
                      <span class="player-name">{{ mvpPlayer.playerName }}</span>
                      <span class="player-sub">{{ playerSub(mvpPlayer) }}</span>
                    </span>
                  </div>
                  <div class="stat-grid on-dark">
                    <div
                      v-for="item in statBlocks(mvpStatsKind, mvpStats)"
                      :key="item.key"
                      class="stat-cell"
                      :class="{ emphasis: item.emphasis }"
                    >
                      <StatGlossaryTip :glossary-key="item.glossaryKey">
                        <span class="stat-label">{{ item.label }}</span>
                        <span class="stat-value">{{ item.value }}</span>
                      </StatGlossaryTip>
                    </div>
                  </div>
                  <div class="extra-line">
                    <template v-for="(token, index) in statLineTokens(mvpPlayer, mvpStatsKind, mvpStats, true)" :key="token.key">
                      <span v-if="index" class="line-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="mvpWeightedGroups()" dark />
                </template>
                <div v-else class="empty-player on-dark">{{ t('honors.noPlayer') }}</div>
                <footer class="card-actions">
                  <el-button link type="primary" class="link-on-dark" @click="openAward(mvpAward)">
                    {{ t('honors.replace') }}
                  </el-button>
                  <el-button v-if="isAwardManual(mvpAward)" link class="link-on-dark" @click="resetAward(mvpAward)">
                    {{ t('honors.restore') }}
                  </el-button>
                </footer>
              </article>

              <article class="pitcher-award-card">
                <header class="card-head">
                  <span class="pos-badge">P</span>
                  <span class="pos-name">{{ t('awards.bestPitcher') }}</span>
                  <span class="card-chips">
                    <el-tag v-if="isAwardManual(pitcherAward)" size="small" effect="light" type="primary">
                      {{ t('honors.manual') }}
                    </el-tag>
                    <el-tag v-else-if="pitcherAward?.recommended" size="small" effect="plain" type="success">
                      {{ t('honors.systemRecommended') }}
                    </el-tag>
                    <el-tag v-if="isSample(pitcherPlayer)" size="small" effect="light" type="warning">
                      {{ t('honors.sampleSmall') }}
                    </el-tag>
                  </span>
                </header>
                <template v-if="pitcherPlayer">
                  <div class="player-line">
                    <span class="avatar-circle">{{ pitcherPlayer.number || '-' }}</span>
                    <span class="player-meta">
                      <span class="player-name">{{ pitcherPlayer.playerName }}</span>
                      <span class="player-sub">{{ playerSub(pitcherPlayer) }}</span>
                    </span>
                  </div>
                  <div class="stat-grid">
                    <div
                      v-for="item in statBlocks('pitching', awardStats(pitcherAward))"
                      :key="item.key"
                      class="stat-cell"
                    >
                      <StatGlossaryTip :glossary-key="item.glossaryKey">
                        <span class="stat-label">{{ item.label }}</span>
                        <span class="stat-value">{{ item.value }}</span>
                      </StatGlossaryTip>
                    </div>
                  </div>
                  <div class="extra-line">
                    <template v-for="(token, index) in statLineTokens(pitcherPlayer, 'pitching', awardStats(pitcherAward))" :key="token.key">
                      <span v-if="index" class="line-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="awardWeightedGroups(pitcherAward)" />
                </template>
                <div v-else class="empty-player">{{ t('honors.noPlayer') }}</div>
                <footer class="card-actions">
                  <el-button link type="primary" @click="openAward(pitcherAward)">{{ t('honors.replace') }}</el-button>
                  <el-button v-if="isAwardManual(pitcherAward)" link @click="resetAward(pitcherAward)">
                    {{ t('honors.restore') }}
                  </el-button>
                </footer>
              </article>
            </div>

            <div class="section-head">
              <span class="section-bar" />
              <span class="section-title">{{ t('awards.goldGlove') }}</span>
              <span class="section-hint">{{ t('awards.goldGloveHint') }}</span>
            </div>
            <div class="award-grid">
              <article v-for="award in goldGloveAwards" :key="awardKeyOf(award)" class="award-card">
                <header class="card-head">
                  <span class="pos-badge">{{ award.position }}</span>
                  <span class="pos-name">{{ positionLabel(award.position) }}</span>
                  <span class="card-chips">
                    <el-tag v-if="isAwardManual(award)" size="small" effect="light" type="primary">
                      {{ t('honors.manual') }}
                    </el-tag>
                    <el-tag v-else-if="award.recommended" size="small" effect="plain" type="success">
                      {{ t('honors.systemRecommended') }}
                    </el-tag>
                    <el-tag v-if="isSample(awardPlayer(award))" size="small" effect="light" type="warning">
                      {{ t('honors.sampleSmall') }}
                    </el-tag>
                  </span>
                </header>
                <template v-if="awardPlayer(award)">
                  <div class="player-line">
                    <span class="avatar-circle">{{ awardPlayer(award).number || '-' }}</span>
                    <span class="player-meta">
                      <span class="player-name">{{ awardPlayer(award).playerName }}</span>
                      <span class="player-sub">{{ playerSub(awardPlayer(award)) }}</span>
                    </span>
                  </div>
                  <div class="rate-line">
                    <StatGlossaryTip glossary-key="tcPct">
                      <span class="rate-value">{{ formatValue(awardStats(award)?.tcPct) }}</span>
                      <span class="rate-label">{{ t('awards.fieldingRate') }}</span>
                    </StatGlossaryTip>
                  </div>
                  <div class="stat-grid">
                    <div
                      v-for="item in statBlocks('fielding', awardStats(award))"
                      :key="item.key"
                      class="stat-cell"
                    >
                      <StatGlossaryTip :glossary-key="item.glossaryKey">
                        <span class="stat-label">{{ item.label }}</span>
                        <span class="stat-value">{{ item.value }}</span>
                      </StatGlossaryTip>
                    </div>
                  </div>
                  <div class="extra-line">
                    <template v-for="(token, index) in statLineTokens(awardPlayer(award), 'fielding', awardStats(award))" :key="token.key">
                      <span v-if="index" class="line-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="awardWeightedGroups(award)" />
                </template>
                <div v-else class="empty-player">{{ t('honors.noPlayer') }}</div>
                <footer class="card-actions">
                  <el-button link type="primary" @click="openAward(award)">{{ t('honors.replace') }}</el-button>
                  <el-button v-if="isAwardManual(award)" link @click="resetAward(award)">{{ t('honors.restore') }}</el-button>
                </footer>
              </article>
            </div>

            <div class="section-head">
              <span class="section-bar" />
              <span class="section-title">{{ t('awards.silverSlugger') }}</span>
              <span class="section-hint">{{ t('awards.silverHint') }}</span>
            </div>
            <div class="award-grid">
              <article v-for="award in silverAwards" :key="awardKeyOf(award)" class="award-card">
                <header class="card-head">
                  <span class="pos-badge">{{ award.position }}</span>
                  <span class="pos-name">{{ positionLabel(award.position) }}</span>
                  <span class="card-chips">
                    <el-tag v-if="isAwardManual(award)" size="small" effect="light" type="primary">
                      {{ t('honors.manual') }}
                    </el-tag>
                    <el-tag v-else-if="award.recommended" size="small" effect="plain" type="success">
                      {{ t('honors.systemRecommended') }}
                    </el-tag>
                    <el-tag v-if="isSample(awardPlayer(award))" size="small" effect="light" type="warning">
                      {{ t('honors.sampleSmall') }}
                    </el-tag>
                  </span>
                </header>
                <template v-if="awardPlayer(award)">
                  <div class="player-line">
                    <span class="avatar-circle">{{ awardPlayer(award).number || '-' }}</span>
                    <span class="player-meta">
                      <span class="player-name">{{ awardPlayer(award).playerName }}</span>
                      <span class="player-sub">{{ playerSub(awardPlayer(award)) }}</span>
                    </span>
                  </div>
                  <div class="stat-grid">
                    <div
                      v-for="item in statBlocks('batting', awardStats(award))"
                      :key="item.key"
                      class="stat-cell"
                      :class="{ emphasis: item.emphasis }"
                    >
                      <StatGlossaryTip :glossary-key="item.glossaryKey">
                        <span class="stat-label">{{ item.label }}</span>
                        <span class="stat-value">{{ item.value }}</span>
                      </StatGlossaryTip>
                    </div>
                  </div>
                  <div class="extra-line">
                    <template v-for="(token, index) in statLineTokens(awardPlayer(award), 'batting', awardStats(award))" :key="token.key">
                      <span v-if="index" class="line-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="awardWeightedGroups(award)" />
                </template>
                <div v-else class="empty-player">{{ t('honors.noPlayer') }}</div>
                <footer class="card-actions">
                  <el-button link type="primary" @click="openAward(award)">{{ t('honors.replace') }}</el-button>
                  <el-button v-if="isAwardManual(award)" link @click="resetAward(award)">{{ t('honors.restore') }}</el-button>
                </footer>
              </article>
            </div>

            <p v-if="isSoftball" class="award-note">{{ t('awards.noteXf') }}</p>
          </el-tab-pane>
        </el-tabs>
      </template>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="680px"
      destroy-on-close
      class="honors-dialog"
    >
      <div class="dialog-label">{{ t('honors.dialog.selectLabel') }}</div>
      <el-select
        v-model="dialogPlayerId"
        filterable
        clearable
        class="dialog-select"
        :placeholder="t('honors.dialog.searchPlaceholder')"
        :no-data-text="t('honors.dialog.noCandidates')"
      >
        <el-option-group v-if="dialogOptions.candidates.length" :label="dialogGroupLabel">
          <el-option
            v-for="candidate in dialogOptions.candidates"
            :key="`c-${candidate.playerId}`"
            :label="optionLabel(candidate)"
            :value="candidate.playerId"
            :disabled="isOptionDisabled(candidate)"
          />
        </el-option-group>
        <el-option-group v-if="dialogOptions.others.length" :label="t('honors.dialog.groupOthers')">
          <el-option
            v-for="candidate in dialogOptions.others"
            :key="`o-${candidate.playerId}`"
            :label="optionLabel(candidate)"
            :value="candidate.playerId"
            :disabled="isOptionDisabled(candidate)"
          />
        </el-option-group>
      </el-select>

      <div v-if="dialogPreview" class="dialog-preview">
        <div class="player-line">
          <span class="avatar-circle">{{ dialogPreview.number || '-' }}</span>
          <span class="player-meta">
            <span class="player-name">{{ dialogPreview.playerName }}</span>
            <span class="player-sub">{{ playerSub(dialogPreview) }}</span>
          </span>
          <el-tag v-if="dialogIsSystem" size="small" effect="plain" type="success" class="dialog-system-tag">
            {{ t('honors.systemRecommended') }}
          </el-tag>
        </div>
        <div v-if="dialogRate" class="rate-line compact">
          <StatGlossaryTip glossary-key="tcPct">
            <span class="rate-value">{{ dialogRate }}</span>
            <span class="rate-label">{{ t('awards.fieldingRate') }}</span>
          </StatGlossaryTip>
        </div>
        <div class="stat-grid">
          <div
            v-for="item in dialogBlocks"
            :key="item.key"
            class="stat-cell"
            :class="{ emphasis: item.emphasis }"
          >
            <StatGlossaryTip :glossary-key="item.glossaryKey">
              <span class="stat-label">{{ item.label }}</span>
              <span class="stat-value">{{ item.value }}</span>
            </StatGlossaryTip>
          </div>
        </div>
        <div v-if="dialogTokens.length" class="extra-line">
          <template v-for="(token, index) in dialogTokens" :key="token.key">
            <span v-if="index" class="line-sep"> · </span>
            <StatGlossaryTip :glossary-key="token.glossaryKey">{{ token.text }}</StatGlossaryTip>
          </template>
        </div>
        <HonorsWeightedMetrics v-if="dialogPreview" :groups="dialogWeightedGroupList" />
        <div v-if="dialogAppearance" class="dialog-appearance">{{ dialogAppearance }}</div>
      </div>
      <div v-else class="dialog-empty">{{ t('honors.dialog.empty') }}</div>

      <template #footer>
        <div class="dialog-footer">
          <span class="dialog-hint">{{ t('honors.dialog.hint') }}</span>
          <span>
            <el-button @click="dialogVisible = false">{{ t('common.cancel') }}</el-button>
            <el-button type="primary" @click="confirmReplace">{{ t('honors.dialog.confirm') }}</el-button>
          </span>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import { eventHonorsApi } from '../../api/business';
import { buildEventHonorsShareUrl } from '../../composables/useEventHonorsShare';
import { useSubmitLock } from '../../composables/useSubmitLock';
import { confirmAction } from '../../utils/confirmAction';
import HonorsWeightedMetrics from '../../components/common/HonorsWeightedMetrics.vue';
import StatGlossaryTip from '../../components/common/StatGlossaryTip.vue';
import { playerStatsKind, statGlossaryKey, weightedMetricGroups } from '../../utils/honorsMetrics';
import {
  awardKey,
  buildHonorsPayload,
  buildReplacementOptions,
  countManual,
  detectAwardConflict,
  detectLineupConflict,
  goldGloveInnings,
  goldGlovePositions,
  isHonorsDirty,
  lineupPositions,
  normalizeGameMode,
  silverSluggerPositions
} from '../../utils/honorsOptions';
import '../../styles/admin-page-head.css';

const AWARD_MVP = 'MVP';
const AWARD_BEST_PITCHER = 'BEST_PITCHER';
const AWARD_GOLD_GLOVE = 'GOLD_GLOVE';
const AWARD_SILVER_SLUGGER = 'SILVER_SLUGGER';

const FIELD_MARKERS = {
  LF: { left: '20%', top: '29%' },
  CF: { left: '50%', top: '17%' },
  RF: { left: '80%', top: '29%' },
  '3B': { left: '33%', top: '69%' },
  SS: { left: '42%', top: '58%' },
  '2B': { left: '58%', top: '58%' },
  '1B': { left: '67%', top: '69%' },
  P: { left: '50%', top: '74%' },
  C: { left: '50%', top: '90%' }
};

const AWARD_CATEGORY = {
  [AWARD_MVP]: 'mvp',
  [AWARD_BEST_PITCHER]: 'bestPitcher',
  [AWARD_GOLD_GLOVE]: 'goldGlove',
  [AWARD_SILVER_SLUGGER]: 'silverSlugger'
};

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { submitting, withSubmitLock } = useSubmitLock();

const eventId = computed(() => String(route.params.eventId ?? ''));
const loading = ref(false);
const loadError = ref(false);
const notEnded = ref(false);
const data = ref(null);
const shareEnabled = ref(false);
const shareSaving = ref(false);
const activeTab = ref('lineup');
const lineupDraft = ref({});
const awardDraft = ref({});
const lineupInitial = ref({});
const awardInitial = ref({});

const dialogVisible = ref(false);
const dialogTarget = ref(null);
const dialogPlayerId = ref(null);
const dialogOptions = ref({ candidates: [], others: [] });

const gameMode = computed(() => normalizeGameMode(data.value?.gameMode));
const isSoftball = computed(() => gameMode.value === 'SOFTBALL');
const canEdit = computed(() => data.value?.status === 'ended');
const modeLabel = computed(() => t(isSoftball.value ? 'honors.modeSoftball' : 'honors.modeBaseball'));
const statusLabel = computed(() => (canEdit.value ? t('honors.statusEnded') : String(data.value?.status ?? '-')));
const slots = computed(() => data.value?.slots ?? []);
const awards = computed(() => data.value?.awards ?? []);
const participants = computed(() => data.value?.participants ?? []);
const goldGloveInningFloor = computed(() => goldGloveInnings(data.value?.goldGloveMinOuts));
// 当前生效阵容（草稿优先，其次系统推荐）：用于跨位置单选冲突检测
const effectiveLineup = computed(() => {
  const map = {};
  slots.value.forEach((slot) => {
    const player = slotPlayer(slot);
    if (player) map[slot.position] = player.playerId;
  });
  return map;
});
// 当前生效奖项（草稿优先，其次系统推荐）：用于同类型奖项内跨守位冲突检测
const effectiveAwards = computed(() => {
  const map = {};
  awards.value.forEach((award) => {
    const player = awardPlayer(award);
    if (player) map[awardKeyOf(award)] = player.playerId;
  });
  return map;
});

const dirty = computed(() =>
  isHonorsDirty(lineupInitial.value, lineupDraft.value, awardInitial.value, awardDraft.value)
);
const determinedCount = computed(() => slots.value.filter((slot) => slotPlayer(slot)).length);
const manualCount = computed(() => countManual(lineupDraft.value));
const recommendedCount = computed(
  () => slots.value.filter((slot) => !isSlotManual(slot) && slot.recommended).length
);
const fieldSlots = computed(() => lineupPositions(gameMode.value).filter((position) => FIELD_MARKERS[position]).map(findSlot).filter(Boolean));
const dhSlot = computed(() => slots.value.find((slot) => slot.position === 'DH') ?? null);

const mvpAward = computed(() => findAward(AWARD_MVP, ''));
const pitcherAward = computed(() => findAward(AWARD_BEST_PITCHER, ''));
const mvpPlayer = computed(() => awardPlayer(mvpAward.value));
const mvpStatsKind = computed(() => playerStatsKind(mvpPlayer.value));
const mvpStats = computed(() => statsOf(mvpPlayer.value, mvpStatsKind.value));
const pitcherPlayer = computed(() => awardPlayer(pitcherAward.value));
const goldGloveAwards = computed(() => orderedAwards(AWARD_GOLD_GLOVE, goldGlovePositions(gameMode.value)));
const silverAwards = computed(() => orderedAwards(AWARD_SILVER_SLUGGER, silverSluggerPositions(gameMode.value)));

const dialogTitle = computed(() => {
  const target = dialogTarget.value;
  if (!target) return t('honors.dialog.titleSlot', { name: '' });
  if (target.kind === 'slot') {
    const name = `${positionLabel(target.source.position)}（${target.source.position}）`;
    return t('honors.dialog.titleSlot', { name });
  }
  return t('honors.dialog.titleAward', { name: awardTitle(target.source) });
});
const dialogIsMvp = computed(() => {
  const target = dialogTarget.value;
  return target?.kind === 'award' && target.source?.awardType === AWARD_MVP;
});
const dialogGroupLabel = computed(() => {
  const target = dialogTarget.value;
  if (target?.kind === 'slot') {
    const position = target.source?.position;
    if (['LF', 'CF', 'RF', 'XF'].includes(position)) return t('honors.dialog.groupLineupOutfield');
    if (position === 'P') return t('honors.dialog.groupLineupPitcher');
    if (position === 'DH') return t('honors.dialog.groupLineupDh');
    return t('honors.dialog.groupLineupPosition');
  }
  if (target?.kind === 'award' && target.source?.awardType === AWARD_GOLD_GLOVE) {
    return t('honors.dialog.groupAwardGoldGlove');
  }
  if (target?.kind === 'award' && target.source?.awardType === AWARD_SILVER_SLUGGER) {
    return t('honors.dialog.groupAwardSilver');
  }
  if (dialogIsMvp.value) {
    return t('honors.dialog.groupAwardMvp');
  }
  const metric = t(`honors.stats.${dialogMetricKey.value}`);
  return t('honors.dialog.groupAward', { metric });
});
const dialogMetricKey = computed(() => metricKeyOf(dialogTarget.value?.source, dialogTarget.value?.kind));
const dialogPreview = computed(() => {
  const target = dialogTarget.value;
  if (!target) return null;
  const selected = normalizeSelection(dialogPlayerId.value);
  if (selected != null) {
    return (
      findByPlayerId(dialogOptions.value.candidates, selected) ||
      findByPlayerId(participants.value, selected) ||
      findByPlayerId([target.source?.selected, target.source?.recommended], selected)
    );
  }
  return target.source?.recommended ?? null;
});
const dialogIsSystem = computed(() => {
  const target = dialogTarget.value;
  const id = normalizeSelection(dialogPlayerId.value);
  const recommendedId = target?.source?.recommended?.playerId ?? null;
  return id != null && recommendedId != null && String(id) === String(recommendedId) && !isTargetManual(target);
});
const dialogBlocks = computed(() =>
  statBlocks(dialogStatsKind.value, dialogStats.value)
);
const dialogShowsOverall = computed(() =>
  dialogTarget.value?.kind === 'slot' || dialogIsMvp.value
);
const dialogTokens = computed(() =>
  statLineTokens(dialogPreview.value, dialogStatsKind.value, dialogStats.value, dialogShowsOverall.value)
);
const dialogWeightedGroupList = computed(() => {
  const target = dialogTarget.value;
  const category = target?.kind === 'slot' ? 'lineup' : awardCategory(target?.source?.awardType);
  return weightedMetricGroups(category, dialogStatsKind.value, dialogPreview.value?.stats);
});
const dialogRate = computed(() =>
  dialogStatsKind.value === 'fielding'
    ? formatValue(dialogStats.value?.tcPct)
    : ''
);
const dialogAppearance = computed(() => {
  const target = dialogTarget.value;
  const player = dialogPreview.value;
  if (!target || !player) return '';
  const games = dialogStats.value?.gp;
  if (target.kind === 'slot') {
    return t('honors.dialog.appearance', {
      position: positionLabel(target.source.position),
      games: formatValue(games)
    });
  }
  return games == null ? player.teamName || '' : `${t('honors.stats.gp')} ${formatValue(games)}`;
});
const dialogStatsKind = computed(() => {
  if (dialogIsMvp.value) {
    return playerStatsKind(dialogPreview.value);
  }
  const target = dialogTarget.value;
  return statsKindOf(target?.source, target?.kind);
});
const dialogStats = computed(() =>
  statsOf(dialogPreview.value, dialogStatsKind.value)
);

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload);
  load();
});

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload);
});

onBeforeRouteLeave(async () => confirmDiscard());

function handleBeforeUnload(event) {
  if (!dirty.value) return;
  event.preventDefault();
  event.returnValue = '';
}

async function load() {
  loading.value = true;
  loadError.value = false;
  notEnded.value = false;
  try {
    const result = await eventHonorsApi.get(eventId.value);
    if (!result) {
      loadError.value = true;
      data.value = null;
      return false;
    }
    data.value = result;
    resetDrafts();
    await loadShare();
    return true;
  } catch (e) {
    data.value = null;
    if (e?.apiCode === 400 && String(e?.message || '').includes('赛事结束')) {
      // GET /honors 的「未结束」400：展示专用提示而非通用加载失败（其余 400 仍走通用错误）
      notEnded.value = true;
    } else {
      loadError.value = true;
    }
    return false;
  } finally {
    loading.value = false;
  }
}

const honorsPublicUrl = computed(() =>
  buildEventHonorsShareUrl(router, eventId.value, 'share', route.params.tenantCode)
);

async function loadShare() {
  shareEnabled.value = false;
  if (data.value?.status !== 'ended') return;
  try {
    const result = await eventHonorsApi.getShare(eventId.value);
    shareEnabled.value = Boolean(result?.enabled);
  } catch {
    shareEnabled.value = false;
  }
}

async function onToggleShare(value) {
  if (shareSaving.value) return;
  shareSaving.value = true;
  try {
    const result = await eventHonorsApi.saveShare(eventId.value, Boolean(value));
    shareEnabled.value = Boolean(result?.enabled ?? value);
    ElMessage.success(shareEnabled.value ? t('honors.share.enabled') : t('honors.share.disabled'));
  } catch (e) {
    ElMessage.error(e?.message || t('honors.share.saveFailed'));
  } finally {
    shareSaving.value = false;
  }
}

async function copyShareLink() {
  const link = honorsPublicUrl.value;
  if (!link) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = link;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      if (!copied) throw new Error('copy failed');
    }
    ElMessage.success(t('honors.share.copySuccess'));
  } catch {
    ElMessage.error(t('honors.share.copyFail'));
  }
}

function resetDrafts() {
  const lineup = {};
  (data.value?.slots ?? []).forEach((slot) => {
    lineup[slot.position] = slot.manual ? slot.selected?.playerId ?? null : null;
  });
  const awardValues = {};
  (data.value?.awards ?? []).forEach((award) => {
    awardValues[awardKey(award.awardType, award.position)] = award.manual ? award.selected?.playerId ?? null : null;
  });
  lineupDraft.value = lineup;
  lineupInitial.value = { ...lineup };
  awardDraft.value = awardValues;
  awardInitial.value = { ...awardValues };
}

async function confirmDiscard() {
  if (!dirty.value) return true;
  return confirmAction(t('honors.discardConfirm'), t('honors.discardTitle'));
}

function goBack() {
  // 不在此处自行确认：统一由 onBeforeRouteLeave 守卫做单次离开确认，避免重复弹窗。
  router.push({ name: 'AdminEvents' });
}

async function refreshRecommend() {
  if (dirty.value && !(await confirmAction(t('honors.refreshConfirm'), t('honors.refreshConfirmTitle')))) return;
  await load();
}

async function save() {
  if (!canEdit.value) {
    ElMessage.warning(t('honors.errors.notEnded'));
    return;
  }
  await withSubmitLock(async () => {
    try {
      const payload = {
        ...buildHonorsPayload(slots.value, awards.value, lineupDraft.value, awardDraft.value),
        // 并发校验：回传读取时的指纹；后端在赛事行锁内比对，不一致返回 409
        expectedVersion: data.value?.version ?? null
      };
      await eventHonorsApi.save(eventId.value, payload);
      ElMessage.success(t('honors.saved'));
      await load();
    } catch (e) {
      if (e?.apiCode === 409) {
        // 不自动 load：避免静默丢弃用户其他未保存修改；用户可用「刷新」按钮（有脏确认）获取最新内容
        ElMessage.error(t('honors.errors.staleSave'));
      } else if (e?.apiCode === 403) ElMessage.error(t('honors.errors.saveForbidden'));
      else if (e?.apiCode === 400) {
        ElMessage.error(
          String(e?.message || '').includes('同一奖项')
            ? t('honors.errors.awardConflict')
            : t('honors.errors.saveInvalid')
        );
      } else ElMessage.error(e?.message || t('honors.saveFailed'));
    }
  });
}

function findSlot(position) {
  return slots.value.find((slot) => slot.position === position) ?? null;
}

function findAward(awardType, position) {
  return awards.value.find((award) => award.awardType === awardType && normalizePosition(award.position) === position) ?? null;
}

function orderedAwards(awardType, positions) {
  return positions.map((position) => findAward(awardType, position)).filter(Boolean);
}

function awardKeyOf(award) {
  return awardKey(award.awardType, award.position);
}

function normalizePosition(position) {
  return position == null ? '' : String(position);
}

function isSlotManual(slot) {
  return !!slot && lineupDraft.value[slot.position] != null;
}

function isAwardManual(award) {
  return !!award && awardDraft.value[awardKeyOf(award)] != null;
}

function isTargetManual(target) {
  if (!target) return false;
  return target.kind === 'slot' ? isSlotManual(target.source) : isAwardManual(target.source);
}

function slotPlayer(slot) {
  return resolvePlayer(slot, slot ? lineupDraft.value[slot.position] : null);
}

function awardPlayer(award) {
  return resolvePlayer(award, award ? awardDraft.value[awardKeyOf(award)] : null);
}

function resolvePlayer(source, draftPlayerId) {
  if (!source) return null;
  const manualId = normalizeSelection(draftPlayerId);
  if (manualId != null) {
    return (
      findByPlayerId(source.candidates, manualId) ||
      findByPlayerId(participants.value, manualId) ||
      findByPlayerId([source.selected], manualId)
    );
  }
  return source.recommended ?? null;
}

function findByPlayerId(rows, playerId) {
  if (playerId == null) return null;
  return (Array.isArray(rows) ? rows : []).find((row) => row && String(row.playerId) === String(playerId)) ?? null;
}

function isSample(player) {
  return !!player && player.qualified === false;
}

function slotStatsKind(slot) {
  return slot?.position === 'P' ? 'pitching' : 'batting';
}

function statsKindOf(source, kind) {
  if (kind === 'award') {
    if (source?.awardType === AWARD_BEST_PITCHER) return 'pitching';
    if (source?.awardType === AWARD_GOLD_GLOVE) return 'fielding';
    return 'batting';
  }
  return slotStatsKind(source);
}

function statsOf(player, kind) {
  const stats = player?.stats;
  if (!stats) return null;
  if ('batting' in stats || 'pitching' in stats || 'fielding' in stats) return stats[kind] ?? null;
  return stats;
}

function overallScoreOf(player) {
  return player?.stats?.overallScore ?? null;
}

function overallSummaryOf(player) {
  const score = overallScoreOf(player);
  if (score == null) return '';
  const grade = player?.stats?.overallGrade ?? '';
  return `${t('honors.stats.overallScore')} ${formatValue(score)}${grade ? `（${grade}）` : ''}`;
}

function slotStats(slot) {
  return statsOf(slotPlayer(slot), slotStatsKind(slot));
}

function awardStats(award) {
  return statsOf(awardPlayer(award), statsKindOf(award, 'award'));
}

const STAT_KEYS = {
  batting: ['avg', 'obp', 'slg', 'ops'],
  pitching: ['era', 'whip', 'ip', 'so'],
  fielding: ['po', 'a', 'e', 'dp']
};

function statBlocks(kind, stats) {
  const keys = STAT_KEYS[kind] ?? STAT_KEYS.batting;
  return keys.map((key) => ({
    key,
    label: t(`honors.stats.${key}`),
    value: formatValue(stats?.[key]),
    emphasis: key === 'ops',
    glossaryKey: statGlossaryKey(key)
  }));
}

function statToken(key, value) {
  return { key, text: `${t(`honors.stats.${key}`)} ${formatValue(value)}`, glossaryKey: statGlossaryKey(key) };
}

function extraTokens(kind, stats) {
  if (!stats) return [];
  if (kind === 'pitching') {
    return [
      { key: 'record', text: `${t('honors.stats.record')} ${formatValue(stats.w)}-${formatValue(stats.l)}` },
      statToken('gp', stats.gp),
      statToken('sv', stats.sv)
    ];
  }
  if (kind === 'fielding') {
    return [statToken('gp', stats.gp), statToken('inn', stats.inn), statToken('pb', stats.pb)];
  }
  return [statToken('hr', stats.hr), statToken('rbi', stats.rbi), statToken('sb', stats.sb), statToken('pa', stats.pa)];
}

function statLineTokens(player, kind, stats, includeOverall = false) {
  const tokens = [];
  if (includeOverall) {
    const summary = overallSummaryOf(player);
    if (summary) tokens.push({ key: 'overall', text: summary });
  }
  tokens.push(...extraTokens(kind, stats));
  return tokens;
}

function slotLineTokens(slot) {
  return statLineTokens(slotPlayer(slot), slotStatsKind(slot), slotStats(slot), true);
}

function awardCategory(awardType) {
  return AWARD_CATEGORY[awardType] ?? 'silverSlugger';
}

function awardWeightedGroups(award) {
  return weightedMetricGroups(awardCategory(award?.awardType), statsKindOf(award, 'award'),
    awardPlayer(award)?.stats);
}

function lineupWeightedGroups(slot) {
  return weightedMetricGroups('lineup', slotStatsKind(slot), slotPlayer(slot)?.stats);
}

function mvpWeightedGroups() {
  return weightedMetricGroups('mvp', mvpStatsKind.value, mvpPlayer.value?.stats);
}

function formatValue(value) {
  return value == null || value === '' ? '-' : String(value);
}

function playerSub(player) {
  if (!player) return '';
  const number = player.number ? `#${player.number}` : '';
  return [number, player.teamName].filter(Boolean).join(' · ');
}

function fieldMarkerStyle(position) {
  return FIELD_MARKERS[position] ?? {};
}

function markerMetricInfo(slot) {
  const player = slotPlayer(slot);
  if (!player) return { text: '', glossaryKey: '' };
  const overall = overallScoreOf(player);
  if (overall != null) {
    return { text: `${t('honors.stats.overallShort')} ${formatValue(overall)}`, glossaryKey: '' };
  }
  if (slot.position === 'P') {
    return { text: `${t('honors.stats.era')} ${formatValue(statsOf(player, 'pitching')?.era)}`, glossaryKey: 'era' };
  }
  return { text: `${t('honors.stats.ops')} ${formatValue(statsOf(player, 'batting')?.ops)}`, glossaryKey: 'ops' };
}

function positionLabel(position) {
  return t(`honors.pos.${position}`);
}

function awardTitle(award) {
  if (!award) return '';
  if (award.awardType === AWARD_MVP) return t('awards.mvp');
  if (award.awardType === AWARD_BEST_PITCHER) return t('awards.bestPitcher');
  const base = award.awardType === AWARD_GOLD_GLOVE ? t('awards.goldGlove') : t('awards.silverSlugger');
  const position = normalizePosition(award.position);
  return `${base} · ${positionLabel(position)}（${position}）`;
}

function metricKeyOf(source, kind) {
  if (kind === 'award') return statsKindOf(source, 'award') === 'fielding' ? 'tcPct' : statsKindOf(source, 'award') === 'pitching' ? 'era' : 'ops';
  return source?.position === 'P' ? 'era' : 'ops';
}

function optionLabel(player) {
  const target = dialogTarget.value;
  const base = [player?.playerName || '-', player?.number ? `#${player.number}` : '', player?.teamName || '']
    .filter(Boolean)
    .join(' · ');
  const isMvp = dialogIsMvp.value;
  if (target?.kind === 'slot' || isMvp) {
    const overall = overallScoreOf(player);
    const fallbackKind = isMvp ? playerStatsKind(player) : slotStatsKind(target.source);
    const fallbackMetric = fallbackKind === 'pitching' ? 'era' : fallbackKind === 'fielding' ? 'tcPct' : 'ops';
    const fallbackStats = statsOf(player, fallbackKind);
    const value = overall != null
      ? `${t('honors.stats.overallScore')} ${formatValue(overall)}`
      : `${t(`honors.stats.${fallbackMetric}`)} ${formatValue(fallbackStats?.[fallbackMetric] ?? player?.score)}`;
    return `${base} · ${value}${conflictSuffix(player)}`;
  }
  const metric = dialogMetricKey.value;
  const stats = statsOf(player, statsKindOf(target?.source, target?.kind));
  const value = formatValue(stats?.[metric] ?? player?.score);
  return `${base} · ${t(`honors.stats.${metric}`)} ${value}${conflictSuffix(player)}`;
}

function conflictPositionOf(playerId) {
  const target = dialogTarget.value;
  if (!target) return null;
  if (target.kind === 'slot') {
    return detectLineupConflict(effectiveLineup.value, target.source.position, playerId);
  }
  return detectAwardConflict(effectiveAwards.value, target.source.awardType, target.source.position, playerId);
}

function conflictSuffix(player) {
  const conflict = conflictPositionOf(player?.playerId);
  return conflict ? `（${t('honors.dialog.conflict', { position: conflict })}）` : '';
}

function isOptionDisabled(player) {
  return conflictPositionOf(player?.playerId) != null;
}

function openSlot(slot) {
  if (!slot) return;
  openDialog({ kind: 'slot', source: slot });
}

function openAward(award) {
  if (!award) return;
  openDialog({ kind: 'award', source: award });
}

function openDialog(target) {
  dialogTarget.value = target;
  dialogOptions.value = buildReplacementOptions(target.source, participants.value);
  const key = target.kind === 'slot' ? target.source.position : awardKeyOf(target.source);
  const draft = target.kind === 'slot' ? lineupDraft.value[key] : awardDraft.value[key];
  const current = draft != null ? draft : target.source.recommended?.playerId ?? null;
  dialogPlayerId.value = current;
  dialogVisible.value = true;
}

function confirmReplace() {
  const target = dialogTarget.value;
  if (!target) return;
  const selected = normalizeSelection(dialogPlayerId.value);
  const key = target.kind === 'slot' ? target.source.position : awardKeyOf(target.source);
  const manualAtLoad = target.kind === 'slot' ? lineupInitial.value[key] != null : awardInitial.value[key] != null;
  const recommendedId = target.source.recommended?.playerId ?? null;
  // 原本非人工的位置选回系统推荐时不产生人工调整；原本人工的保留人工标记
  const value =
    selected != null && !manualAtLoad && recommendedId != null && String(selected) === String(recommendedId)
      ? null
      : selected;
  const conflict = conflictPositionOf(selected);
  if (conflict) {
    ElMessage.warning(t('honors.errors.conflict', { position: positionLabel(conflict) }));
    return;
  }
  if (target.kind === 'slot') {
    lineupDraft.value = { ...lineupDraft.value, [key]: value };
  } else {
    awardDraft.value = { ...awardDraft.value, [key]: value };
  }
  dialogVisible.value = false;
}

function resetSlot(slot) {
  lineupDraft.value = { ...lineupDraft.value, [slot.position]: null };
}

function resetAward(award) {
  awardDraft.value = { ...awardDraft.value, [awardKeyOf(award)]: null };
}

function normalizeSelection(value) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
}
</script>

<style scoped>
.event-honors-page {
  padding: 12px;
}

/* 变量挂在页面根与弹窗根：弹窗与卡片是兄弟节点，且未来若 append-to-body 也不失效 */
.event-honors-page,
.honors-dialog {
  --honors-navy: #233b63;
  --honors-navy-deep: #16263f;
  --honors-gold: #d9b45f;
  --honors-gold-soft: #f2e3bd;
  --honors-line: var(--el-border-color-lighter);
  /* 亮/暗色通用语义变量：文字与面板随 Element 主题切换，避免深色背景下深色字看不见 */
  --honors-ink: var(--el-text-color-primary);
  --honors-text-2: var(--el-text-color-regular);
  --honors-text-muted: var(--el-text-color-secondary);
  --honors-bg: var(--el-bg-color-overlay);
  --honors-bg-soft: var(--el-fill-color-light);
  --honors-bg-cell: var(--el-fill-color-lighter);
  --honors-accent-bg: var(--el-color-warning-light-9);
}

.mode-chip {
  margin-left: 6px;
}

.dirty-hint {
  margin-left: 10px;
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
}

.head-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.share-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 4px;
}

.share-switch-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.share-copy-btn {
  padding: 0 2px;
}

.load-error {
  padding: 40px 0;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.honors-tabs {
  margin-top: 6px;
}

.rule-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 14px;
  padding: 10px 14px;
  border: 1px solid var(--honors-line);
  border-left: 3px solid var(--honors-gold);
  border-radius: 6px;
  background: var(--honors-bg-soft);
  font-size: 12px;
  color: var(--honors-text-2);
}

.rule-title {
  font-weight: 600;
  color: var(--honors-ink);
}

.lineup-overview {
  display: grid;
  grid-template-columns: minmax(420px, 1fr) 280px;
  gap: 16px;
  align-items: stretch;
}

.field-panel,
.field-aside {
  border: 1px solid var(--honors-line);
  border-radius: 8px;
  padding: 12px;
  background: var(--honors-bg);
}

.panel-caption {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--honors-ink);
}

.field-canvas {
  position: relative;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  aspect-ratio: 420 / 330;
  border-radius: 8px;
  overflow: hidden;
  background: #1d5a42;
}

.field-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.field-foul {
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 2;
  fill: none;
}

.field-infield-grass {
  fill: #2f7d5c;
}

.field-bases {
  fill: #fff;
}

.field-mound {
  fill: #d7a875;
  stroke: rgba(255, 255, 255, 0.4);
}

.field-plate {
  fill: #fff;
}

.field-marker {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  min-width: 58px;
  padding: 3px 6px 4px;
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 6px;
  background: rgba(22, 38, 63, 0.88);
  color: #fff;
  cursor: pointer;
  line-height: 1.2;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.field-marker:hover {
  transform: translate(-50%, -50%) translateY(-2px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.28);
}

.field-marker.is-manual {
  border: 1px dashed var(--honors-gold);
  box-shadow: 0 0 0 2px rgba(217, 180, 95, 0.25);
}

.field-marker.is-empty {
  background: rgba(22, 38, 63, 0.55);
}

.marker-badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--honors-gold);
}

.marker-name {
  max-width: 84px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
}

.marker-metric {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.74);
  white-space: nowrap;
}

.field-aside {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.summary-box {
  padding: 10px 6px;
  text-align: center;
  border: 1px solid var(--honors-line);
  border-radius: 6px;
  background: var(--honors-bg-soft);
}

.summary-box.accent {
  border-color: var(--honors-gold);
  background: var(--honors-accent-bg);
}

.summary-num {
  display: block;
  font-size: 22px;
  font-weight: 700;
  color: var(--honors-ink);
}

.summary-num em {
  font-size: 12px;
  font-style: normal;
  color: var(--honors-text-muted);
}

.summary-label {
  font-size: 12px;
  color: var(--honors-text-muted);
}

.dh-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--honors-navy);
  border-radius: 8px;
  background: linear-gradient(180deg, #253e67, #1b2c4b);
  color: #fff;
  text-align: left;
  cursor: pointer;
}

.dh-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dh-title {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
}

.dh-body {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.dh-name {
  font-size: 14px;
  font-weight: 600;
}

.dh-metric {
  font-size: 11px;
  color: var(--honors-gold-soft);
}

.link-text {
  font-size: 12px;
  color: var(--honors-gold);
}

.legend {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--honors-text-muted);
}

.legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.dot-manual {
  background: var(--honors-gold);
}

.dot-rec {
  background: #3f8f6b;
}

.dot-sample {
  background: #e09a3c;
}

.field-tip {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--honors-text-muted);
}

.section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 10px;
}

.section-bar {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--honors-gold);
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--honors-ink);
}

.section-hint {
  font-size: 12px;
  color: var(--honors-text-muted);
}

.slot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.slot-card,
.award-card,
.pitcher-award-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--honors-line);
  border-radius: 8px;
  background: var(--honors-bg);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.pos-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 22px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--honors-navy);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.pos-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--honors-ink);
}

.card-chips {
  margin-left: auto;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.player-line {
  display: flex;
  align-items: center;
  gap: 10px;
}

.avatar-circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 50%;
  background: var(--el-fill-color);
  color: var(--honors-ink);
  font-size: 13px;
  font-weight: 700;
}

.player-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.player-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--honors-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-sub {
  font-size: 11px;
  color: var(--honors-text-muted);
}

.empty-player {
  padding: 10px 0;
  font-size: 12px;
  color: var(--honors-text-muted);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 2px;
  border-radius: 4px;
  background: var(--honors-bg-cell);
}

.stat-cell.emphasis {
  background: var(--honors-accent-bg);
  border: 1px solid var(--honors-gold);
}

.stat-label {
  font-size: 10px;
  letter-spacing: 0.02em;
  color: var(--honors-text-muted);
}

.stat-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--honors-ink);
}

.extra-line {
  font-size: 11px;
  color: var(--honors-text-muted);
}

.stat-cell :deep(.honors-stat-trigger) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 100%;
}

.extra-line :deep(.honors-stat-trigger) {
  gap: 4px;
}

.rate-line :deep(.honors-stat-trigger) {
  gap: 8px;
}

.marker-metric :deep(.honors-stat-trigger),
.dh-metric :deep(.honors-stat-trigger) {
  gap: 0;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: auto;
}

.award-heroes {
  display: grid;
  grid-template-columns: minmax(300px, 1.1fr) minmax(300px, 1fr);
  gap: 16px;
}

.mvp-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 10px;
  background: linear-gradient(145deg, var(--honors-navy-deep), #22385c 60%, #2c4875);
  color: #fff;
  border: 1px solid rgba(217, 180, 95, 0.5);
}

.hero-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mvp-label {
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--honors-gold);
  color: #2b2313;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
}

.hero-title {
  font-size: 15px;
  font-weight: 600;
}

.mvp-card .player-name {
  color: #fff;
  font-size: 18px;
}

.mvp-card .player-sub {
  color: rgba(255, 255, 255, 0.6);
}

.mvp-card .avatar-circle {
  background: rgba(255, 255, 255, 0.14);
  color: var(--honors-gold-soft);
}

.mvp-card .stat-grid.on-dark .stat-cell {
  background: rgba(255, 255, 255, 0.08);
}

.mvp-card .stat-grid.on-dark .stat-cell.emphasis {
  background: rgba(217, 180, 95, 0.2);
  border-color: var(--honors-gold);
}

.mvp-card .stat-label {
  color: rgba(255, 255, 255, 0.6);
}

.mvp-card .stat-value {
  color: #fff;
}

.mvp-card .extra-line {
  color: rgba(255, 255, 255, 0.72);
}

.mvp-card .empty-player.on-dark {
  color: rgba(255, 255, 255, 0.55);
}

.link-on-dark {
  color: var(--honors-gold-soft) !important;
}

.award-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.rate-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.rate-line.compact {
  padding: 4px 0;
}

.rate-value {
  font-size: 26px;
  font-weight: 700;
  color: var(--el-color-success-dark-2);
}

.rate-line.compact .rate-value {
  font-size: 22px;
}

.rate-label {
  font-size: 11px;
  color: var(--honors-text-muted);
}

.award-note {
  margin: 16px 0 0;
  font-size: 12px;
  color: var(--honors-text-muted);
}

.dialog-label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--honors-text-2);
}

.dialog-select {
  width: 100%;
}

.dialog-preview {
  margin-top: 16px;
  padding: 14px;
  border: 1px solid var(--honors-line);
  border-radius: 8px;
  background: var(--honors-bg-soft);
}

.dialog-system-tag {
  margin-left: auto;
}

.dialog-appearance {
  margin-top: 8px;
  font-size: 11px;
  color: var(--honors-text-muted);
}

.dialog-empty {
  margin-top: 16px;
  padding: 24px;
  text-align: center;
  font-size: 12px;
  color: var(--honors-text-muted);
  border: 1px dashed var(--honors-line);
  border-radius: 8px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.dialog-hint {
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
}

@media (max-width: 1200px) {
  .lineup-overview {
    grid-template-columns: 1fr;
  }

  .award-heroes {
    grid-template-columns: 1fr;
  }
}
</style>
