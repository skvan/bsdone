/*
 * 任务 #70（数据边界二期）：球队私人赛事 lazy 创建（getOrCreateTeamPrivateEvent）。
 *
 * 契约：
 *   - 首次创建：固定值（name='{球队名}私人纪录'、leagueId=null、eventScope=team_private、
 *     status=draft、requireRoster=false、ownerTeamId=teamId、tenantId 本租户）；
 *   - 已存在：直接返回既有行（幂等，不落库、不查球队）；
 *   - teamId 缺失 / 球队不存在 / 软删 / 跨租户 → 400；
 *   - 并发首建：save 抛 DataIntegrityViolationException（唯一索引 uq_event_owner_team_active 兜底）
 *     后重查既有行返回（幂等语义）。
 *
 * 风格：外部依赖一律 Mockito mock，不启动 Spring、不连库；EventService 手工 new。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.time.LocalDateTime;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

@ExtendWith(MockitoExtension.class)
@DisplayName("EventService：球队私人赛事 lazy 创建（任务 #70 数据边界二期）")
class EventServiceTeamPrivateEventTest {

    private static final long TENANT_ID = 10L;
    private static final long TEAM_ID = 100L;

    @Mock
    private EventRepository eventRepository;
    @Mock
    private LeagueRepository leagueRepository;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private LeagueSpecialRuleService leagueSpecialRuleService;
    @Mock
    private EventSpecialRuleService eventSpecialRuleService;
    @Mock
    private TeamRepository teamRepository;

    private PlatformTransactionManager transactionManager;
    private EventService service;

    @BeforeEach
    void setUp() {
        // 任务 #73（M4）：真实 TransactionTemplate + mock 事务管理器——验证併发冲突重查发生在
        // REQUIRES_NEW 新事务路径（getTransaction/commit 被调，callback 内执行重查）
        transactionManager = org.mockito.Mockito.mock(PlatformTransactionManager.class);
        service = new EventService(eventRepository, leagueRepository, accountScopeService, scopeQuerySupport,
                resourceGuard, tenantQueryPolicyService, gameRepository, leagueSpecialRuleService,
                eventSpecialRuleService, teamRepository, transactionManager);
    }

    @AfterEach
    void tearDown() {
        ScopeContextHolder.clear();
    }

    // ===== 首次创建 =====

    @Test
    @DisplayName("首次创建：固定值（名称/leagueId=null/scope/status=draft/requireRoster=false/ownerTeamId）")
    void getOrCreate_firstCall_createsWithFixedValues() {
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty());
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team("流星队")));
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event created = service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID);

        assertEquals("流星队私人纪录", created.getName());
        assertNull(created.getLeagueId());
        assertEquals(Event.SCOPE_TEAM_PRIVATE, created.getEventScope());
        assertEquals("draft", created.getStatus());
        assertEquals(Boolean.FALSE, created.getRequireRoster());
        assertEquals(TEAM_ID, created.getOwnerTeamId());
        assertEquals(TENANT_ID, created.getTenantId());
    }

    @Test
    @DisplayName("首次创建：赛制/积分制 NOT NULL 列补默认值（防 bs_event 约束冲突 500）")
    void getOrCreate_firstCall_fillsTournamentDefaults() {
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty());
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team("流星队")));
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event created = service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID);

        assertEquals("SINGLE_ROUND_ROBIN", created.getFormatType());
        assertEquals(2, created.getPointsWin());
        assertEquals(1, created.getPointsDraw());
        assertEquals(0, created.getPointsLoss());
        assertEquals(2, created.getGroupCount());
        assertEquals(2, created.getAdvancePerGroup());
        assertEquals(Boolean.TRUE, created.getThirdPlace());
        assertEquals(8, created.getBracketSize());
    }

    // ===== 已存在：幂等直返 =====

    @Test
    @DisplayName("已存在私人赛事：直接返回既有行（不落库、不查球队）")
    void getOrCreate_existing_returnsWithoutSave() {
        Event existing = new Event();
        existing.setId(900L);
        existing.setOwnerTeamId(TEAM_ID);
        existing.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.of(existing));

        Event result = service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID);

        assertSame(existing, result);
        verify(eventRepository, never()).save(any(Event.class));
        verify(teamRepository, never()).findById(any());
    }

    // ===== 参数与球队校验 =====

    @Test
    @DisplayName("teamId 为空 → 400「球队不能为空」（不查库）")
    void getOrCreate_nullTeamId_rejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.getOrCreateTeamPrivateEvent(TENANT_ID, null));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).save(any(Event.class));
    }

    @Test
    @DisplayName("球队软删 → 400「球队不存在或无权使用」且不落库")
    void getOrCreate_deletedTeam_rejected() {
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty());
        Team deleted = team("流星队");
        deleted.setDeletedAt(LocalDateTime.now());
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(deleted));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).save(any(Event.class));
    }

    @Test
    @DisplayName("球队跨租户 → 400（不落库）")
    void getOrCreate_crossTenantTeam_rejected() {
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty());
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team("外来队", 99L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).save(any(Event.class));
    }

    // ===== 并发首建：唯一索引兜底 + 「查+建」整体 REQUIRES_NEW（任务 #73 M4；PR #813 Major 5） =====

    @Test
    @DisplayName("并发首建冲突：「查+建」REQUIRES_NEW 内层回滚，新事务重查既有行返回（PR #813 Major 5）")
    void getOrCreate_uniqueIndexConflict_requeriesExisting() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        Event winner = new Event();
        winner.setId(901L);
        winner.setOwnerTeamId(TEAM_ID);
        winner.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(winner));
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team("流星队")));
        when(eventRepository.save(any(Event.class)))
                .thenThrow(new DataIntegrityViolationException("uq_event_owner_team_active"));

        Event result = service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID);

        assertSame(winner, result);
        // Major 5 契约：第一次事务承载「查+建」（冲突 → rollback，外层事务不再被殃及 aborted），
        // 第二次事务重查既有行（getTransaction×2 + rollback×1 + commit×1）。
        verify(transactionManager, times(2)).getTransaction(any());
        verify(transactionManager, times(1)).rollback(any(TransactionStatus.class));
        verify(transactionManager, times(1)).commit(any(TransactionStatus.class));
    }
    
    @Test
    @DisplayName("冲突但新事务重查不到（非唯一索引冲突）→ 抽原 DataIntegrityViolationException")
    void getOrCreate_conflictWithoutWinner_rethrowsOriginal() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        when(eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(TEAM_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(Optional.empty());
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team("流星队")));
        when(eventRepository.save(any(Event.class)))
                .thenThrow(new DataIntegrityViolationException("other_constraint"));
    
        assertThrows(DataIntegrityViolationException.class,
                () -> service.getOrCreateTeamPrivateEvent(TENANT_ID, TEAM_ID));
    }

    // ===== 辅助 =====

    private static Team team(String name) {
        return team(name, TENANT_ID);
    }

    private static Team team(String name, long tenantId) {
        Team t = new Team();
        t.setId(TEAM_ID);
        t.setTenantId(tenantId);
        t.setName(name);
        return t;
    }
}
