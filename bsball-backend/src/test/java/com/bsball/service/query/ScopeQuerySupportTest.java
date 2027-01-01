/*
 * 账号权限重构（批次 2，Task 2.5）：查询层收口组件 ScopeQuerySupport 的三态直测。
 *
 * 语义铁律（对照 spec §12.2 管理视图窄读）：
 *  - 非管理上下文（未带 X-Scope-Context: manage）→ null（宽读公开数据，行为不变）；
 *  - 管理上下文 + 租户内不受限 → null（宽读）；
 *  - 管理上下文 + 受限：空集原样返回空集（调用方据此渲染空页，不得再查库）；非空为 IN 集合。
 *
 * ScopeContextHolder 为 ThreadLocal，用例逐条 setManage 且 @AfterEach 清理，避免跨用例污染。
 */
package com.bsball.service.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.core.ScopeContextHolder;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("ScopeQuerySupport：管理视图窄读三态（null / 空集 / 非空）")
class ScopeQuerySupportTest {

    private static final long TENANT_ID = 10L;

    @Mock
    private EventRepository eventRepository;

    // 任务 #36：visibleEventIds 追加「由自有球队经 bs_event_team 派生」分支
    @Mock
    private EventTeamRepository eventTeamRepository;

    private ScopeQuerySupport support;

    @BeforeEach
    void setUp() {
        ScopeContextHolder.clear();
        support = new ScopeQuerySupport(eventRepository, eventTeamRepository);
    }

    @AfterEach
    void tearDown() {
        // ScopeContextHolder 为 ThreadLocal，用例结束显式清理，避免跨用例污染
        ScopeContextHolder.clear();
    }

    // ------------------------------------------------------------------ visibleLeagueIds

