package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.BattingLeaderDTO;
import com.bsball.model.dto.EventHonorsAwardDto;
import com.bsball.model.dto.EventHonorsDto;
import com.bsball.model.dto.EventHonorsPlayerDto;
import com.bsball.model.dto.EventHonorsPublicAwardDto;
import com.bsball.model.dto.EventHonorsPublicDto;
import com.bsball.model.dto.EventHonorsPublicSlotDto;
import com.bsball.model.dto.EventHonorsSaveRequest;
import com.bsball.model.dto.EventHonorsShareDto;
import com.bsball.model.dto.EventHonorsSlotDto;
import com.bsball.model.dto.FieldingLeaderDTO;
import com.bsball.model.dto.PitchingLeaderDTO;
import com.bsball.model.dto.PlayerHonorItemDto;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventAward;
import com.bsball.model.entity.EventBestLineupSlot;
import com.bsball.model.entity.EventHonorsShare;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventAwardRepository;
import com.bsball.repository.EventBestLineupSlotRepository;
import com.bsball.repository.EventHonorsShareRepository;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ClubhouseEvaluationService.EventOverallScore;
import com.bsball.utils.LeaderQualification;
import com.bsball.utils.StatsFormatUtil;
import com.bsball.utils.StatsLeadersOrderBy;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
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
import java.util.Set;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.function.ToIntFunction;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 赛事荣誉（Issue #307）：赛事结束后计算系统推荐的最佳阵容与四项个人奖项，并叠加主办方人工调整。
 * <p>最佳阵容（2026-12-25 新口径）：按「本次赛事范围内个人主场综合评分」从高到低选人，不设打席门槛；
 * 内野/捕手须本次赛事打过该守位；外野 LF/CF/RF（垒球含 XF）合并评选，按综合分取前 N 名并按
 * 本次赛事出场最多外野守位落位、占位后按综合分补空位；DH 从未入选击球员中取综合分最高者；
 * 投手只在有投球记录的投手中评选，入围门槛沿用 IP ≥ 全赛事最多已排场次，达标者按综合分最高入选，
 * 无人达标回落综合分最高者并标 {@code qualified=false}。
 * <p>个人奖项：MVP（本次赛事全部有综合评分的球员同池，取综合评分最高者，无打席门槛；同分依次按
 * 可靠性降序、球员 ID 升序）、最佳投手（ERA 升序 + IP 门槛）、金手套（按位置守备榜，
 * 硬门槛：守备局数 ≥ 场次 × 3 局、出场场次 ≥ ceil(场次 ÷ 2)、守备机会 ≥ 出场场次；达标者按
 * 本次赛事守备综合评分排序，无人达标回落同排序最高者并标未达标；不下发/不展示守备综合评分；
 * 老赛事无逐位置数据时回落球员级守备榜）、银棒奖（各守位打席达标者按本次赛事进攻综合评分排序，
 * 不含投手、含 DH；无人达标回落同排序最高者并标未达标）。
 * 位置类奖项（金手套/银棒奖）同类型内全局去重：同一球员只能占一个守位，人工行先占位，
 * 自动位置按候选稀缺度依次选人；MVP/最佳投手与跨奖项类型可兼得。
 * <p>持久化：仅保存人工调整行（最佳阵容 {@code bs_event_best_lineup_slot}、个人奖项
 * {@code bs_event_award}）；无行=系统推荐。
 */
