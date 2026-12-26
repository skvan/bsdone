/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.common.PageResult
 *  com.bsball.config.TenantProperties
 *  com.bsball.core.CurrentUserHolder
 *  com.bsball.exception.BusinessException
 *  com.bsball.mapper.PlayerStatsMapper
 *  com.bsball.mapper.StatsLeadersMapper
 *  com.bsball.model.dto.BattingLeaderDTO
 *  com.bsball.model.dto.EventStatRow
 *  com.bsball.model.dto.FieldingLeaderDTO
 *  com.bsball.model.dto.PitchingLeaderDTO
 *  com.bsball.model.dto.PlayerGameLogEntryDTO
 *  com.bsball.model.dto.PlayerStatsByEventDTO
 *  com.bsball.model.dto.PlayerStatsDTO$Batting
 *  com.bsball.model.dto.PlayerStatsDTO$Fielding
 *  com.bsball.model.dto.PlayerStatsDTO$Pitching
 *  com.bsball.model.dto.StandingGameRowDTO
 *  com.bsball.model.dto.TeamOptionDto
 *  com.bsball.service.StatsService
 *  com.bsball.service.StatsService$StandLine
 *  com.bsball.service.StatsService$StarTopListMetricSpec
 *  com.bsball.service.TeamService
 *  com.bsball.stats.PlayerStatDrillBattingMetric
 *  com.bsball.stats.PlayerStatDrillFieldingMetric
 *  com.bsball.stats.PlayerStatDrillPitchingMetric
 *  com.bsball.utils.LeaderQualification
 *  com.bsball.utils.StatsFormatUtil
 *  com.bsball.utils.StatsLeadersOrderBy
 *  lombok.Generated
 *  org.slf4j.LoggerFactory
 *  org.springframework.stereotype.Service
 */
package com.bsball.service;

import com.bsball.common.PageResult;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.mapper.PlayerStatsMapper;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.BattingLeaderDTO;
import com.bsball.model.dto.EventStatRow;
import com.bsball.model.dto.FieldingLeaderDTO;
import com.bsball.model.dto.PitchingLeaderDTO;
import com.bsball.model.dto.PlayerEventSummaryDTO;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.dto.PlayerStatsByEventDTO;
import com.bsball.model.dto.PlayerStatsDTO;
import com.bsball.model.dto.StandingGameRowDTO;
import com.bsball.model.dto.HitSprayPointRow;
import com.bsball.model.entity.Team;
import com.bsball.repository.TeamRepository;
import com.bsball.service.StatsService;
import com.bsball.stats.PlayerStatDrillBattingMetric;
import com.bsball.stats.PlayerStatDrillFieldingMetric;
import com.bsball.stats.PlayerStatDrillPitchingMetric;
import com.bsball.utils.ChinaRegionGroups;
import com.bsball.utils.LeaderQualification;
import com.bsball.utils.StatsFormatUtil;
import com.bsball.utils.StatsLeadersOrderBy;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Generated;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/*
 * Exception performing whole class analysis ignored.
 */
@Service
public class StatsService {
    private final PlayerStatsMapper playerStatsMapper;
    private final StatsLeadersMapper statsLeadersMapper;
    private final TenantProperties tenantProperties;
    private final TeamRepository teamRepository;
    private static final List<StarTopListMetricSpec> STAR_TOP_LIST_SPECS = List.of(new StarTopListMetricSpec("era", "pitching", "era", "asc", "era", "\u9632\u5fa1\u7387", "\u6295\u7403", "ERA"), new StarTopListMetricSpec("avg", "batting", "avg", "desc", "avg", "\u6253\u51fb\u7387", "\u6253\u51fb", "AVG"), new StarTopListMetricSpec("w", "pitching", "w", "desc", "w", "\u80dc\u6295", "\u6295\u7403", "W"), new StarTopListMetricSpec("h", "batting", "h", "desc", "h", "\u5b89\u6253\u6570", "\u6253\u51fb", "H"), new StarTopListMetricSpec("sv", "pitching", "sv", "desc", "sv", "\u6551\u63f4\u6210\u529f", "\u6295\u7403", "SV"), new StarTopListMetricSpec("hr", "batting", "hr", "desc", "hr", "\u5168\u5792\u6253", "\u6253\u51fb", "HR"), new StarTopListMetricSpec("hld", "pitching", "hld", "desc", "hld", "\u4e2d\u7ee7\u6210\u529f", "\u6295\u7403", "HLD"), new StarTopListMetricSpec("rbi", "batting", "rbi", "desc", "rbi", "\u6253\u70b9", "\u6253\u51fb", "RBI"), new StarTopListMetricSpec("so", "pitching", "pitchSo", "desc", "pitchSo", "\u593a\u4e09\u632f", "\u6295\u7403", "SO"), new StarTopListMetricSpec("sb", "batting", "sb", "desc", "sb", "\u76d7\u5792\u6210\u529f", "\u6253\u51fb", "SB"));

    private long resolveTenantId() {
        Long t = CurrentUserHolder.getTenantId();
        return t != null ? t.longValue() : this.tenantProperties.getDefaultId();
    }

    /**
     * Issue #751 P2：把统计榜接口的 {@code region}/{@code provinceAdcode} 解析为球队 id 集合。
     *
     * <p>与 P1 列表过滤同一口径：{@link ChinaRegionGroups.Selection#cityPrefixes()} +
     * {@code TeamRepository.findIdsByRegion} 的「前两位」命中（排除已解散球队）；未知大区 / 非法省码 / 跨区冲突仍由
     * {@link ChinaRegionGroups#resolve} 抛既有 400，不新增消息键。积分榜与其他统计端点统一使用该口径
     * （审查遗留修复：不再为积分榜单开「含已解散」队集）。</p>
     *
     * @param region         大区 code；缺省/空串/纯空格/ALL（大小写不敏感）表示不过滤
     * @param provinceAdcode 6 位省份 adcode；缺省表示不按省收窄
     * @return {@code null} 表示不限制；非 null（可能为空集合）表示仅这些球队命中
     */
    private List<Long> resolveRegionTeamIds(String region, String provinceAdcode) {
        ChinaRegionGroups.Selection selection = ChinaRegionGroups.resolve(region, provinceAdcode);
        if (selection == null) {
            return null;
        }
        long tid = this.resolveTenantId();
        return this.teamRepository.findIdsByRegion(Long.valueOf(tid), selection.cityPrefixes());
    }

    /**
     * 球队集合与区域球队集合求交集：任一侧 {@code null} 表示不限制，保留请求侧原顺序。
     *
     * <p>返回空集合表示「限定了球队但无命中」；调用方必须直接返回空页/空列表，
     * 不能把空集合交给 SQL（MyBatis 的 {@code teamIds.size() > 0} 判断会退化为不过滤）。</p>
     */
    private static List<Long> intersectTeamIds(List<Long> requested, List<Long> regionTeamIds) {
        if (regionTeamIds == null) {
            return requested;
        }
        if (requested == null) {
            return regionTeamIds;
        }
        Set<Long> allowed = new HashSet<Long>(regionTeamIds);
        return requested.stream().filter(allowed::contains).toList();
    }

