/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.entity.GamePlayerStat
 *  com.bsball.repository.GamePlayerStatRepository
 *  com.bsball.service.GamePlayerStatService
 *  lombok.Generated
 *  org.springframework.stereotype.Service
 */
package com.bsball.service;

import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.GamePlayerStat;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameRepository;
import com.bsball.utils.GamePlayerStatZeros;
import com.bsball.utils.StatsFormatUtil;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Generated;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

@Service
public class GamePlayerStatService {
    private final GamePlayerStatRepository gamePlayerStatRepository;
    private final GameRepository gameRepository;
    private final EventRegistrationService eventRegistrationService;
    private final EarnedRunReconstructionService earnedRunReconstructionService;
    private final GameFieldingAdjustmentService fieldingAdjustmentService;
    /** PR #813 评审 Major 4：统计写链路（create/update/delete）写守卫——league_organizer 谓词放行全部 /game，
     * assertRosterForWrite 对 team_private 空转，原可按 id 越权增改删私人比赛统计行。 */
    private final ResourceGuard resourceGuard;

    public List<GamePlayerStat> listByGame(Long gameId) {
        List<GamePlayerStat> rows = this.gamePlayerStatRepository.findByGameId(gameId);
        java.util.Map<Long, Integer> adjustments =
                this.fieldingAdjustmentService.approvedAssistTotalsByGame(gameId);
        if (adjustments == null) {
            adjustments = java.util.Map.of();
        }
        Set<Long> playersWithNonPitcherRow = rows.stream()
                .filter(row -> !Integer.valueOf(1).equals(row.getIsPitcher()))
                .map(GamePlayerStat::getPlayerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        for (GamePlayerStat row : rows) {
            boolean countedRow = !Integer.valueOf(1).equals(row.getIsPitcher())
                    || !playersWithNonPitcherRow.contains(row.getPlayerId());
            row.setFieldingAdjustmentA(countedRow
                    ? adjustments.getOrDefault(row.getPlayerId(), 0) : 0);
        }
        LinkedHashMap<String, GamePlayerStat> dedup = new LinkedHashMap<String, GamePlayerStat>();
        for (GamePlayerStat row : rows) {
            String key = this.buildKey(row);
            GamePlayerStat prev = (GamePlayerStat)dedup.get(key);
            if (prev != null && this.statRichness(row) <= this.statRichness(prev)) continue;
            dedup.put(key, row);
        }
        return List.copyOf(dedup.values());
    }

    @Transactional
    public GamePlayerStat create(GamePlayerStat entity) {
        if (entity != null) {
            // create 只允许新建；带 id 的请求必须走 update，避免 merge 绕过引擎守卫
            entity.setId(null);
            // PR #813 评审 Major 4：写守卫（管理权∨quick_record 兜底；私人比赛要求主队 ∈ 自有球队）。
            if (entity.getGameId() != null) {
                this.resourceGuard.assertCanRecordGame(entity.getGameId());
            }
            this.deriveOutsRecorded(entity, null);
            this.assertRosterForWrite(entity.getGameId(), entity.getTeamId(), entity.getPlayerId());
            if (this.isEngineManaged(entity.getGameId())) {
                this.zeroEngineTotals(entity);
            }
        }
        return (GamePlayerStat)this.gamePlayerStatRepository.save(entity);
    }

    @Transactional
    public GamePlayerStat update(Long id, GamePlayerStat entity) {
        GamePlayerStat existing = this.gamePlayerStatRepository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        // 门②（Issue #310）：按"合并后最终 teamId/playerId"校验（载荷缺省字段沿用既有值）
        Long finalGameId = entity.getGameId() != null ? entity.getGameId() : existing.getGameId();
        Long finalTeamId = entity.getTeamId() != null ? entity.getTeamId() : existing.getTeamId();
        Long finalPlayerId = entity.getPlayerId() != null ? entity.getPlayerId() : existing.getPlayerId();
        // PR #813 评审 Major 4：写守卫——既有行所属比赛与移动目标比赛（不同场时）都须可写；
        // 权限先于名单校验。
        if (existing.getGameId() != null) {
            this.resourceGuard.assertCanRecordGame(existing.getGameId());
        }
        if (finalGameId != null && !Objects.equals(finalGameId, existing.getGameId())) {
            this.resourceGuard.assertCanRecordGame(finalGameId);
        }
        this.assertRosterForWrite(finalGameId, finalTeamId, finalPlayerId);
        boolean engineManaged = this.isEngineManaged(existing.getGameId())
                || this.isEngineManaged(finalGameId);
        if (engineManaged) {
            if (!Objects.equals(finalGameId, existing.getGameId())) {
                throw new BusinessException(400, "引擎场次不能移动统计行");
            }
            Integer incomingPitcher = entity.getIsPitcher() != null
                    ? entity.getIsPitcher() : existing.getIsPitcher();
            if (!Objects.equals(finalTeamId, existing.getTeamId())
                    || !Objects.equals(finalPlayerId, existing.getPlayerId())
                    || !Objects.equals(incomingPitcher, existing.getIsPitcher())) {
                throw new BusinessException(400, "引擎场次不能改变统计行身份");
            }
            if (Integer.valueOf(1).equals(existing.getIsPitcher())) {
                entity.setIsPitcher(existing.getIsPitcher());
                entity.setPitchR(existing.getPitchR());
                entity.setEr(existing.getEr());
                entity.setUnearnedR(existing.getUnearnedR());
                entity.setPendingR(existing.getPendingR());
            }
        }
        entity.setGameId(finalGameId);
        entity.setTeamId(finalTeamId);
        entity.setPlayerId(finalPlayerId);
        if (entity.getIsPitcher() == null) {
            entity.setIsPitcher(existing.getIsPitcher());
        }
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        this.deriveOutsRecorded(entity, existing);
        return (GamePlayerStat)this.gamePlayerStatRepository.save(entity);
    }

    /** ip 是展示值，outs_recorded 是其权威派生值；更新缺 ip 时保留既有出局数。 */
    private void deriveOutsRecorded(GamePlayerStat entity, GamePlayerStat existing) {
        if (entity.getIp() != null) {
            entity.setOutsRecorded(StatsFormatUtil.baseballIpToOuts(entity.getIp()));
        } else if (existing != null && existing.getOutsRecorded() != null) {
            entity.setOutsRecorded(existing.getOutsRecorded());
        } else if (entity.getOutsRecorded() == null) {
            entity.setOutsRecorded(0);
        }
    }

    /** 门②：统计单条写入的秩序册校验（首次引入名单外球员 → 400；未受限赛事跳过）。 */
    private void assertRosterForWrite(Long gameId, Long teamId, Long playerId) {
        if (gameId == null) {
            return;
        }
        Game game = this.gameRepository.findById(gameId).orElse(null);
        if (game == null) {
            return;
        }
        this.eventRegistrationService.assertStatsPartsInRoster(game.getEventId(), gameId,
                List.of(new EventRegistrationService.StatsRef(teamId, playerId)));
    }

    @Transactional
    public void delete(Long id) {
        GamePlayerStat existing = this.gamePlayerStatRepository.findById(id).orElse(null);
        // PR #813 评审 Major 4：写守卫（权限先于业务校验）；无 gameId 的脏数据行保持既有可删行为。
        if (existing != null && existing.getGameId() != null) {
            this.resourceGuard.assertCanRecordGame(existing.getGameId());
        }
        if (existing != null && existing.getPlayerId() != null && existing.getGameId() != null) {
            Game game = this.gameRepository.findById(existing.getGameId()).orElse(null);
            Long tenantId = game != null ? game.getTenantId() : existing.getTenantId();
            if (tenantId != null && this.fieldingAdjustmentService.hasApprovedPlayerAdjustment(
                    tenantId, existing.getGameId(), existing.getPlayerId())) {
                throw new BusinessException(400, "该球员仍有守备补记，请先撤销后再删除");
            }
        }
        if (existing != null && this.isEngineManaged(existing.getGameId())
                && Integer.valueOf(1).equals(existing.getIsPitcher())) {
            this.assertEnginePitcherRowDeletable(existing);
        }
        this.gamePlayerStatRepository.deleteById(id);
    }

    /** 引擎投手行由 ER 引擎维护，只有“全零且没有自责分判定”时才允许删除（换人错记后的转记/清理）。 */
    private void assertEnginePitcherRowDeletable(GamePlayerStat existing) {
        if (!GamePlayerStatZeros.isZero(existing)) {
            throw new BusinessException(400, "该投手行仍有数据，请先转记后再删除");
        }
        Long gameId = existing.getGameId();
        Long playerId = existing.getPlayerId();
        if (gameId != null && playerId != null
                && this.earnedRunReconstructionService.hasResponsiblePitcherDecisions(gameId, playerId)) {
            throw new BusinessException(400, "该投手仍有自责分判定，请先处理后再删除");
        }
    }

    private boolean isEngineManaged(Long gameId) {
        return gameId != null && this.earnedRunReconstructionService.hasEngineData(gameId);
    }

    private void zeroEngineTotals(GamePlayerStat entity) {
        entity.setPitchR(0);
        entity.setEr(0);
        entity.setUnearnedR(0);
        entity.setPendingR(0);
    }


    private String buildKey(GamePlayerStat r) {
        return String.join((CharSequence)"|", String.valueOf(r.getGameId()), String.valueOf(r.getTeamId()), String.valueOf(r.getPlayerId()), String.valueOf(r.getIsPitcher()), String.valueOf(r.getBattingOrder()), String.valueOf(r.getPitcherOrder()), String.valueOf(r.getListOrder()), String.valueOf(r.getPosition()));
    }

    private int statRichness(GamePlayerStat r) {
        int score = 0;
        if (r.getAb() != null) {
            ++score;
        }
        if (r.getR() != null) {
            ++score;
        }
        if (r.getH() != null) {
            ++score;
        }
        if (r.getRbi() != null) {
            ++score;
        }
        if (r.getIp() != null) {
            ++score;
        }
        if (r.getPitchPa() != null) {
            ++score;
        }
        if (r.getNp() != null) {
            ++score;
        }
        if (r.getPitchH() != null) {
            ++score;
        }
        if (r.getPitchSo() != null) {
            ++score;
        }
        if (r.getPitchR() != null) {
            ++score;
        }
        return score;
    }

    @Generated
    public GamePlayerStatService(GamePlayerStatRepository gamePlayerStatRepository,
            GameRepository gameRepository,
            EventRegistrationService eventRegistrationService,
            EarnedRunReconstructionService earnedRunReconstructionService,
            GameFieldingAdjustmentService fieldingAdjustmentService,
            ResourceGuard resourceGuard) {
        this.gamePlayerStatRepository = gamePlayerStatRepository;
        this.gameRepository = gameRepository;
        this.eventRegistrationService = eventRegistrationService;
        this.earnedRunReconstructionService = earnedRunReconstructionService;
        this.fieldingAdjustmentService = fieldingAdjustmentService;
        this.resourceGuard = resourceGuard;
    }
}

