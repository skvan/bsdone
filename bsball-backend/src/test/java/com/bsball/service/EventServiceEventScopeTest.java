/*
 * 任务 #67（数据边界一期）：赛事类型（event_scope）语义收口。
 *
 * 契约：
 *   - create：eventScope 白名单校验（official/team_private），缺省归一 official，
 *     大小写/空白归一，非法值 400 且不落库；
 *   - update：admin 保留控制权——显式传值可改 scope 纠偏；缺省沿用存量
 *     （防旧客户端把 team_private 静默翻回 official）；非法值 400 且不落库；
 *   - list：门户上下文（无 X-Scope-Context: manage 头）强制仅 official（私人赛事不公开展示）；
 *     管理上下文全量可见，可按 eventScope 参数筛选；管理窄读与全局跨租户模式同样支持可选过滤。
 *
 * 风格：外部依赖一律 Mockito mock，不启动 Spring、不连库；EventService 手工 new。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Event;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;

@ExtendWith(MockitoExtension.class)
@DisplayName("EventService：赛事类型 event_scope（任务 #67 数据边界一期）")
class EventServiceEventScopeTest {

    private static final long TENANT_ID = 10L;
    private static final long EVENT_ID = 5L;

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

    private EventService service;

    @BeforeEach
    void setUp() {
        service = new EventService(eventRepository, leagueRepository, accountScopeService, scopeQuerySupport,
                resourceGuard, tenantQueryPolicyService, gameRepository, leagueSpecialRuleService,
                eventSpecialRuleService, org.mockito.Mockito.mock(com.bsball.repository.TeamRepository.class), null);
    }

    @AfterEach
    void tearDown() {
        ScopeContextHolder.clear();
    }

    // ===== create：白名单校验与缺省归一 =====

    @Test
    @DisplayName("创建缺省 eventScope：归一为 official")
    void create_defaultScope_normalizedToOfficial() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event saved = service.create(event(null));

        assertEquals(Event.SCOPE_OFFICIAL, saved.getEventScope());
    }

    @Test
    @DisplayName("创建显式 team_private：保存（大小写与空白归一）")
    void create_explicitTeamPrivate_normalizedAndKept() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event body = event(null);
        body.setEventScope("  TEAM_PRIVATE ");

        Event saved = service.create(body);

        assertEquals(Event.SCOPE_TEAM_PRIVATE, saved.getEventScope());
    }

    @Test
    @DisplayName("创建非法 eventScope：400 且不落库")
    void create_unknownScope_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        Event body = event(null);
        body.setEventScope("public");

        BusinessException ex = assertThrows(BusinessException.class, () -> service.create(body));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).save(any(Event.class));
    }

    // ===== update：admin 控制权与缺省沿用 =====

    @Test
    @DisplayName("更新缺省 eventScope：沿用存量（防旧客户端把私人赛事翻回正式）")
    void update_missingScope_keepsExisting() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        Event existing = event(null);
        existing.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(existing));
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event saved = service.update(EVENT_ID, event(null));

        assertEquals(Event.SCOPE_TEAM_PRIVATE, saved.getEventScope());
    }

    @Test
    @DisplayName("更新显式 official：admin 可把私人赛事纠偏为正式赛事")
    void update_explicitOfficial_overridesExisting() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        Event existing = event(null);
        existing.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(existing));
        when(eventRepository.save(any(Event.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Event body = event(null);
        body.setEventScope(Event.SCOPE_OFFICIAL);

        Event saved = service.update(EVENT_ID, body);

        assertEquals(Event.SCOPE_OFFICIAL, saved.getEventScope());
    }

    @Test
    @DisplayName("更新非法 eventScope：400 且不落库")
    void update_unknownScope_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        Event existing = event(null);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(existing));

        Event body = event(null);
        body.setEventScope("bogus");

        BusinessException ex = assertThrows(BusinessException.class, () -> service.update(EVENT_ID, body));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).save(any(Event.class));
    }

    // ===== list：上下文分流 =====

    @Test
    @DisplayName("列表：门户上下文强制仅 official（忽略查询参数，私人赛事不公开）")
    void list_portalContext_forcedOfficial() {
        stubTenantWideRead();
        when(eventRepository.findByTenantIdAndEventScopeAndDeletedAtIsNull(eq(TENANT_ID),
                eq(Event.SCOPE_OFFICIAL), any())).thenReturn(new PageImpl<>(List.of()));

        PageResult<Event> pr = service.list(1, 20, null, null, "team_private");

        assertEquals(0L, pr.getTotal());
        verify(eventRepository).findByTenantIdAndEventScopeAndDeletedAtIsNull(eq(TENANT_ID),
                eq(Event.SCOPE_OFFICIAL), any());
        verify(eventRepository, never()).findByTenantIdAndDeletedAtIsNull(any(), any());
    }

    @Test
    @DisplayName("列表：管理上下文全量可见，不传 eventScope 时不过滤")
    void list_manageContext_noFilter_showsAll() {
        ScopeContextHolder.setManage(true);
        stubTenantWideRead();
        when(eventRepository.findByTenantIdAndDeletedAtIsNull(eq(TENANT_ID), any()))
                .thenReturn(new PageImpl<>(List.of()));

        PageResult<Event> pr = service.list(1, 20, null, null, null);

        assertEquals(0L, pr.getTotal());
        verify(eventRepository).findByTenantIdAndDeletedAtIsNull(eq(TENANT_ID), any());
        verify(eventRepository, never()).findByTenantIdAndEventScopeAndDeletedAtIsNull(any(), any(), any());
    }

    @Test
    @DisplayName("列表：管理上下文可按 eventScope=team_private 筛选")
    void list_manageContext_filtersByTeamPrivate() {
        ScopeContextHolder.setManage(true);
        stubTenantWideRead();
        when(eventRepository.findByTenantIdAndEventScopeAndDeletedAtIsNull(eq(TENANT_ID),
                eq(Event.SCOPE_TEAM_PRIVATE), any())).thenReturn(new PageImpl<>(List.of()));

        PageResult<Event> pr = service.list(1, 20, null, null, " team_private ");

        assertEquals(0L, pr.getTotal());
        verify(eventRepository).findByTenantIdAndEventScopeAndDeletedAtIsNull(eq(TENANT_ID),
                eq(Event.SCOPE_TEAM_PRIVATE), any());
    }

    @Test
    @DisplayName("列表：管理窄读与 eventScope 组合走可见域过滤查询")
    void list_manageNarrowRead_combinesVisibleEventsWithScope() {
        ScopeContextHolder.setManage(true);
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(List.of(EVENT_ID));
        when(eventRepository.findByIdInAndTenantIdAndDeletedAtIsNullAndEventScope(
                eq(List.of(EVENT_ID)), eq(TENANT_ID), eq(Event.SCOPE_OFFICIAL), any()))
                .thenReturn(new PageImpl<>(List.of()));

        PageResult<Event> pr = service.list(1, 20, null, null, Event.SCOPE_OFFICIAL);

        assertEquals(0L, pr.getTotal());
        verify(eventRepository).findByIdInAndTenantIdAndDeletedAtIsNullAndEventScope(
                eq(List.of(EVENT_ID)), eq(TENANT_ID), eq(Event.SCOPE_OFFICIAL), any());
        verify(eventRepository, never()).findByIdInAndTenantIdAndDeletedAtIsNull(any(), any(), any());
    }

    @Test
    @DisplayName("列表：全局跨租户模式可选过滤 eventScope（大小写归一）")
    void list_globalQueryMode_optionalScopeFilter() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(eventRepository.findByDeletedAtIsNullAndEventScope(eq(Event.SCOPE_TEAM_PRIVATE), any()))
                .thenReturn(new PageImpl<>(List.of()));

        PageResult<Event> pr = service.list(1, 20, null, null, "TEAM_PRIVATE");

        assertEquals(0L, pr.getTotal());
        verify(eventRepository).findByDeletedAtIsNullAndEventScope(eq(Event.SCOPE_TEAM_PRIVATE), any());
        verify(eventRepository, never()).findByDeletedAtIsNull(any());
    }

    // ===== get：门户口 404 收口（任务 #70 数据边界二期 D1） =====

    @Test
    @DisplayName("详情：门戶上下文对私人赛事返回 null（D1 收口，不泄露存在性，不再走可见域判定）")
    void get_portalContext_teamPrivate_returnsNull() {
        Event ev = event(null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        assertNull(service.get(EVENT_ID));
        verify(accountScopeService, never()).resolveCurrent();
        verify(scopeQuerySupport, never()).visibleEventIds(any(), eq(TENANT_ID));
    }

    @Test
    @DisplayName("详情：门戶上下文正式赛事不受影响（继续走可见域判定）")
    void get_portalContext_official_stillResolved() {
        Event ev = event(null);
        ev.setEventScope(Event.SCOPE_OFFICIAL);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(null);
        when(eventSpecialRuleService.hasRules(EVENT_ID)).thenReturn(false);
        when(leagueSpecialRuleService.isSpecialRulesEnabled(null)).thenReturn(false);

        assertEquals(EVENT_ID, service.get(EVENT_ID).getId());
    }

    @Test
    @DisplayName("详情：管理上下文可见私人赛事（不受限宽读；admin 控制权）")
    void get_manageContext_teamPrivate_visible() {
        ScopeContextHolder.setManage(true);
        Event ev = event(null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(null);
        when(eventSpecialRuleService.hasRules(EVENT_ID)).thenReturn(false);
        when(leagueSpecialRuleService.isSpecialRulesEnabled(null)).thenReturn(false);

        assertEquals(EVENT_ID, service.get(EVENT_ID).getId());
    }

    @Test
    @DisplayName("列表：非法 eventScope 参数 400（与 create/update 同口径，不再静默不过滤——PR #812 评审 Minor 3）")
    void list_unknownScope_rejected() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 20, null, null, "bogus"));

        assertEquals(400, ex.getCode());
        verify(eventRepository, never()).findByDeletedAtIsNull(any());
        verify(eventRepository, never()).findByDeletedAtIsNullAndEventScope(any(), any());
    }

    private Event event(Long leagueId) {
        Event event = new Event();
        event.setId(EVENT_ID);
        event.setTenantId(TENANT_ID);
        event.setLeagueId(leagueId);
        event.setStatus("draft");
        event.setRequireRoster(Boolean.TRUE);
        return event;
    }

    /** 租户模式宽读（门户或不受限 admin 均回 null 可见域）：列表走租户查询分支。 */
    private void stubTenantWideRead() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(null);
    }
}