@Service
@RequiredArgsConstructor
public class EventHonorsService {
    private static final int CANDIDATE_LIMIT = 30;
    private static final int POOL_LIMIT = 500;
    private static final String STATUS_ENDED = "ended";
    private static final String MODE_SOFTBALL = "SOFTBALL";
    private static final String POSITION_PITCHER = "P";
    private static final String POSITION_CATCHER = "C";
    private static final String POSITION_DH = "DH";
    private static final String POSITION_XF = "XF";
    private static final String LINEUP_OUTFIELD_UNIT = "OF";
    private static final List<String> BASEBALL_OUTFIELD_POSITIONS = List.of("LF", "CF", "RF");
    private static final List<String> SOFTBALL_OUTFIELD_POSITIONS = List.of("LF", "CF", "RF", "XF");
    /** 最佳阵容候选排序：综合评分降序（无评分最后）→ 原榜顺序 → 球员 ID。 */
    private static final Comparator<LineupCandidate> LINEUP_RANK_ORDER = Comparator
            .comparing(LineupCandidate::overallScore, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparingInt(LineupCandidate::order)
            .thenComparing(LineupCandidate::playerId, Comparator.nullsLast(Long::compareTo));
    /** 投手候选排序：IP 达标（有评分）优先 → 综合评分降序 → 原 ERA 顺序 → 球员 ID。 */
    private static final Comparator<LineupCandidate> PITCHER_RANK_ORDER = (left, right) -> {
        int qualified = Boolean.compare(right.qualified(), left.qualified());
        return qualified != 0 ? qualified : LINEUP_RANK_ORDER.compare(left, right);
    };
    /** MVP 候选排序：综合评分降序 → 可靠性降序 → 球员 ID 升序。 */
    private static final Comparator<MvpCandidate> MVP_RANK_ORDER = Comparator
            .comparing(MvpCandidate::overallScore, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(MvpCandidate::reliability, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(MvpCandidate::playerId, Comparator.nullsLast(Long::compareTo));
    /** 人工行键排序统一空值优先。 */
    private static final Comparator<String> NULLS_FIRST_TEXT = Comparator.nullsFirst(String::compareTo);
    static final String AWARD_MVP = "MVP";
    static final String AWARD_BEST_PITCHER = "BEST_PITCHER";
    static final String AWARD_GOLD_GLOVE = "GOLD_GLOVE";
    static final String AWARD_SILVER_SLUGGER = "SILVER_SLUGGER";
    private static final Set<String> AWARD_TYPES = Set.of(
            AWARD_MVP, AWARD_BEST_PITCHER, AWARD_GOLD_GLOVE, AWARD_SILVER_SLUGGER);
    /** 个人荣誉条目类别：最佳阵容入选 / 个人奖项。 */
    private static final String CATEGORY_BEST_LINEUP = "best_lineup";
    private static final String CATEGORY_AWARD = "award";
    private static final List<String> BASEBALL_POSITIONS = List.of(
            "C", "P", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH");
    private static final List<String> SOFTBALL_POSITIONS = List.of(
            "C", "P", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "XF", "DH");
    private static final List<String> BASEBALL_FIELDING_POSITIONS = List.of(
            "C", "P", "1B", "2B", "3B", "SS", "LF", "CF", "RF");
    private static final List<String> SOFTBALL_FIELDING_POSITIONS = List.of(
            "C", "P", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "XF");
    private static final List<String> BASEBALL_SILVER_POSITIONS = List.of(
            "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH");
    private static final List<String> SOFTBALL_SILVER_POSITIONS = List.of(
            "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "XF", "DH");
    /** 位置资格来源允许的守位码（XF1/XF2 由服务层归一为 XF；PH/PR/EP/OF/IF 等忽略）。 */
    private static final Set<String> ELIGIBLE_POSITION_CODES = Set.of(
            "C", "P", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "XF", "DH");
    private static final List<String> BATTING_WEIGHTED_KEYS = List.of("woba", "obp", "slg", "rbiPa", "sbPa");
    private static final List<String> PITCHING_WEIGHTED_KEYS = List.of("fip", "k9", "bb9", "whip");
    private static final List<String> FIELDING_WEIGHTED_KEYS = List.of("fpct", "tcPerGame", "poPerGame",
            "aPerGame", "rangeFactor");

    private final EventRepository eventRepository;
    private final EventBestLineupSlotRepository slotRepository;
    private final EventAwardRepository awardRepository;
    private final StatsLeadersMapper statsLeadersMapper;
    private final GamePlayerStatRepository gamePlayerStatRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final EventHonorsShareRepository shareRepository;
    private final ClubhouseEvaluationService clubhouseEvaluationService;

    /** 读取赛事荣誉：系统推荐的最佳阵容与个人奖项叠加人工调整。 */
    public EventHonorsDto get(Long eventId) {
        return this.render(this.buildContext(this.requireEndedEvent(eventId, false)));
    }

    /** 读取赛事荣誉公开分享开关（管理权门禁与荣誉读取一致：仅已结束赛事的办赛方可读）。 */
    public EventHonorsShareDto getShare(Long eventId) {
        this.requireEndedEvent(eventId, false);
        return new EventHonorsShareDto(this.isShareEnabled(eventId));
    }

    /** 开启/关闭赛事荣誉公开分享（仅已结束赛事且具备管理权；返回最新开关状态）。 */
    @Transactional
    public EventHonorsShareDto saveShare(Long eventId, Boolean enabled) {
        Event event = this.requireEndedEvent(eventId, true);
        if (enabled == null) {
            throw new BusinessException(400, "分享开关不能为空");
        }
        EventHonorsShare row = this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(eventId).orElse(null);
        if (row == null) {
            row = new EventHonorsShare();
            row.setTenantId(event.getTenantId());
            row.setEventId(eventId);
        }
        row.setEnabled(enabled);
        this.shareRepository.save(row);
        return new EventHonorsShareDto(enabled);
    }

    /**
     * 公开读取赛事荣誉（门户公开只读荣誉页，免登录）：赛事存在且同当前租户、已结束且非私人赛事，
     * 且主办方已开启公开分享；未公开/不满足公开条件返回 403，赛事不存在或跨租户返回 404。
     * <p>仅下发生效的最佳阵容与个人奖项（不含候选池与出场球员池）。
     */
    public EventHonorsPublicDto getPublicHonors(Long eventId) {
        Event event = eventId == null ? null : this.eventRepository.findById(eventId).orElse(null);
        Long requestTenantId = CurrentUserHolder.getTenantId();
        if (event == null || event.getDeletedAt() != null
                || requestTenantId == null || !Objects.equals(requestTenantId, event.getTenantId())) {
            throw new BusinessException(404, "赛事荣誉不存在");
        }
        if (!isHonorEvent(event, requestTenantId) || !this.isShareEnabled(eventId)) {
            throw new BusinessException(403, "该赛事荣誉尚未公开");
        }
        return toPublicDto(this.render(this.buildContext(event)));
    }

    /** 是否已开启公开分享（无行或关闭一律视为未公开）。 */
    private boolean isShareEnabled(Long eventId) {
        return this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(eventId)
                .map(row -> Boolean.TRUE.equals(row.getEnabled()))
                .orElse(false);
    }

    /**
     * 批量装配门户赛事列表的「赛事荣誉」公开入口标记（Issue #832 补充）：仅已结束、非私人赛事
     * 且主办方已开启公开分享的赛事置 {@code honorsPublic=true}；其余保持 null（序列化省略）。
     * 单次 IN 查询，避免逐赛事查询。
     */
    public void fillHonorsPublic(List<Event> events) {
        if (events == null || events.isEmpty()) {
            return;
        }
        List<Long> candidateIds = new ArrayList<>();
        for (Event event : events) {
            if (event != null && event.getId() != null
                    && STATUS_ENDED.equals(event.getStatus())
                    && !Event.SCOPE_TEAM_PRIVATE.equals(event.getEventScope())) {
                candidateIds.add(event.getId());
            }
        }
        if (candidateIds.isEmpty()) {
            return;
        }
        Set<Long> enabledEventIds = new HashSet<>();
        for (EventHonorsShare share : this.shareRepository
                .findByEventIdInAndEnabledTrueAndDeletedAtIsNull(candidateIds)) {
            if (share != null && share.getEventId() != null) {
                enabledEventIds.add(share.getEventId());
            }
        }
        for (Event event : events) {
            if (event != null && enabledEventIds.contains(event.getId())) {
                event.setHonorsPublic(Boolean.TRUE);
            }
        }
    }

    /** 公开视图裁剪：仅保留最佳阵容与个人奖项的生效球员（不下发候选池/出场球员池）。 */
    private static EventHonorsPublicDto toPublicDto(EventHonorsDto dto) {
        List<EventHonorsPublicSlotDto> slots = new ArrayList<>(dto.slots().size());
        for (EventHonorsSlotDto slot : dto.slots()) {
            slots.add(new EventHonorsPublicSlotDto(slot.position(), slot.selected()));
        }
        List<EventHonorsPublicAwardDto> awards = new ArrayList<>(dto.awards().size());
        for (EventHonorsAwardDto award : dto.awards()) {
            awards.add(new EventHonorsPublicAwardDto(award.awardType(), award.position(), award.selected()));
        }
        return new EventHonorsPublicDto(dto.eventId(), dto.eventName(), dto.gameMode(), slots, awards);
    }

    /**
     * 球员个人荣誉（个人驾驶舱「个人荣誉」模块）：汇总该球员在本租户已结束赛事中最终生效的
     * 最佳阵容入选与个人奖项（系统推荐叠加人工调整），按赛事结束日期（回退开始日期）倒序返回。
     *
     * @param playerId 球员 ID
     * @param tenantId 租户 ID（仅统计该租户赛事）
     * @return 荣誉汇总；无荣誉时 items 为空
     */
    public PlayerHonorsDto playerHonors(Long playerId, Long tenantId) {
        if (playerId == null || tenantId == null) {
            return emptyHonors(playerId);
        }
        Set<Long> eventIds = this.playerHonorEventIds(playerId, tenantId);
        if (eventIds.isEmpty()) {
            return emptyHonors(playerId);
        }
        List<PlayerHonorItemDto> items = new ArrayList<>();
        for (Event event : this.playerHonorEvents(eventIds, tenantId)) {
            this.collectPlayerHonors(event, playerId, items);
        }
        int lineupCount = (int) items.stream()
                .filter(item -> CATEGORY_BEST_LINEUP.equals(item.category())).count();
        return new PlayerHonorsDto(playerId, items.size(), lineupCount, items.size() - lineupCount, items);
    }

    /** 无荣誉时的空汇总（items 为不可变空列表）。 */
    private static PlayerHonorsDto emptyHonors(Long playerId) {
        return new PlayerHonorsDto(playerId, 0, 0, 0, List.of());
    }

    /** 候选赛事：该球员有计入排行的已结束赛事 + 人工最佳阵容/奖项行涉及的同租户赛事。 */
    private Set<Long> playerHonorEventIds(Long playerId, Long tenantId) {
        Set<Long> eventIds = new LinkedHashSet<>();
        List<Long> statEventIds = this.gamePlayerStatRepository
                .selectEndedEventIdsByPlayerAndTenant(playerId, tenantId);
        if (statEventIds != null) {
            for (Long id : statEventIds) {
                addIfNotNull(eventIds, id);
            }
        }
        for (EventAward row : this.awardRepository.findByPlayerIdAndDeletedAtIsNull(playerId)) {
            if (row != null && Objects.equals(row.getTenantId(), tenantId)) {
                addIfNotNull(eventIds, row.getEventId());
            }
        }
        for (EventBestLineupSlot row : this.slotRepository.findByPlayerIdAndDeletedAtIsNull(playerId)) {
            if (row != null && Objects.equals(row.getTenantId(), tenantId)) {
                addIfNotNull(eventIds, row.getEventId());
            }
        }
        return eventIds;
    }

    /** 加载同租户、未删除且已结束的候选赛事，按结束日期（回退开始日期）倒序、再按 ID 倒序。 */
    private List<Event> playerHonorEvents(Set<Long> eventIds, Long tenantId) {
        List<Event> events = new ArrayList<>();
        for (Event event : this.eventRepository.findAllById(eventIds)) {
            if (isHonorEvent(event, tenantId)) {
                events.add(event);
            }
        }
        events.sort(Comparator.comparing(EventHonorsService::eventEndOrStartDate, Comparator.reverseOrder())
                .thenComparing(Event::getId, Comparator.reverseOrder()));
        return events;
    }

    /** 荣誉候选赛事校验：存在、未删除、同租户、已结束且非私人赛事（仅正式赛事参与公开荣誉）。 */
    private static boolean isHonorEvent(Event event, Long tenantId) {
        return event != null && event.getId() != null && event.getDeletedAt() == null
                && Objects.equals(event.getTenantId(), tenantId) && STATUS_ENDED.equals(event.getStatus())
                && !Event.SCOPE_TEAM_PRIVATE.equals(event.getEventScope());
    }

    /** 计算单个赛事的最终荣誉并收集该球员命中的最佳阵容/个人奖项条目。 */
    private void collectPlayerHonors(Event event, Long playerId, List<PlayerHonorItemDto> items) {
        EventHonorsDto dto = this.render(this.buildContext(event));
        for (EventHonorsSlotDto slot : dto.slots()) {
            EventHonorsPlayerDto selected = slot.selected();
            if (selected != null && Objects.equals(selected.playerId(), playerId)) {
                items.add(this.honorItem(event, selected, CATEGORY_BEST_LINEUP, null, slot.position()));
            }
        }
        for (EventHonorsAwardDto award : dto.awards()) {
            EventHonorsPlayerDto selected = award.selected();
            if (selected != null && Objects.equals(selected.playerId(), playerId)) {
                items.add(this.honorItem(event, selected, CATEGORY_AWARD, award.awardType(), award.position()));
            }
        }
    }

    /** 组装单条荣誉条目：无日期时 eventEndDate 为 null，无守位时 position 为空串。 */
    private PlayerHonorItemDto honorItem(Event event, EventHonorsPlayerDto player, String category,
            String awardType, String position) {
        String date = eventEndOrStartDate(event);
        return new PlayerHonorItemDto(event.getId(), event.getName(), date.isEmpty() ? null : date,
                event.getLeagueId(), normalizeGameMode(event.getGameMode()), player.teamId(),
                player.teamName(), category, awardType, position == null ? "" : position);
    }

    /** 荣誉展示与排序日期：赛事结束日期优先，缺省回退开始日期，均无则为空串。 */
    private static String eventEndOrStartDate(Event event) {
        if (event == null) {
            return "";
        }
        String end = event.getEndDate() == null ? "" : event.getEndDate().trim();
        if (!end.isEmpty()) {
            return end;
        }
        return event.getStartDate() == null ? "" : event.getStartDate().trim();
    }

    /** 保存人工调整（按类别全量替换，null=恢复推荐），返回与 get 相同结构的视图。 */
    @Transactional(rollbackFor = Exception.class)
    public EventHonorsDto save(Long eventId, EventHonorsSaveRequest request) {
        Event event = this.requireEndedEvent(eventId, true);
        HonorsContext context = this.buildContext(event);
        this.assertExpectedVersion(request, context);
        SavePlan plan = this.normalizeSave(request, context);
        this.validateParticipants(context, plan);
        if (plan.lineup() != null) {
            this.applyLineup(event, context, plan.lineup());
        }
        if (plan.awards() != null) {
            this.applyAwards(event, context, plan.awards());
        }
        HonorsContext refreshed = context.withRows(this.slotRepository.findByEventId(eventId),
                this.awardRepository.findByEventId(eventId));
        return this.render(refreshed);
    }

    /** 并发保护：请求携带 expectedVersion 时，与赛事行锁内的当前人工行指纹比对；不一致 → 409。 */
    private void assertExpectedVersion(EventHonorsSaveRequest request, HonorsContext context) {
        String expectedVersion = request == null ? null : request.expectedVersion();
        if (expectedVersion == null || expectedVersion.isBlank()) {
            return;
        }
        String current = EventHonorsService.versionOf(context.lineupRows(), context.awardRows());
        if (!current.equals(expectedVersion)) {
            throw new BusinessException(409, "赛事荣誉已被他人修改，请刷新后重试");
        }
    }

    /** 存在/软删/租户/写守卫/已结束 五项校验（写路径对赛事行加悲观锁串行化）。 */
    private Event requireEndedEvent(Long eventId, boolean forUpdate) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Event event = eventId == null ? null
                : (forUpdate ? this.eventRepository.findByIdForUpdate(eventId)
                        : this.eventRepository.findById(eventId)).orElse(null);
        if (event == null || event.getDeletedAt() != null) {
            throw new BusinessException(404, "赛事不存在");
        }
        if (!this.tenantQueryPolicyService.isGlobalQueryMode()
                && !Objects.equals(event.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(403, "无权管理该赛事");
        }
        this.resourceGuard.assertCanManageEvent(eventId);
        if (!STATUS_ENDED.equals(event.getStatus())) {
            throw new BusinessException(400, "赛事结束后才能评选赛事荣誉");
        }
        return event;
    }

    /** 汇总评选上下文：门槛、整体池、位置资格、归属队、人工行、出场池与最佳阵容评分数据（一次查询供校验与渲染复用）。 */
    private HonorsContext buildContext(Event event) {
        String gameMode = normalizeGameMode(event.getGameMode());
        Long tenantId = event.getTenantId();
        int maxGames = this.statsLeadersMapper.selectMaxTeamScheduledGames(
                tenantId, event.getId(), null, null, gameMode);
        int minPa = LeaderQualification.minPlateAppearances(maxGames);
        int minIp = LeaderQualification.minInningsPitched(maxGames);
        int goldGloveMinGames = maxGames <= 0 ? 0 : (maxGames + 1) / 2;
        List<BattingLeaderDTO> battingPool = this.battingRows(tenantId, event.getId(), gameMode,
                StatsLeadersOrderBy.batting("ops", "desc"), POOL_LIMIT);
        List<PitchingLeaderDTO> pitchingPool = this.pitchingRows(tenantId, event.getId(), gameMode,
                StatsLeadersOrderBy.pitching("era", "asc"), POOL_LIMIT);
        List<FieldingLeaderDTO> fieldingPool = this.fieldingRows(tenantId, event.getId(), null, gameMode,
                StatsLeadersOrderBy.fielding("inn", "desc"), POOL_LIMIT);
        Map<Long, Long> teamByPlayer = this.attributionByPlayer(event.getId());
        List<EventBestLineupSlot> lineupRows = this.slotRepository.findByEventId(event.getId());
        List<EventAward> awardRows = this.awardRepository.findByEventId(event.getId());
        Map<Long, Team> teams = this.loadTeams(this.collectTeamIds(
                battingPool, pitchingPool, fieldingPool, teamByPlayer, lineupRows, awardRows));
        LineupData lineupData = this.buildLineupData(event, gameMode, battingPool, pitchingPool, fieldingPool);
        return new HonorsContext(event, gameMode, this.positionsFor(gameMode), maxGames, minPa, minIp,
                Math.max(maxGames, 0) * 9, goldGloveMinGames, battingPool, pitchingPool, fieldingPool,
                teamByPlayer, teams, this.numberIndex(battingPool, pitchingPool),
                lineupRows, awardRows,
                this.collectParticipantIds(battingPool, pitchingPool, fieldingPool,
                        lineupData.positionGames().keySet()),
                lineupData);
    }

    /** 最佳阵容数据：本赛事球员×守位场次 + 本次赛事范围个人主场综合评分 + 球员资料/榜单索引。 */
    private LineupData buildLineupData(Event event, String gameMode, List<BattingLeaderDTO> battingPool,
            List<PitchingLeaderDTO> pitchingPool, List<FieldingLeaderDTO> fieldingPool) {
        Map<Long, Map<String, Integer>> positionGames = this.loadPositionGames(event.getId());
        Map<Long, EventOverallScore> overallScores = this.clubhouseEvaluationService
                .evaluateEventOverallScores(event.getTenantId(), event.getId(), event.getLeagueId(), gameMode);
        if (overallScores == null) {
            overallScores = Map.of();
        }
        Set<Long> playerIds = new LinkedHashSet<>(overallScores.keySet());
        playerIds.addAll(positionGames.keySet());
        Map<Long, Player> players = new HashMap<>();
        if (!playerIds.isEmpty()) {
            for (Player player : this.playerRepository.findAllById(playerIds)) {
                if (player != null && player.getId() != null) {
                    players.put(player.getId(), player);
                }
            }
        }
        return new LineupData(positionGames, overallScores, players,
                firstByPlayer(battingPool, BattingLeaderDTO::getPlayerId),
                firstByPlayer(pitchingPool, PitchingLeaderDTO::getPlayerId),
                firstByPlayer(fieldingPool, FieldingLeaderDTO::getPlayerId),
                firstIndexByPlayer(battingPool, BattingLeaderDTO::getPlayerId),
                firstIndexByPlayer(pitchingPool, PitchingLeaderDTO::getPlayerId));
    }

    /** 榜单按球员去重取首行（跳过空行与空球员）。 */
    private static <T> Map<Long, T> firstByPlayer(List<T> rows, Function<T, Long> playerIdOf) {
        Map<Long, T> index = new LinkedHashMap<>();
        for (T row : rows) {
            Long playerId = row == null ? null : playerIdOf.apply(row);
            if (playerId != null) {
                index.putIfAbsent(playerId, row);
            }
        }
        return index;
    }

    /** 榜单球员首次出现的下标（多次上榜取首次，未上榜者由 LineupData 兜底为 MAX_VALUE）。 */
    private static <T> Map<Long, Integer> firstIndexByPlayer(List<T> rows, Function<T, Long> playerIdOf) {
        Map<Long, Integer> index = new HashMap<>();
        for (int i = 0; i < rows.size(); i++) {
            T row = rows.get(i);
            Long playerId = row == null ? null : playerIdOf.apply(row);
            if (playerId != null) {
                index.putIfAbsent(playerId, Integer.valueOf(i));
            }
        }
        return index;
    }

    /** 组装最终视图：最佳阵容按固定位置顺序，个人奖项固定为 MVP/最佳投手/金手套/银棒奖。 */
    private EventHonorsDto render(HonorsContext context) {
        Map<String, EventBestLineupSlot> lineupByPosition = this.indexLineup(context.lineupRows());
        Map<String, EventAward> awardByKey = this.indexAwards(context.awardRows());
        Map<String, SlotView> slotViews = this.buildLineupViews(context, lineupByPosition);
        List<EventHonorsSlotDto> slots = new ArrayList<>(context.positions().size());
        for (String position : context.positions()) {
            slots.add(this.toSlotDto(context, position, slotViews.get(position),
                    lineupByPosition.get(position)));
        }
        Event event = context.event();
        return new EventHonorsDto(event.getId(), event.getName(), context.gameMode(), event.getStatus(),
                Integer.valueOf(context.maxGames()), Integer.valueOf(context.minPa()),
                Integer.valueOf(context.minIp()), Integer.valueOf(context.goldGloveMinOuts()),
                Integer.valueOf(context.goldGloveMinGames()), slots, this.buildAwards(context, awardByKey),
                this.toParticipants(context),
                EventHonorsService.versionOf(context.lineupRows(), context.awardRows()));
    }

    /**
     * 人工行状态指纹：最佳阵容与个人奖项按固定键排序后序列化，取 UUID v3（MD5）。
     * 系统推荐不落库、不参与指纹；行新增/删除/球员或球队快照变化都会改变指纹。
     */
    static String versionOf(List<EventBestLineupSlot> lineupRows, List<EventAward> awardRows) {
        StringBuilder sb = new StringBuilder();
        lineupRows.stream()
                .sorted(Comparator.comparing(EventBestLineupSlot::getPosition, NULLS_FIRST_TEXT))
                .forEach(row -> sb.append("L|").append(row.getPosition()).append('|')
                        .append(row.getPlayerId()).append('|').append(row.getTeamId()).append('\n'));
        awardRows.stream()
                .sorted(Comparator.comparing(EventAward::getAwardType, NULLS_FIRST_TEXT)
                        .thenComparing(EventAward::getPosition, NULLS_FIRST_TEXT))
                .forEach(row -> sb.append("A|").append(row.getAwardType()).append('|')
                        .append(row.getPosition()).append('|').append(row.getPlayerId()).append('|')
                        .append(row.getTeamId()).append('\n'));
        return UUID.nameUUIDFromBytes(sb.toString().getBytes(StandardCharsets.UTF_8)).toString();
    }

    /** 最佳阵容视图：按本次赛事范围个人主场综合评分选人；同一球员只出现一次，人工行先占位。 */
    private Map<String, SlotView> buildLineupViews(HonorsContext context,
            Map<String, EventBestLineupSlot> manualByPosition) {
        Map<String, Long> manualPlayerByPosition = new LinkedHashMap<>();
        for (Map.Entry<String, EventBestLineupSlot> entry : manualByPosition.entrySet()) {
            // 仅当前运动类型的合法位置才占位（忽略历史遗留的跨赛制行）
            if (context.positions().contains(entry.getKey())) {
                manualPlayerByPosition.put(entry.getKey(), entry.getValue().getPlayerId());
            }
        }
        Set<Long> used = new HashSet<>();
        for (Long playerId : manualPlayerByPosition.values()) {
            if (playerId != null) {
                used.add(playerId);
            }
        }
        List<String> outfieldSlots = this.outfieldPositions(context.gameMode());
        List<String> autoOutfield = new ArrayList<>();
        for (String slot : outfieldSlots) {
            if (!manualPlayerByPosition.containsKey(slot)) {
                autoOutfield.add(slot);
            }
        }
        Map<String, SlotView> views = new LinkedHashMap<>();
        for (String unit : this.lineupAutoUnits(context, manualPlayerByPosition, outfieldSlots, autoOutfield)) {
            if (LINEUP_OUTFIELD_UNIT.equals(unit)) {
                Map<String, SlotView> group = this.outfieldLineupViews(context, autoOutfield, used);
                for (Map.Entry<String, SlotView> entry : group.entrySet()) {
                    this.putView(views, used, entry.getKey(), entry.getValue());
                }
            } else {
                this.putView(views, used, unit, this.lineupSlotView(context, unit, used));
            }
        }
        if (context.positions().contains(POSITION_DH) && !manualPlayerByPosition.containsKey(POSITION_DH)) {
            this.putView(views, used, POSITION_DH, this.lineupSlotView(context, POSITION_DH, used));
        }
        for (String position : context.positions()) {
            if (!manualPlayerByPosition.containsKey(position)) {
                continue;
            }
            Set<Long> exclude = new HashSet<>(used);
            exclude.remove(manualPlayerByPosition.get(position));
            views.put(position, this.lineupSlotView(context, position, exclude));
        }
        return views;
    }

    /** 自动选人单元：非外野/非 DH 的单守位 + 外野合并组（若有空位）；按候选稀缺度升序稳定排序。 */
    private List<String> lineupAutoUnits(HonorsContext context, Map<String, Long> manualPlayerByPosition,
            List<String> outfieldSlots, List<String> autoOutfield) {
        List<String> units = new ArrayList<>();
        for (String position : context.positions()) {
            if (POSITION_DH.equals(position) || outfieldSlots.contains(position)) {
                continue;
            }
            if (!manualPlayerByPosition.containsKey(position)) {
                units.add(position);
            }
        }
        if (!autoOutfield.isEmpty()) {
            units.add(LINEUP_OUTFIELD_UNIT);
        }
        units.sort(Comparator.comparingInt(unit -> this.lineupScarcity(context, unit)));
        return units;
    }

    /** 写入位置视图并记录推荐球员已占位（同一球员只出现一次）。 */
    private void putView(Map<String, SlotView> views, Set<Long> used, String position, SlotView view) {
        views.put(position, view);
        EventHonorsPlayerDto recommended = view == null ? null : view.recommended();
        if (recommended != null && recommended.playerId() != null) {
            used.add(recommended.playerId());
        }
    }

    /** 最佳阵容单格推荐：按位置类型取候选（投手/外野/指定打击/其余守位），推荐取首个未占位者。 */
    private SlotView lineupSlotView(HonorsContext context, String position, Set<Long> excluded) {
        List<LineupCandidate> candidates;
        if (POSITION_PITCHER.equals(position)) {
            candidates = this.pitcherCandidates(context);
        } else if (this.outfieldPositions(context.gameMode()).contains(position)) {
            candidates = this.outfieldCandidates(context);
        } else if (POSITION_DH.equals(position)) {
            candidates = this.battingCandidates(context);
        } else {
            candidates = this.positionCandidates(context, position);
        }
        return this.toLineupSlotView(context, candidates, excluded);
    }

    /**
     * 单类别逐位置视图（同一球员只出现一次）：人工行先占位；自动位置按候选稀缺度从小到大
     * 逐个选人并加入已用集合；人工位置最后计算推荐，排除其余已选球员（允许推荐其自身，
     * 便于「恢复推荐」）。
     */
    private Map<String, SlotView> dedupedPositionViews(List<String> positions,
            Map<String, Long> manualPlayerByPosition, ToIntFunction<String> scarcityOf,
            BiFunction<String, Set<Long>, SlotView> viewFactory) {
        Set<Long> usedPlayerIds = new HashSet<>();
        for (Long playerId : manualPlayerByPosition.values()) {
            if (playerId != null) {
                usedPlayerIds.add(playerId);
            }
        }
        List<String> autoPositions = new ArrayList<>();
        for (String position : positions) {
            if (!manualPlayerByPosition.containsKey(position)) {
                autoPositions.add(position);
            }
        }
        Map<String, Integer> scarcity = new HashMap<>();
        for (String position : autoPositions) {
            scarcity.put(position, Integer.valueOf(scarcityOf.applyAsInt(position)));
        }
        // 稀缺度升序（稳定排序保持固定位置顺序）
        autoPositions.sort(Comparator.comparingInt(scarcity::get));
        Map<String, SlotView> views = new LinkedHashMap<>();
        for (String position : autoPositions) {
            SlotView view = viewFactory.apply(position, usedPlayerIds);
            views.put(position, view);
            if (view.recommended() != null) {
                usedPlayerIds.add(view.recommended().playerId());
            }
        }
        for (Map.Entry<String, Long> entry : manualPlayerByPosition.entrySet()) {
            Set<Long> exclude = new HashSet<>(usedPlayerIds);
            exclude.remove(entry.getValue());
            views.put(entry.getKey(), viewFactory.apply(entry.getKey(), exclude));
        }
        return views;
    }

    /** 最佳阵容单元稀缺度：可评分候选数（无评分候选时按合格人数），数值越小越先占位。 */
    private int lineupScarcity(HonorsContext context, String unit) {
        if (LINEUP_OUTFIELD_UNIT.equals(unit)) {
            List<String> outfield = this.outfieldPositions(context.gameMode());
            return this.positionScarcity(context, games -> this.playedAnyOutfield(games, outfield));
        }
        if (POSITION_PITCHER.equals(unit)) {
            int qualified = 0;
            for (PitchingLeaderDTO row : context.pitchingPool()) {
                if (row != null && this.pitchQualified(row, context)
                        && context.lineupData().overallValue(row.getPlayerId()) != null) {
                    qualified++;
                }
            }
            return qualified > 0 ? qualified : context.pitchingPool().size();
        }
        return this.positionScarcity(context, games -> games.containsKey(unit));
    }

    /** 守位资格稀缺度：可评分人数（无人有评分时按有资格人数）。 */
    private int positionScarcity(HonorsContext context, Predicate<Map<String, Integer>> eligible) {
        LineupData data = context.lineupData();
        int eligibleCount = 0;
        int scored = 0;
        for (Map.Entry<Long, Map<String, Integer>> entry : data.positionGames().entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null || !eligible.test(entry.getValue())) {
                continue;
            }
            eligibleCount++;
            if (data.overallValue(entry.getKey()) != null) {
                scored++;
            }
        }
        return scored > 0 ? scored : eligibleCount;
    }

    private boolean playedAnyOutfield(Map<String, Integer> games, List<String> outfield) {
        if (games == null || games.isEmpty()) {
            return false;
        }
        for (String position : outfield) {
            if (games.containsKey(position)) {
                return true;
            }
        }
        return false;
    }

    private List<String> outfieldPositions(String gameMode) {
        return MODE_SOFTBALL.equals(normalizeGameMode(gameMode))
                ? SOFTBALL_OUTFIELD_POSITIONS : BASEBALL_OUTFIELD_POSITIONS;
    }

    /** 单守位候选：本次赛事在该守位出场的球员，按综合评分降序（无评分最后，同分按原打击榜顺序）。 */
    private List<LineupCandidate> positionCandidates(HonorsContext context, String position) {
        return this.positionGameCandidates(context, games -> games.containsKey(position));
    }

    /** 外野合并候选：本次赛事出场过任一外野守位（垒球含 XF）的球员，按综合评分降序。 */
    private List<LineupCandidate> outfieldCandidates(HonorsContext context) {
        List<String> outfield = this.outfieldPositions(context.gameMode());
        return this.positionGameCandidates(context, games -> this.playedAnyOutfield(games, outfield));
    }

    /** 按守位资格扫描本赛事守位出场表，生成综合评分降序的击球员候选。 */
    private List<LineupCandidate> positionGameCandidates(HonorsContext context,
            Predicate<Map<String, Integer>> eligible) {
        List<LineupCandidate> candidates = new ArrayList<>();
        LineupData data = context.lineupData();
        for (Map.Entry<Long, Map<String, Integer>> entry : data.positionGames().entrySet()) {
            Long playerId = entry.getKey();
            if (playerId == null || entry.getValue() == null || !eligible.test(entry.getValue())) {
                continue;
            }
            Integer score = data.overallValue(playerId);
            candidates.add(new LineupCandidate(playerId, score, data.battingOrderOf(playerId), false,
                    score != null));
        }
        candidates.sort(LINEUP_RANK_ORDER);
        return candidates;
    }

    /** 投手位候选：本次赛事有投球记录的球员；IP 达标且可评分者优先，其后按综合评分降序。 */
    private List<LineupCandidate> pitcherCandidates(HonorsContext context) {
        List<LineupCandidate> candidates = new ArrayList<>();
        LineupData data = context.lineupData();
        List<PitchingLeaderDTO> pool = context.pitchingPool();
        for (int i = 0; i < pool.size(); i++) {
            PitchingLeaderDTO row = pool.get(i);
            if (row == null || row.getPlayerId() == null) {
                continue;
            }
            Integer score = data.overallValue(row.getPlayerId());
            boolean qualified = score != null && this.pitchQualified(row, context);
            candidates.add(new LineupCandidate(row.getPlayerId(), score, data.pitchingOrderOf(row.getPlayerId()),
                    true, qualified));
        }
        candidates.sort(PITCHER_RANK_ORDER);
        return candidates;
    }

    /** DH 候选：本次赛事有打击记录的击球员，按综合评分降序（同分按原打击榜顺序）。 */
    private List<LineupCandidate> battingCandidates(HonorsContext context) {
        List<LineupCandidate> candidates = new ArrayList<>();
        LineupData data = context.lineupData();
        for (BattingLeaderDTO row : context.battingPool()) {
            if (row == null || row.getPlayerId() == null) {
                continue;
            }
            Integer score = data.overallValue(row.getPlayerId());
            candidates.add(new LineupCandidate(row.getPlayerId(), score, data.battingOrderOf(row.getPlayerId()),
                    false, score != null));
        }
        candidates.sort(LINEUP_RANK_ORDER);
        return candidates;
    }

    /** 按排序候选生成 SlotView：候选列表取前 30，推荐取首个未占位者。 */
    private SlotView toLineupSlotView(HonorsContext context, List<LineupCandidate> ranked, Set<Long> excluded) {
        EventHonorsPlayerDto recommended = null;
        for (LineupCandidate candidate : ranked) {
            if (!excluded.contains(candidate.playerId())) {
                recommended = this.toLineupPlayer(context, candidate);
                break;
            }
        }
        return new SlotView(recommended, this.toLineupPlayers(context, ranked));
    }

    /** 候选列表 DTO：按排序取前 CANDIDATE_LIMIT 名（替换弹窗展示用，不受已占位影响）。 */
    private List<EventHonorsPlayerDto> toLineupPlayers(HonorsContext context, List<LineupCandidate> ranked) {
        List<EventHonorsPlayerDto> candidates = new ArrayList<>();
        for (LineupCandidate candidate : ranked) {
            if (candidates.size() >= CANDIDATE_LIMIT) {
                break;
            }
            candidates.add(this.toLineupPlayer(context, candidate));
        }
        return candidates;
    }

    /** 外野合并选人并按出场位置落位：取前 N 名（N=空位守位数），主守位优先、被占后按综合分补空位。 */
    private Map<String, SlotView> outfieldLineupViews(HonorsContext context, List<String> openSlots,
            Set<Long> excluded) {
        List<LineupCandidate> ranked = this.outfieldCandidates(context);
        List<EventHonorsPlayerDto> candidateDtos = this.toLineupPlayers(context, ranked);
        List<LineupCandidate> selected = new ArrayList<>();
        for (LineupCandidate candidate : ranked) {
            if (selected.size() >= openSlots.size()) {
                break;
            }
            if (!excluded.contains(candidate.playerId())) {
                selected.add(candidate);
            }
        }
        Map<String, LineupCandidate> assigned = this.assignOutfieldSlots(context, openSlots, selected);
        Map<String, SlotView> views = new LinkedHashMap<>();
        for (String slot : openSlots) {
            LineupCandidate pick = assigned.get(slot);
            views.put(slot, new SlotView(pick == null ? null : this.toLineupPlayer(context, pick),
                    candidateDtos));
        }
        return views;
    }

    /** 落位：先按各人本次赛事出场最多外野守位放入空位（并列按 LF→CF→RF→XF），被占者按综合分补剩余空位。 */
    private Map<String, LineupCandidate> assignOutfieldSlots(HonorsContext context, List<String> openSlots,
            List<LineupCandidate> selected) {
        Map<String, LineupCandidate> assigned = new HashMap<>();
        List<LineupCandidate> deferred = new ArrayList<>();
        for (LineupCandidate candidate : selected) {
            String primary = this.primaryOutfieldPosition(context, candidate.playerId());
            if (primary != null && openSlots.contains(primary) && !assigned.containsKey(primary)) {
                assigned.put(primary, candidate);
            } else {
                deferred.add(candidate);
            }
        }
        int cursor = 0;
        for (LineupCandidate candidate : deferred) {
            while (cursor < openSlots.size() && assigned.containsKey(openSlots.get(cursor))) {
                cursor++;
            }
            if (cursor >= openSlots.size()) {
                break;
            }
            assigned.put(openSlots.get(cursor), candidate);
            cursor++;
        }
        return assigned;
    }

    private String primaryOutfieldPosition(HonorsContext context, Long playerId) {
        Map<String, Integer> games = playerId == null ? null
                : context.lineupData().positionGames().get(playerId);
        if (games == null || games.isEmpty()) {
            return null;
        }
        String best = null;
        int bestGames = 0;
        for (String position : this.outfieldPositions(context.gameMode())) {
            int count = games.getOrDefault(position, 0);
            if (count > bestGames) {
                bestGames = count;
                best = position;
            }
        }
        return best;
    }

    /** 最佳阵容球员 DTO：按位置口径附带打击/投球数据（含综合评分、权重指标与球员卡资料）。 */
    private EventHonorsPlayerDto toLineupPlayer(HonorsContext context, LineupCandidate candidate) {
        LineupData data = context.lineupData();
        Long playerId = candidate.playerId();
        if (candidate.pitcherSlot()) {
            PitchingLeaderDTO row = data.pitchingByPlayer().get(playerId);
            if (row != null) {
                return this.toPitchingPlayer(row, context, candidate.qualified());
            }
        } else {
            BattingLeaderDTO row = data.battingByPlayer().get(playerId);
            if (row != null) {
                return this.toBattingPlayer(row, context, candidate.qualified());
            }
        }
        return this.fallbackLineupPlayer(context, playerId, candidate.qualified());
    }

    private EventHonorsPlayerDto withOverall(LineupData data, Long playerId, EventHonorsPlayerDto base) {
        EventOverallScore overall = overallOf(data, playerId);
        return this.withOverallSummary(overall, this.withWeightedStats(overall, base));
    }

    /** 附加综合评分与等级（最佳阵容/MVP/人工 MVP）；不改写已带权重指标的领域统计。 */
    private EventHonorsPlayerDto withOverallSummary(EventOverallScore overall, EventHonorsPlayerDto base) {
        if (overall == null) {
            return base;
        }
        Map<String, Object> stats = statsCopyOf(base);
        stats.put("overallScore", overall.score());
        if (overall.grade() != null) {
            stats.put("overallGrade", overall.grade());
        }
        return copyPlayer(base, stats);
    }

    /** 附加本次赛事个人主场评价的各领域高权重指标（已有同键统计时不覆盖）。 */
    private EventHonorsPlayerDto withWeightedStats(EventOverallScore overall, EventHonorsPlayerDto base) {
        if (base == null) {
            return null;
        }
        Map<String, Object> weighted = weightedStatsOf(overall);
        if (weighted.isEmpty()) {
            return base;
        }
        Map<String, Object> stats = statsCopyOf(base);
        for (Map.Entry<String, Object> entry : weighted.entrySet()) {
            if (entry.getKey() != null && entry.getValue() != null) {
                stats.putIfAbsent(entry.getKey(), entry.getValue());
            }
        }
        return copyPlayer(base, stats);
    }

    private static EventOverallScore overallOf(LineupData data, Long playerId) {
        return data == null || playerId == null ? null : data.overallScores().get(playerId);
    }

    private static Map<String, Object> weightedStatsOf(EventOverallScore overall) {
        return overall == null || overall.weightedStats() == null ? Map.of() : overall.weightedStats();
    }

    private static Map<String, Object> statsCopyOf(EventHonorsPlayerDto base) {
        return base.stats() == null ? new LinkedHashMap<>() : new LinkedHashMap<>(base.stats());
    }

    private static EventHonorsPlayerDto copyPlayer(EventHonorsPlayerDto base, Map<String, Object> stats) {
        return new EventHonorsPlayerDto(base.playerId(), base.playerName(), base.number(), base.teamId(),
                base.teamName(), base.score(), base.qualified(), stats,
                base.avatar(), base.throwHand(), base.batHand(), base.primaryPosition(), base.teamLogo());
    }

    /** 附加综合评分/等级、权重指标与球员卡资料（头像、投打、档案守位、归属队队徽）。 */
    private EventHonorsPlayerDto enrich(HonorsContext context, Long playerId, Long teamId,
            EventHonorsPlayerDto base) {
        if (base == null) {
            return null;
        }
        EventHonorsPlayerDto withStats = this.withOverall(
                context == null ? null : context.lineupData(), playerId, base);
        return this.withProfile(context, playerId, teamId, withStats);
    }

    private EventHonorsPlayerDto withProfile(HonorsContext context, Long playerId, Long teamId,
            EventHonorsPlayerDto base) {
        Player player = this.findPlayer(context, playerId);
        Team team = teamId == null || context == null ? null : context.teams().get(teamId);
        return new EventHonorsPlayerDto(base.playerId(), base.playerName(), base.number(), base.teamId(),
                base.teamName(), base.score(), base.qualified(), base.stats(),
                player == null ? base.avatar() : player.getAvatar(),
                player == null ? base.throwHand() : player.getThrowHand(),
                player == null ? base.batHand() : player.getBatHand(),
                player == null ? base.primaryPosition() : primaryPositionOf(player),
                team == null ? base.teamLogo() : team.getLogo());
    }

    private Player findPlayer(HonorsContext context, Long playerId) {
        if (playerId == null) {
            return null;
        }
        Player cached = context == null ? null : context.lineupData().players().get(playerId);
        return cached != null ? cached : this.playerRepository.findById(playerId).orElse(null);
    }

    private static String primaryPositionOf(Player player) {
        String position = firstPositionOf(player.getProfilePositionsList());
        if (position == null) {
            position = firstPositionOf(player.getPositionsList());
        }
        if (position == null) {
            position = firstPositionToken(player.getProfilePositions());
        }
        return position != null ? position : firstPositionToken(player.getPositions());
    }

    private static String firstPositionOf(List<String> positions) {
        if (positions == null) {
            return null;
        }
        for (String position : positions) {
            if (position != null && !position.isBlank()) {
                return position.trim();
            }
        }
        return null;
    }

    private static String firstPositionToken(String raw) {
        if (raw == null) {
            return null;
        }
        for (String token : raw.replace("\"", "").replace("[", "").replace("]", "").split("[、,，\\s]+")) {
            if (!token.isBlank()) {
                return token.trim();
            }
        }
        return null;
    }

    private EventHonorsPlayerDto fallbackLineupPlayer(HonorsContext context, Long playerId, boolean qualified) {
        LineupData data = context.lineupData();
        Player player = data.players().get(playerId);
        FieldingLeaderDTO fielding = data.fieldingByPlayer().get(playerId);
        Long teamId = this.resolveTeamId(playerId, player == null ? null : player.getTeamId(), context);
        String name = player == null ? null : (player.getName() != null ? player.getName() : player.getShortName());
        String number = player != null && player.getNumber() != null ? player.getNumber()
                : context.numberByPlayer().get(playerId);
        Map<String, Object> stats = fielding == null ? new LinkedHashMap<>()
                : new LinkedHashMap<>(this.fieldingStats(fielding));
        EventHonorsPlayerDto base = new EventHonorsPlayerDto(playerId, name, number, teamId,
                this.resolveTeamName(teamId, fielding == null ? null : fielding.getTeamName(), context), null,
                Boolean.valueOf(qualified), stats);
        return this.enrich(context, playerId, teamId, base);
    }

    /** 位置稀缺度：达标候选数（无达标时按可出赛人数），数值越小越先占位。 */
    private int qualifiedCount(HonorsContext context, String position) {
        if (POSITION_PITCHER.equals(position)) {
            int qualified = 0;
            for (PitchingLeaderDTO row : context.pitchingPool()) {
                if (this.pitchQualified(row, context)) {
                    qualified++;
                }
            }
            return qualified > 0 ? qualified : context.pitchingPool().size();
        }
        int qualified = 0;
        int eligible = 0;
        for (BattingLeaderDTO row : context.battingPool()) {
            if (!this.eligibleFor(context, row.getPlayerId(), position)) {
                continue;
            }
            eligible++;
            if (intValue(row.getPa()) >= context.minPa()) {
                qualified++;
            }
        }
        return qualified > 0 ? qualified : eligible;
    }

    /** 单个最佳阵容位置 DTO：推荐来自全局去重后的视图，人工行覆盖 selected。 */
    private EventHonorsSlotDto toSlotDto(HonorsContext context, String position, SlotView view,
            EventBestLineupSlot manualRow) {
        EventHonorsPlayerDto recommended = view == null ? null : view.recommended();
        List<EventHonorsPlayerDto> candidates = view == null ? List.of() : view.candidates();
        EventHonorsPlayerDto selected = recommended;
        boolean manual = manualRow != null;
        if (manual) {
            selected = this.resolveManual(context, manualRow.getPlayerId(), manualRow.getTeamId(),
                    candidates, POSITION_PITCHER.equals(position));
        }
        return new EventHonorsSlotDto(position, recommended, selected, Boolean.valueOf(manual),
                qualifiedFlag(recommended), candidates);
    }

    /** 银棒奖位置视图：打席达标者按本次赛事进攻综合评分降序优先，推荐排除已占位球员。 */
    private SlotView battingView(HonorsContext context, String position, Set<Long> excluded) {
        List<BattingLeaderDTO> eligible = new ArrayList<>();
        for (BattingLeaderDTO row : context.battingPool()) {
            if (this.eligibleFor(context, row.getPlayerId(), position)) {
                eligible.add(row);
            }
        }
        eligible.sort(this.battingQualifiedOrder(context));
        List<EventHonorsPlayerDto> candidates = new ArrayList<>();
        for (BattingLeaderDTO row : eligible) {
            if (candidates.size() >= CANDIDATE_LIMIT) {
                break;
            }
            candidates.add(this.toBattingPlayer(row, context));
        }
        Pick<BattingLeaderDTO> pick = chooseBatting(eligible, context.minPa(), excluded);
        EventHonorsPlayerDto recommended = pick == null ? null
                : this.toBattingPlayer(pick.row(), context, pick.qualified());
        return new SlotView(recommended, candidates);
    }

    /** 银棒奖排序：打席达标优先 → 本次赛事进攻综合评分降序（无分最后）→ 原打击榜顺序（OPS 降序）→ 球员 ID。 */
    private Comparator<BattingLeaderDTO> battingQualifiedOrder(HonorsContext context) {
        LineupData data = context.lineupData();
        Comparator<BattingLeaderDTO> rankOrder = Comparator
                .comparing((BattingLeaderDTO row) -> data.battingScoreValue(row.getPlayerId()),
                        Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparingInt(row -> data.battingOrderOf(row.getPlayerId()))
                .thenComparing(BattingLeaderDTO::getPlayerId, Comparator.nullsLast(Long::compareTo));
        return (left, right) -> {
            boolean leftQualified = intValue(left.getPa()) >= context.minPa();
            boolean rightQualified = intValue(right.getPa()) >= context.minPa();
            return leftQualified == rightQualified ? rankOrder.compare(left, right)
                    : (leftQualified ? -1 : 1);
        };
    }

    /** 投手候选与推荐：整体投球榜（ERA 升序）前 30；推荐优先投球局数达标。 */
    private SlotView pitcherView(HonorsContext context) {
        return this.pitcherView(context, Set.of());
    }

    /** 投手位置视图：推荐跳过 excluded 中的球员（已占位），候选列表保持全量供替换弹窗展示。 */
    private SlotView pitcherView(HonorsContext context, Set<Long> excluded) {
        List<PitchingLeaderDTO> rows = context.pitchingPool();
        List<EventHonorsPlayerDto> candidates = new ArrayList<>();
        for (int i = 0; i < rows.size() && i < CANDIDATE_LIMIT; i++) {
            candidates.add(this.toPitchingPlayer(rows.get(i), context));
        }
        Pick<PitchingLeaderDTO> pick = choosePitching(rows, context.minIp(), excluded);
        EventHonorsPlayerDto recommended = pick == null ? null
                : this.toPitchingPlayer(pick.row(), context, pick.qualified());
        return new SlotView(recommended, candidates);
    }

    /** 四项个人奖项：MVP、最佳投手、金手套各守位、银棒奖各守位；位置类奖项同类型内全局去重。 */
    private List<EventHonorsAwardDto> buildAwards(HonorsContext context, Map<String, EventAward> manualByKey) {
        List<EventHonorsAwardDto> awards = new ArrayList<>();
        awards.add(this.toAwardDto(AWARD_MVP, "", this.mvpView(context),
                manualByKey.get(awardKey(AWARD_MVP, "")), context, false));
        awards.add(this.toAwardDto(AWARD_BEST_PITCHER, "", this.pitcherView(context),
                manualByKey.get(awardKey(AWARD_BEST_PITCHER, "")), context, true));
        this.addPositionAwards(awards, context, AWARD_GOLD_GLOVE,
                this.goldGlovePositions(context.gameMode()), manualByKey);
        this.addPositionAwards(awards, context, AWARD_SILVER_SLUGGER,
                this.silverSluggerPositions(context.gameMode()), manualByKey);
        return awards;
    }

    /** 位置类奖项逐守位展开，推荐按同类型全局去重（见 {@link #dedupedPositionViews}）。 */
    private void addPositionAwards(List<EventHonorsAwardDto> awards, HonorsContext context, String awardType,
            List<String> positions, Map<String, EventAward> manualByKey) {
        Map<String, SlotView> views = this.positionAwardViews(context, awardType, positions, manualByKey);
        for (String position : positions) {
            awards.add(this.toAwardDto(awardType, position, views.get(position),
                    manualByKey.get(awardKey(awardType, position)), context, false));
        }
    }

    /** 位置类奖项视图（同一奖项类型内同一球员只出现一次）：人工行先占位，自动位置按候选稀缺度依次选人。 */
    private Map<String, SlotView> positionAwardViews(HonorsContext context, String awardType,
            List<String> positions, Map<String, EventAward> manualByKey) {
        Map<String, Long> manualPlayerByPosition = new LinkedHashMap<>();
        for (String position : positions) {
            EventAward row = manualByKey.get(awardKey(awardType, position));
            if (row != null) {
                manualPlayerByPosition.put(position, row.getPlayerId());
            }
        }
        if (AWARD_GOLD_GLOVE.equals(awardType)) {
            Map<String, List<FieldingCandidate>> rowsByPosition = this.goldGloveRows(context, positions);
            return this.dedupedPositionViews(positions, manualPlayerByPosition,
                    position -> this.goldGloveQualifiedCount(context, rowsByPosition.get(position)),
                    (position, excluded) -> this.goldGloveView(context, rowsByPosition.get(position), excluded));
        }
        return this.dedupedPositionViews(positions, manualPlayerByPosition,
                position -> this.qualifiedCount(context, position),
                (position, excluded) -> this.battingView(context, position, excluded));
    }

    /** 金手套各守位候选预取（每个守位只查询一次，供稀缺度与视图复用）。 */
    private Map<String, List<FieldingCandidate>> goldGloveRows(HonorsContext context, List<String> positions) {
        Map<String, List<FieldingCandidate>> rowsByPosition = new HashMap<>();
        for (String position : positions) {
            rowsByPosition.put(position, this.goldGloveCandidates(context, position));
        }
        return rowsByPosition;
    }

    /** 奖项视图：人工行存在时覆盖 selected（球队归属优先取保存快照）。 */
    private EventHonorsAwardDto toAwardDto(String awardType, String position, SlotView view,
            EventAward manualRow, HonorsContext context, boolean preferPitching) {
        EventHonorsPlayerDto selected = view.recommended();
        boolean manual = manualRow != null;
        if (manual) {
            selected = AWARD_GOLD_GLOVE.equals(awardType)
                    ? this.resolveManualFielding(context, manualRow.getPlayerId(), manualRow.getTeamId(),
                            view.candidates())
                    : this.resolveManual(context, manualRow.getPlayerId(), manualRow.getTeamId(),
                            view.candidates(), preferPitching);
        }
        return new EventHonorsAwardDto(awardType, position, view.recommended(), selected,
                Boolean.valueOf(manual), qualifiedFlag(view.recommended()), view.candidates());
    }

    /** MVP 候选：本次赛事全部有综合评分的球员同池（含投手/二刀流/野手），无打席门槛。 */
    private SlotView mvpView(HonorsContext context) {
        List<MvpCandidate> ranked = this.mvpCandidates(context);
        List<EventHonorsPlayerDto> candidates = new ArrayList<>();
        for (MvpCandidate candidate : ranked) {
            if (candidates.size() >= CANDIDATE_LIMIT) {
                break;
            }
            candidates.add(this.toMvpPlayer(context, candidate));
        }
        EventHonorsPlayerDto recommended = ranked.isEmpty() ? null : this.toMvpPlayer(context, ranked.get(0));
        return new SlotView(recommended, candidates);
    }

    private List<MvpCandidate> mvpCandidates(HonorsContext context) {
        List<MvpCandidate> candidates = new ArrayList<>();
        for (Map.Entry<Long, EventOverallScore> entry : context.lineupData().overallScores().entrySet()) {
            EventOverallScore overall = entry.getValue();
            if (entry.getKey() == null || overall == null || overall.score() == null) {
                continue;
            }
            candidates.add(new MvpCandidate(entry.getKey(), overall.score(), overall.reliability(),
                    overall.role()));
        }
        candidates.sort(MVP_RANK_ORDER);
        return candidates;
    }

    /** MVP 球员 DTO：投手角色优先投球数据，其余优先打击数据，均无时回落出场池/球员档案。 */
    private EventHonorsPlayerDto toMvpPlayer(HonorsContext context, MvpCandidate candidate) {
        LineupData data = context.lineupData();
        Long playerId = candidate.playerId();
        if ("PITCHER".equalsIgnoreCase(candidate.role())) {
            PitchingLeaderDTO pitching = data.pitchingByPlayer().get(playerId);
            if (pitching != null) {
                return this.toPitchingPlayer(pitching, context, true);
            }
        }
        BattingLeaderDTO batting = data.battingByPlayer().get(playerId);
        if (batting != null) {
            return this.toBattingPlayer(batting, context, true);
        }
        PitchingLeaderDTO pitching = data.pitchingByPlayer().get(playerId);
        if (pitching != null) {
            return this.toPitchingPlayer(pitching, context, true);
        }
        return this.fallbackLineupPlayer(context, playerId, true);
    }

    /** 金手套视图：达标者按本次赛事守备综合评分排序推荐；无人达标（或达标者均被占位）按同排序回落。 */
    private SlotView goldGloveView(HonorsContext context, List<FieldingCandidate> rows, Set<Long> excluded) {
        List<FieldingCandidate> qualified = new ArrayList<>();
        List<FieldingCandidate> sample = new ArrayList<>();
        for (FieldingCandidate row : rows) {
            if (this.goldGloveQualified(context, row)) {
                qualified.add(row);
            } else {
                sample.add(row);
            }
        }
        Comparator<FieldingCandidate> order = goldGloveOrder(context.lineupData().overallScores());
        qualified.sort(order);
        sample.sort(order);
        List<EventHonorsPlayerDto> candidates = new ArrayList<>();
        this.addGoldGloveCandidates(candidates, qualified, context, true);
        this.addGoldGloveCandidates(candidates, sample, context, false);
        FieldingCandidate pick = firstNotExcluded(qualified, excluded);
        boolean pickQualified = pick != null;
        if (pick == null) {
            pick = firstNotExcluded(sample, excluded);
        }
        EventHonorsPlayerDto recommended = pick == null ? null
                : this.toFieldingPlayer(pick, context, pickQualified);
        return new SlotView(recommended, candidates);
    }

    /** 候选列表：达标者优先，剩余名额按回落顺序补未达标球员。 */
    private void addGoldGloveCandidates(List<EventHonorsPlayerDto> candidates, List<FieldingCandidate> rows,
            HonorsContext context, boolean qualified) {
        for (FieldingCandidate row : rows) {
            if (candidates.size() >= CANDIDATE_LIMIT) {
                return;
            }
            candidates.add(this.toFieldingPlayer(row, context, qualified));
        }
    }

    /** 金手套排序：本次赛事守备综合评分降序（无分最后）→ 守备率 → 守备局数 → 出场场次 → 球员 ID。 */
    static Comparator<FieldingCandidate> goldGloveOrder(Map<Long, EventOverallScore> overallScores) {
        return Comparator
                .comparing((FieldingCandidate row) -> fieldingScoreOf(overallScores, row.playerId()),
                        Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Comparator.comparingDouble(FieldingCandidate::tcPct).reversed())
                .thenComparing(Comparator.comparingInt(FieldingCandidate::outs).reversed())
                .thenComparing(Comparator.comparingInt(FieldingCandidate::gp).reversed())
                .thenComparing(FieldingCandidate::playerId, Comparator.nullsLast(Long::compareTo));
    }

    private static Integer fieldingScoreOf(Map<Long, EventOverallScore> overallScores, Long playerId) {
        EventOverallScore overall = playerId == null || overallScores == null ? null : overallScores.get(playerId);
        return overall == null ? null : overall.fieldingScore();
    }

    /** 金手套硬门槛：守备局数、出场场次、守备机会（PO+A+E ≥ 出场场次）同时达标。 */
    static boolean meetsGoldGloveThreshold(FieldingCandidate row, int minOuts, int minGames) {
        return row.gp() > 0
                && row.outs() >= minOuts
                && row.gp() >= minGames
                && row.tc() >= row.gp();
    }

    private boolean goldGloveQualified(HonorsContext context, FieldingCandidate row) {
        return meetsGoldGloveThreshold(row, context.goldGloveMinOuts(), context.goldGloveMinGames());
    }

    /** 位置稀缺度：达标候选数；无人达标时按候选人数。 */
    private int goldGloveQualifiedCount(HonorsContext context, List<FieldingCandidate> rows) {
        int qualified = 0;
        for (FieldingCandidate row : rows) {
            if (this.goldGloveQualified(context, row)) {
                qualified++;
            }
        }
        return qualified > 0 ? qualified : rows.size();
    }

    private static FieldingCandidate firstNotExcluded(List<FieldingCandidate> rows, Set<Long> excluded) {
        for (FieldingCandidate row : rows) {
            if (row.playerId() != null && !excluded.contains(row.playerId())) {
                return row;
            }
        }
        return null;
    }

    /** 金手套候选来源：逐位置守备统计（XF 合并 XF/XF1/XF2），为空时回落球员级守备榜。 */
    private List<FieldingCandidate> goldGloveCandidates(HonorsContext context, String position) {
        List<FieldingCandidate> rows = POSITION_XF.equals(position)
                ? this.xfFieldingRows(context) : this.positionFieldingRows(context, position);
        return rows.isEmpty() ? this.playerFieldingRows(context, position) : rows;
    }

    /** 单守位逐位置守备榜（守备率降序取最多 500 人，后续统一过滤门槛并排序取前 30）。 */
    private List<FieldingCandidate> positionFieldingRows(HonorsContext context, String positionCode) {
        List<FieldingCandidate> rows = new ArrayList<>();
        for (Map<String, Object> row : this.queryPositionFielding(context, positionCode)) {
            FieldingCandidate candidate = this.toFieldingCandidate(row);
            if (candidate.playerId() != null) {
                rows.add(candidate);
            }
        }
        return rows;
    }

    /** 垒球 XF：分别查询 XF/XF1/XF2 后按球员合并求和（守备率按合计 PO/A/E 重算）。 */
    private List<FieldingCandidate> xfFieldingRows(HonorsContext context) {
        Map<Long, FieldingCandidate> merged = new LinkedHashMap<>();
        for (String code : List.of(POSITION_XF, "XF1", "XF2")) {
            for (Map<String, Object> row : this.queryPositionFielding(context, code)) {
                FieldingCandidate candidate = this.toFieldingCandidate(row);
                if (candidate.playerId() != null) {
                    merged.merge(candidate.playerId(), candidate, FieldingCandidate::merge);
                }
            }
        }
        return new ArrayList<>(merged.values());
    }

    /** 老赛事回落：球员级守备榜按位置筛选（inn 换算守备出局数，取最多 500 人供门槛与守备综合评分排序）。 */
    private List<FieldingCandidate> playerFieldingRows(HonorsContext context, String positionCode) {
        List<FieldingLeaderDTO> rows = this.statsLeadersMapper.selectFieldingLeadersPage(
                context.event().getTenantId(), context.event().getId(), null, null, null, null,
                positionCode, null, null, null, context.gameMode(),
                StatsLeadersOrderBy.fielding("tcPct", "desc"), POOL_LIMIT, 0L);
        List<FieldingCandidate> out = new ArrayList<>();
        for (FieldingLeaderDTO row : rows) {
            if (row.getPlayerId() != null) {
                out.add(FieldingCandidate.from(row));
            }
        }
        return out;
    }

    private List<Map<String, Object>> queryPositionFielding(HonorsContext context, String positionCode) {
        return this.statsLeadersMapper.selectFieldingPositionLeadersPage(context.event().getTenantId(),
                context.event().getId(), null, null, null, null, positionCode, null, context.gameMode(),
                Integer.valueOf(0), Integer.valueOf(LeaderQualification.FIELDING_POSITION_MIN_OUTS),
                StatsLeadersOrderBy.fieldingPositions("tcPct", "desc"),
                POOL_LIMIT, 0L);
    }

    /** 人工球员解析：候选 → 整体出场池 → 球员档案兜底；球队归属优先取人工行保存快照。 */
    private EventHonorsPlayerDto resolveManual(HonorsContext context, Long playerId, Long manualTeamId,
            List<EventHonorsPlayerDto> candidates, boolean preferPitching) {
        EventHonorsPlayerDto base = findCandidate(candidates, playerId);
        if (base == null) {
            base = this.poolPlayer(context, playerId, preferPitching);
        }
        return this.toManualPlayer(context, playerId, manualTeamId, base);
    }

    /** 金手套人工球员：候选（逐位置守备）→ 球员级守备榜 → 档案；不使用打击/投球数据兜底。 */
    private EventHonorsPlayerDto resolveManualFielding(HonorsContext context, Long playerId, Long manualTeamId,
            List<EventHonorsPlayerDto> candidates) {
        EventHonorsPlayerDto base = findCandidate(candidates, playerId);
        if (base == null) {
            base = this.fieldingPoolPlayer(context, playerId);
        }
        return this.toManualPlayer(context, playerId, manualTeamId, base);
    }

    /** 人工球员统一收尾：球队归属优先取保存快照；无任何统计时回落球员档案。 */
    private EventHonorsPlayerDto toManualPlayer(HonorsContext context, Long playerId, Long manualTeamId,
            EventHonorsPlayerDto base) {
        Long teamId = this.resolveManualTeamId(context, playerId, manualTeamId);
        String teamName = this.resolveTeamName(teamId, base == null ? null : base.teamName(), context);
        EventHonorsPlayerDto result;
        if (base == null) {
            Player player = this.playerRepository.findById(playerId).orElse(null);
            result = new EventHonorsPlayerDto(playerId, player == null ? null : player.getName(),
                    player == null ? null : player.getNumber(), teamId, teamName, null, null, null);
        } else {
            result = new EventHonorsPlayerDto(base.playerId(), base.playerName(), base.number(), teamId,
                    teamName, base.score(), base.qualified(), base.stats());
        }
        return this.enrich(context, playerId, teamId, result);
    }

    /** 出场池取球员：优先指定口径（投手位优先投球数据），其次另一口径，最后球员级守备数据。 */
    private EventHonorsPlayerDto poolPlayer(HonorsContext context, Long playerId, boolean preferPitching) {
        EventHonorsPlayerDto pitching = this.pitchingPoolPlayer(context, playerId);
        EventHonorsPlayerDto batting = this.battingPoolPlayer(context, playerId);
        EventHonorsPlayerDto chosen = preferPitching
                ? (pitching != null ? pitching : batting) : (batting != null ? batting : pitching);
        return chosen != null ? chosen : this.fieldingPoolPlayer(context, playerId);
    }

    private EventHonorsPlayerDto battingPoolPlayer(HonorsContext context, Long playerId) {
        for (BattingLeaderDTO row : context.battingPool()) {
            if (Objects.equals(row.getPlayerId(), playerId)) {
                return this.toBattingPlayer(row, context);
            }
        }
        return null;
    }

    private EventHonorsPlayerDto pitchingPoolPlayer(HonorsContext context, Long playerId) {
        for (PitchingLeaderDTO row : context.pitchingPool()) {
            if (Objects.equals(row.getPlayerId(), playerId)) {
                return this.toPitchingPlayer(row, context);
            }
        }
        return null;
    }

    private EventHonorsPlayerDto fieldingPoolPlayer(HonorsContext context, Long playerId) {
        for (FieldingLeaderDTO row : context.fieldingPool()) {
            if (Objects.equals(row.getPlayerId(), playerId)) {
                FieldingCandidate candidate = FieldingCandidate.from(row);
                return this.toFieldingPlayer(candidate, context, this.goldGloveQualified(context, candidate));
            }
        }
        return null;
    }

    /** 人工球员球队归属优先级：保存快照 → 赛事出场队 → 球员当前所属队。 */
    private Long resolveManualTeamId(HonorsContext context, Long playerId, Long manualTeamId) {
        if (manualTeamId != null) {
            return manualTeamId;
        }
        Long attribution = context.teamByPlayer().get(playerId);
        if (attribution != null) {
            return attribution;
        }
        Player player = this.playerRepository.findById(playerId).orElse(null);
        return player == null ? null : player.getTeamId();
    }

    /** 保存时快照球队（无既有同球员行时使用）：赛事出场队优先，其次球员当前所属队。 */
    private Long resolveSnapshotTeam(HonorsContext context, Long playerId) {
        Long attribution = context.teamByPlayer().get(playerId);
        if (attribution != null) {
            return attribution;
        }
        Player player = this.playerRepository.findById(playerId).orElse(null);
        return player == null ? null : player.getTeamId();
    }

    /** 出场球员池：打击/投球/守备三榜按球员去重，携带各自关键数据分组。 */
    private List<EventHonorsPlayerDto> toParticipants(HonorsContext context) {
        Map<Long, ParticipantBuilder> builders = new LinkedHashMap<>();
        for (BattingLeaderDTO row : context.battingPool()) {
            ParticipantBuilder builder = this.participant(builders, context, row.getPlayerId(),
                    row.getPlayerName(), row.getNumber(), row.getTeamId(), row.getTeamName());
            if (builder != null) {
                Map<String, Object> stats = this.battingStats(row);
                this.attachWeightedGroup(context, row.getPlayerId(), stats, BATTING_WEIGHTED_KEYS);
                builder.batting = stats;
            }
        }
        for (PitchingLeaderDTO row : context.pitchingPool()) {
            ParticipantBuilder builder = this.participant(builders, context, row.getPlayerId(),
                    row.getPlayerName(), row.getNumber(), row.getTeamId(), row.getTeamName());
            if (builder != null) {
                Map<String, Object> stats = this.pitchingStats(row);
                this.attachWeightedGroup(context, row.getPlayerId(), stats, PITCHING_WEIGHTED_KEYS);
                builder.pitching = stats;
            }
        }
        for (FieldingLeaderDTO row : context.fieldingPool()) {
            ParticipantBuilder builder = this.participant(builders, context, row.getPlayerId(),
                    row.getPlayerName(), row.getNumber(), row.getTeamId(), row.getTeamName());
            if (builder != null) {
                Map<String, Object> stats = this.fieldingStats(row);
                this.attachWeightedGroup(context, row.getPlayerId(), stats, FIELDING_WEIGHTED_KEYS);
                builder.fielding = stats;
            }
        }
        return builders.values().stream()
                .map(ParticipantBuilder::toDto)
                .map(dto -> this.withOverallSummary(overallOf(context.lineupData(), dto.playerId()), dto))
                .toList();
    }

    /** 将本次赛事评价中某领域的高权重指标并入出场池分组统计（已有同键值不覆盖）。 */
    private void attachWeightedGroup(HonorsContext context, Long playerId, Map<String, Object> stats,
            List<String> keys) {
        if (stats == null || context == null) {
            return;
        }
        Map<String, Object> weighted = weightedStatsOf(overallOf(context.lineupData(), playerId));
        if (weighted.isEmpty()) {
            return;
        }
        for (String key : keys) {
            Object value = weighted.get(key);
            if (value != null) {
                stats.putIfAbsent(key, value);
            }
        }
    }

    private ParticipantBuilder participant(Map<Long, ParticipantBuilder> builders, HonorsContext context,
            Long playerId, String playerName, String number, Long fallbackTeamId, String fallbackTeamName) {
        if (playerId == null) {
            return null;
        }
        return builders.computeIfAbsent(playerId, id -> {
            Long teamId = this.resolveTeamId(id, fallbackTeamId, context);
            return new ParticipantBuilder(id, playerName, number, teamId,
                    this.resolveTeamName(teamId, fallbackTeamName, context));
        });
    }

    /** 击球员 DTO：score=OPS（3 位小数），stats 含打击关键数据。 */
    private EventHonorsPlayerDto toBattingPlayer(BattingLeaderDTO row, HonorsContext context) {
        return this.toBattingPlayer(row, context, intValue(row.getPa()) >= context.minPa());
    }

    private EventHonorsPlayerDto toBattingPlayer(BattingLeaderDTO row, HonorsContext context, boolean qualified) {
        Long teamId = this.resolveTeamId(row.getPlayerId(), row.getTeamId(), context);
        Map<String, Object> stats = this.battingStats(row);
        double ops = doubleValue(row.getObp()) + doubleValue(row.getSlg());
        EventHonorsPlayerDto dto = new EventHonorsPlayerDto(row.getPlayerId(), row.getPlayerName(),
                row.getNumber(), teamId, this.resolveTeamName(teamId, row.getTeamName(), context),
                Double.valueOf(round(ops, 3)), Boolean.valueOf(qualified), stats);
        return this.enrich(context, row.getPlayerId(), teamId, dto);
    }

    /** 投手 DTO：score=ERA（2 位小数），stats 含投球关键数据（ip 为 12.2 形式数字）。 */
    private EventHonorsPlayerDto toPitchingPlayer(PitchingLeaderDTO row, HonorsContext context) {
        return this.toPitchingPlayer(row, context, pitchQualified(row, context));
    }

    private EventHonorsPlayerDto toPitchingPlayer(PitchingLeaderDTO row, HonorsContext context,
            boolean qualified) {
        Long teamId = this.resolveTeamId(row.getPlayerId(), row.getTeamId(), context);
        EventHonorsPlayerDto dto = new EventHonorsPlayerDto(row.getPlayerId(), row.getPlayerName(),
                row.getNumber(), teamId, this.resolveTeamName(teamId, row.getTeamName(), context),
                Double.valueOf(round(doubleValue(row.getEra()), 2)), Boolean.valueOf(qualified),
                this.pitchingStats(row));
        return this.enrich(context, row.getPlayerId(), teamId, dto);
    }

    /** 守备 DTO：score=守备率（百分数，1 位小数），stats 含各项守备数据（不下发守备综合评分）。 */
    private EventHonorsPlayerDto toFieldingPlayer(FieldingCandidate candidate, HonorsContext context,
            boolean qualified) {
        Long teamId = this.resolveTeamId(candidate.playerId(), candidate.teamId(), context);
        String number = candidate.number() != null ? candidate.number()
                : context.numberByPlayer().get(candidate.playerId());
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("gp", Integer.valueOf(candidate.gp()));
        stats.put("gs", Integer.valueOf(candidate.gs()));
        stats.put("inn", Double.valueOf(StatsFormatUtil.baseballOutsToIp(candidate.outs())));
        stats.put("po", Integer.valueOf(candidate.po()));
        stats.put("a", Integer.valueOf(candidate.a()));
        stats.put("e", Integer.valueOf(candidate.e()));
        stats.put("dp", Integer.valueOf(candidate.dp()));
        stats.put("pb", Integer.valueOf(candidate.pb()));
        stats.put("catcherCs", Integer.valueOf(candidate.catcherCs()));
        stats.put("tcPct", StatsFormatUtil.fmtPct(Double.valueOf(candidate.tcPct())));
        EventHonorsPlayerDto dto = new EventHonorsPlayerDto(candidate.playerId(), candidate.playerName(),
                number, teamId, this.resolveTeamName(teamId, candidate.teamName(), context),
                Double.valueOf(round(candidate.tcPct(), 1)), Boolean.valueOf(qualified), stats);
        return this.enrich(context, candidate.playerId(), teamId, dto);
    }

    private Map<String, Object> battingStats(BattingLeaderDTO row) {
        double obp = doubleValue(row.getObp());
        double slg = doubleValue(row.getSlg());
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("gp", Integer.valueOf(intValue(row.getGp())));
        stats.put("pa", Integer.valueOf(intValue(row.getPa())));
        stats.put("ab", Integer.valueOf(intValue(row.getAb())));
        stats.put("h", Integer.valueOf(intValue(row.getH())));
        stats.put("hr", Integer.valueOf(intValue(row.getHr())));
        stats.put("rbi", Integer.valueOf(intValue(row.getRbi())));
        stats.put("sb", Integer.valueOf(intValue(row.getSb())));
        stats.put("avg", StatsFormatUtil.fmtAvg(doubleValue(row.getAvg())));
        stats.put("obp", StatsFormatUtil.fmtAvg(obp));
        stats.put("slg", StatsFormatUtil.fmtAvg(slg));
        stats.put("ops", StatsFormatUtil.fmtDecimal(obp + slg, 3));
        return stats;
    }

    private Map<String, Object> pitchingStats(PitchingLeaderDTO row) {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("gp", Integer.valueOf(intValue(row.getGp())));
        stats.put("gs", Integer.valueOf(intValue(row.getGs())));
        stats.put("w", Integer.valueOf(intValue(row.getW())));
        stats.put("l", Integer.valueOf(intValue(row.getL())));
        stats.put("sv", Integer.valueOf(intValue(row.getSv())));
        stats.put("hld", Integer.valueOf(intValue(row.getHld())));
        stats.put("ip", Double.valueOf(doubleValue(row.getIp())));
        stats.put("era", StatsFormatUtil.fmtDecimal(doubleValue(row.getEra()), 2));
        stats.put("whip", StatsFormatUtil.fmtDecimal(doubleValue(row.getWhip()), 2));
        stats.put("so", Integer.valueOf(intValue(row.getPitchSo())));
        return stats;
    }

    private Map<String, Object> fieldingStats(FieldingLeaderDTO row) {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("gp", Integer.valueOf(intValue(row.getGp())));
        stats.put("gs", Integer.valueOf(intValue(row.getGs())));
        stats.put("inn", Double.valueOf(doubleValue(row.getInn())));
        stats.put("po", Integer.valueOf(intValue(row.getPo())));
        stats.put("a", Integer.valueOf(intValue(row.getA())));
        stats.put("e", Integer.valueOf(intValue(row.getE())));
        stats.put("dp", Integer.valueOf(intValue(row.getDp())));
        stats.put("pb", Integer.valueOf(intValue(row.getPb())));
        stats.put("catcherCs", Integer.valueOf(intValue(row.getCatcherCs())));
        stats.put("tcPct", StatsFormatUtil.fmtPct(row.getTcPct()));
        return stats;
    }

    private EventHonorsPlayerDto findCandidate(List<EventHonorsPlayerDto> candidates, Long playerId) {
        for (EventHonorsPlayerDto candidate : candidates) {
            if (Objects.equals(candidate.playerId(), playerId)) {
                return candidate;
            }
        }
        return null;
    }

    /** 击球员推荐：按传入顺序取第一个打席数达标者；无人达标取第一名并标记未达标。 */
    static Pick<BattingLeaderDTO> chooseBatting(List<BattingLeaderDTO> rows, int minPa) {
        return chooseBatting(rows, minPa, Set.of());
    }

    /** 击球员推荐（排除已占位球员）：达标优先；无人达标取首个未占位者并标记未达标。 */
    static Pick<BattingLeaderDTO> chooseBatting(List<BattingLeaderDTO> rows, int minPa, Set<Long> excluded) {
        if (rows == null || rows.isEmpty()) {
            return null;
        }
        BattingLeaderDTO fallback = null;
        for (BattingLeaderDTO row : rows) {
            if (excluded != null && excluded.contains(row.getPlayerId())) {
                continue;
            }
            if (fallback == null) {
                fallback = row;
            }
            if (intValue(row.getPa()) >= minPa) {
                return new Pick<>(row, true);
            }
        }
        return fallback == null ? null : new Pick<>(fallback, false);
    }

    /** 投手推荐（排除已占位球员）：局数达标优先；无人达标取首个未占位者并标记未达标。 */
    static Pick<PitchingLeaderDTO> choosePitching(List<PitchingLeaderDTO> rows, int minIp, Set<Long> excluded) {
        if (rows == null || rows.isEmpty()) {
            return null;
        }
        int thresholdOuts = minIp * 3;
        PitchingLeaderDTO fallback = null;
        for (PitchingLeaderDTO row : rows) {
            if (excluded != null && excluded.contains(row.getPlayerId())) {
                continue;
            }
            if (fallback == null) {
                fallback = row;
            }
            if (StatsFormatUtil.baseballIpToOuts(doubleValue(row.getIp())) >= thresholdOuts) {
                return new Pick<>(row, true);
            }
        }
        return fallback == null ? null : new Pick<>(fallback, false);
    }

    private boolean eligibleFor(HonorsContext context, Long playerId, String position) {
        if (playerId == null) {
            return false;
        }
        Map<String, Integer> positions = context.lineupData().positionGames().get(playerId);
        return positions != null && positions.containsKey(position);
    }

    private List<BattingLeaderDTO> battingRows(Long tenantId, Long eventId, String gameMode,
            String orderBy, int limit) {
        return this.statsLeadersMapper.selectBattingLeadersPage(tenantId, eventId, null, null, null, null,
                null, null, null, null, gameMode, Boolean.FALSE, orderBy, limit, 0L);
    }

    private List<PitchingLeaderDTO> pitchingRows(Long tenantId, Long eventId, String gameMode,
            String orderBy, int limit) {
        return this.statsLeadersMapper.selectPitchingLeadersPage(tenantId, eventId, null, null, null, null,
                null, null, null, null, gameMode, Boolean.FALSE, orderBy, limit, 0L);
    }

    private List<FieldingLeaderDTO> fieldingRows(Long tenantId, Long eventId, String positionCode,
            String gameMode, String orderBy, int limit) {
        return this.statsLeadersMapper.selectFieldingLeadersPage(tenantId, eventId, null, null, null, null,
                positionCode, null, null, null, gameMode, orderBy, limit, 0L);
    }

    /** 本赛事「球员×守位」出场场次（XF1/XF2 已由 SQL 归一为 XF；非守位码忽略）。 */
    private Map<Long, Map<String, Integer>> loadPositionGames(Long eventId) {
        Map<Long, Map<String, Integer>> positionGames = new HashMap<>();
        for (Object[] row : this.gamePlayerStatRepository.selectEventPlayerPositions(eventId)) {
            if (row == null || row.length < 2 || row[0] == null || row[1] == null) {
                continue;
            }
            Long playerId = Long.valueOf(((Number) row[0]).longValue());
            String position = normalizeEligiblePosition(String.valueOf(row[1]));
            if (position == null) {
                continue;
            }
            int games = row.length >= 3 && row[2] instanceof Number count ? count.intValue() : 1;
            if (games <= 0) {
                continue;
            }
            positionGames.computeIfAbsent(playerId, id -> new HashMap<>())
                    .merge(position, Integer.valueOf(games), Integer::sum);
        }
        return positionGames;
    }

    /** 守位码归一：去空格转大写，XF1/XF2 归为 XF，非守位码返回 null。 */
    static String normalizeEligiblePosition(String raw) {
        String value = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if ("XF1".equals(value) || "XF2".equals(value)) {
            return POSITION_XF;
        }
        return ELIGIBLE_POSITION_CODES.contains(value) ? value : null;
    }

    /** 本赛事「球员×球队」场次最多的球队（并列取 teamId 小者）。 */
    private Map<Long, Long> attributionByPlayer(Long eventId) {
        Map<Long, Long> bestTeam = new HashMap<>();
        Map<Long, Long> bestGames = new HashMap<>();
        for (Object[] row : this.gamePlayerStatRepository.countEventPlayerTeamGames(eventId)) {
            if (row == null || row.length < 3 || row[0] == null || row[1] == null || row[2] == null) {
                continue;
            }
            Long playerId = Long.valueOf(((Number) row[0]).longValue());
            Long teamId = Long.valueOf(((Number) row[1]).longValue());
            long games = ((Number) row[2]).longValue();
            Long currentGames = bestGames.get(playerId);
            boolean better = currentGames == null || games > currentGames.longValue()
                    || (games == currentGames.longValue() && teamId.compareTo(bestTeam.get(playerId)) < 0);
            if (better) {
                bestTeam.put(playerId, teamId);
                bestGames.put(playerId, Long.valueOf(games));
            }
        }
        return bestTeam;
    }

    private Map<Long, String> numberIndex(List<BattingLeaderDTO> battingPool, List<PitchingLeaderDTO> pitchingPool) {
        Map<Long, String> numbers = new HashMap<>();
        for (BattingLeaderDTO row : battingPool) {
            if (row.getPlayerId() != null && row.getNumber() != null) {
                numbers.putIfAbsent(row.getPlayerId(), row.getNumber());
            }
        }
        for (PitchingLeaderDTO row : pitchingPool) {
            if (row.getPlayerId() != null && row.getNumber() != null) {
                numbers.putIfAbsent(row.getPlayerId(), row.getNumber());
            }
        }
        return numbers;
    }

    private Set<Long> collectTeamIds(List<BattingLeaderDTO> battingPool, List<PitchingLeaderDTO> pitchingPool,
            List<FieldingLeaderDTO> fieldingPool, Map<Long, Long> teamByPlayer,
            List<EventBestLineupSlot> lineupRows, List<EventAward> awardRows) {
        Set<Long> ids = new LinkedHashSet<>(teamByPlayer.values());
        for (BattingLeaderDTO row : battingPool) {
            addIfNotNull(ids, row.getTeamId());
        }
        for (PitchingLeaderDTO row : pitchingPool) {
            addIfNotNull(ids, row.getTeamId());
        }
        for (FieldingLeaderDTO row : fieldingPool) {
            addIfNotNull(ids, row.getTeamId());
        }
        for (EventBestLineupSlot row : lineupRows) {
            addIfNotNull(ids, row.getTeamId());
        }
        for (EventAward row : awardRows) {
            addIfNotNull(ids, row.getTeamId());
        }
        return ids;
    }

    private Set<Long> collectParticipantIds(List<BattingLeaderDTO> battingPool,
            List<PitchingLeaderDTO> pitchingPool, List<FieldingLeaderDTO> fieldingPool,
            Set<Long> positionPlayerIds) {
        Set<Long> ids = new HashSet<>();
        for (BattingLeaderDTO row : battingPool) {
            addIfNotNull(ids, row.getPlayerId());
        }
        for (PitchingLeaderDTO row : pitchingPool) {
            addIfNotNull(ids, row.getPlayerId());
        }
        for (FieldingLeaderDTO row : fieldingPool) {
            addIfNotNull(ids, row.getPlayerId());
        }
        // 最佳阵容候选取自守位出场表：仅有守位出场、未上三榜的球员同样视为本赛事出场，避免保存被拒
        ids.addAll(positionPlayerIds);
        ids.remove(null);
        return ids;
    }

    /** 球队名解析含已软删球队（findAllById 不过滤删除标记）。 */
    private Map<Long, Team> loadTeams(Set<Long> teamIds) {
        if (teamIds.isEmpty()) {
            return Map.of();
        }
        return this.teamRepository.findAllById(teamIds).stream()
                .collect(java.util.stream.Collectors.toMap(Team::getId, team -> team, (a, b) -> a));
    }

    private Long resolveTeamId(Long playerId, Long fallbackTeamId, HonorsContext context) {
        Long teamId = context.teamByPlayer().get(playerId);
        return teamId != null ? teamId : fallbackTeamId;
    }

    private String resolveTeamName(Long teamId, String fallbackName, HonorsContext context) {
        Team team = teamId == null ? null : context.teams().get(teamId);
        return team != null && team.getName() != null ? team.getName() : fallbackName;
    }

    private Map<String, EventBestLineupSlot> indexLineup(List<EventBestLineupSlot> rows) {
        Map<String, EventBestLineupSlot> index = new HashMap<>();
        for (EventBestLineupSlot row : rows) {
            index.putIfAbsent(row.getPosition(), row);
        }
        return index;
    }

    private Map<String, EventAward> indexAwards(List<EventAward> rows) {
        Map<String, EventAward> index = new HashMap<>();
        for (EventAward row : rows) {
            index.putIfAbsent(awardKey(row.getAwardType(), row.getPosition()), row);
        }
        return index;
    }

    /** 保存请求归一化：类别为 null 表示不修改该类，非 null 时按全量替换语义处理。 */
    private SavePlan normalizeSave(EventHonorsSaveRequest request, HonorsContext context) {
        List<NormalizedLineup> lineup = request == null || request.selections() == null ? null
                : this.normalizeLineup(request.selections(), context.positions());
        List<NormalizedAward> awards = request == null || request.awards() == null ? null
                : this.normalizeAwards(request.awards(), context.gameMode());
        return new SavePlan(lineup, awards);
    }

    /** 位置去空格转大写并校验合法/不重复；同一球员不得占据多个位置。 */
    private List<NormalizedLineup> normalizeLineup(List<EventHonorsSaveRequest.Selection> items,
            List<String> positions) {
        List<NormalizedLineup> out = new ArrayList<>(items.size());
        Set<String> seenPositions = new HashSet<>();
        Set<Long> seenPlayers = new HashSet<>();
        for (EventHonorsSaveRequest.Selection item : items) {
            String display = item == null || item.position() == null ? "" : item.position().trim();
            String position = display.toUpperCase(Locale.ROOT);
            if (!positions.contains(position)) {
                throw new BusinessException(400, "无效的位置：" + display);
            }
            if (!seenPositions.add(position)) {
                throw new BusinessException(400, "位置重复：" + position);
            }
            Long playerId = item.playerId();
            if (playerId != null && !seenPlayers.add(playerId)) {
                throw new BusinessException(400, "同一球员不能占据多个位置");
            }
            out.add(new NormalizedLineup(position, playerId));
        }
        return out;
    }

    /** 奖项类型与位置校验：MVP/最佳投手为空位；金手套/银棒奖按运动类型守位白名单；同类型内同一球员不得占多个位置。 */
    private List<NormalizedAward> normalizeAwards(List<EventHonorsSaveRequest.AwardSelection> items,
            String gameMode) {
        List<NormalizedAward> out = new ArrayList<>(items.size());
        Set<String> seen = new HashSet<>();
        Map<String, Set<Long>> seenPlayers = new HashMap<>();
        for (EventHonorsSaveRequest.AwardSelection item : items) {
            String display = item == null || item.awardType() == null ? "" : item.awardType().trim();
            String type = display.toUpperCase(Locale.ROOT);
            if (!AWARD_TYPES.contains(type)) {
                throw new BusinessException(400, "无效的奖项类型：" + display);
            }
            String position = this.normalizeAwardPosition(type, item == null ? null : item.position(), gameMode);
            if (!seen.add(awardKey(type, position))) {
                throw new BusinessException(400, "奖项重复：" + type + (position.isEmpty() ? "" : " " + position));
            }
            Long playerId = item == null ? null : item.playerId();
            boolean positionAward = AWARD_GOLD_GLOVE.equals(type) || AWARD_SILVER_SLUGGER.equals(type);
            if (playerId != null && positionAward) {
                Set<Long> players = seenPlayers.computeIfAbsent(type, key -> new HashSet<>());
                if (!players.add(playerId)) {
                    throw new BusinessException(400, "同一球员不能获得同一奖项的多个位置");
                }
            }
            out.add(new NormalizedAward(type, position, playerId));
        }
        return out;
    }

    private String normalizeAwardPosition(String type, String raw, String gameMode) {
        String position = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (AWARD_MVP.equals(type) || AWARD_BEST_PITCHER.equals(type)) {
            if (!position.isEmpty()) {
                throw new BusinessException(400, "该奖项无需指定位置：" + position);
            }
            return "";
        }
        List<String> allowed = AWARD_GOLD_GLOVE.equals(type)
                ? this.goldGlovePositions(gameMode) : this.silverSluggerPositions(gameMode);
        if (!allowed.contains(position)) {
            throw new BusinessException(400, "无效的奖项位置：" + position);
        }
        return position;
    }

    /** 非空选择须为本赛事出场球员；已软删球员的既有手工行（同键同人）放行以保留快照。 */
    private void validateParticipants(HonorsContext context, SavePlan plan) {
        if (plan.lineup() != null) {
            for (NormalizedLineup item : plan.lineup()) {
                this.validatePlayer(context, item.playerId(), item.position(), null);
            }
        }
        if (plan.awards() != null) {
            for (NormalizedAward item : plan.awards()) {
                this.validatePlayer(context, item.playerId(), null, awardKey(item.awardType(), item.position()));
            }
        }
    }

    private void validatePlayer(HonorsContext context, Long playerId, String lineupPosition, String awardKey) {
        if (playerId == null || context.participantIds().contains(playerId)) {
            return;
        }
        boolean kept = lineupPosition != null
                ? this.hasExistingLineupRow(context, lineupPosition, playerId)
                : this.hasExistingAwardRow(context, awardKey, playerId);
        if (!kept) {
            throw new BusinessException(400, "该球员未在本赛事出场");
        }
    }

    private boolean hasExistingLineupRow(HonorsContext context, String position, Long playerId) {
        for (EventBestLineupSlot row : context.lineupRows()) {
            if (position.equals(row.getPosition()) && playerId.equals(row.getPlayerId())) {
                return true;
            }
        }
        return false;
    }

    private boolean hasExistingAwardRow(HonorsContext context, String key, Long playerId) {
        for (EventAward row : context.awardRows()) {
            if (key.equals(awardKey(row.getAwardType(), row.getPosition())) && playerId.equals(row.getPlayerId())) {
                return true;
            }
        }
        return false;
    }

    /** 最佳阵容全量替换：请求内 null 删除该位置，非空 upsert；请求未出现的位置清除既有行。 */
    private void applyLineup(Event event, HonorsContext context, List<NormalizedLineup> selections) {
        Map<String, EventBestLineupSlot> existing = this.indexLineup(context.lineupRows());
        Set<String> requested = new HashSet<>();
        for (NormalizedLineup item : selections) {
            requested.add(item.position());
            EventBestLineupSlot row = existing.get(item.position());
            if (item.playerId() == null) {
                if (row != null) {
                    this.slotRepository.delete(row);
                }
                continue;
            }
            if (row == null) {
                row = new EventBestLineupSlot();
                row.setEventId(event.getId());
                row.setPosition(item.position());
            }
            row.setTenantId(event.getTenantId());
            Long keep = this.keepSnapshot(row, item.playerId());
            Long teamId = keep != null ? keep : this.resolveSnapshotTeam(context, item.playerId());
            row.setPlayerId(item.playerId());
            row.setTeamId(teamId);
            this.slotRepository.save(row);
        }
        for (EventBestLineupSlot row : context.lineupRows()) {
            if (!requested.contains(row.getPosition())) {
                this.slotRepository.delete(row);
            }
        }
    }

    /** 个人奖项全量替换：请求内 null 删除该奖项，非空 upsert；未出现奖项清除既有行。 */
    private void applyAwards(Event event, HonorsContext context, List<NormalizedAward> selections) {
        Map<String, EventAward> existing = this.indexAwards(context.awardRows());
        Set<String> requested = new HashSet<>();
        for (NormalizedAward item : selections) {
            String key = awardKey(item.awardType(), item.position());
            requested.add(key);
            EventAward row = existing.get(key);
            if (item.playerId() == null) {
                if (row != null) {
                    this.awardRepository.delete(row);
                }
                continue;
            }
            if (row == null) {
                row = new EventAward();
                row.setEventId(event.getId());
                row.setAwardType(item.awardType());
                row.setPosition(item.position());
            }
            row.setTenantId(event.getTenantId());
            Long keep = this.keepAwardSnapshot(row, item.playerId());
            Long teamId = keep != null ? keep : this.resolveSnapshotTeam(context, item.playerId());
            row.setPlayerId(item.playerId());
            row.setTeamId(teamId);
            this.awardRepository.save(row);
        }
        for (EventAward row : context.awardRows()) {
            if (!requested.contains(awardKey(row.getAwardType(), row.getPosition()))) {
                this.awardRepository.delete(row);
            }
        }
    }

    /** 同球员既有行的球队快照（保存优先级最高，与展示口径一致；已软删球员据此保留旧快照）。 */
    private Long keepSnapshot(EventBestLineupSlot row, Long playerId) {
        return playerId.equals(row.getPlayerId()) ? row.getTeamId() : null;
    }

    /** 同球员既有奖项行的球队快照（保存优先级最高，与展示口径一致）。 */
    private Long keepAwardSnapshot(EventAward row, Long playerId) {
        return playerId.equals(row.getPlayerId()) ? row.getTeamId() : null;
    }

    static String awardKey(String awardType, String position) {
        return awardType + "|" + (position == null ? "" : position);
    }

    private List<String> positionsFor(String gameMode) {
        return MODE_SOFTBALL.equals(normalizeGameMode(gameMode)) ? SOFTBALL_POSITIONS : BASEBALL_POSITIONS;
    }

    private List<String> goldGlovePositions(String gameMode) {
        return MODE_SOFTBALL.equals(normalizeGameMode(gameMode))
                ? SOFTBALL_FIELDING_POSITIONS : BASEBALL_FIELDING_POSITIONS;
    }

    private List<String> silverSluggerPositions(String gameMode) {
        return MODE_SOFTBALL.equals(normalizeGameMode(gameMode))
                ? SOFTBALL_SILVER_POSITIONS : BASEBALL_SILVER_POSITIONS;
    }

    /** 事件 gameMode 空值/非法值按 BASEBALL 处理。 */
    static String normalizeGameMode(String gameMode) {
        String value = gameMode == null ? "" : gameMode.trim();
        return MODE_SOFTBALL.equalsIgnoreCase(value) ? MODE_SOFTBALL : "BASEBALL";
    }

    private static Boolean qualifiedFlag(EventHonorsPlayerDto player) {
        return player == null || player.qualified() == null ? Boolean.FALSE : player.qualified();
    }

    private boolean pitchQualified(PitchingLeaderDTO row, HonorsContext context) {
        return StatsFormatUtil.baseballIpToOuts(doubleValue(row.getIp())) >= context.minIp() * 3;
    }

    private FieldingCandidate toFieldingCandidate(Map<String, Object> row) {
        return new FieldingCandidate(
                toLongOrNull(mapGet(row, "playerId")),
                stringValue(mapGet(row, "playerName")),
                null,
                toLongOrNull(mapGet(row, "teamId")),
                stringValue(mapGet(row, "teamName")),
                toInt(mapGet(row, "outs")),
                toInt(mapGet(row, "gp")),
                toInt(mapGet(row, "gs")),
                toInt(mapGet(row, "po")),
                toInt(mapGet(row, "a")),
                toInt(mapGet(row, "e")),
                toInt(mapGet(row, "dp")),
                toInt(mapGet(row, "pb")),
                toInt(mapGet(row, "catcherCs")),
                toDouble(mapGet(row, "tcPct")));
    }

    /** MyBatis map 结果键名可能被数据库折叠为小写，按去符号小写归一匹配。 */
    private static Object mapGet(Map<String, Object> map, String key) {
        if (map == null || key == null) {
            return null;
        }
        if (map.containsKey(key)) {
            return map.get(key);
        }
        String target = normalizeKey(key);
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            if (entry.getKey() != null && target.equals(normalizeKey(entry.getKey()))) {
                return entry.getValue();
            }
        }
        return null;
    }

    private static String normalizeKey(String key) {
        return key.replaceAll("[^A-Za-z0-9]", "").toLowerCase(Locale.ROOT);
    }

    private static int toInt(Object value) {
        if (value instanceof Number) {
            return ((Number) value).intValue();
        }
        try {
            return value == null ? 0 : Integer.parseInt(value.toString());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static Long toLongOrNull(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number) {
            return Long.valueOf(((Number) value).longValue());
        }
        try {
            return Long.valueOf(Long.parseLong(value.toString().trim()));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static double toDouble(Object value) {
        if (value instanceof Number) {
            return ((Number) value).doubleValue();
        }
        try {
            return value == null ? 0.0 : Double.parseDouble(value.toString());
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private static String stringValue(Object value) {
        return value == null ? null : value.toString();
    }

    private static int intValue(Integer value) {
        return value == null ? 0 : value.intValue();
    }

    private static double doubleValue(Double value) {
        if (value == null || value.isNaN() || value.isInfinite()) {
            return 0.0;
        }
        return value.doubleValue();
    }

    private static double round(double value, int scale) {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            return 0.0;
        }
        return BigDecimal.valueOf(value).setScale(scale, RoundingMode.HALF_UP).doubleValue();
    }

    private static void addIfNotNull(Set<Long> ids, Long value) {
        if (value != null) {
            ids.add(value);
        }
    }

    /** 内部选择结果：row=被选球员行，qualified=是否达到评选门槛。 */
    record Pick<T>(T row, boolean qualified) {
    }

    /** 单个位置/奖项的候选与推荐。 */
    private record SlotView(EventHonorsPlayerDto recommended, List<EventHonorsPlayerDto> candidates) {
    }

    /** 归一化后的最佳阵容选择。 */
    private record NormalizedLineup(String position, Long playerId) {
    }

    /** 归一化后的奖项选择。 */
    private record NormalizedAward(String awardType, String position, Long playerId) {
    }

    /** 归一化保存计划：列表为 null 表示该类别不修改。 */
    private record SavePlan(List<NormalizedLineup> lineup, List<NormalizedAward> awards) {
    }

    /** 守备候选（逐位置或球员级）；XF 系列合并时按合计 PO/A/E 重算守备率。 */
    record FieldingCandidate(
            Long playerId,
            String playerName,
            String number,
            Long teamId,
            String teamName,
            int outs,
            int gp,
            int gs,
            int po,
            int a,
            int e,
            int dp,
            int pb,
            int catcherCs,
            double tcPct) {
        int tc() {
            return this.po() + this.a() + this.e();
        }

        static FieldingCandidate merge(FieldingCandidate left, FieldingCandidate right) {
            int po = left.po() + right.po();
            int a = left.a() + right.a();
            int e = left.e() + right.e();
            int tc = po + a + e;
            double pct = tc > 0 ? 100.0 * (po + a) / tc : 0.0;
            return new FieldingCandidate(left.playerId(),
                    left.playerName() != null ? left.playerName() : right.playerName(),
                    left.number() != null ? left.number() : right.number(),
                    left.teamId() != null ? left.teamId() : right.teamId(),
                    left.teamName() != null ? left.teamName() : right.teamName(),
                    left.outs() + right.outs(), left.gp() + right.gp(), left.gs() + right.gs(),
                    po, a, e, left.dp() + right.dp(), left.pb() + right.pb(),
                    left.catcherCs() + right.catcherCs(), pct);
        }

        static FieldingCandidate from(FieldingLeaderDTO row) {
            return new FieldingCandidate(row.getPlayerId(), row.getPlayerName(), row.getNumber(),
                    row.getTeamId(), row.getTeamName(),
                    StatsFormatUtil.baseballIpToOuts(doubleValue(row.getInn())),
                    intValue(row.getGp()), intValue(row.getGs()), intValue(row.getPo()),
                    intValue(row.getA()), intValue(row.getE()), intValue(row.getDp()),
                    intValue(row.getPb()), intValue(row.getCatcherCs()), doubleValue(row.getTcPct()));
        }
    }

    /** 出场球员池聚合器：同一球员的打击/投球/守备数据分组。 */
    private static final class ParticipantBuilder {
        private final Long playerId;
        private final String playerName;
        private final String number;
        private final Long teamId;
        private final String teamName;
        private Map<String, Object> batting;
        private Map<String, Object> pitching;
        private Map<String, Object> fielding;

        private ParticipantBuilder(Long playerId, String playerName, String number, Long teamId, String teamName) {
            this.playerId = playerId;
            this.playerName = playerName;
            this.number = number;
            this.teamId = teamId;
            this.teamName = teamName;
        }

        private EventHonorsPlayerDto toDto() {
            Map<String, Object> stats = new LinkedHashMap<>();
            stats.put("batting", this.batting);
            stats.put("pitching", this.pitching);
            stats.put("fielding", this.fielding);
            return new EventHonorsPlayerDto(this.playerId, this.playerName, this.number, this.teamId,
                    this.teamName, null, null, stats);
        }
    }

    /** 一次评选的查询上下文（供保存校验与渲染复用，避免重复统计查询）。 */
    private record HonorsContext(
            Event event,
            String gameMode,
            List<String> positions,
            int maxGames,
            int minPa,
            int minIp,
            int goldGloveMinOuts,
            int goldGloveMinGames,
            List<BattingLeaderDTO> battingPool,
            List<PitchingLeaderDTO> pitchingPool,
            List<FieldingLeaderDTO> fieldingPool,
            Map<Long, Long> teamByPlayer,
            Map<Long, Team> teams,
            Map<Long, String> numberByPlayer,
            List<EventBestLineupSlot> lineupRows,
            List<EventAward> awardRows,
            Set<Long> participantIds,
            LineupData lineupData) {
        private HonorsContext withRows(List<EventBestLineupSlot> lineup, List<EventAward> awards) {
            return new HonorsContext(this.event, this.gameMode, this.positions, this.maxGames, this.minPa,
                    this.minIp, this.goldGloveMinOuts, this.goldGloveMinGames, this.battingPool,
                    this.pitchingPool, this.fieldingPool, this.teamByPlayer, this.teams,
                    this.numberByPlayer, lineup, awards, this.participantIds, this.lineupData);
        }
    }

    /** 单个最佳阵容候选：综合评分 + 原榜顺序（同分兜底）+ 是否投手位 + 是否达标。 */
    private record LineupCandidate(Long playerId, Integer overallScore, int order, boolean pitcherSlot,
            boolean qualified) {
    }

    /** MVP 候选：全部球员同池，按综合评分、可靠性降序与球员 ID 升序排序。 */
    private record MvpCandidate(Long playerId, Integer overallScore, Double reliability, String role) {
    }

    /** 最佳阵容数据：球员×守位出场场次、本次赛事范围个人主场综合评分、球员资料与各榜索引。 */
    private record LineupData(
            Map<Long, Map<String, Integer>> positionGames,
            Map<Long, EventOverallScore> overallScores,
            Map<Long, Player> players,
            Map<Long, BattingLeaderDTO> battingByPlayer,
            Map<Long, PitchingLeaderDTO> pitchingByPlayer,
            Map<Long, FieldingLeaderDTO> fieldingByPlayer,
            Map<Long, Integer> battingOrder,
            Map<Long, Integer> pitchingOrder) {
        Integer overallValue(Long playerId) {
            EventOverallScore overall = playerId == null ? null : this.overallScores.get(playerId);
            return overall == null ? null : overall.score();
        }

        Integer battingScoreValue(Long playerId) {
            EventOverallScore overall = playerId == null ? null : this.overallScores.get(playerId);
            return overall == null ? null : overall.battingScore();
        }

        int battingOrderOf(Long playerId) {
            return orderOf(this.battingOrder, playerId);
        }

        int pitchingOrderOf(Long playerId) {
            return orderOf(this.pitchingOrder, playerId);
        }

        private static int orderOf(Map<Long, Integer> orders, Long playerId) {
            Integer order = playerId == null ? null : orders.get(playerId);
            return order == null ? Integer.MAX_VALUE : order.intValue();
        }
    }
}
