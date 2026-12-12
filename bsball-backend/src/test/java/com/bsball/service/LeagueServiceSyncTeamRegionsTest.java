/*
 * Issue #751 P3：LeagueService.syncTeamRegions 回填语义测试。
 *
 * 覆盖：
 *  - 回填：参赛球队「两 adcode 均为空」→ 写入联盟省/市 adcode，updated 记录 before(null/null)/after；
 *  - 跳过：球队已有任一 adcode（含仅 city）→ skipped 且绝不覆盖（球队自身 adcode 优先）；
 *  - 守卫：联盟不存在 404 / 跨租户 403 / 受限身份 403 / 联盟 adcode 任一为空 400
 *    （messageKey=region.league.no-adcode，不触达参赛球队集合查询）；
 *  - 参赛球队集合：league → event(未删) → games 主/客队 id 去重；无赛事时不查 games；
 *  - 边界：球队不存在（或已删）跳过、跨租户脏数据跳过、幂等（重复执行全部 skipped）。
 *
 * 风格：Mockito mock 全部依赖，手工 new LeagueService，不启动 Spring、不连库
 *       （对齐 TeamServiceRegionFilterTest）。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.exception.BusinessException;
import com.bsball.model.dto.LeagueTeamRegionSyncResultDto;
import com.bsball.model.entity.League;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.utils.ChinaRegionGroups;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("LeagueService.syncTeamRegions：按联盟行政区划回填参赛球队地区（Issue #751 P3）")
class LeagueServiceSyncTeamRegionsTest {

    private static final long TENANT_ID = 10L;
    private static final long OTHER_TENANT = 99L;
    private static final long LEAGUE_ID = 1L;
    private static final long EVENT_ID = 11L;

    @Mock
    private LeagueRepository leagueRepository;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private LeagueProvisionService leagueProvisionService;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private TeamRepository teamRepository;

    private LeagueService service;

    @BeforeEach
    void setUp() {
        service = new LeagueService(leagueRepository, accountScopeService, scopeQuerySupport,
                resourceGuard, personnelHistoryRecorder, tenantQueryPolicyService, leagueProvisionService,
                apiPermissionService, eventRepository, gameRepository, teamRepository);
    }

    private static League league(String provinceAdcode, String cityAdcode) {
        League l = new League();
        l.setId(LEAGUE_ID);
        l.setTenantId(TENANT_ID);
        l.setProvinceAdcode(provinceAdcode);
        l.setCityAdcode(cityAdcode);
        return l;
    }

    private static Team team(long id, String provinceAdcode, String cityAdcode) {
        Team t = new Team();
        t.setId(id);
        t.setName("球队" + id);
        t.setTenantId(TENANT_ID);
        t.setProvinceAdcode(provinceAdcode);
        t.setCityAdcode(cityAdcode);
        return t;
    }

    /** 400 之前的公共守卫链：联盟存在、同租户、资源守卫放行。 */
    private void stubManageableLeague(String provinceAdcode, String cityAdcode) {
        when(leagueRepository.findById(LEAGUE_ID)).thenReturn(Optional.of(league(provinceAdcode, cityAdcode)));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
    }

    @Test
    @DisplayName("回填：两 adcode 均空的参赛球队写入联盟值；已有值的球队跳过且不覆盖；主/客队去重")
    void syncFillsEmptyTeamsAndSkipsFilledOnes() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of(EVENT_ID));
        // 球队 1 既当主队又当客队（只处理一次），球队 2 已有省份 adcode
        when(gameRepository.findDistinctHomeTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(1L));
        when(gameRepository.findDistinctAwayTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(1L, 2L));
        when(teamRepository.findById(1L)).thenReturn(Optional.of(team(1L, null, null)));
        when(teamRepository.findById(2L)).thenReturn(Optional.of(team(2L, "440100", null)));

        LeagueTeamRegionSyncResultDto result = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(LEAGUE_ID, result.leagueId());
        assertEquals("440100", result.leagueAdcodes().provinceAdcode());
        assertEquals("440100", result.leagueAdcodes().cityAdcode());
        assertEquals(1, result.updatedCount());
        assertEquals(1, result.skippedCount());
        LeagueTeamRegionSyncResultDto.TeamUpdate update = result.updated().get(0);
        assertEquals(1L, update.teamId());
        assertEquals("球队1", update.teamName());
        assertNull(update.before().provinceAdcode());
        assertNull(update.before().cityAdcode());
        assertEquals("440100", update.after().provinceAdcode());
        assertEquals("440100", update.after().cityAdcode());
        assertEquals(2L, result.skipped().get(0).teamId());
        assertTrue(result.skipped().get(0).reason().contains("不覆盖"), "跳过原因要点明不覆盖：" + result.skipped().get(0).reason());
        // 守卫路径与联盟更新一致；只有空球队落库
        verify(resourceGuard).assertCanManageLeague(LEAGUE_ID);
        verify(teamRepository, times(1)).save(any(Team.class));
    }

    @Test
    @DisplayName("跳过：球队只有 cityAdcode 也算「已有值」，绝不覆盖")
    void syncSkipsTeamWithOnlyCityAdcode() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of(EVENT_ID));
        when(gameRepository.findDistinctHomeTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(1L));
        when(gameRepository.findDistinctAwayTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of());
        when(teamRepository.findById(1L)).thenReturn(Optional.of(team(1L, null, "440100")));

        LeagueTeamRegionSyncResultDto result = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(0, result.updatedCount());
        assertEquals(1, result.skippedCount());
        assertTrue(result.skipped().get(0).reason().contains("球队已有行政区划代码"), result.skipped().get(0).reason());
        verify(teamRepository, never()).save(any(Team.class));
    }

    @Test
    @DisplayName("守卫 400：联盟 cityAdcode 为空 → 400 + region.league.no-adcode，不查参赛球队集合")
    void syncLeagueMissingCityAdcodeRejected() {
        stubManageableLeague("440100", null);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.syncTeamRegions(LEAGUE_ID));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_LEAGUE_NO_ADCODE, ex.getMessageKey());
        verifyNoInteractions(eventRepository, gameRepository, teamRepository);
    }

    @Test
    @DisplayName("守卫 404：联盟不存在 → 404，且不触达租户/守卫/球队集合")
    void syncLeagueNotFound() {
        when(leagueRepository.findById(LEAGUE_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> service.syncTeamRegions(LEAGUE_ID));

        assertEquals(404, ex.getCode());
        verifyNoInteractions(tenantQueryPolicyService, resourceGuard, eventRepository, gameRepository, teamRepository);
    }

    @Test
    @DisplayName("守卫 403：跨租户联盟 → 403「无权管理该联盟」，不进资源守卫")
    void syncCrossTenantRejected() {
        League foreign = league("440100", "440100");
        foreign.setTenantId(OTHER_TENANT);
        when(leagueRepository.findById(LEAGUE_ID)).thenReturn(Optional.of(foreign));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.syncTeamRegions(LEAGUE_ID));

        assertEquals(403, ex.getCode());
        assertEquals("无权管理该联盟", ex.getMessage());
        verify(resourceGuard, never()).assertCanManageLeague(any());
        verifyNoInteractions(eventRepository, gameRepository, teamRepository);
    }

    @Test
    @DisplayName("守卫 403：受限身份（resourceGuard 403）原样传播，不查参赛球队集合")
    void syncRestrictedIdentityRejected() {
        stubManageableLeague("440100", "440100");
        doThrow(new BusinessException(403, "无权管理该联盟")).when(resourceGuard).assertCanManageLeague(LEAGUE_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.syncTeamRegions(LEAGUE_ID));

        assertEquals(403, ex.getCode());
        verifyNoInteractions(eventRepository, gameRepository, teamRepository);
    }

    @Test
    @DisplayName("无参赛赛事：不查 games/球队，updated/skipped 均为空")
    void syncWithoutEventsTouchesNothingElse() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of());

        LeagueTeamRegionSyncResultDto result = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(0, result.updatedCount());
        assertEquals(0, result.skippedCount());
        assertTrue(result.updated().isEmpty());
        assertTrue(result.skipped().isEmpty());
        verifyNoInteractions(gameRepository, teamRepository);
    }

    @Test
    @DisplayName("幂等：重复执行时球队已有值 → 全部 skipped，不产生第二次写入")
    void syncIsIdempotent() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of(EVENT_ID));
        when(gameRepository.findDistinctHomeTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(1L));
        when(gameRepository.findDistinctAwayTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of());
        // 第一次执行看到空球队，第二次看到已回填球队（模拟首次 save 生效后的状态）
        when(teamRepository.findById(1L))
                .thenReturn(Optional.of(team(1L, null, null)))
                .thenReturn(Optional.of(team(1L, "440100", "440100")));

        LeagueTeamRegionSyncResultDto first = service.syncTeamRegions(LEAGUE_ID);
        LeagueTeamRegionSyncResultDto second = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(1, first.updatedCount());
        assertEquals(0, second.updatedCount());
        assertEquals(1, second.skippedCount());
        assertTrue(second.skipped().get(0).reason().contains("不覆盖"), second.skipped().get(0).reason());
        verify(teamRepository, times(1)).save(any(Team.class));
    }

    @Test
    @DisplayName("边界：球队不存在（已删同理）→ skipped「球队不存在或已删除」，不写库")
    void syncMissingTeamSkipped() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of(EVENT_ID));
        when(gameRepository.findDistinctHomeTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(7L));
        when(gameRepository.findDistinctAwayTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of());
        when(teamRepository.findById(7L)).thenReturn(Optional.empty());

        LeagueTeamRegionSyncResultDto result = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(0, result.updatedCount());
        assertEquals(1, result.skippedCount());
        assertEquals(7L, result.skipped().get(0).teamId());
        assertTrue(result.skipped().get(0).reason().contains("球队不存在或已删除"), result.skipped().get(0).reason());
        verify(teamRepository, never()).save(any(Team.class));
    }

    @Test
    @DisplayName("边界：跨租户脏数据球队 → skipped「球队不属于本租户」，不写库")
    void syncForeignTenantTeamSkipped() {
        stubManageableLeague("440100", "440100");
        when(eventRepository.findIdsByLeagueIdInAndTenantId(List.of(LEAGUE_ID), TENANT_ID)).thenReturn(List.of(EVENT_ID));
        when(gameRepository.findDistinctHomeTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of(8L));
        when(gameRepository.findDistinctAwayTeamIdsByEventIds(List.of(EVENT_ID))).thenReturn(List.of());
        Team foreign = team(8L, null, null);
        foreign.setTenantId(OTHER_TENANT);
        when(teamRepository.findById(8L)).thenReturn(Optional.of(foreign));

        LeagueTeamRegionSyncResultDto result = service.syncTeamRegions(LEAGUE_ID);

        assertEquals(0, result.updatedCount());
        assertEquals(1, result.skippedCount());
        assertEquals(8L, result.skipped().get(0).teamId());
        assertTrue(result.skipped().get(0).reason().contains("球队不属于本租户"), result.skipped().get(0).reason());
        verify(teamRepository, never()).save(any(Team.class));
    }
}
