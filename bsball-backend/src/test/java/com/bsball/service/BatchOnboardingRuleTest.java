/*
 * 批次代建与权属转移规则接线测试（spec §6.9；Issue #318 起口径收敛）。
 *
 * 覆盖（真实 ResourceGuard 接线，端到端验证「守卫分档 + 批量入口规则」）：
 *  - 批量代建（PlayerService.batchImport）：球队负责人本队 ✓；他队 / 仅联盟身份 ✗ 403（联盟代建分支已移除）；
 *    去重口径同自助建档（§6.9）：同租户 name+birthDate 撞既有档案 / 文件内同键行 → 跳过；birthDate 空不参与去重；
 *  - 批量建队（TeamService.batchCreate）：受限身份「创建即负责」逐队落负责人；管理员直通不落关系；入参 leagueId 一律忽略；
 *  - 球队写保护（update / delete）：本队负责人 ✓ / 非本队（含仅联盟身份）403；解散走完整级联（守卫收敛为「本队」）；
 *  - 球员档案分档：已认领 → 上级 ROSTER 编辑/删除 403；未认领 → 本队 ROSTER 可写 ✓；
 *  - 前置④（saveResult 原域校验）：受限改域外比赛 / 改 eventId 到域外赛事 → 403 且无写；
 *  - 前置⑤（get null league 收口）：管理上下文 + leagueId 为空 → 403；宽读不变；
 *  - 越权矩阵补充：空域账号批量代建 403；空域建队「创建即负责」仍成功（门户自助口径）。
 *
 * 风格：Mockito mock 外部依赖，不启动 Spring、不连库；服务手工 new，ResourceGuard 以真实实现接线
 * （守卫内部语义另见 ResourceGuardTest）；CurrentUserHolder 为 ThreadLocal 需逐用例清理。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.SaveGameResultDTO;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.model.entity.TeamManager;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameSubstitutionEventRepository;
import com.bsball.repository.GameFieldingPosStatRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.StadiumRepository;
import com.bsball.repository.TeamManagerRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("批次代建与权属转移：批量入口与守卫分档接线（spec §6.9）")
class BatchOnboardingRuleTest {

    private static final long TENANT_ID = 10L;

    // ---- ResourceGuard 依赖（共享） ----
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private PlayerTeamService playerTeamService;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private TeamManagerRepository teamManagerRepository;

    // ---- TeamService 依赖 ----
    @Mock
    private LeagueRepository leagueRepository;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private PlayerTeamRepository playerTeamRepository;

    // ---- PlayerService 依赖 ----
    @Mock
    private StatsService statsService;
    @Mock
    private SysConfigService sysConfigService;
    @Mock
    private PlayerClaimRepository playerClaimRepository;
    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;
    @Mock
    private GameSubstitutionEventRepository gameSubstitutionEventRepository;
    @Mock
    private GameFieldingPosStatRepository gameFieldingPosStatRepository;

    // ---- GameService 依赖 ----
    @Mock
    private StadiumRepository stadiumRepository;
    @Mock
    private EarnedRunReconstructionService earnedRunReconstructionService;
    @Mock
    private EventRegistrationService eventRegistrationService;
    @Mock
    private LeagueSpecialRuleService leagueSpecialRuleService;

    private ResourceGuard guard;
    private TeamService teamService;
    private PlayerService playerService;
    private GameService gameService;
    private EventService eventService;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        // 任务 #36 新增两依赖（eventTeamRepository / userFeatureGrantService）在本用例无关，
        // 传 null 保持原有判定口径（ResourceGuard 对两者均做 null-safe 短路）。
        guard = new ResourceGuard(accountScopeService, eventRepository, gameRepository, playerRepository,
                playerTeamService, apiPermissionService, null, null);
        teamService = new TeamService(teamRepository, accountScopeService, scopeQuerySupport,
                guard, personnelHistoryRecorder, tenantQueryPolicyService, teamManagerRepository,
                apiPermissionService, gameRepository, playerTeamRepository, playerRepository, playerTeamService);
        playerService = new PlayerService(playerRepository, teamRepository, playerTeamRepository, statsService,
                accountScopeService, scopeQuerySupport, guard, personnelHistoryRecorder, playerTeamService,
                tenantQueryPolicyService, sysConfigService, playerClaimRepository, gamePlayerStatRepository, null);
        gameService = new GameService(gameRepository, gamePlayerStatRepository, gameSubstitutionEventRepository, eventRepository, stadiumRepository,
                accountScopeService, scopeQuerySupport, guard, tenantQueryPolicyService, earnedRunReconstructionService,
                eventRegistrationService, gameFieldingPosStatRepository,
                org.mockito.Mockito.mock(GameFieldingAdjustmentService.class),
                org.mockito.Mockito.mock(GameRevisionAuditService.class),
                org.mockito.Mockito.mock(com.bsball.repository.GameSnapshotRepository.class));
        eventService = new EventService(eventRepository, leagueRepository, accountScopeService, scopeQuerySupport,
                guard, tenantQueryPolicyService, gameRepository, leagueSpecialRuleService,
                org.mockito.Mockito.mock(EventSpecialRuleService.class), org.mockito.Mockito.mock(TeamRepository.class), null);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------------ 批量代建（PlayerService.batchImport）

    @Test
    @DisplayName("批量代建：球队负责人本队 ✓（建后未认领，不写 userId）")
    void batchImport_teamManager_ownTeam_ok() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of());
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));

        Player row = playerRow("甲", 100L);
        Map<String, Object> result = playerService.batchImport(List.of(row), "skip");

        assertEquals(Integer.valueOf(1), result.get("created"));
        assertEquals(null, row.getUserId());
        verify(playerTeamService).syncLegacyEntry(row);
    }

    @Test
    @DisplayName("批量代建：球队负责人他队 ✗（403 且无写）")
    void batchImport_teamManager_otherTeam_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(101L)).thenReturn(Optional.of(team(101L, TENANT_ID)));
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of());

        Player row = playerRow("乙", 101L);
        BusinessException ex = assertThrows(BusinessException.class,
                () -> playerService.batchImport(List.of(row), "skip"));

        assertEquals(403, ex.getCode());
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("批量代建去重：与既有自助档案同 name+birthDate → 跳过该行、不重复建档（spec §6.9）")
    void batchImport_dedup_existingSelfProfile_sameNameBirthDate_skipped() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        // 既有自助档案：number 为 null（自助建档未入队），name+birthDate 与导入行相同
        Player selfArchive = playerRow("张三", null, "1990-01-01", null);
        selfArchive.setId(900L);
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of(selfArchive));

        Player row = playerRow("张三", 100L, "1990-01-01", "7");
        Map<String, Object> result = playerService.batchImport(List.of(row), "skip");

        assertEquals(Integer.valueOf(0), result.get("created"));
        assertEquals(Integer.valueOf(1), result.get("skipped"));
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("批量代建覆盖：保留本人维护的个人展示守位（不被导入清空）")
    void batchImport_overwrite_keepsProfilePositions() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        Player existing = playerRow("张三", null, "1990-01-01", null);
        existing.setId(900L);
        existing.setProfilePositionsList(List.of("P"));
        // Issue #873：既有临时球员被导入覆盖时不得洗成正式名册球员
        existing.setQuickRecordTemp(Boolean.TRUE);
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of(existing));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));

        Player row = playerRow("张三", 100L, "1990-01-01", "7");
        Map<String, Object> result = playerService.batchImport(List.of(row), "overwrite");

        assertEquals(Integer.valueOf(0), result.get("created"));
        assertEquals(Integer.valueOf(1), result.get("updated"));
        assertEquals(List.of("P"), row.getProfilePositionsList());
        assertEquals(Boolean.TRUE, row.getQuickRecordTemp());
        verify(playerTeamService).syncLegacyEntry(row);
    }

    @Test
    @DisplayName("批量代建去重：文件内两行同 name+birthDate → 仅建一条")
    void batchImport_dedup_inFile_sameNameBirthDate() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of());
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));

        Player row1 = playerRow("李四", 100L, "1991-02-02", "8");
        Player row2 = playerRow("李四", 100L, "1991-02-02", "9");
        Map<String, Object> result = playerService.batchImport(List.of(row1, row2), "skip");

        assertEquals(Integer.valueOf(1), result.get("created"));
        assertEquals(Integer.valueOf(1), result.get("skipped"));
        verify(playerRepository, times(1)).save(any(Player.class));
    }

    @Test
    @DisplayName("批量代建去重：birthDate 为空的导入行不参与去重 → 正常建档（与自助口径一致）")
    void batchImport_dedup_blankBirthDate_notDeduped() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        // 既有同名档案（生日非空）+ 两行 birthDate 均为空 → 键为空，既不撞既有、文件内也不互相去重
        Player existingSameName = playerRow("王五", null, "1988-08-08", null);
        existingSameName.setId(901L);
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of(existingSameName));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));

        Player row1 = playerRow("王五", 100L, null, null);
        Player row2 = playerRow("王五", 100L, "  ", null);
        // Issue #873：导入新增行即使客户端带临时标记也强制归 false（正式名册球员）
        row1.setQuickRecordTemp(Boolean.TRUE);
        row2.setQuickRecordTemp(Boolean.TRUE);
        Map<String, Object> result = playerService.batchImport(List.of(row1, row2), "skip");

        assertEquals(Integer.valueOf(2), result.get("created"));
        assertEquals(Integer.valueOf(0), result.get("skipped"));
        assertEquals(Boolean.FALSE, row1.getQuickRecordTemp());
        assertEquals(Boolean.FALSE, row2.getQuickRecordTemp());
        verify(playerRepository, times(2)).save(any(Player.class));
    }

    @Test
    @DisplayName("批量代建：仅联盟身份（无本队）→ 403 且无写（联盟代建分支已随「去联盟归属」移除）")
    void batchImport_leagueScopeOnly_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of());

        Player row = playerRow("丙", 100L);
        BusinessException ex = assertThrows(BusinessException.class,
                () -> playerService.batchImport(List.of(row), "skip"));

        assertEquals(403, ex.getCode());
        assertEquals("无权代建该球员", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
    }

    // ------------------------------------------------------------------ 批量建队（TeamService.batchCreate）

    @Test
    @DisplayName("批量建队：受限身份「创建即负责」逐队落负责人（入参 leagueId 忽略）")
    void batchCreate_restricted_creatorAutoManager() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.save(any(Team.class))).thenAnswer(inv -> {
            Team t = inv.getArgument(0);
            t.setId(200L);
            return t;
        });
        when(teamManagerRepository.findByTeamIdAndUserIdAndDeletedAtIsNull(any(), eq(555L)))
                .thenReturn(Optional.empty());
        CurrentUserHolder.set(555L, TENANT_ID);

        Team t = new Team();
        t.setName("新队");
        t.setLeagueId(10L);
        List<Team> created = teamService.batchCreate(List.of(t));

        assertEquals(1, created.size());
        assertEquals(null, created.get(0).getLeagueId(), "入参 leagueId 一律忽略");
        ArgumentCaptor<TeamManager> captor = ArgumentCaptor.forClass(TeamManager.class);
        verify(teamManagerRepository).save(captor.capture());
        assertEquals(555L, captor.getValue().getUserId());
        assertEquals(TeamManager.STATUS_ACTIVE, captor.getValue().getStatus());
        verify(accountScopeService).evictUserScopeCacheAfterCommit(555L);
    }

    @Test
    @DisplayName("批量建队：平台/租户管理员完整权限直通（不落关系、不解析作用域）")
    void batchCreate_admin_passthrough() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.save(any(Team.class))).thenAnswer(inv -> {
            Team t = inv.getArgument(0);
            t.setId(300L);
            return t;
        });
        CurrentUserHolder.set(1L, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);

        Team t = new Team();
        t.setName("管理员建队");
        t.setLeagueId(20L);
        List<Team> created = teamService.batchCreate(List.of(t));

        assertEquals(1, created.size());
        verify(teamManagerRepository, never()).save(any(TeamManager.class));
        verify(accountScopeService, never()).resolveCurrent();
    }

    // ------------------------------------------------------------------ 球队写保护（update / delete，Issue #318 起收敛为「本队」）

    @Test
    @DisplayName("球队编辑：本队负责人可编辑 ✓")
    void updateTeam_ownTeamManager_ok() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        Team updated = new Team();
        updated.setName("改名");
        when(teamRepository.save(updated)).thenReturn(updated);

        Team saved = teamService.update(100L, updated);

        assertEquals(updated, saved);
        verify(teamRepository).save(updated);
    }

    @Test
    @DisplayName("球队编辑：非本队（仅联盟身份）→ 403 且无写")
    void updateTeam_leagueOnlyScope_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));

        BusinessException ex = assertThrows(BusinessException.class, () -> teamService.update(100L, new Team()));

        assertEquals(403, ex.getCode());
        verify(teamRepository, never()).save(any(Team.class));
    }

    @Test
    @DisplayName("球队解散：本队负责人可解散 ✓（完整级联：未开打守卫→球员离队→负责人失效→软删）")
    void deleteTeam_ownTeamManager_ok() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        Team existing = team(100L, TENANT_ID);
        when(teamRepository.findById(100L)).thenReturn(Optional.of(existing));
        when(gameRepository.countPendingGamesByTeamId(100L)).thenReturn(0L);
        when(playerTeamRepository.findCurrentEntriesByTeamId(100L)).thenReturn(List.of());
        when(teamManagerRepository.findByTeamIdAndStatusAndDeletedAtIsNull(100L, TeamManager.STATUS_ACTIVE))
                .thenReturn(List.of());
        CurrentUserHolder.set(9L, TENANT_ID);

        teamService.delete(100L);

        verify(teamRepository).save(existing);
        verify(personnelHistoryRecorder).afterTeamDissolve(existing);
        assertNotNull(existing.getDeletedAt());
    }

    @Test
    @DisplayName("球队解散：非本队（仅联盟身份）→ 403，不进解散流程")
    void deleteTeam_leagueOnlyScope_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));

        BusinessException ex = assertThrows(BusinessException.class, () -> teamService.delete(100L));

        assertEquals(403, ex.getCode());
        verify(gameRepository, never()).countPendingGamesByTeamId(any());
        verify(teamRepository, never()).save(any(Team.class));
    }

    // ------------------------------------------------------------------ 球员档案分档（已认领 / 未认领）

    @Test
    @DisplayName("球员档案：已认领 → 上级 ROSTER 编辑 403 且无写")
    void updatePlayer_claimed_superiorForbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, TENANT_ID, 7L)));

        BusinessException ex = assertThrows(BusinessException.class, () -> playerService.update(5L, new Player()));

        assertEquals(403, ex.getCode());
        assertTrue(ex.getMessage().contains("已认领"));
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("球员删除权收窄：受限角色（球队管理员）删除 → 403 且无写（请改用「移除出球队」）")
    void deletePlayer_restrictedRole_forbidden() {
        CurrentUserHolder.set(9L, TENANT_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> playerService.delete(5L));

        assertEquals(403, ex.getCode());
        assertTrue(ex.getMessage().contains("移除出球队"));
        verify(playerRepository, never()).save(any(Player.class));
    }

    // ------------------------------------------------------------------ 前置④：saveResult 原域校验

    @Test
    @DisplayName("前置④：受限修改域外比赛 → 首位守卫 403 且无写")
    void saveResult_outDomainGame_forbiddenNoWrite() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        Game g = game(1L, TENANT_ID, 5L);
        when(gameRepository.findById(1L)).thenReturn(Optional.of(g));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, TENANT_ID, 20L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> gameService.saveResult(1L, new SaveGameResultDTO()));

        assertEquals(403, ex.getCode());
        verify(gameRepository, never()).save(any(Game.class));
        verify(gamePlayerStatRepository, never()).findByGameId(any());
    }

    @Test
    @DisplayName("前置④：受限把比赛 eventId 改到域外赛事 → 403 且无写")
    void saveResult_changeEventToOutDomain_forbiddenNoWrite() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        Game g = game(1L, TENANT_ID, 5L);
        g.setIsSpecialResult(Boolean.TRUE); // 跳先发守位检查，聚焦 eventId 变更守卫
        when(gameRepository.findById(1L)).thenReturn(Optional.of(g));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, TENANT_ID, 10L)));
        when(eventRepository.findById(7L)).thenReturn(Optional.of(event(7L, TENANT_ID, 20L)));

        SaveGameResultDTO dto = new SaveGameResultDTO();
        SaveGameResultDTO.GamePart gp = new SaveGameResultDTO.GamePart();
        gp.setEventId(7L);
        dto.setGame(gp);

        BusinessException ex = assertThrows(BusinessException.class, () -> gameService.saveResult(1L, dto));

        assertEquals(403, ex.getCode());
        verify(gameRepository, never()).save(any(Game.class));
    }

    // ------------------------------------------------------------------ 前置⑤：get null league 收口

    @Test
    @DisplayName("前置⑤：赛事 get —— 管理上下文无联盟无参赛登记 → 可见赛事空集 → 403")
    void eventGet_manageContext_nullLeague_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        // 任务 #36：get 改以「可见赛事」判定；赛事无联盟且无自有球队参赛 → 可见赛事空集 → 403
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(List.of());
        Event e = event(5L, TENANT_ID, null);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(e));

        BusinessException ex = assertThrows(BusinessException.class, () -> eventService.get(5L));

        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("前置⑤：赛事 get —— 宽读（visibleEventIds=null）leagueId 为空不受影响")
    void eventGet_wideRead_nullLeague_ok() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(null);
        Event e = event(5L, TENANT_ID, null);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(e));

        assertEquals(e, eventService.get(5L));
    }

    @Test
    @DisplayName("前置⑤：比赛 get —— 管理上下文且 leagueId 为空 → 403")
    void gameGet_manageContext_nullLeague_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        // 任务 #36：get 改以「可见赛事」判定；赛事无联盟且无自有球队参赛 → 可见赛事空集 → 403
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(List.of());
        Game g = game(1L, TENANT_ID, 5L);
        when(gameRepository.findById(1L)).thenReturn(Optional.of(g));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, TENANT_ID, null)));

        BusinessException ex = assertThrows(BusinessException.class, () -> gameService.get(1L));

        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("任务 #36：比赛 get —— 球队负责人经自有球队参赛派生可见赛事 → 放行")
    void gameGet_manageContext_ownTeamEvent_allowed() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT_ID))).thenReturn(List.of(5L));
        Game g = game(1L, TENANT_ID, 5L);
        when(gameRepository.findById(1L)).thenReturn(Optional.of(g));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, TENANT_ID, null)));

        assertEquals(g, gameService.get(1L));
    }

    // ------------------------------------------------------------------ 越权矩阵补充

    @Test
    @DisplayName("越权矩阵：空域账号批量代建 403；空域建队「创建即负责」仍成功（门户自助口径）")
    void emptyScope_batchImport_forbidden_batchCreateAutoManager() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        when(teamRepository.findById(100L)).thenReturn(Optional.of(team(100L, TENANT_ID)));
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT_ID)).thenReturn(List.of());
        when(teamManagerRepository.findByTeamIdAndUserIdAndDeletedAtIsNull(any(), eq(555L)))
                .thenReturn(Optional.empty());
        CurrentUserHolder.set(555L, TENANT_ID);

        Player row = playerRow("戊", 100L);
        assertEquals(403, assertThrows(BusinessException.class,
                () -> playerService.batchImport(List.of(row), "skip")).getCode());

        when(teamRepository.save(any(Team.class))).thenAnswer(inv -> {
            Team t = inv.getArgument(0);
            t.setId(400L);
            return t;
        });
        Team t = new Team();
        t.setName("空域队");
        List<Team> created = teamService.batchCreate(List.of(t));

        assertEquals(1, created.size());
        verify(teamManagerRepository).save(any(TeamManager.class));
    }

    // ------------------------------------------------------------------ 辅助

    private static Team team(Long id, Long tenantId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(tenantId);
        return t;
    }

    private static Event event(Long id, Long tenantId, Long leagueId) {
        Event e = new Event();
        e.setId(id);
        e.setTenantId(tenantId);
        e.setLeagueId(leagueId);
        return e;
    }

    private static Game game(Long id, Long tenantId, Long eventId) {
        Game g = new Game();
        g.setId(id);
        g.setTenantId(tenantId);
        g.setEventId(eventId);
        return g;
    }

    private static Player player(Long id, Long tenantId, Long userId) {
        Player p = new Player();
        p.setId(id);
        p.setTenantId(tenantId);
        p.setUserId(userId);
        return p;
    }

    private static Player playerRow(String name, Long teamId) {
        Player p = new Player();
        p.setName(name);
        p.setTeamId(teamId);
        return p;
    }

    private static Player playerRow(String name, Long teamId, String birthDate, String number) {
        Player p = playerRow(name, teamId);
        p.setBirthDate(birthDate);
        p.setNumber(number);
        return p;
    }
}