    public Map<String, Object> getPlayerStats(Long playerId, String gameMode) {
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            PlayerStatsDTO.Batting bat = this.playerStatsMapper.selectBattingStats(playerId, Long.valueOf(tid), gm);
            PlayerStatsDTO.Pitching pit = this.playerStatsMapper.selectPitchingStats(playerId, Long.valueOf(tid), gm);
            PlayerStatsDTO.Fielding fld = this.playerStatsMapper.selectFieldingStats(playerId, Long.valueOf(tid), gm);
            HashMap<String, Object> result = new HashMap<String, Object>();
            result.put("batting", this.formatBatting(bat));
            result.put("pitching", this.formatPitching(pit));
            result.put("fielding", this.formatFielding(fld));
            return result;
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error("getPlayerStats failed for playerId={}", (Object)playerId, (Object)e);
            return this.emptyPlayerStats();
        }
    }

    /**
     * 球队维度统计：只统计该球员代表该队的比赛。
     * <p>{@code eventId} 为空表示该队跨赛事生涯合计；非空表示该队在该赛事的合计，
     * 不能用赛事总合计代替。返回结构与 {@link #getPlayerStats(Long, String)} 一致。</p>
     */
    public Map<String, Object> getPlayerStatsByTeam(Long playerId, Long teamId, Long eventId, String gameMode) {
        return this.getPlayerStatsByScope(playerId, teamId,
                eventId == null ? List.of() : List.of(eventId), gameMode);
    }

    /**
     * 范围统计：按可选球队与赛事集合汇总球员比赛；{@code teamId}/{@code eventIds} 为空表示不限制该维度。
     * <p>赛事集合用于驾驶舱“联盟=该联盟全部赛事”的统一口径，返回结构与
     * {@link #getPlayerStats(Long, String)} 一致。</p>
     */
    public Map<String, Object> getPlayerStatsByScope(Long playerId, Long teamId, List<Long> eventIds,
            String gameMode) {
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            List<Long> scopeEventIds = eventIds == null ? List.of()
                    : eventIds.stream().filter(Objects::nonNull).distinct().toList();
            PlayerStatsDTO.Batting bat = this.playerStatsMapper.selectBattingStatsByScope(
                    playerId, Long.valueOf(tid), teamId, scopeEventIds, gm);
            PlayerStatsDTO.Pitching pit = this.playerStatsMapper.selectPitchingStatsByScope(
                    playerId, Long.valueOf(tid), teamId, scopeEventIds, gm);
            PlayerStatsDTO.Fielding fld = this.playerStatsMapper.selectFieldingStatsByScope(
                    playerId, Long.valueOf(tid), teamId, scopeEventIds, gm);
            HashMap<String, Object> result = new HashMap<String, Object>();
            result.put("batting", this.formatBatting(bat));
            result.put("pitching", this.formatPitching(pit));
            result.put("fielding", this.formatFielding(fld));
            return result;
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error(
                    "getPlayerStatsByScope failed for playerId={}, teamId={}, eventIds={}",
                    (Object)playerId, (Object)teamId, (Object)eventIds, (Object)e);
            return this.emptyPlayerStats();
        }
    }

    public Map<String, Object> emptyPlayerStats() {
        HashMap<String, Object> result = new HashMap<String, Object>();
        result.put("batting", new HashMap());
        result.put("pitching", new HashMap());
        result.put("fielding", new HashMap());
        return result;
    }

    public List<PlayerStatsByEventDTO> getPlayerStatsBySeason(Long playerId, String gameMode) {
        return this.getPlayerStatsBySeasonByScope(playerId, null, List.of(), gameMode);
    }

    /**
     * 范围按赛季统计：与 {@link #getPlayerStatsBySeason(Long, String)} 同结构，额外按球队与赛事集合过滤。
     * <p>{@code teamId}/{@code eventIds} 为空表示不限制该维度；球队维度只汇总该球员代表该队的比赛。</p>
     */
    public List<PlayerStatsByEventDTO> getPlayerStatsBySeasonByScope(Long playerId, Long teamId,
            List<Long> eventIds, String gameMode) {
        if (playerId == null) {
            return List.of();
        }
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            List<Long> scopeEventIds = StatsService.distinctEventIds(eventIds);
            List<EventStatRow> batRows = this.playerStatsMapper.selectBattingStatsByEvent(
                    playerId, Long.valueOf(tid), gm, teamId, scopeEventIds);
            List<EventStatRow> pitRows = this.playerStatsMapper.selectPitchingStatsByEvent(
                    playerId, Long.valueOf(tid), gm, teamId, scopeEventIds);
            List<EventStatRow> fldRows = this.playerStatsMapper.selectFieldingStatsByEvent(
                    playerId, Long.valueOf(tid), gm, teamId, scopeEventIds);
            LinkedHashSet<Long> eventIdsSet = new LinkedHashSet<Long>();
            for (EventStatRow r2 : batRows) {
                eventIdsSet.add(r2.getEventId());
            }
            for (EventStatRow r2 : pitRows) {
                eventIdsSet.add(r2.getEventId());
            }
            for (EventStatRow r2 : fldRows) {
                eventIdsSet.add(r2.getEventId());
            }
            Map<Long, EventStatRow> batByEvent = batRows.stream().collect(Collectors.toMap(EventStatRow::getEventId, r -> r, (a, b) -> a));
            Map<Long, EventStatRow> pitByEvent = pitRows.stream().collect(Collectors.toMap(EventStatRow::getEventId, r -> r, (a, b) -> a));
            Map<Long, EventStatRow> fldByEvent = fldRows.stream().collect(Collectors.toMap(EventStatRow::getEventId, r -> r, (a, b) -> a));
            HashMap<Long, String> teamNamesByEvent = new HashMap<Long, String>();
            if (!eventIdsSet.isEmpty()) {
                List<Map<String, Object>> tnRows = this.playerStatsMapper.selectTeamNamesByPlayerEvents(
                        playerId, Long.valueOf(tid), new ArrayList<>(eventIdsSet), gm, teamId);
                for (Map<String, Object> row : tnRows) {
                    Long eid = StatsService.getLong(row, "eventId");
                    if (eid == null) continue;
                    teamNamesByEvent.put(eid, StatsService.strVal(row, "teamNames"));
                }
            }
            ArrayList<PlayerStatsByEventDTO> list = new ArrayList<PlayerStatsByEventDTO>();
            for (Long eid : eventIdsSet) {
                String eventName;
                EventStatRow br = batByEvent.get(eid);
                EventStatRow pr = pitByEvent.get(eid);
                EventStatRow fr = fldByEvent.get(eid);
                eventName = br != null ? br.getEventName() : (pr != null ? pr.getEventName() : fr.getEventName());
                String season = br != null ? br.getSeason() : (pr != null ? pr.getSeason() : fr.getSeason());
                PlayerStatsByEventDTO dto = new PlayerStatsByEventDTO();
                dto.setEventId(eid);
                dto.setEventName(eventName);
                dto.setSeason(season != null ? season : "");
                dto.setTeamNames((String)teamNamesByEvent.get(eid));
                PlayerStatsDTO.Fielding fielding = fr != null ? this.eventRowToFielding(fr) : null;
                dto.setBatting(br != null && (br.getAb() > 0 || br.getPa() > 0) ? this.formatBatting(this.eventRowToBatting(br)) : new HashMap());
                dto.setPitching(pr != null && pr.getIp() > 0.0 ? this.formatPitching(this.eventRowToPitching(pr)) : new HashMap());
                dto.setFielding(fielding != null && fielding.getGp() > 0 ? this.formatFielding(fielding) : new HashMap());
                list.add(dto);
            }
            list.sort(Comparator.comparing(PlayerStatsByEventDTO::getSeason).reversed().thenComparing(PlayerStatsByEventDTO::getEventId, Comparator.reverseOrder()));
            return list;
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error("getPlayerStatsBySeason failed for playerId={}", (Object)playerId, (Object)e);
            return List.of();
        }
    }

    /**
     * 驾驶舱赛事下拉：按球员（可选球队）聚合赛事、代表球队与最后一场比赛日期。
     * <p>{@code teamId} 为空时统计全部代表球队，非空时只统计该队；只计入排行的比赛。
     * 返回按最后一场倒序、同日期按赛事名升序，球队聚合结果解析为数组。</p>
     */
    public List<PlayerEventSummaryDTO> getPlayerEventSummaries(Long playerId, Long teamId, String gameMode) {
        if (playerId == null) {
            return List.of();
        }
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            List<PlayerEventSummaryDTO> rows = this.playerStatsMapper.selectPlayerEventSummaries(playerId, Long.valueOf(tid), teamId, gm);
            if (rows == null || rows.isEmpty()) {
                return List.of();
            }
            ArrayList<PlayerEventSummaryDTO> list = new ArrayList<PlayerEventSummaryDTO>();
            for (PlayerEventSummaryDTO row : rows) {
                row.setTeamIdList(StatsService.parseTeamIds(row.getTeamIds()));
                row.setTeamNameList(StatsService.parseTeamNames(row.getTeamNames()));
                list.add(row);
            }
            // SQL 已排序，这里再兜底一次，避免不同数据库/null 排序差异影响下拉顺序
            list.sort(Comparator
                    .comparing(PlayerEventSummaryDTO::getLastGameday,
                            Comparator.nullsLast(Comparator.<String>reverseOrder()))
                    .thenComparing(PlayerEventSummaryDTO::getEventName,
                            Comparator.nullsLast(Comparator.<String>naturalOrder())));
            return list;
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error("getPlayerEventSummaries failed for playerId={}", (Object)playerId, (Object)e);
            return List.of();
        }
    }

    /**
     * 驾驶舱打击落点：球员在指定范围（可选球队/赛事集合、运动类型）内计入排行的比赛落点，
     * 按比赛日正序返回；失败时返回空列表，不阻塞驾驶舱。
     */
    public List<HitSprayPointRow> getPlayerHitSprays(Long playerId, Long tenantId, Long teamId,
            List<Long> eventIds, String gameMode) {
        if (playerId == null || tenantId == null) {
            return List.of();
        }
        try {
            List<Long> scopeEventIds = eventIds == null ? List.of()
                    : eventIds.stream().filter(Objects::nonNull).distinct().toList();
            List<HitSprayPointRow> rows = this.playerStatsMapper.selectPlayerHitSprays(
                    playerId, tenantId, teamId, scopeEventIds, StatsService.normalizeGameMode(gameMode));
            return rows == null ? List.of() : rows;
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error("getPlayerHitSprays failed for playerId={}", (Object)playerId, (Object)e);
            return List.of();
        }
    }

    private static List<Long> parseTeamIds(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        ArrayList<Long> ids = new ArrayList<Long>();
        for (String part : raw.split(",")) {
            String value = part.trim();
            if (value.isEmpty()) {
                continue;
            }
            try {
                ids.add(Long.valueOf(value));
            }
            catch (NumberFormatException e) {
                // 忽略非数字片段，赛事下拉不因脏数据整体失败
            }
        }
        return ids;
    }

    private static List<String> parseTeamNames(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        ArrayList<String> names = new ArrayList<String>();
        for (String part : raw.split(",")) {
            String name = part.trim();
            if (!name.isEmpty()) {
                names.add(name);
            }
        }
        return names;
    }

    public List<PlayerGameLogEntryDTO> getPlayerGameLog(Long playerId, int limit, String gameMode) {
        return this.loadGameLog(playerId, limit, gameMode, false);
    }

    /** 个人驾驶舱趋势/排名用：只取参与排名的比赛（与统计口径一致：计入排行且仅正式赛事）。 */
    public List<PlayerGameLogEntryDTO> getPlayerGameLogForRanking(Long playerId, int limit, String gameMode) {
        return this.loadGameLog(playerId, limit, gameMode, true);
    }

    /** 生涯里程碑用：读取全部计入排行的比赛，不做 100 场截断。 */
    public List<PlayerGameLogEntryDTO> getPlayerGameLogForMilestones(Long playerId, String gameMode) {
        return this.loadGameLog(playerId, null, gameMode, true);
    }

    /**
     * 驾驶舱表现/战报用：先按球队/赛事集合过滤再取最近 {@code limit} 场。
     * <p>{@code teamId}/{@code eventIds} 为空表示不限制该维度（全部球队/生涯）；
     * {@code rankingOnly=true} 只取计入排行的比赛且仅正式赛事（event_scope=official），与生涯合计
     * 同口径（PR #812 评审 Major 1：私人比赛不计入公开生涯里程碑）；false 为展示口径（D2 豁免：
     * 仅跳过 include_stats_in_ranking 过滤，Issue #770 起仍恒排除 team_private、仅 official 赛事）。</p>
     */
    public List<PlayerGameLogEntryDTO> getPlayerGameLogForScope(Long playerId, Long teamId,
            List<Long> eventIds, int limit, String gameMode, boolean rankingOnly) {
        if (playerId == null || limit <= 0) {
            return List.of();
        }
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            Integer queryLimit = Integer.valueOf(Math.min(limit, 100));
            List<Long> scopeEventIds = eventIds == null ? List.of()
                    : eventIds.stream().filter(Objects::nonNull).distinct().toList();
            List<Map<String, Object>> rows = this.playerStatsMapper.selectGameLogForScope(
                    playerId, Long.valueOf(tid), teamId, scopeEventIds, queryLimit, gm, rankingOnly);
            return this.toGameLogEntries(rows);
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error(
                    "getPlayerGameLogForScope failed for playerId={}, teamId={}, eventIds={}",
                    (Object)playerId, (Object)teamId, (Object)eventIds, (Object)e);
            return List.of();
        }
    }

    private List<PlayerGameLogEntryDTO> loadGameLog(Long playerId, Integer limit, String gameMode, boolean rankingOnly) {
        if (playerId == null || (limit != null && limit <= 0)) {
            return List.of();
        }
        try {
            long tid = this.resolveTenantId();
            String gm = StatsService.normalizeGameMode(gameMode);
            Integer queryLimit = limit == null ? null : Integer.valueOf(Math.min(limit, 100));
            List<Map<String, Object>> rows = this.playerStatsMapper.selectGameLog(playerId, Long.valueOf(tid), queryLimit, gm, rankingOnly);
            return this.toGameLogEntries(rows);
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error("getPlayerGameLog failed for playerId={}", (Object)playerId, (Object)e);
            return List.of();
        }
    }

    /**
     * Issue #770：MY TEAM 私人纪录专属日志——只取 team_private 赛事中该球员代表该队的比赛，
     * 不过滤 include_stats_in_ranking（私人快录比赛默认不计排行仍须展示）。
     * <p>{@code limit} 非 null 时 &lt;=0 直接返回空列表（照 {@link #loadGameLog} 风格）、上限 100
     * （缺省值由调用方归一）；异常照 {@link #loadGameLog} 风格返回空列表。</p>
     */
    public List<PlayerGameLogEntryDTO> getTeamPrivatePlayerGameLog(Long tenantId, Long teamId,
            Long playerId, Integer limit, String gameMode) {
        if (tenantId == null || teamId == null || playerId == null) {
            return List.of();
        }
        if (limit != null && limit <= 0) {
            return List.of();
        }
        try {
            String gm = StatsService.normalizeGameMode(gameMode);
            Integer queryLimit = limit == null ? null : Integer.valueOf(Math.min(limit, 100));
            List<Map<String, Object>> rows = this.playerStatsMapper.selectPrivatePlayerGameLog(
                    tenantId, teamId, playerId, queryLimit, gm);
            return this.toGameLogEntries(rows);
        }
        catch (Exception e) {
            LoggerFactory.getLogger(StatsService.class).error(
                    "getTeamPrivatePlayerGameLog failed for tenantId={}, teamId={}, playerId={}",
                    tenantId, teamId, playerId, e);
            return List.of();
        }
    }

    private List<PlayerGameLogEntryDTO> toGameLogEntries(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        ArrayList<PlayerGameLogEntryDTO> list = new ArrayList<PlayerGameLogEntryDTO>();
        for (Map<String, Object> row : rows) {
            PlayerGameLogEntryDTO dto = new PlayerGameLogEntryDTO();
            dto.setGameId(StatsService.getLong(row, "gameId"));
            dto.setEventId(StatsService.getLong(row, "eventId"));
            dto.setGameday(StatsService.strVal(row, "gameday"));
            dto.setEventName(StatsService.strVal(row, "eventName"));
            dto.setHomeTeamId(StatsService.getLong(row, "homeTeamId"));
            dto.setAwayTeamId(StatsService.getLong(row, "awayTeamId"));
            dto.setHomeScore(Integer.valueOf(StatsService.getInt(row, "homeScore")));
            dto.setAwayScore(Integer.valueOf(StatsService.getInt(row, "awayScore")));
            dto.setTeamId(StatsService.getLong(row, "teamId"));
            dto.setTeamName(StatsService.strVal(row, "teamName"));
            Object isHome = StatsService.mapGet(row, "isHome");
            dto.setIsHome(Boolean.valueOf(isHome instanceof Boolean ? (Boolean)isHome : isHome instanceof Number && ((Number)isHome).intValue() != 0));
            dto.setBatting(this.formatBatting(this.mapToBatting(row)));
            dto.setPitching(this.formatPitching(this.mapToPitching(row)));
            dto.setFielding(this.formatFielding(this.mapToFielding(row)));
            list.add(dto);
        }
        return list;
    }

    private static Object mapGet(Map<String, Object> m, String key) {
        if (m == null || key == null) {
            return null;
        }
        if (m.containsKey(key)) {
            return m.get(key);
        }
        Object v = m.get(key.toLowerCase(Locale.ROOT));
        if (v != null) {
            return v;
        }
        String normalizedTarget = key.replaceAll("[^A-Za-z0-9]", "").toLowerCase(Locale.ROOT);
        for (Map.Entry<String, Object> e : m.entrySet()) {
            String nk;
            String k = e.getKey();
            if (k == null || !normalizedTarget.equals(nk = k.replaceAll("[^A-Za-z0-9]", "").toLowerCase(Locale.ROOT))) continue;
            return e.getValue();
        }
        return null;
    }

    private static String strVal(Map<String, Object> m, String key) {
        Object v = StatsService.mapGet(m, (String)key);
        return v == null ? null : v.toString();
    }

    private static Long getLong(Map<String, Object> m, String key) {
        Object v = StatsService.mapGet(m, (String)key);
        if (v == null) {
            return null;
        }
        if (v instanceof Number) {
            return ((Number)v).longValue();
        }
        try {
            return Long.parseLong(v.toString());
        }
        catch (NumberFormatException e) {
            return null;
        }
    }

    private static int getInt(Map<String, Object> m, String key) {
        Object v = StatsService.mapGet(m, (String)key);
        if (v == null) {
            return 0;
        }
        if (v instanceof Number) {
            return ((Number)v).intValue();
        }
        try {
            return Integer.parseInt(v.toString());
        }
        catch (NumberFormatException e) {
            return 0;
        }
    }

    private static double getDouble(Map<String, Object> m, String key) {
        Object v = StatsService.mapGet(m, (String)key);
        if (v == null) {
            return 0.0;
        }
        if (v instanceof Number) {
            return ((Number)v).doubleValue();
        }
        try {
            return Double.parseDouble(v.toString());
        }
        catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private PlayerStatsDTO.Batting eventRowToBatting(EventStatRow r) {
        PlayerStatsDTO.Batting b = new PlayerStatsDTO.Batting();
        b.setGp(r.getGp());
        b.setPa(r.getPa());
        b.setAb(r.getAb());
        b.setR(r.getR());
        b.setH(r.getH());
        b.setRbi(r.getRbi());
        b.setHr(r.getHr());
        b.setInsideParkHr(r.getInsideParkHr());
        b.setSb(r.getSb());
        b.setBbHp(r.getBbHp());
        b.setSo(r.getSo());
        b.setDoubles(r.getDoubles());
        b.setTriples(r.getTriples());
        b.setE(r.getE());
        b.setGdp(r.getGdp());
        b.setSh(r.getSh());
        b.setSf(r.getSf());
        b.setBb(r.getBb());
        b.setIbb(r.getIbb());
        b.setHbp(r.getHbp());
        b.setIo(r.getIo());
        b.setCs(r.getCs());
        return b;
    }

    private PlayerStatsDTO.Pitching eventRowToPitching(EventStatRow r) {
        PlayerStatsDTO.Pitching p = new PlayerStatsDTO.Pitching();
        p.setGp(r.getGp());
        p.setIp(r.getIp());
        p.setOutsRecorded(r.getOutsRecorded());
        p.setEr(r.getEr());
        p.setUnearnedR(r.getUnearnedR());
        p.setPendingR(r.getPendingR());
        p.setPitchH(r.getPitchH());
        p.setPitchDoubles(r.getPitchDoubles());
        p.setPitchTriples(r.getPitchTriples());
        p.setPitchBbHp(r.getPitchBbHp());
        p.setPitchSo(r.getPitchSo());
        p.setPitchHr(r.getPitchHr());
        p.setPitchInsideParkHr(r.getPitchInsideParkHr());
        p.setPitchSh(r.getPitchSh());
        p.setPitchSf(r.getPitchSf());
        p.setGs(r.getGs());
        p.setSvo(r.getSvo());
        p.setCg(r.getCg());
        p.setPg(r.getPg());
        p.setW(r.getW());
        p.setL(r.getL());
        p.setSv(r.getSv());
        p.setHld(r.getHld());
        p.setPitchPa(r.getPitchPa());
        p.setPitchBf(r.getPitchBf());
        p.setPitchAb(r.getPitchAb());
        p.setNp(r.getNp());
        p.setPitchBb(r.getPitchBb());
        p.setPitchIbb(r.getPitchIbb());
        p.setPitchHbp(r.getPitchHbp());
        p.setPitchIo(r.getPitchIo());
        p.setPickoffAttempts(r.getPickoffAttempts());
        p.setWp(r.getWp());
        p.setBk(r.getBk());
        p.setPitchR(r.getPitchR());
        p.setGo(r.getGo());
        p.setFo(r.getFo());
        return p;
    }

    private PlayerStatsDTO.Fielding eventRowToFielding(EventStatRow r) {
        PlayerStatsDTO.Fielding f = new PlayerStatsDTO.Fielding();
        f.setGp(r.getGp());
        f.setInn(StatsFormatUtil.normalizeBaseballIp((double)r.getInn()));
        f.setTc(r.getTc());
        f.setPo(r.getPo());
        f.setA(r.getA());
        f.setE(r.getE());
        f.setDp(r.getDp());
        f.setPb(r.getPb());
        f.setCatcherCs(r.getCatcherCs());
        f.setCatcherSb(r.getCatcherSb());
        return f;
    }

    private PlayerStatsDTO.Batting mapToBatting(Map<String, Object> row) {
        PlayerStatsDTO.Batting b = new PlayerStatsDTO.Batting();
        b.setGp(1);
        b.setPa(StatsService.getInt(row, "pa"));
        b.setAb(StatsService.getInt(row, "ab"));
        b.setR(StatsService.getInt(row, "r"));
        b.setH(StatsService.getInt(row, "h"));
        b.setRbi(StatsService.getInt(row, "rbi"));
        b.setHr(StatsService.getInt(row, "hr"));
        b.setInsideParkHr(StatsService.getInt(row, "insideParkHr"));
        b.setSb(StatsService.getInt(row, "sb"));
        b.setBbHp(StatsService.getInt(row, "bbHp"));
        b.setSo(StatsService.getInt(row, "so"));
        b.setDoubles(StatsService.getInt(row, "doubles"));
        b.setTriples(StatsService.getInt(row, "triples"));
        b.setE(StatsService.getInt(row, "e"));
        b.setGdp(StatsService.getInt(row, "gdp"));
        b.setSh(StatsService.getInt(row, "sh"));
        b.setSf(StatsService.getInt(row, "sf"));
        b.setBb(StatsService.getInt(row, "bb"));
        b.setIbb(StatsService.getInt(row, "ibb"));
        b.setHbp(StatsService.getInt(row, "hbp"));
        b.setIo(StatsService.getInt(row, "io"));
        b.setCs(StatsService.getInt(row, "cs"));
        return b;
    }

    private PlayerStatsDTO.Pitching mapToPitching(Map<String, Object> row) {
        PlayerStatsDTO.Pitching p = new PlayerStatsDTO.Pitching();
        p.setGp(StatsService.getInt(row, "isPitcher") != 0 ? 1 : 0);
        p.setIp(StatsService.getDouble(row, "ip"));
        p.setOutsRecorded(StatsService.getInt(row, "outsRecorded"));
        p.setEr(StatsService.getInt(row, "er"));
        p.setUnearnedR(StatsService.getInt(row, "unearnedR"));
        p.setPendingR(StatsService.getInt(row, "pendingR"));
        p.setPitchH(StatsService.getInt(row, "pitchH"));
        p.setPitchDoubles(StatsService.getInt(row, "pitchDoubles"));
        p.setPitchTriples(StatsService.getInt(row, "pitchTriples"));
        p.setPitchBbHp(StatsService.getInt(row, "pitchBbHp"));
        p.setPitchSo(StatsService.getInt(row, "pitchSo"));
        p.setPitchHr(StatsService.getInt(row, "pitchHr"));
        p.setPitchInsideParkHr(StatsService.getInt(row, "pitchInsideParkHr"));
        p.setPitchSh(StatsService.getInt(row, "pitchSh"));
        p.setPitchSf(StatsService.getInt(row, "pitchSf"));
        p.setGs(StatsService.getInt(row, "gs"));
        p.setSvo(StatsService.getInt(row, "svo"));
        p.setCg(StatsService.getInt(row, "cg"));
        p.setPg(StatsService.getInt(row, "pg"));
        p.setW(StatsService.getInt(row, "w"));
        p.setL(StatsService.getInt(row, "l"));
        p.setSv(StatsService.getInt(row, "sv"));
        p.setHld(StatsService.getInt(row, "hld"));
        p.setPitchPa(StatsService.getInt(row, "pitchPa"));
        p.setPitchBf(StatsService.getInt(row, "pitchBf"));
        p.setPitchAb(StatsService.getInt(row, "pitchAb"));
        p.setNp(StatsService.getInt(row, "np"));
        p.setPitchBb(StatsService.getInt(row, "pitchBb"));
        p.setPitchIbb(StatsService.getInt(row, "pitchIbb"));
        p.setPitchHbp(StatsService.getInt(row, "pitchHbp"));
        p.setPitchIo(StatsService.getInt(row, "pitchIo"));
        p.setPickoffAttempts(StatsService.getInt(row, "pickoffAttempts"));
        p.setWp(StatsService.getInt(row, "wp"));
        p.setBk(StatsService.getInt(row, "bk"));
        p.setPitchR(StatsService.getInt(row, "pitchR"));
        p.setGo(StatsService.getInt(row, "go"));
        p.setFo(StatsService.getInt(row, "fo"));
        return p;
    }

    private PlayerStatsDTO.Fielding mapToFielding(Map<String, Object> row) {
        PlayerStatsDTO.Fielding f = new PlayerStatsDTO.Fielding();
        int tc = StatsService.getInt(row, "tc");
        int po = StatsService.getInt(row, "po");
        int a = StatsService.getInt(row, "a");
        int e = StatsService.getInt(row, "e");
        int dp = StatsService.getInt(row, "dp");
        int pb = StatsService.getInt(row, "pb");
        int catcherCs = StatsService.getInt(row, "catcherCs");
        int catcherSb = StatsService.getInt(row, "catcherSb");
        double defInn = StatsFormatUtil.normalizeBaseballIp((double)StatsService.getDouble(row, "defInn"));
        f.setGp(tc > 0 || po > 0 || a > 0 || e > 0 || dp > 0 || pb > 0
                || catcherCs > 0 || catcherSb > 0 || defInn > 0.0 ? 1 : 0);
        f.setInn(defInn);
        f.setTc(tc > 0 ? tc : po + a + e);
        f.setPo(po);
        f.setA(a);
        f.setE(e);
        f.setDp(dp);
        f.setPb(pb);
        f.setCatcherCs(catcherCs);
        f.setCatcherSb(catcherSb);
        return f;
    }

    private static int obpWalksNumerator(PlayerStatsDTO.Batting b) {
        int hbp;
        int bb = b.getBb();
        int split = bb + (hbp = b.getHbp());
        if (split > 0) {
            return split;
        }
        return b.getBbHp();
    }

    private static int whipWalksNumerator(PlayerStatsDTO.Pitching p) {
        if (p.getPitchBb() + p.getPitchHbp() > 0) {
            return p.getPitchBb();
        }
        return Math.max(0, p.getPitchBbHp() - p.getPitchHbp());
    }

    private Map<String, Object> formatBatting(PlayerStatsDTO.Batting b) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        if (b == null) {
            return m;
        }
        int ab = b.getAb();
        int pa = b.getPa();
        int h = b.getH();
        int doubles = b.getDoubles();
        int triples = b.getTriples();
        int hr = b.getHr();
        int insideParkHr = b.getInsideParkHr();
        int sb = b.getSb();
        int cs = b.getCs();
        int singles = Math.max(0, h - doubles - triples - hr - insideParkHr);
        int tb = singles + doubles * 2 + triples * 3 + hr * 4 + insideParkHr * 4;
        m.put("gp", b.getGp());
        m.put("pa", pa);
        m.put("ab", ab);
        m.put("r", b.getR());
        m.put("h", h);
        m.put("rbi", b.getRbi());
        m.put("hr", hr);
        m.put("insideParkHr", b.getInsideParkHr());
        m.put("sb", sb);
        m.put("bbHp", b.getBbHp());
        m.put("so", b.getSo());
        m.put("doubles", doubles);
        m.put("triples", triples);
        m.put("e", b.getE());
        m.put("gdp", b.getGdp());
        m.put("sh", b.getSh());
        m.put("sf", b.getSf());
        m.put("bb", b.getBb());
        m.put("ibb", b.getIbb());
        m.put("hbp", b.getHbp());
        m.put("io", b.getIo());
        m.put("cs", cs);
        m.put("singles", singles);
        m.put("tb", tb);
        int walksForObp = StatsService.obpWalksNumerator((PlayerStatsDTO.Batting)b);
        int obpDenominator = ab + walksForObp + b.getSf();
        double obp = obpDenominator > 0 ? (double)(h + walksForObp) / (double)obpDenominator : 0.0;
        m.put("avg", ab > 0 ? StatsFormatUtil.fmtAvg((double)((double)h / (double)ab)) : "0");
        m.put("obp", obpDenominator > 0 ? StatsFormatUtil.fmtAvg(obp) : "0");
        m.put("slg", ab > 0 ? StatsFormatUtil.fmtAvg((double)((double)tb / (double)ab)) : "0");
        m.put("ops", ab > 0 && obpDenominator > 0 ? StatsFormatUtil.fmtDecimal(obp + (double)tb / (double)ab, (int)3) : "0");
        m.put("sbPct", sb + cs > 0 ? StatsFormatUtil.fmtPct((Double)(100.0 * (double)sb / (double)(sb + cs))) : "0");
        return m;
    }

    private Map<String, Object> formatPitching(PlayerStatsDTO.Pitching p) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        if (p == null) {
            return m;
        }
        double ip = p.getIp();
        // 規範 §7：ERA = ER × 27 ÷ outs（以出局數計算，避免 Double 精度問題）
        int outs = p.getOutsRecorded() > 0 ? p.getOutsRecorded() : StatsFormatUtil.baseballIpToOuts(ip);
        // IP 展示与 ERA/WHIP 同源：有权威出局数时由 outs 反推，避免两者不一致
        m.put("ip", outs > 0 ? StatsFormatUtil.baseballOutsToIp(outs) : ip);
        m.put("gp", p.getGp());
        m.put("er", p.getEr());
        m.put("unearnedR", p.getUnearnedR());
        m.put("pendingR", p.getPendingR());
        m.put("pitchH", p.getPitchH());
        m.put("pitchDoubles", p.getPitchDoubles());
        m.put("pitchTriples", p.getPitchTriples());
        m.put("pitchBbHp", p.getPitchBbHp());
        m.put("pitchSo", p.getPitchSo());
        m.put("pitchHr", p.getPitchHr());
        m.put("pitchInsideParkHr", p.getPitchInsideParkHr());
        m.put("pitchSh", p.getPitchSh());
        m.put("pitchSf", p.getPitchSf());
        m.put("gs", p.getGs());
        m.put("svo", p.getSvo());
        m.put("cg", p.getCg());
        m.put("pg", p.getPg());
        m.put("w", p.getW());
        m.put("l", p.getL());
        m.put("sv", p.getSv());
        m.put("hld", p.getHld());
        m.put("pitchPa", p.getPitchPa());
        m.put("pitchBf", p.getPitchBf());
        m.put("np", p.getNp());
        m.put("pitchBb", p.getPitchBb());
        m.put("pitchIbb", p.getPitchIbb());
        m.put("pitchHbp", p.getPitchHbp());
        m.put("pitchIo", p.getPitchIo());
        m.put("pickoffAttempts", p.getPickoffAttempts());
        m.put("wp", p.getWp());
        m.put("bk", p.getBk());
        m.put("pitchR", p.getPitchR());
        m.put("go", p.getGo());
        m.put("fo", p.getFo());
        double ipDec = outs / 3.0;
        int walksForWhip = StatsService.whipWalksNumerator(p);
        m.put("whip", outs > 0 ? StatsFormatUtil.fmtDecimal((double)(p.getPitchH() + walksForWhip) / ipDec, 2) : "0");
        m.put("era", outs > 0 ? StatsFormatUtil.fmtDecimal(27.0 * (double)p.getEr() / (double)outs, 2) : "0");
        m.put("goFo", p.getFo() > 0 ? StatsFormatUtil.fmtDecimal((double)((double)p.getGo() / (double)p.getFo()), (int)2) : "-");
        m.put("pitchAb", p.getPitchAb());
        return m;
    }

    private Map<String, Object> formatFielding(PlayerStatsDTO.Fielding f) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        if (f == null) {
            return m;
        }
        int tc = f.getTc();
        m.put("gp", f.getGp());
        m.put("inn", StatsFormatUtil.normalizeBaseballIp((double)f.getInn()));
        m.put("tc", tc);
        m.put("po", f.getPo());
        m.put("a", f.getA());
        m.put("e", f.getE());
        m.put("dp", f.getDp());
        m.put("pb", f.getPb());
        m.put("catcherCs", f.getCatcherCs());
        m.put("catcherSb", f.getCatcherSb());
        m.put("tcPct", tc > 0 ? StatsFormatUtil.fmtPct((Double)(100.0 * (double)(f.getPo() + f.getA()) / (double)tc)) : "0");
        return m;
    }

    private static String normalizeLeaderKeyword(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static String normalizeHomeAway(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim().toLowerCase(Locale.ROOT);
        if ("home".equals(t) || "away".equals(t)) {
            return t;
        }
        return null;
    }

    private static String normalizeHand(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim().toUpperCase(Locale.ROOT);
        if ("L".equals(t) || "R".equals(t) || "S".equals(t)) {
            return t;
        }
        return null;
    }

    private static String normalizeGameMode(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim().toUpperCase(Locale.ROOT);
        if ("BASEBALL".equals(t) || "SOFTBALL".equals(t)) {
            return t;
        }
        return null;
    }

    private static int normalizePage(int page) {
        return Math.max(1, page);
    }

    private static int normalizePageSize(int pageSize) {
        return Math.min(500, Math.max(1, pageSize));
    }

    private static String normalizeTeamSortOrder(String sortOrder, String defaultDir) {
        if (sortOrder != null && sortOrder.toLowerCase(Locale.ROOT).startsWith("asc")) {
            return "ASC";
        }
        if (sortOrder != null && sortOrder.toLowerCase(Locale.ROOT).startsWith("desc")) {
            return "DESC";
        }
        return defaultDir;
    }

    private static String teamBattingOrderBy(String sortProp, String sortOrder) {
        String p = sortProp == null ? "ops" : sortProp.trim();
        String d = StatsService.normalizeTeamSortOrder((String)sortOrder, "DESC");
        Set<String> allow = Set.of("teamId", "teamName", "gp", "pa", "ab", "r", "h", "rbi", "doubles", "triples", "hr", "insideParkHr", "gdp", "sh", "sf", "sb", "cs", "so", "bb", "ibb", "hbp", "io", "tb", "avg", "obp", "slg", "ops");
        if (!allow.contains(p)) {
            p = "ops";
            d = "DESC";
        }
        String primary = switch (p) {
            case "ops" -> "CASE WHEN (q.obp + q.slg) IS NULL THEN 1 ELSE 0 END, (q.obp + q.slg) " + d;
            case "teamName" -> "q.teamname " + d;
            case "teamId" -> "q.teamid " + d;
            default -> "q." + p + " " + d;
        };
        return primary + ", q.teamid ASC";
    }

    private static String teamPitchingOrderBy(String sortProp, String sortOrder) {
        String p = sortProp == null ? "era" : sortProp.trim();
        String d = StatsService.normalizeTeamSortOrder((String)sortOrder, "ASC");
        Set<String> allow = Set.of("teamId", "teamName", "gp", "gs", "w", "l", "sv", "hld", "ip", "whip", "era", "pitchBf", "np", "pitchH", "pitchDoubles", "pitchTriples", "pitchHr", "pitchInsideParkHr", "pitchSh", "pitchSf", "pitchBb", "pitchIbb", "pitchHbp", "pitchIo", "pitchSo", "wp", "bk", "pitchR", "er");
        if (!allow.contains(p)) {
            p = "era";
            d = "ASC";
        }
        String primary = switch (p) {
            case "teamName" -> "q.teamname " + d;
            case "teamId" -> "q.teamid " + d;
            default -> "q." + p + " " + d;
        };
        return primary + ", q.teamid ASC";
    }

    private static String teamFieldingOrderBy(String sortProp, String sortOrder) {
        String p = sortProp == null ? "tcPct" : sortProp.trim();
        String d = StatsService.normalizeTeamSortOrder((String)sortOrder, "DESC");
        Set<String> allow = Set.of("teamId", "teamName", "gp", "gs", "inn", "tc", "po", "a", "e", "dp", "pb", "catcherCs", "catcherSb", "tcPct");
        if (!allow.contains(p)) {
            p = "tcPct";
            d = "DESC";
        }
        String primary = switch (p) {
            case "teamName" -> "q.teamname " + d;
            case "teamId" -> "q.teamid " + d;
            default -> "q." + p + " " + d;
        };
        return primary + ", q.teamid ASC";
    }

    public PageResult<Map<String, Object>> getBattingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        // Issue #763：旧签名（无大区参数）保持缺省上榜条件语义 true
        return this.getBattingLeaders(eventId, eventIds, years, teamIds, playerKeyword, position, homeAway, batterHand, pitcherHand, gameMode, page, pageSize, sortProp, sortOrder, null, null, true);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。
     *  Issue #763：{@code applyQualification=false} 去掉打击榜资格线（保留有打击统计记录的基础过滤，见 Mapper）。 */
    public PageResult<Map<String, Object>> getBattingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode, boolean applyQualification) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getBattingLeaders(eventId, eventIds, years, scoped, playerKeyword, position, homeAway, batterHand, pitcherHand, gameMode, page, pageSize, sortProp, sortOrder, applyQualification);
    }

    public PageResult<Map<String, Object>> getBattingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder, boolean applyQualification) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String kw = StatsService.normalizeLeaderKeyword(playerKeyword);
        String pos = StatsService.normalizeLeaderKeyword(position);
        String ha = StatsService.normalizeHomeAway(homeAway);
        String bh = StatsService.normalizeHand(batterHand);
        String ph = StatsService.normalizeHand(pitcherHand);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsLeadersOrderBy.batting(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countBattingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm, Boolean.valueOf(applyQualification));
        List<BattingLeaderDTO> rows = this.statsLeadersMapper.selectBattingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm, Boolean.valueOf(applyQualification), orderBy, ps, offset);
        int maxScheduledGames = this.statsLeadersMapper.selectMaxTeamScheduledGames(Long.valueOf(tid), eventId, eventIds, years, gm);
        LinkedHashMap<String, Object> meta = new LinkedHashMap<>();
        meta.put("qualification", LeaderQualification.battingMeta((int)maxScheduledGames));
        return PageResult.of(rows.stream().map(arg_0 -> this.toBattingLeaderMap(arg_0)).collect(Collectors.toList()), (long)total, meta);
    }

    public PageResult<Map<String, Object>> getPitchingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        // Issue #763：旧签名（无大区参数）保持缺省上榜条件语义 true
        return this.getPitchingLeaders(eventId, eventIds, years, teamIds, playerKeyword, position, homeAway, batterHand, pitcherHand, gameMode, page, pageSize, sortProp, sortOrder, null, null, true);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。
     *  Issue #763：{@code applyQualification=false} 去掉投球榜资格线（保留 ip>0 / outs>0 基础过滤，见 Mapper）。 */
    public PageResult<Map<String, Object>> getPitchingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode, boolean applyQualification) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getPitchingLeaders(eventId, eventIds, years, scoped, playerKeyword, position, homeAway, batterHand, pitcherHand, gameMode, page, pageSize, sortProp, sortOrder, applyQualification);
    }

    public PageResult<Map<String, Object>> getPitchingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder, boolean applyQualification) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String kw = StatsService.normalizeLeaderKeyword(playerKeyword);
        String pos = StatsService.normalizeLeaderKeyword(position);
        String ha = StatsService.normalizeHomeAway(homeAway);
        String bh = StatsService.normalizeHand(batterHand);
        String ph = StatsService.normalizeHand(pitcherHand);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsLeadersOrderBy.pitching(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countPitchingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm, Boolean.valueOf(applyQualification));
        List<PitchingLeaderDTO> rows = this.statsLeadersMapper.selectPitchingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm, Boolean.valueOf(applyQualification), orderBy, ps, offset);
        int maxScheduledGames = this.statsLeadersMapper.selectMaxTeamScheduledGames(Long.valueOf(tid), eventId, eventIds, years, gm);
        LinkedHashMap<String, Object> meta = new LinkedHashMap<>();
        meta.put("qualification", LeaderQualification.pitchingMeta((int)maxScheduledGames));
        return PageResult.of(rows.stream().map(arg_0 -> this.toPitchingLeaderMap(arg_0)).collect(Collectors.toList()), (long)total, meta);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页（保留 minOuts 元数据）。 */
    public PageResult<Map<String, Object>> getFieldingPositionLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds,
            String playerKeyword, String position, String homeAway, String gameMode, Integer minOuts, int page, int pageSize, String sortProp, String sortOrder,
            String region, String provinceAdcode) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            LinkedHashMap<String, Object> meta = new LinkedHashMap<>();
            meta.put("minOuts", Integer.valueOf(StatsService.normalizePositionMinOuts(minOuts)));
            return PageResult.of(List.of(), 0L, meta);
        }
        return this.getFieldingPositionLeaders(eventId, eventIds, years, scoped, playerKeyword, position, homeAway, gameMode, minOuts, page, pageSize, sortProp, sortOrder);
    }

    /** 位置守备榜 minOuts 归一：缺省为守备位置标准线（9）、下限 0、上限 999（与基路径一致）。 */
    private static int normalizePositionMinOuts(Integer minOuts) {
        return minOuts == null ? LeaderQualification.FIELDING_POSITION_MIN_OUTS : Math.max(0, Math.min(999, minOuts));
    }

    /** 按位置守备榜（#478 P2）：player × position 聚合 GP/GS/INN；outs 换算棒球局数。
     *  Issue #763：minOuts=0 关闭上榜门槛；行 qualified 恒按标准线（9 出局）判定。 */
    public PageResult<Map<String, Object>> getFieldingPositionLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds,
            String playerKeyword, String position, String homeAway, String gameMode, Integer minOuts, int page, int pageSize, String sortProp, String sortOrder) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String kw = StatsService.normalizeLeaderKeyword((String)playerKeyword);
        String pos = StatsService.normalizeLeaderKeyword((String)position);
        String ha = StatsService.normalizeHomeAway((String)homeAway);
        String gm = StatsService.normalizeGameMode((String)gameMode);
        int min = StatsService.normalizePositionMinOuts(minOuts);
        String orderBy = StatsLeadersOrderBy.fieldingPositions((String)sortProp, (String)sortOrder);
        long total = this.statsLeadersMapper.countFieldingPositionLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, gm, Integer.valueOf(min), Integer.valueOf(LeaderQualification.FIELDING_POSITION_MIN_OUTS));
        List<Map<String, Object>> rows = this.statsLeadersMapper.selectFieldingPositionLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, gm, Integer.valueOf(min), Integer.valueOf(LeaderQualification.FIELDING_POSITION_MIN_OUTS), orderBy, ps, offset);
        List<Map<String, Object>> out = rows.stream().map(this::toFieldingPositionLeaderMap).collect(Collectors.toList());
        LinkedHashMap<String, Object> meta = new LinkedHashMap<>();
        meta.put("minOuts", Integer.valueOf(min));
        return PageResult.of(out, (long)total, meta);
    }

    private Map<String, Object> toFieldingPositionLeaderMap(Map<String, Object> d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        long playerId = Optional.ofNullable(StatsService.getLong(d, "playerId")).orElse(0L);
        long teamId = Optional.ofNullable(StatsService.getLong(d, "teamId")).orElse(0L);
        m.put("playerId", Long.valueOf(playerId));
        m.put("playerName", Optional.ofNullable(StatsService.strVal(d, "playerName")).orElse("#" + playerId));
        m.put("teamId", Long.valueOf(teamId));
        m.put("teamName", Optional.ofNullable(StatsService.strVal(d, "teamName")).orElse("球队#" + teamId));
        m.put("position", StatsService.strVal(d, "position"));
        m.put("gp", Integer.valueOf(StatsService.getInt(d, "gp")));
        m.put("gs", Integer.valueOf(StatsService.getInt(d, "gs")));
        int outs = StatsService.getInt(d, "outs");
        m.put("inn", StatsFormatUtil.baseballOutsToIp(outs));
        int po = StatsService.getInt(d, "po");
        int a = StatsService.getInt(d, "a");
        int e = StatsService.getInt(d, "e");
        int tc = po + a + e;
        m.put("po", Integer.valueOf(po));
        m.put("a", Integer.valueOf(a));
        m.put("e", Integer.valueOf(e));
        m.put("dp", Integer.valueOf(StatsService.getInt(d, "dp")));
        m.put("pb", Integer.valueOf(StatsService.getInt(d, "pb")));
        m.put("catcherCs", Integer.valueOf(StatsService.getInt(d, "catcherCs")));
        m.put("catcherSb", Integer.valueOf(StatsService.getInt(d, "catcherSb")));
        m.put("tc", Integer.valueOf(tc));
        m.put("tcPct", tc > 0 ? StatsFormatUtil.fmtPct((Double)(100.0 * (double)(po + a) / (double)tc)) : "0");
        m.put("qualified", Boolean.TRUE.equals(d.get("qualified")));
        return m;
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。 */
    public PageResult<Map<String, Object>> getFieldingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getFieldingLeaders(eventId, eventIds, years, scoped, playerKeyword, position, homeAway, batterHand, pitcherHand, gameMode, page, pageSize, sortProp, sortOrder);
    }

    public PageResult<Map<String, Object>> getFieldingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String playerKeyword, String position, String homeAway, String batterHand, String pitcherHand, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String kw = StatsService.normalizeLeaderKeyword(playerKeyword);
        String pos = StatsService.normalizeLeaderKeyword(position);
        String ha = StatsService.normalizeHomeAway(homeAway);
        String bh = StatsService.normalizeHand(batterHand);
        String ph = StatsService.normalizeHand(pitcherHand);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsLeadersOrderBy.fielding(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countFieldingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm);
        List<FieldingLeaderDTO> rows = this.statsLeadersMapper.selectFieldingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, kw, pos, ha, bh, ph, gm, orderBy, ps, offset);
        return PageResult.of(rows.stream().map(arg_0 -> this.toFieldingLeaderMap(arg_0)).collect(Collectors.toList()), (long)total);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。 */
    public PageResult<Map<String, Object>> getTeamBattingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getTeamBattingLeaders(eventId, eventIds, years, scoped, homeAway, gameMode, page, pageSize, sortProp, sortOrder);
    }

    public PageResult<Map<String, Object>> getTeamBattingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String ha = StatsService.normalizeHomeAway(homeAway);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsService.teamBattingOrderBy(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countTeamBattingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm);
        List<Map<String, Object>> rows = this.statsLeadersMapper.selectTeamBattingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm, orderBy, ps, offset);
        List<Map<String, Object>> out = rows.stream().map(arg_0 -> this.toTeamBattingLeaderMap(arg_0)).collect(Collectors.toList());
        return PageResult.of(out, (long)total);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。 */
    public PageResult<Map<String, Object>> getTeamPitchingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getTeamPitchingLeaders(eventId, eventIds, years, scoped, homeAway, gameMode, page, pageSize, sortProp, sortOrder);
    }

    public PageResult<Map<String, Object>> getTeamPitchingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String ha = StatsService.normalizeHomeAway(homeAway);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsService.teamPitchingOrderBy(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countTeamPitchingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm);
        List<Map<String, Object>> rows = this.statsLeadersMapper.selectTeamPitchingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm, orderBy, ps, offset);
        List<Map<String, Object>> out = rows.stream().map(arg_0 -> this.toTeamPitchingLeaderMap(arg_0)).collect(Collectors.toList());
        return PageResult.of(out, (long)total);
    }

    /** Issue #751 P2：带大区/省份过滤，与既有 {@code teamIds} 取交集；交集为空直接空页。 */
    public PageResult<Map<String, Object>> getTeamFieldingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder, String region, String provinceAdcode) {
        List<Long> scoped = StatsService.intersectTeamIds(teamIds, this.resolveRegionTeamIds(region, provinceAdcode));
        if (scoped != null && scoped.isEmpty()) {
            return PageResult.of(List.of(), 0L);
        }
        return this.getTeamFieldingLeaders(eventId, eventIds, years, scoped, homeAway, gameMode, page, pageSize, sortProp, sortOrder);
    }

    public PageResult<Map<String, Object>> getTeamFieldingLeaders(Long eventId, List<Long> eventIds, List<String> years, List<Long> teamIds, String homeAway, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String ha = StatsService.normalizeHomeAway(homeAway);
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsService.teamFieldingOrderBy(sortProp, sortOrder);
        long total = this.statsLeadersMapper.countTeamFieldingLeaders(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm);
        List<Map<String, Object>> rows = this.statsLeadersMapper.selectTeamFieldingLeadersPage(Long.valueOf(tid), eventId, eventIds, years, teamIds, ha, gm, orderBy, ps, offset);
        List<Map<String, Object>> out = rows.stream().map(arg_0 -> this.toTeamFieldingLeaderMap(arg_0)).collect(Collectors.toList());
        return PageResult.of(out, (long)total);
    }

    public PageResult<Map<String, Object>> getStandings(Long eventId, List<Long> eventIds, List<String> years, String gameMode, int page, int pageSize) {
        return this.getStandings(eventId, eventIds, years, gameMode, page, pageSize, null, null);
    }

    /**
     * 任務 #37：名冊全體球員數據（GET /team/{teamId}/player-stats）。
     *
     * <p>名冊以 {@code bs_player_team} 當前段判定（與 PlayerService.currentTeamSubquery 口徑一致），
     * 含完全無逐場紀錄者（數值 0）；不套排行資格線。{@code visibleTeamIds} 由控制器層
     * 依既有 scope 機制解析後傳入：null = 不限制；非 null 且不含 {@code teamId} → 直接空頁（不查庫）。</p>
     *
     * <p>任務 #67（数据边界一期）：{@code internalView} 上下文分流（管理上下文看全部：含私人賽事
     * 与不計排行比賽；門戶上下文僅正式賽事且計入排行）；響應 meta.statsScope 摘要（all/official）
     * 供前端來源標籤展示。</p>
     *
     * <p>任務 #806：statsScope 三態——顯式 "official" 僅正式賽事（管理上下文可切換），"private"
     * 僅私人賽事（API 層校驗僅管理上下文可達）；空時回落 #67 既有分流。meta.statsScope 依實際
     * 口徑回 all/official/private。</p>
     */
    public PageResult<Map<String, Object>> getTeamPlayerStats(Long teamId, List<Long> visibleTeamIds, boolean internalView, String statsScope, Long eventId, List<Long> eventIds, List<String> years, String gameMode, int page, int pageSize, String sortProp, String sortOrder) {
        if (teamId == null) {
            // PR #812 评审 Minor 4：早退路径同样携带 meta.statsScope（all/official），与 total==0 分支及《球队球员API》文档口径对齐
            return PageResult.of(List.of(), 0L, Map.of("statsScope", internalView ? "all" : "official"));
        }
        if (visibleTeamIds != null && !visibleTeamIds.contains(teamId)) {
            return PageResult.of(List.of(), 0L);
        }
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)page);
        int ps = StatsService.normalizePageSize((int)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String gm = StatsService.normalizeGameMode(gameMode);
        String orderBy = StatsService.teamPlayerStatsOrderBy(sortProp, sortOrder);
        // 任务 #806：mapper 层仅认 "private"（显式私人口径优先于 internalView）；meta 依实际口径回三态
        boolean privateScope = "private".equals(statsScope);
        String metaScope = privateScope ? "private" : (internalView ? "all" : "official");
        Map<String, Object> meta = Map.of("statsScope", metaScope);
        long total = this.statsLeadersMapper.countTeamPlayerStats(Long.valueOf(tid), teamId, eventId, eventIds, years, gm, internalView, privateScope ? "private" : null);
        if (total == 0L) {
            return PageResult.of(List.of(), 0L, meta);
        }
        List<Map<String, Object>> rows = this.statsLeadersMapper.selectTeamPlayerStatsPage(Long.valueOf(tid), teamId, eventId, eventIds, years, gm, internalView, privateScope ? "private" : null, orderBy, ps, offset);
        List<Map<String, Object>> out = rows == null ? List.of() : rows.stream().map(this::toTeamPlayerStatsMap).collect(Collectors.toList());
        return PageResult.of(out, (long)total, meta);
    }

    /** 名冊球員數據排序白名單：預設 playerId DESC（契約預設 sortOrder=desc），非法 prop 回退預設。 */
    private static String teamPlayerStatsOrderBy(String sortProp, String sortOrder) {
        String p = sortProp == null || sortProp.trim().isEmpty() ? "playerId" : sortProp.trim();
        String d = StatsService.normalizeTeamSortOrder((String)sortOrder, "DESC");
        Set<String> allow = Set.of("playerId", "playerName", "uniformNo", "position", "isCurrent", "teamId", "teamName",
                "battingGp", "pa", "ab", "r", "rbi", "h", "singles", "doubles", "triples", "hr", "insideParkHr", "tb", "so", "sb", "gdp", "sh", "sf", "bb", "ibb", "hbp", "io", "cs", "avg", "obp", "slg", "ops", "sbPct",
                "pitchingGp", "gs", "svo", "cg", "pg", "w", "l", "sv", "hld", "ip", "whip", "era", "pitchPa", "pitchBf", "np", "pitchH", "pitchDoubles", "pitchTriples", "pitchHr", "pitchInsideParkHr", "pitchSh", "pitchSf", "pitchBb", "pitchIbb", "pitchHbp", "pitchIo", "pitchSo", "wp", "bk", "pitchR", "er", "unearnedR", "pendingR", "go", "fo", "goFo",
                "fieldingGp", "fieldingGs", "inn", "tc", "po", "a", "e", "dp", "pb", "catcherCs", "catcherSb", "tcPct");
        if (!allow.contains(p)) {
            p = "playerId";
            d = "DESC";
        }
        return "q." + p + " " + d + ", q.playerid ASC";
    }

    private Map<String, Object> toTeamPlayerStatsMap(Map<String, Object> d) {
        LinkedHashMap<String, Object> m = new LinkedHashMap<String, Object>();
        long playerId = Optional.ofNullable(StatsService.getLong(d, "playerId")).orElse(0L);
        long teamId = Optional.ofNullable(StatsService.getLong(d, "teamId")).orElse(0L);
        m.put("playerId", Long.valueOf(playerId));
        m.put("playerName", Optional.ofNullable(StatsService.strVal(d, "playerName")).orElse("#" + playerId));
        m.put("uniformNo", StatsService.strVal(d, "uniformNo"));
        m.put("position", StatsService.strVal(d, "position"));
        Object isCurrent = StatsService.mapGet(d, "isCurrent");
        m.put("isCurrent", Boolean.valueOf(isCurrent instanceof Boolean ? (Boolean)isCurrent : isCurrent instanceof Number && ((Number)isCurrent).intValue() != 0));
        m.put("teamId", Long.valueOf(teamId));
        m.put("teamName", Optional.ofNullable(StatsService.strVal(d, "teamName")).orElse("\u7403\u961f#" + teamId));
        m.put("battingGp", Integer.valueOf(StatsService.getInt(d, "battingGp")));
        m.put("pa", Integer.valueOf(StatsService.getInt(d, "pa")));
        m.put("ab", Integer.valueOf(StatsService.getInt(d, "ab")));
        m.put("r", Integer.valueOf(StatsService.getInt(d, "r")));
        m.put("rbi", Integer.valueOf(StatsService.getInt(d, "rbi")));
        m.put("h", Integer.valueOf(StatsService.getInt(d, "h")));
        m.put("singles", Integer.valueOf(StatsService.getInt(d, "singles")));
        m.put("doubles", Integer.valueOf(StatsService.getInt(d, "doubles")));
        m.put("triples", Integer.valueOf(StatsService.getInt(d, "triples")));
        m.put("hr", Integer.valueOf(StatsService.getInt(d, "hr")));
        m.put("insideParkHr", Integer.valueOf(StatsService.getInt(d, "insideParkHr")));
        m.put("tb", Integer.valueOf(StatsService.getInt(d, "tb")));
        m.put("so", Integer.valueOf(StatsService.getInt(d, "so")));
        m.put("sb", Integer.valueOf(StatsService.getInt(d, "sb")));
        m.put("gdp", Integer.valueOf(StatsService.getInt(d, "gdp")));
        m.put("sh", Integer.valueOf(StatsService.getInt(d, "sh")));
        m.put("sf", Integer.valueOf(StatsService.getInt(d, "sf")));
        m.put("bb", Integer.valueOf(StatsService.getInt(d, "bb")));
        m.put("ibb", Integer.valueOf(StatsService.getInt(d, "ibb")));
        m.put("hbp", Integer.valueOf(StatsService.getInt(d, "hbp")));
        m.put("io", Integer.valueOf(StatsService.getInt(d, "io")));
        m.put("cs", Integer.valueOf(StatsService.getInt(d, "cs")));
        double avg = StatsService.getDouble(d, "avg");
        double obp = StatsService.getDouble(d, "obp");
        double slg = StatsService.getDouble(d, "slg");
        double sbPct = StatsService.getDouble(d, "sbPct");
        m.put("avg", avg > 0.0 ? StatsFormatUtil.fmtAvg((double)avg) : "0");
        m.put("obp", obp > 0.0 ? StatsFormatUtil.fmtAvg((double)obp) : "0");
        m.put("slg", slg > 0.0 ? StatsFormatUtil.fmtAvg((double)slg) : "0");
        m.put("ops", obp > 0.0 || slg > 0.0 ? StatsFormatUtil.fmtDecimal((double)(obp + slg), (int)3) : "0");
        m.put("sbPct", sbPct > 0.0 ? StatsFormatUtil.fmtPct((Double)sbPct) : "0");
        m.put("pitchingGp", Integer.valueOf(StatsService.getInt(d, "pitchingGp")));
        m.put("gs", Integer.valueOf(StatsService.getInt(d, "gs")));
        m.put("svo", Integer.valueOf(StatsService.getInt(d, "svo")));
        m.put("cg", Integer.valueOf(StatsService.getInt(d, "cg")));
        m.put("pg", Integer.valueOf(StatsService.getInt(d, "pg")));
        m.put("w", Integer.valueOf(StatsService.getInt(d, "w")));
        m.put("l", Integer.valueOf(StatsService.getInt(d, "l")));
        m.put("sv", Integer.valueOf(StatsService.getInt(d, "sv")));
        m.put("hld", Integer.valueOf(StatsService.getInt(d, "hld")));
        double ip = StatsService.getDouble(d, "ip");
        m.put("ip", ip);
        m.put("whip", ip > 0.0 ? StatsFormatUtil.fmtDecimal((double)StatsService.getDouble(d, "whip"), (int)2) : "-");
        m.put("era", ip > 0.0 ? StatsFormatUtil.fmtDecimal((double)StatsService.getDouble(d, "era"), (int)2) : "-");
        m.put("pitchPa", Integer.valueOf(StatsService.getInt(d, "pitchPa")));
        m.put("pitchBf", Integer.valueOf(StatsService.getInt(d, "pitchBf")));
        m.put("np", Integer.valueOf(StatsService.getInt(d, "np")));
        m.put("pitchH", Integer.valueOf(StatsService.getInt(d, "pitchH")));
        m.put("pitchDoubles", Integer.valueOf(StatsService.getInt(d, "pitchDoubles")));
        m.put("pitchTriples", Integer.valueOf(StatsService.getInt(d, "pitchTriples")));
        m.put("pitchHr", Integer.valueOf(StatsService.getInt(d, "pitchHr")));
        m.put("pitchInsideParkHr", Integer.valueOf(StatsService.getInt(d, "pitchInsideParkHr")));
        m.put("pitchSh", Integer.valueOf(StatsService.getInt(d, "pitchSh")));
        m.put("pitchSf", Integer.valueOf(StatsService.getInt(d, "pitchSf")));
        m.put("pitchBb", Integer.valueOf(StatsService.getInt(d, "pitchBb")));
        m.put("pitchIbb", Integer.valueOf(StatsService.getInt(d, "pitchIbb")));
        m.put("pitchHbp", Integer.valueOf(StatsService.getInt(d, "pitchHbp")));
        m.put("pitchIo", Integer.valueOf(StatsService.getInt(d, "pitchIo")));
        m.put("pitchSo", Integer.valueOf(StatsService.getInt(d, "pitchSo")));
        m.put("wp", Integer.valueOf(StatsService.getInt(d, "wp")));
        m.put("bk", Integer.valueOf(StatsService.getInt(d, "bk")));
        m.put("pitchR", Integer.valueOf(StatsService.getInt(d, "pitchR")));
        m.put("er", Integer.valueOf(StatsService.getInt(d, "er")));
        m.put("unearnedR", Integer.valueOf(StatsService.getInt(d, "unearnedR")));
        m.put("pendingR", Integer.valueOf(StatsService.getInt(d, "pendingR")));
        int go = StatsService.getInt(d, "go");
        int fo = StatsService.getInt(d, "fo");
        m.put("go", Integer.valueOf(go));
        m.put("fo", Integer.valueOf(fo));
        m.put("goFo", fo > 0 ? StatsFormatUtil.fmtDecimal((double)StatsService.getDouble(d, "goFo"), (int)2) : "-");
        // 任务 #806：守备聚合映射（gp 用守备资格行 COUNT DISTINCT 口径）
        m.put("fieldingGp", Integer.valueOf(StatsService.getInt(d, "fieldingGp")));
        m.put("fieldingGs", Integer.valueOf(StatsService.getInt(d, "fieldingGs")));
        m.put("inn", StatsService.getDouble(d, "inn"));
        m.put("tc", Integer.valueOf(StatsService.getInt(d, "tc")));
        m.put("po", Integer.valueOf(StatsService.getInt(d, "po")));
        m.put("a", Integer.valueOf(StatsService.getInt(d, "a")));
        m.put("e", Integer.valueOf(StatsService.getInt(d, "e")));
        m.put("dp", Integer.valueOf(StatsService.getInt(d, "dp")));
        m.put("pb", Integer.valueOf(StatsService.getInt(d, "pb")));
        m.put("catcherCs", Integer.valueOf(StatsService.getInt(d, "catcherCs")));
        m.put("catcherSb", Integer.valueOf(StatsService.getInt(d, "catcherSb")));
        // 任务 #815 评审 Minor 4：mapper 0-1 率值 ×100 后 fmtPct 输出 "95.5%"，与 /stats/leaders/fielding、
        // team-fielding、球员主页同名字段口径统一（fmtAvg 0-1 小数字串跨端点复用会误读 100 倍）
        double tcPct = StatsService.getDouble(d, "tcPct");
        m.put("tcPct", tcPct > 0.0 ? StatsFormatUtil.fmtPct((Double)(100.0 * (double)tcPct)) : "0");
        return m;
    }

    /**
     * Issue #751 P2：按大区/省份过滤积分榜。
     *
     * <p>SQL 不接球队参数：战绩仍按全部比赛计算，产出整张积分榜后按「本区球队」行级过滤，
     * 再分页；{@code total} 等于过滤后的总行数，分页切片与之一致。</p>
     *
     * <p>区域队集与其余统计端点统一：{@code findIdsByRegion}（排除已解散球队）。不按区时仍保留
     * 已解散球队的历史口径（由队名解析标注 dissolved）；按区时不再包含已解散球队行。</p>
     */
    public PageResult<Map<String, Object>> getStandings(Long eventId, List<Long> eventIds, List<String> years, String gameMode, int page, int pageSize, String region, String provinceAdcode) {
        return this.getStandings(eventId, eventIds, years, gameMode, page, pageSize, region, provinceAdcode, null);
    }

    /**
     * 任务 #815 评审 Major 1：teamId 行级过滤（战绩卡只取本队行）。
     *
     * <p>照 region 过滤同模式：战绩仍按全部比赛计算，产出整张积分榜后只保留本队行，
     * {@code total} 为过滤后的行数，分页切片与之一致——租户球队数超过前端分页截断时，
     * 本队行不会因排序截断而丢失（此前前端拉前 200 行再 find 本队行，>200 时静默无数据）。</p>
     */
    public PageResult<Map<String, Object>> getStandings(Long eventId, List<Long> eventIds, List<String> years, String gameMode, int page, int pageSize, String region, String provinceAdcode, Long teamId) {
        int ps;
        long tid = this.resolveTenantId();
        String gm = StatsService.normalizeGameMode(gameMode);
        List<StandingGameRowDTO> games = this.statsLeadersMapper.selectStandingGames(Long.valueOf(tid), eventId, eventIds, years, gm);
        List<Map<String, Object>> all = this.buildStandingsRows(games);
        List<Long> regionTeamIds = this.resolveRegionTeamIds(region, provinceAdcode);
        if (regionTeamIds != null) {
            Set<Long> allowed = new HashSet<Long>(regionTeamIds);
            all = all.stream().filter(row -> allowed.contains((Long)row.get("teamId"))).toList();
        }
        if (teamId != null) {
            all = all.stream().filter(row -> Objects.equals(teamId, (Long)row.get("teamId"))).toList();
        }
        long total = all.size();
        if (total == 0L) {
            return PageResult.of(List.of(), (long)0L);
        }
        int p = StatsService.normalizePage((int)page);
        int from = (p - 1) * (ps = StatsService.normalizePageSize((int)pageSize));
        if ((long)from >= total) {
            return PageResult.of(List.of(), (long)total);
        }
        int to = (int)Math.min((long)from + (long)ps, total);
        return PageResult.of(new ArrayList(all.subList(from, to)), (long)total);
    }

    private static int normalizeTopListLimit(Integer limit) {
        int n = limit == null ? 10 : limit;
        return Math.max(1, Math.min(20, n));
    }

    public Map<String, Object> getStarTopList(Long eventId, List<Long> eventIds, List<String> years, String gameMode, Integer limit, List<String> includeMetrics) {
        return this.getStarTopList(eventId, eventIds, years, gameMode, limit, includeMetrics, null, null);
    }

    /**
     * Issue #751 P2：按大区/省份过滤明星球员榜。
     *
     * <p>区域球队集合只解析一次，随后作为 {@code teamIds} 传给既有 leader 查询（10 指标 × 2 查询结构不变）；
     * 区域无球队时全部指标返回空 rows，不触达 mapper。</p>
     */
    public Map<String, Object> getStarTopList(Long eventId, List<Long> eventIds, List<String> years, String gameMode, Integer limit, List<String> includeMetrics, String region, String provinceAdcode) {
        int topN = StatsService.normalizeTopListLimit((Integer)limit);
        String gm = StatsService.normalizeGameMode(gameMode);
        Set includeSet = includeMetrics == null ? Set.of() : (Set)includeMetrics.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toCollection(LinkedHashSet::new));
        List<Long> regionTeamIds = this.resolveRegionTeamIds(region, provinceAdcode);
        boolean regionEmpty = regionTeamIds != null && regionTeamIds.isEmpty();
        ArrayList metrics = new ArrayList();
        for (StarTopListMetricSpec spec : STAR_TOP_LIST_SPECS) {
            if (!includeSet.isEmpty() && !includeSet.contains(spec.key())) continue;
            PageResult pr;
            if (regionEmpty) {
                pr = PageResult.of(List.of(), 0L);
            } else if ("batting".equals(spec.domain())) {
                pr = this.getBattingLeaders(eventId, eventIds, years, regionTeamIds, null, null, null, null, null, gm, 1, topN, spec.sortProp(), spec.sortOrder(), "avg".equals(spec.key()));
            } else {
                pr = this.getPitchingLeaders(eventId, eventIds, years, regionTeamIds, null, null, null, null, null, gm, 1, topN, spec.sortProp(), spec.sortOrder(), "era".equals(spec.key()));
            }
            LinkedHashMap<String, Object> item = new LinkedHashMap<String, Object>();
            item.put("key", spec.key());
            item.put("title", spec.title());
            item.put("group", spec.group());
            item.put("valueLabel", spec.valueLabel());
            item.put("valueProp", spec.valueProp());
            item.put("sortProp", spec.sortProp());
            item.put("sortOrder", spec.sortOrder());
            item.put("rows", pr.getList() == null ? List.of() : pr.getList());
            metrics.add(item);
        }
        LinkedHashMap<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("limit", topN);
        out.put("metrics", metrics);
        return out;
    }

    private static String blankSeasonToNull(String season) {
        if (season == null || season.isBlank()) {
            return null;
        }
        return season.trim();
    }

    private static int drillPageSize(Integer pageSize) {
        int ps = pageSize == null ? 20 : pageSize;
        return Math.min(100, Math.max(1, ps));
    }

    /** 范围赛事集合：去空、去重；null 视为不限制（空集合）。 */
    private static List<Long> distinctEventIds(List<Long> eventIds) {
        return eventIds == null ? List.of()
                : eventIds.stream().filter(Objects::nonNull).distinct().toList();
    }

    public PageResult<Map<String, Object>> drillDownBatting(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        return drillDownBatting(playerId, metric, page, pageSize, eventId, season, null, List.of(), gameMode);
    }

    /** 驾驶舱范围钻取：按球队与赛事集合过滤，不限定单赛事/赛季。 */
    public PageResult<Map<String, Object>> drillDownBattingInScope(Long playerId, String metric, Integer page, Integer pageSize, Long teamId, List<Long> eventIds, String gameMode) {
        return drillDownBatting(playerId, metric, page, pageSize, null, null, teamId, eventIds, gameMode);
    }

    private PageResult<Map<String, Object>> drillDownBatting(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, Long teamId, List<Long> eventIds, String gameMode) {
        if (playerId == null) {
            return PageResult.of(List.of(), (long)0L);
        }
        PlayerStatDrillBattingMetric m = PlayerStatDrillBattingMetric.fromApi((String)metric);
        if (m == null) {
            throw new BusinessException(400, "\u4e0d\u652f\u6301\u7684\u6253\u51fb\u6307\u6807: " + metric);
        }
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)(page == null ? 1 : page));
        int ps = StatsService.drillPageSize((Integer)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String seasonNorm = StatsService.blankSeasonToNull((String)season);
        String gm = StatsService.normalizeGameMode(gameMode);
        List<Long> scopeEventIds = StatsService.distinctEventIds(eventIds);
        long total = this.playerStatsMapper.countBattingDrillDown(playerId, tid, eventId, seasonNorm, gm, teamId, scopeEventIds);
        List rows = total == 0L ? List.of() : this.playerStatsMapper.selectBattingDrillDownPage(playerId, tid, eventId, seasonNorm, m.getValueSql(), ps, offset, gm, teamId, scopeEventIds);
        return PageResult.of((List)rows, (long)total);
    }

    public PageResult<Map<String, Object>> drillDownPitching(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        return drillDownPitching(playerId, metric, page, pageSize, eventId, season, null, List.of(), gameMode);
    }

    /** 驾驶舱范围钻取：按球队与赛事集合过滤，不限定单赛事/赛季。 */
    public PageResult<Map<String, Object>> drillDownPitchingInScope(Long playerId, String metric, Integer page, Integer pageSize, Long teamId, List<Long> eventIds, String gameMode) {
        return drillDownPitching(playerId, metric, page, pageSize, null, null, teamId, eventIds, gameMode);
    }

    private PageResult<Map<String, Object>> drillDownPitching(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, Long teamId, List<Long> eventIds, String gameMode) {
        if (playerId == null) {
            return PageResult.of(List.of(), (long)0L);
        }
        PlayerStatDrillPitchingMetric m = PlayerStatDrillPitchingMetric.fromApi((String)metric);
        if (m == null) {
            throw new BusinessException(400, "\u4e0d\u652f\u6301\u7684\u6295\u7403\u6307\u6807: " + metric);
        }
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)(page == null ? 1 : page));
        int ps = StatsService.drillPageSize((Integer)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String seasonNorm = StatsService.blankSeasonToNull((String)season);
        String gm = StatsService.normalizeGameMode(gameMode);
        List<Long> scopeEventIds = StatsService.distinctEventIds(eventIds);
        long total = this.playerStatsMapper.countPitchingDrillDown(playerId, tid, eventId, seasonNorm, gm, teamId, scopeEventIds);
        List rows = total == 0L ? List.of() : this.playerStatsMapper.selectPitchingDrillDownPage(playerId, tid, eventId, seasonNorm, m.getValueSql(), ps, offset, gm, teamId, scopeEventIds);
        return PageResult.of((List)rows, (long)total);
    }

    public PageResult<Map<String, Object>> drillDownFielding(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        return drillDownFielding(playerId, metric, page, pageSize, eventId, season, null, List.of(), gameMode);
    }

    /** 驾驶舱范围钻取：按球队与赛事集合过滤，不限定单赛事/赛季。 */
    public PageResult<Map<String, Object>> drillDownFieldingInScope(Long playerId, String metric, Integer page, Integer pageSize, Long teamId, List<Long> eventIds, String gameMode) {
        return drillDownFielding(playerId, metric, page, pageSize, null, null, teamId, eventIds, gameMode);
    }

    private PageResult<Map<String, Object>> drillDownFielding(Long playerId, String metric, Integer page, Integer pageSize, Long eventId, String season, Long teamId, List<Long> eventIds, String gameMode) {
        if (playerId == null) {
            return PageResult.of(List.of(), (long)0L);
        }
        PlayerStatDrillFieldingMetric m = PlayerStatDrillFieldingMetric.fromApi((String)metric);
        if (m == null) {
            throw new BusinessException(400, "\u4e0d\u652f\u6301\u7684\u5b88\u5907\u6307\u6807: " + metric);
        }
        long tid = this.resolveTenantId();
        int p = StatsService.normalizePage((int)(page == null ? 1 : page));
        int ps = StatsService.drillPageSize((Integer)pageSize);
        long offset = (long)(p - 1) * (long)ps;
        String seasonNorm = StatsService.blankSeasonToNull((String)season);
        String gm = StatsService.normalizeGameMode(gameMode);
        List<Long> scopeEventIds = StatsService.distinctEventIds(eventIds);
        long total = this.playerStatsMapper.countFieldingDrillDown(playerId, tid, eventId, seasonNorm, gm, teamId, scopeEventIds);
        List rows = total == 0L ? List.of() : this.playerStatsMapper.selectFieldingDrillDownPage(playerId, tid, eventId, seasonNorm, m.getValueSql(), ps, offset, gm, teamId, scopeEventIds);
        return PageResult.of((List)rows, (long)total);
    }

    private Map<String, Object> toBattingLeaderMap(BattingLeaderDTO d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        m.put("playerId", d.getPlayerId());
        m.put("playerName", d.getPlayerName());
        m.put("teamId", d.getTeamId());
        m.put("teamName", d.getTeamName());
        m.put("position", d.getPosition());
        m.put("number", d.getNumber());
        m.put("gp", d.getGp() != null ? d.getGp() : 0);
        m.put("pa", d.getPa() != null ? d.getPa() : 0);
        m.put("ab", d.getAb() != null ? d.getAb() : 0);
        m.put("r", d.getR() != null ? d.getR() : 0);
        m.put("rbi", d.getRbi() != null ? d.getRbi() : 0);
        m.put("h", d.getH() != null ? d.getH() : 0);
        m.put("singles", d.getSingles() != null ? d.getSingles() : 0);
        m.put("doubles", d.getDoubles() != null ? d.getDoubles() : 0);
        m.put("triples", d.getTriples() != null ? d.getTriples() : 0);
        m.put("hr", d.getHr() != null ? d.getHr() : 0);
        m.put("insideParkHr", d.getInsideParkHr() != null ? d.getInsideParkHr() : 0);
        m.put("tb", d.getTb() != null ? d.getTb() : 0);
        m.put("so", d.getSo() != null ? d.getSo() : 0);
        m.put("sb", d.getSb() != null ? d.getSb() : 0);
        m.put("gdp", d.getGdp() != null ? d.getGdp() : 0);
        m.put("sh", d.getSh() != null ? d.getSh() : 0);
        m.put("sf", d.getSf() != null ? d.getSf() : 0);
        m.put("bb", d.getBb() != null ? d.getBb() : 0);
        m.put("ibb", d.getIbb() != null ? d.getIbb() : 0);
        m.put("hbp", d.getHbp() != null ? d.getHbp() : 0);
        m.put("io", d.getIo() != null ? d.getIo() : 0);
        m.put("cs", d.getCs() != null ? d.getCs() : 0);
        m.put("avg", d.getAvg() != null ? StatsFormatUtil.fmtAvg((double)d.getAvg()) : "0");
        m.put("obp", d.getObp() != null ? StatsFormatUtil.fmtAvg((double)d.getObp()) : "0");
        m.put("slg", d.getSlg() != null ? StatsFormatUtil.fmtAvg((double)d.getSlg()) : "0");
        m.put("sbPct", d.getSbPct() != null ? StatsFormatUtil.fmtPct((Double)d.getSbPct()) : "0");
        m.put("ops", d.getAvg() != null && d.getObp() != null && d.getSlg() != null ? StatsFormatUtil.fmtDecimal((double)(d.getObp() + d.getSlg()), (int)3) : "0");
        m.put("ssi", 0);
        m.put("qualified", Boolean.TRUE.equals(d.getQualified()));
        return m;
    }

    private Map<String, Object> toPitchingLeaderMap(PitchingLeaderDTO d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        m.put("playerId", d.getPlayerId());
        m.put("playerName", d.getPlayerName());
        m.put("teamId", d.getTeamId());
        m.put("teamName", d.getTeamName());
        m.put("position", d.getPosition());
        m.put("number", d.getNumber());
        m.put("gp", d.getGp());
        m.put("gs", d.getGs());
        m.put("svo", d.getSvo());
        m.put("cg", d.getCg());
        m.put("pg", d.getPg());
        m.put("w", d.getW());
        m.put("l", d.getL());
        m.put("sv", d.getSv());
        m.put("hld", d.getHld());
        m.put("ip", d.getIp());
        m.put("whip", d.getWhip() != null ? StatsFormatUtil.fmtDecimal((double)d.getWhip(), (int)2) : "-");
        m.put("era", d.getEra() != null ? StatsFormatUtil.fmtDecimal((double)d.getEra(), (int)2) : "-");
        m.put("pitchPa", d.getPitchPa());
        m.put("pitchBf", d.getPitchBf());
        m.put("np", d.getNp());
        m.put("pitchH", d.getPitchH());
        m.put("pitchDoubles", d.getPitchDoubles() != null ? d.getPitchDoubles() : 0);
        m.put("pitchTriples", d.getPitchTriples() != null ? d.getPitchTriples() : 0);
        m.put("pitchHr", d.getPitchHr());
        m.put("pitchInsideParkHr", d.getPitchInsideParkHr() != null ? d.getPitchInsideParkHr() : 0);
        m.put("pitchSh", d.getPitchSh() != null ? d.getPitchSh() : 0);
        m.put("pitchSf", d.getPitchSf() != null ? d.getPitchSf() : 0);
        m.put("pitchBb", d.getPitchBb());
        m.put("pitchIbb", d.getPitchIbb());
        m.put("pitchHbp", d.getPitchHbp());
        m.put("pitchIo", d.getPitchIo() != null ? d.getPitchIo() : 0);
        m.put("pitchSo", d.getPitchSo());
        m.put("wp", d.getWp());
        m.put("bk", d.getBk());
        m.put("pitchR", d.getPitchR());
        m.put("er", d.getEr());
        m.put("unearnedR", d.getUnearnedR());
        m.put("pendingR", d.getPendingR());
        m.put("go", d.getGo());
        m.put("fo", d.getFo());
        m.put("goFo", d.getGoFo() != null ? StatsFormatUtil.fmtDecimal((double)d.getGoFo(), (int)2) : "-");
        m.put("qualified", Boolean.TRUE.equals(d.getQualified()));
        return m;
    }

    private Map<String, Object> toFieldingLeaderMap(FieldingLeaderDTO d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        m.put("playerId", d.getPlayerId());
        m.put("playerName", d.getPlayerName());
        m.put("teamId", d.getTeamId());
        m.put("teamName", d.getTeamName());
        m.put("position", d.getPosition());
        m.put("number", d.getNumber());
        m.put("gp", d.getGp());
        m.put("gs", d.getGs() != null ? d.getGs() : 0);
        m.put("inn", StatsFormatUtil.normalizeBaseballIp((double)(d.getInn() != null ? d.getInn() : 0.0)));
        m.put("tc", d.getTc());
        m.put("po", d.getPo());
        m.put("a", d.getA());
        m.put("e", d.getE());
        m.put("dp", d.getDp() != null ? d.getDp() : 0);
        m.put("pb", d.getPb() != null ? d.getPb() : 0);
        m.put("catcherCs", d.getCatcherCs() != null ? d.getCatcherCs() : 0);
        m.put("catcherSb", d.getCatcherSb() != null ? d.getCatcherSb() : 0);
        m.put("tcPct", d.getTcPct() != null ? StatsFormatUtil.fmtDecimal((double)d.getTcPct(), (int)1) + "%" : "-");
        return m;
    }

    private Map<String, Object> toTeamBattingLeaderMap(Map<String, Object> d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        long teamId = Optional.ofNullable(StatsService.getLong(d, "teamId")).orElse(0L);
        String teamName = Optional.ofNullable(StatsService.strVal(d, "teamName")).orElse("\u7403\u961f#" + teamId);
        Double avg = StatsService.getDouble(d, "avg");
        Double obp = StatsService.getDouble(d, "obp");
        Double slg = StatsService.getDouble(d, "slg");
        m.put("teamId", teamId);
        m.put("teamName", teamName);
        m.put("gp", StatsService.getInt(d, "gp"));
        m.put("pa", StatsService.getInt(d, "pa"));
        m.put("ab", StatsService.getInt(d, "ab"));
        m.put("r", StatsService.getInt(d, "r"));
        m.put("h", StatsService.getInt(d, "h"));
        m.put("rbi", StatsService.getInt(d, "rbi"));
        m.put("doubles", StatsService.getInt(d, "doubles"));
        m.put("triples", StatsService.getInt(d, "triples"));
        m.put("hr", StatsService.getInt(d, "hr"));
        m.put("insideParkHr", StatsService.getInt(d, "insideParkHr"));
        m.put("gdp", StatsService.getInt(d, "gdp"));
        m.put("sh", StatsService.getInt(d, "sh"));
        m.put("sf", StatsService.getInt(d, "sf"));
        m.put("sb", StatsService.getInt(d, "sb"));
        m.put("cs", StatsService.getInt(d, "cs"));
        m.put("so", StatsService.getInt(d, "so"));
        m.put("bb", StatsService.getInt(d, "bb"));
        m.put("ibb", StatsService.getInt(d, "ibb"));
        m.put("hbp", StatsService.getInt(d, "hbp"));
        m.put("io", StatsService.getInt(d, "io"));
        m.put("tb", StatsService.getInt(d, "tb"));
        m.put("avg", avg > 0.0 ? StatsFormatUtil.fmtAvg((double)avg) : "0");
        m.put("obp", obp > 0.0 ? StatsFormatUtil.fmtAvg((double)obp) : "0");
        m.put("slg", slg > 0.0 ? StatsFormatUtil.fmtAvg((double)slg) : "0");
        m.put("ops", obp > 0.0 || slg > 0.0 ? StatsFormatUtil.fmtDecimal((double)(obp + slg), (int)3) : "0");
        return m;
    }

    private Map<String, Object> toTeamPitchingLeaderMap(Map<String, Object> d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        long teamId = Optional.ofNullable(StatsService.getLong(d, "teamId")).orElse(0L);
        String teamName = Optional.ofNullable(StatsService.strVal(d, "teamName")).orElse("\u7403\u961f#" + teamId);
        m.put("teamId", teamId);
        m.put("teamName", teamName);
        m.put("gp", StatsService.getInt(d, "gp"));
        m.put("gs", StatsService.getInt(d, "gs"));
        m.put("w", StatsService.getInt(d, "w"));
        m.put("l", StatsService.getInt(d, "l"));
        m.put("sv", StatsService.getInt(d, "sv"));
        m.put("hld", StatsService.getInt(d, "hld"));
        double ip = StatsService.getDouble(d, "ip");
        m.put("ip", ip);
        double whip = StatsService.getDouble(d, "whip");
        m.put("whip", ip > 0.0 ? StatsFormatUtil.fmtDecimal((double)whip, (int)2) : "-");
        double era = StatsService.getDouble(d, "era");
        m.put("era", ip > 0.0 ? StatsFormatUtil.fmtDecimal((double)era, (int)2) : "-");
        m.put("pitchBf", StatsService.getInt(d, "pitchBf"));
        m.put("np", StatsService.getInt(d, "np"));
        m.put("pitchH", StatsService.getInt(d, "pitchH"));
        m.put("pitchDoubles", StatsService.getInt(d, "pitchDoubles"));
        m.put("pitchTriples", StatsService.getInt(d, "pitchTriples"));
        m.put("pitchHr", StatsService.getInt(d, "pitchHr"));
        m.put("pitchInsideParkHr", StatsService.getInt(d, "pitchInsideParkHr"));
        m.put("pitchSh", StatsService.getInt(d, "pitchSh"));
        m.put("pitchSf", StatsService.getInt(d, "pitchSf"));
        m.put("pitchBb", StatsService.getInt(d, "pitchBb"));
        m.put("pitchIbb", StatsService.getInt(d, "pitchIbb"));
        m.put("pitchHbp", StatsService.getInt(d, "pitchHbp"));
        m.put("pitchIo", StatsService.getInt(d, "pitchIo"));
        m.put("pitchSo", StatsService.getInt(d, "pitchSo"));
        m.put("wp", StatsService.getInt(d, "wp"));
        m.put("bk", StatsService.getInt(d, "bk"));
        m.put("pitchR", StatsService.getInt(d, "pitchR"));
        m.put("er", StatsService.getInt(d, "er"));
        return m;
    }

    private Map<String, Object> toTeamFieldingLeaderMap(Map<String, Object> d) {
        HashMap<String, Object> m = new HashMap<String, Object>();
        long teamId = Optional.ofNullable(StatsService.getLong(d, "teamId")).orElse(0L);
        String teamName = Optional.ofNullable(StatsService.strVal(d, "teamName")).orElse("\u7403\u961f#" + teamId);
        m.put("teamId", teamId);
        m.put("teamName", teamName);
        m.put("gp", StatsService.getInt(d, "gp"));
        m.put("gs", StatsService.getInt(d, "gs"));
        m.put("inn", StatsFormatUtil.normalizeBaseballIp((double)StatsService.getDouble(d, "inn")));
        m.put("tc", StatsService.getInt(d, "tc"));
        m.put("po", StatsService.getInt(d, "po"));
        m.put("a", StatsService.getInt(d, "a"));
        m.put("e", StatsService.getInt(d, "e"));
        m.put("dp", StatsService.getInt(d, "dp"));
        m.put("pb", StatsService.getInt(d, "pb"));
        m.put("catcherCs", StatsService.getInt(d, "catcherCs"));
        m.put("catcherSb", StatsService.getInt(d, "catcherSb"));
        m.put("tcPct", StatsFormatUtil.fmtDecimal((double)StatsService.getDouble(d, "tcPct"), (int)1) + "%");
        return m;
    }

    private static String standingsGameSortKey(StandingGameRowDTO g) {
        String day = g.getGameday() == null ? "" : g.getGameday().trim();
        long id = g.getId() == null ? 0L : g.getId();
        return day + "\t" + String.format(Locale.ROOT, "%012d", id);
    }

    private static void pushStandLine(Map<Long, List<StandLine>> teamGames, long teamId, StandLine line) {
        teamGames.computeIfAbsent(teamId, k -> new ArrayList<>()).add(line);
    }

    private List<Map<String, Object>> buildStandingsRows(List<StandingGameRowDTO> games) {
        // 参赛球队集合由比赛记录反推（含已解散）：home/away 出现的队 id 一律计入，队 id 缺省才跳过
        LinkedHashSet<Long> teamIds = new LinkedHashSet<Long>();
        for (StandingGameRowDTO g : games) {
            if (g.getHomeTeamId() != null) {
                teamIds.add(g.getHomeTeamId());
            }
            if (g.getAwayTeamId() != null) {
                teamIds.add(g.getAwayTeamId());
            }
        }
        // 队名与 dissolved 标记：走“含已解散”名称查询（否则解散队名退化为“球队#id”、前端无法标注已解散）
        Map<Long, String> teamNameById = new LinkedHashMap<Long, String>();
        Set<Long> dissolvedTeamIds = new LinkedHashSet<Long>();
        if (!teamIds.isEmpty()) {
            for (Team t : this.teamRepository.findByIdInIncludingDissolved(teamIds)) {
                if (t.getId() == null) {
                    continue;
                }
                teamNameById.put(t.getId(), t.getName());
                if (t.getDeletedAt() != null) {
                    dissolvedTeamIds.add(t.getId());
                }
            }
        }
        HashMap<Long, int[]> wl = new HashMap<Long, int[]>();
        HashMap<Long, List<StandLine>> teamGames = new HashMap<>();
        for (StandingGameRowDTO standingGameRowDTO : games) {
            int asv;
            Long l = standingGameRowDTO.getHomeTeamId();
            Long l2 = standingGameRowDTO.getAwayTeamId();
            if (l == null || l2 == null) continue;
            Integer hs = standingGameRowDTO.getHomeScore();
            Integer as = standingGameRowDTO.getAwayScore();
            if (hs == null || as == null) continue;
            String sk = StatsService.standingsGameSortKey((StandingGameRowDTO)standingGameRowDTO);
            int hsv = hs;
            if (hsv > (asv = as.intValue())) {
                int[] nArray = wl.computeIfAbsent(l, k -> new int[3]);
                nArray[0] = nArray[0] + 1;
                int[] nArray2 = wl.computeIfAbsent(l2, k -> new int[3]);
                nArray2[2] = nArray2[2] + 1;
                StatsService.pushStandLine(teamGames, l, new StandLine(sk, 'W', hsv, asv));
                StatsService.pushStandLine(teamGames, l2, new StandLine(sk, 'L', asv, hsv));
                continue;
            }
            if (hsv < asv) {
                int[] nArray = wl.computeIfAbsent(l2, k -> new int[3]);
                nArray[0] = nArray[0] + 1;
                int[] nArray3 = wl.computeIfAbsent(l, k -> new int[3]);
                nArray3[2] = nArray3[2] + 1;
                StatsService.pushStandLine(teamGames, l2, new StandLine(sk, 'W', asv, hsv));
                StatsService.pushStandLine(teamGames, l, new StandLine(sk, 'L', hsv, asv));
                continue;
            }
            int[] nArray = wl.computeIfAbsent(l, k -> new int[3]);
            nArray[1] = nArray[1] + 1;
            int[] nArray4 = wl.computeIfAbsent(l2, k -> new int[3]);
            nArray4[1] = nArray4[1] + 1;
            StatsService.pushStandLine(teamGames, l, new StandLine(sk, 'D', hsv, asv));
            StatsService.pushStandLine(teamGames, l2, new StandLine(sk, 'D', asv, hsv));
        }
        ArrayList<Map<String, Object>> rows = new ArrayList<Map<String, Object>>();
        for (Map.Entry entry : wl.entrySet()) {
            Long l = (Long)entry.getKey();
            int[] r = (int[])entry.getValue();
            int w = r[0];
            int d = r[1];
            int l3 = r[2];
            int gp = w + d + l3;
            int points = w * 2 + d;
            double winPct = gp > 0 ? (double)w / (double)gp : 0.0;
            ArrayList<StandLine> lines = new ArrayList<StandLine>(teamGames.getOrDefault(l, List.of()));
            lines.sort(Comparator.comparing(StandLine::sortKey));
            int rf = 0;
            int ra = 0;
            for (StandLine ln : lines) {
                rf += ln.rf();
                ra += ln.ra();
            }
            int runDiff = rf - ra;
            int lastN = Math.min(10, lines.size());
            int recentW = 0;
            int recentD = 0;
            int recentL = 0;
            for (int i = Math.max(0, lines.size() - lastN); i < lines.size(); ++i) {
                char o = ((StandLine)lines.get(i)).outcome();
                if (o == 'W') {
                    ++recentW;
                    continue;
                }
                if (o == 'L') {
                    ++recentL;
                    continue;
                }
                ++recentD;
            }
            String streakType = "none";
            int streakCount = 0;
            if (!lines.isEmpty()) {
                char tail = ((StandLine)lines.get(lines.size() - 1)).outcome();
                streakType = String.valueOf(tail);
                for (int i = lines.size() - 1; i >= 0 && ((StandLine)lines.get(i)).outcome() == tail; --i) {
                    ++streakCount;
                }
            }
            LinkedHashMap<String, Object> row = new LinkedHashMap<String, Object>();
            row.put("teamId", l);
            row.put("teamName", teamNameById.getOrDefault(l, "\u7403\u961f#" + l));
            row.put("dissolved", dissolvedTeamIds.contains(l));
            row.put("win", w);
            row.put("draw", d);
            row.put("loss", l3);
            row.put("points", points);
            row.put("winPct", winPct);
            row.put("gb", 0.0);
            row.put("runDiff", runDiff);
            row.put("streakType", streakType);
            row.put("streakCount", streakCount);
            row.put("recentW", recentW);
            row.put("recentD", recentD);
            row.put("recentL", recentL);
            row.put("recentN", lastN);
            rows.add(row);
        }
        rows.sort((a, b) -> {
            String nb;
            int rdb;
            int lb;
            int pb = ((Number)b.get("points")).intValue();
            int pa = ((Number)a.get("points")).intValue();
            if (pa != pb) {
                return Integer.compare(pb, pa);
            }
            int wb = ((Number)b.get("win")).intValue();
            int wa = ((Number)a.get("win")).intValue();
            if (wa != wb) {
                return Integer.compare(wb, wa);
            }
            int la = ((Number)a.get("loss")).intValue();
            if (la != (lb = ((Number)b.get("loss")).intValue())) {
                return Integer.compare(la, lb);
            }
            int rda = ((Number)a.get("runDiff")).intValue();
            if (rda != (rdb = ((Number)b.get("runDiff")).intValue())) {
                return Integer.compare(rdb, rda);
            }
            String na = String.valueOf(a.get("teamName"));
            int nameCmp = na.compareTo(nb = String.valueOf(b.get("teamName")));
            if (nameCmp != 0) {
                return nameCmp;
            }
            return Long.compare(((Number)a.get("teamId")).longValue(), ((Number)b.get("teamId")).longValue());
        });
        if (!rows.isEmpty()) {
            int n = ((Number)((Map)rows.get(0)).get("points")).intValue();
            for (Map<String, Object> map : rows) {
                int pts = ((Number)map.get("points")).intValue();
                map.put("gb", (double)(n - pts) / 2.0);
            }
        }
        return rows;
    }

    @Generated
    public StatsService(PlayerStatsMapper playerStatsMapper, StatsLeadersMapper statsLeadersMapper, TenantProperties tenantProperties, TeamRepository teamRepository) {
        this.playerStatsMapper = playerStatsMapper;
        this.statsLeadersMapper = statsLeadersMapper;
        this.tenantProperties = tenantProperties;
        this.teamRepository = teamRepository;
    }

    private record StandLine(String sortKey, char outcome, int rf, int ra) {
    }

    private record StarTopListMetricSpec(String key, String domain, String sortProp, String sortOrder, String valueProp, String title, String group, String valueLabel) {
    }
}



