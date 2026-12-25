/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.entity.GamePlayerStat
 *  com.bsball.repository.GamePlayerStatRepository
 *  org.springframework.data.jpa.repository.JpaRepository
 */
package com.bsball.repository;

import com.bsball.model.entity.GamePlayerStat;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GamePlayerStatRepository
extends JpaRepository<GamePlayerStat, Long> {
    public List<GamePlayerStat> findByGameId(Long var1);

    public List<GamePlayerStat> findByPlayerId(Long var1);

    public void deleteByGameId(Long var1);

    /** 转记/删除源行时锁定统计行，避免并发双写。 */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from GamePlayerStat s where s.id = :id")
    Optional<GamePlayerStat> findByIdForUpdate(@Param("id") Long id);

    /**
     * 统计某“球员+球队”的有效比赛场次（口径与 PlayerStatsMapper 一致）：
     * JOIN bs_game / bs_event 并排除软删（game.deleted_at / event.deleted_at 为 NULL）；
     * 结果 = 该球员身披该球队出场的去重比赛数（{@code COUNT(DISTINCT s.game_id)}）。
     */
    @Query(value = "SELECT COUNT(DISTINCT s.game_id) FROM bs_game_player_stat s "
            + "INNER JOIN bs_game g ON s.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "WHERE s.player_id = :playerId AND s.team_id = :teamId "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL", nativeQuery = true)
    public long countValidByPlayerIdAndTeamId(@Param(value = "playerId") Long playerId,
            @Param(value = "teamId") Long teamId);

    /**
     * 个人荣誉模块（Issue #307 延伸）：球员参加过的已结束赛事 ID（同租户、计入排行的比赛、
     * 仅正式赛事 official——私人赛事不参与公开荣誉），用于反查候选赛事，避免逐个扫描租户全部赛事。
     */
    @Query(value = "SELECT DISTINCT e.id FROM bs_game_player_stat s "
            + "INNER JOIN bs_game g ON s.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "WHERE s.player_id = :playerId AND e.tenant_id = :tenantId AND e.status = 'ended' "
            + "AND s.deleted_at IS NULL "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL "
            + "AND COALESCE(g.include_stats_in_ranking, true) = true "
            + "AND COALESCE(e.event_scope, 'official') = 'official' "
            + "ORDER BY e.id DESC", nativeQuery = true)
    public List<Long> selectEndedEventIdsByPlayerAndTenant(@Param(value = "playerId") Long playerId,
            @Param(value = "tenantId") Long tenantId);

    /**
     * 赛事荣誉（Issue #307）：统计本赛事「球员 × 出场球队」的比赛场次。
     * 每行 {@code [player_id, team_id, games]}（COUNT(DISTINCT game_id)），
     * 供 Java 层取场次最多的球队作为球员赛事归属队（并列取 teamId 小者）。
     * 口径与数据排行一致：排除软删行与不计入排行的比赛（{@code include_stats_in_ranking}），
     * 并排除私人赛事（任务 #67：{@code event_scope='official'}）。
     */
    @Query(value = "SELECT s.player_id, s.team_id, COUNT(DISTINCT s.game_id) FROM bs_game_player_stat s "
            + "INNER JOIN bs_game g ON s.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "WHERE e.id = :eventId "
            + "AND s.deleted_at IS NULL "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL "
            + "AND COALESCE(g.include_stats_in_ranking, true) = true "
            + "AND COALESCE(e.event_scope, 'official') = 'official' "
            + "GROUP BY s.player_id, s.team_id", nativeQuery = true)
    public List<Object[]> countEventPlayerTeamGames(@Param(value = "eventId") Long eventId);

    /**
     * 赛事荣誉（Issue #307）：本赛事「球员 × 守位」出场场次（COUNT(DISTINCT game_id)），
     * 用于位置资格判定与外野「出场最多守位」落位。
     * <p>来源：逐位置守备统计（主）+ 球员统计的当前守位与首次守位（兜底/历史兼容），
     * 统一去空白转大写，XF1/XF2 在 SQL 内归一为 XF；非守位码（PH/PR/EP/OF/IF 等）由服务层忽略。
     * 过滤条件与数据排行一致：排除软删赛事/比赛/统计行与不计入排行的比赛，
     * 并排除私人赛事（任务 #67：{@code event_scope='official'}）。
     * 每行 {@code [player_id, position, games]}。
     */
    @Query(value = "SELECT q.player_id, q.position, COUNT(DISTINCT q.game_id) FROM ("
            + "SELECT f.player_id AS player_id, f.game_id AS game_id, "
            + "CASE WHEN UPPER(TRIM(f.position)) IN ('XF1', 'XF2') THEN 'XF' ELSE UPPER(TRIM(f.position)) END AS position "
            + "FROM bs_game_fielding_pos_stat f "
            + "INNER JOIN bs_game g ON f.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "INNER JOIN bs_player p ON f.player_id = p.id AND p.deleted_at IS NULL "
            + "WHERE e.id = :eventId AND f.deleted_at IS NULL "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL "
            + "AND COALESCE(g.include_stats_in_ranking, true) = true "
            + "AND COALESCE(e.event_scope, 'official') = 'official' "
            + "UNION "
            + "SELECT s.player_id, s.game_id, "
            + "CASE WHEN UPPER(TRIM(s.position)) IN ('XF1', 'XF2') THEN 'XF' ELSE UPPER(TRIM(s.position)) END "
            + "FROM bs_game_player_stat s "
            + "INNER JOIN bs_game g ON s.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "INNER JOIN bs_player p ON s.player_id = p.id AND p.deleted_at IS NULL "
            + "WHERE e.id = :eventId AND s.deleted_at IS NULL "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL "
            + "AND COALESCE(g.include_stats_in_ranking, true) = true "
            + "AND COALESCE(e.event_scope, 'official') = 'official' "
            + "AND s.position IS NOT NULL AND TRIM(s.position) <> '' "
            + "UNION "
            + "SELECT s.player_id, s.game_id, "
            + "CASE WHEN UPPER(TRIM(s.first_position)) IN ('XF1', 'XF2') THEN 'XF' ELSE UPPER(TRIM(s.first_position)) END "
            + "FROM bs_game_player_stat s "
            + "INNER JOIN bs_game g ON s.game_id = g.id "
            + "INNER JOIN bs_event e ON g.event_id = e.id "
            + "INNER JOIN bs_player p ON s.player_id = p.id AND p.deleted_at IS NULL "
            + "WHERE e.id = :eventId AND s.deleted_at IS NULL "
            + "AND g.deleted_at IS NULL AND e.deleted_at IS NULL "
            + "AND COALESCE(g.include_stats_in_ranking, true) = true "
            + "AND COALESCE(e.event_scope, 'official') = 'official' "
            + "AND s.first_position IS NOT NULL AND TRIM(s.first_position) <> '' "
            + ") q GROUP BY q.player_id, q.position", nativeQuery = true)
    public List<Object[]> selectEventPlayerPositions(@Param(value = "eventId") Long eventId);
}

