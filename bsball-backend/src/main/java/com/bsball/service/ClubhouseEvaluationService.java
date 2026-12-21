package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.mapper.ClubhouseAbilityMapper;
import com.bsball.model.dto.ClubhouseAbilityStatRow;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 个人驾驶舱「总体评价」新口径入口：个人能力评估，不是实时排名。
 * <p>评分对比基准按「联盟 + 运动类型」季度快照冻结；球员统计取本人当前范围的比赛行，
 * 按比赛场次 d 次幂降权后与冻结快照对比。因此只有本人新比赛/统计修订才改变本人评分，
 * 其他球员的比赛不会改变你的评分。公开方法签名保持与旧实现兼容，调用方无需修改。</p>
 */
@Service
@RequiredArgsConstructor
public class ClubhouseEvaluationService {
    private static final String COMPARISON = "全租户生涯";

    private final ClubhouseAbilityMapper abilityMapper;
    private final ClubhouseAbilitySnapshotService snapshotService;

    /**
     * 构建全生涯评价（兼容旧调用口径）。
     */
    public Map<String, Object> buildCareer(Long playerId, String gameMode,
            Map<String, Object> careerStats, String primaryPosition) {
        return buildScoped(playerId, gameMode, careerStats, primaryPosition,
                List.of(), List.of(), COMPARISON);
    }

    /**
     * 构建当前筛选范围评价。签名保持旧实现兼容：eventIds/teamIds 决定本人统计范围；
     * 对比基准按联盟桶季度快照读取。
     */
    public Map<String, Object> buildScoped(Long playerId, String gameMode,
            Map<String, Object> scopeStats, String primaryPosition, List<Long> eventIds,
            List<Long> teamIds, String comparison) {
        if (playerId == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        String mode = ClubhouseAbilitySnapshotService.normalizeMode(gameMode);
        Long tenantId = CurrentUserHolder.getTenantId();
        if (tenantId == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        Long teamId = teamIds == null || teamIds.isEmpty() ? null : teamIds.get(0);
        List<Long> scopeEventIds = eventIds == null || eventIds.isEmpty() ? null : eventIds;
        List<ClubhouseAbilityStatRow> rows = abilityMapper.selectStatRows(
                tenantId, mode, playerId, teamId, scopeEventIds, null);
        if (rows.isEmpty()) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        Long leagueKey = latestLeagueKey(rows);
        Map<String, Object> snapshot = snapshotService.getOrCreateSnapshot(tenantId, mode, leagueKey);
        if (snapshot == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        return ClubhouseAbilityCalculator.evaluatePlayer(playerId, mode, rows, primaryPosition, snapshot, comparison);
    }

    /**
     * 旧调用兼容层：忽略球队/赛事参数，统一走全生涯口径。
     */
    public Map<String, Object> build(Long playerId, Long teamId, Long eventId, String gameMode,
            Map<String, Object> stats) {
        return buildCareer(playerId, gameMode, stats, null);
    }

    private static Long latestLeagueKey(List<ClubhouseAbilityStatRow> rows) {
        ClubhouseAbilityStatRow latest = null;
        for (ClubhouseAbilityStatRow row : rows) {
            if (latest == null || isLater(row, latest)) {
                latest = row;
            }
        }
        return latest == null || latest.getLeagueId() == null ? 0L : latest.getLeagueId();
    }

    private static boolean isLater(ClubhouseAbilityStatRow row, ClubhouseAbilityStatRow latest) {
        String a = row.getGameday() == null ? "" : row.getGameday();
        String b = latest.getGameday() == null ? "" : latest.getGameday();
        int c = a.compareTo(b);
        if (c != 0) {
            return c > 0;
        }
        long rowGame = row.getGameId() == null ? 0L : row.getGameId();
        long latestGame = latest.getGameId() == null ? 0L : latest.getGameId();
        return rowGame > latestGame;
    }
}