    @Test
    @DisplayName("可见联盟：漏带 manage 头（非管理上下文）→ null 宽读，不查库")
    void visibleLeagueIds_nonManage_isNull_noQuery() {
        ScopeContextHolder.setManage(false);

        assertNull(support.visibleLeagueIds(EffectiveScope.restricted(false, Set.of(10L), Set.of())));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见联盟：manage + 租户内不受限 → null 宽读，不查库")
    void visibleLeagueIds_manageUnrestricted_isNull_noQuery() {
        ScopeContextHolder.setManage(true);

        assertNull(support.visibleLeagueIds(EffectiveScope.unrestricted()));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见联盟：manage + 受限非空 → 原样返回联盟集合")
    void visibleLeagueIds_manageRestricted_returnsLeagueIds() {
        ScopeContextHolder.setManage(true);

        List<Long> ids = support.visibleLeagueIds(EffectiveScope.restricted(false, Set.of(10L, 11L), Set.of()));

        assertEquals(Set.of(10L, 11L), Set.copyOf(ids));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见联盟：manage + 受限空集 → 空集（不得优化成 null）")
    void visibleLeagueIds_manageRestrictedEmpty_returnsEmpty() {
        ScopeContextHolder.setManage(true);

        assertTrue(support.visibleLeagueIds(EffectiveScope.empty()).isEmpty());
        verifyNoInteractions(eventRepository);
    }

    // ------------------------------------------------------------------ visibleTeamIds

    @Test
    @DisplayName("可见球队：非管理上下文 → null 宽读，不查库")
    void visibleTeamIds_nonManage_isNull() {
        ScopeContextHolder.setManage(false);

        assertNull(support.visibleTeamIds(EffectiveScope.restricted(false, Set.of(10L), Set.of(100L)), TENANT_ID));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见球队：manage + 租户内不受限 → null 宽读，不查库")
    void visibleTeamIds_manageUnrestricted_isNull() {
        ScopeContextHolder.setManage(true);

        assertNull(support.visibleTeamIds(EffectiveScope.unrestricted(), TENANT_ID));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见球队：manage + 受限空集 → 空集且不查库（空集不查库）")
    void visibleTeamIds_manageRestrictedEmpty_noQuery() {
        ScopeContextHolder.setManage(true);

        assertTrue(support.visibleTeamIds(EffectiveScope.empty(), TENANT_ID).isEmpty());
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见球队：manage + 受限 → 仅显式 teamIds（Issue #318：不再按联盟派生），不查库")
    void visibleTeamIds_manageRestricted_explicitOnly_noDerivation() {
        ScopeContextHolder.setManage(true);

        List<Long> ids = support.visibleTeamIds(
                EffectiveScope.restricted(false, Set.of(10L), Set.of(100L)), TENANT_ID);

        assertEquals(List.of(100L), ids);
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见球队：manage + 仅显式联盟（无 teamIds）→ 空集（Issue #318：不再由联盟派生球队）")
    void visibleTeamIds_manageRestricted_leagueOnly_empty() {
        ScopeContextHolder.setManage(true);

        List<Long> ids = support.visibleTeamIds(
                EffectiveScope.restricted(false, Set.of(10L), Set.of()), TENANT_ID);

        assertTrue(ids.isEmpty());
        verifyNoInteractions(eventRepository);
    }

    // ------------------------------------------------------------------ visibleEventIds

    @Test
    @DisplayName("可见赛事：非管理上下文 → null 宽读，不查库")
    void visibleEventIds_nonManage_isNull() {
        ScopeContextHolder.setManage(false);

        assertNull(support.visibleEventIds(EffectiveScope.restricted(false, Set.of(10L), Set.of()), TENANT_ID));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见赛事：manage + 租户内不受限 → null 宽读，不查库")
    void visibleEventIds_manageUnrestricted_isNull() {
        ScopeContextHolder.setManage(true);

        assertNull(support.visibleEventIds(EffectiveScope.unrestricted(), TENANT_ID));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("可见赛事：manage + 受限无联盟无球队 → 空集且不查库")
    void visibleEventIds_manageRestricted_noLeague_empty_noQuery() {
        ScopeContextHolder.setManage(true);

        assertTrue(support.visibleEventIds(
                EffectiveScope.restricted(false, Set.of(), Set.of()), TENANT_ID).isEmpty());
        verifyNoInteractions(eventRepository, eventTeamRepository);
    }

    @Test
    @DisplayName("可见赛事：manage + 仅自有球队 → 参赛登记派生正式赛事 ∪ owner 派生本队私人赛事（Issue #873）")
    void visibleEventIds_manageRestricted_teamOnly_derivedFromEventTeams() {
        ScopeContextHolder.setManage(true);
        when(eventTeamRepository.findEventIdsByTeamIdInAndTenantId(Set.of(100L), TENANT_ID))
                .thenReturn(List.of(7L, 8L));
        when(eventRepository.findPrivateEventIdsByOwnerTeamIdInAndTenantId(Set.of(100L), TENANT_ID))
                .thenReturn(List.of(9L));

        assertEquals(List.of(7L, 8L, 9L), support.visibleEventIds(
                EffectiveScope.restricted(false, Set.of(), Set.of(100L)), TENANT_ID));
        verify(eventRepository).findPrivateEventIdsByOwnerTeamIdInAndTenantId(Set.of(100L), TENANT_ID);
    }

    @Test
    @DisplayName("可见赛事：manage + 联盟∪球队联集去重（任务 #36）")
    void visibleEventIds_manageRestricted_unionOfLeagueAndTeam() {
        ScopeContextHolder.setManage(true);
        when(eventRepository.findIdsByLeagueIdInAndTenantId(Set.of(10L), TENANT_ID)).thenReturn(List.of(5L, 6L));
        when(eventTeamRepository.findEventIdsByTeamIdInAndTenantId(Set.of(100L), TENANT_ID))
                .thenReturn(List.of(6L, 9L));

        assertEquals(List.of(5L, 6L, 9L), support.visibleEventIds(
                EffectiveScope.restricted(false, Set.of(10L), Set.of(100L)), TENANT_ID));
    }

    @Test
    @DisplayName("可见赛事：manage + 受限含联盟 → 由联盟派生的同租户赛事")
    void visibleEventIds_manageRestricted_derivedFromLeagues() {
        ScopeContextHolder.setManage(true);
        when(eventRepository.findIdsByLeagueIdInAndTenantId(Set.of(10L), TENANT_ID)).thenReturn(List.of(5L, 6L));

        assertEquals(List.of(5L, 6L),
                support.visibleEventIds(EffectiveScope.restricted(false, Set.of(10L), Set.of()), TENANT_ID));
        verify(eventRepository).findIdsByLeagueIdInAndTenantId(Set.of(10L), TENANT_ID);
        verifyNoInteractions(eventTeamRepository);
    }
}
