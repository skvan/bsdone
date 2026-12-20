/*
 * 账号权限重构（批次 3a，Task 3.7）：PlayerClaimService 邀请改造单元测试（Mockito 手工装配）。
 *
 * 覆盖：
 *  ① createInvite 绑定未认领球员 → 直接入队（保留既有 current、追加受邀队 current=true、不生成 token）；
 *     已在本队幂等返回、已认领拒绝、不绑定球员仍生成通用链接；
 *  ② 无档案者凭邀请 + 草稿 → createSelfProfile 被调 + 入队落库（current=true / 镜像 / join 沿革 / currentJoinRecordId）；
 *  ③ 重复接受 → 幂等（不重复建档 / 不重复入队）；
 *  ④ 已有档案（playerId 非空，兼容存量定向邀请）→ 原认领关联语义（落一条待审 PlayerClaim）；
 *  ⑤ playerId 非空但跨租户 → 拒绝；
 *  ⑥ 无目标球员且无档案且无草稿 → 400；
 *  ⑦ 存量档案（不在受邀队）凭开放邀请 → 直接入队（不建档，固化 I-2 新语义）；
 *  ⑧ 幂等早返回不消费令牌（usedCount 不变）。
 *
 * mode 契约细分（批 b5，Task 2）：新建档入队={@code registered} / 存量档案直接入队={@code joined} /
 * 球队代管直接入队={@code direct_joined} / 已在队幂等早返回={@code already_joined}；claim 路径仍为 {@code claim}。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.config.AccountProperties;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.PlayerTeamEntryDto;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerClaim;
import com.bsball.model.entity.PlayerClaimInvite;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.SysUser;
import com.bsball.model.entity.Team;
import com.bsball.repository.PlayerClaimInviteRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.TeamManagerRepository;
import com.bsball.repository.TeamRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("PlayerClaimService：邀请改造（自助建档入队 / 原认领关联 / 幂等）")
@SuppressWarnings("unchecked")
class PlayerClaimServiceTest {

    private static final long CLAIMANT_ID = 3L;
    private static final long CREATOR_ID = 7L;
    private static final long TEAM_ID = 5L;
    private static final long PLAYER_ID = 1L;
    private static final long TENANT_ID = 9L;

    @Mock
    private AccountProperties accountProperties;

    @Mock
    private ApiPermissionService apiPermissionService;

    @Mock
    private PlayerClaimRepository playerClaimRepository;

    @Mock
    private PlayerClaimInviteRepository playerClaimInviteRepository;

    @Mock
    private PlayerRepository playerRepository;

    @Mock
    private TeamRepository teamRepository;

    @Mock
    private TeamManagerRepository teamManagerRepository;

    @Mock
    private SysUserRepository sysUserRepository;

    @Mock
    private PlayerTeamService playerTeamService;

    @Mock
    private AccountScopeService accountScopeService;

    @Mock
    private ResourceGuard resourceGuard;

    @Mock
    private PlayerService playerService;

    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;

    @Mock
    private PlayerTeamRepository playerTeamRepository;

    private PlayerClaimService service;

    @BeforeEach
    void setUp() {
        service = new PlayerClaimService(accountProperties, apiPermissionService, playerClaimRepository,
                playerClaimInviteRepository, playerRepository, teamRepository, teamManagerRepository,
                sysUserRepository, playerTeamService, accountScopeService, resourceGuard, playerService,
                personnelHistoryRecorder, playerTeamRepository);
    }

    // ------------------------------------------------------------------ Step1：createInvite

    @Test
    @DisplayName("① 创建邀请：未认领球员 → 直接入队（A 保留当前、B 追加 current=true、不生成邀请）")
    void createInvite_unclaimedPlayer_directJoinsPreservingCurrentTeams() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of(11L));
        PlayerTeam teamA = entry(21L, 11L, "7", true, 0);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(PLAYER_ID))
                .thenReturn(List.of(teamA));
        PlayerTeamService.PlayerTeamSyncPlan plan = new PlayerTeamService.PlayerTeamSyncPlan(
                List.of(), List.of(), List.of(), null, Set.of(11L), Set.of(11L, TEAM_ID), List.of());
        when(playerTeamService.plan(any(), any(), eq(true))).thenReturn(plan);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(77L);

        Map<String, Object> out = service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, "备注");

        assertEquals("direct_joined", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        assertEquals(TEAM_ID, ((Number) out.get("teamId")).longValue());
        assertNull(p.getUserId(), "未认领状态必须保留");
        ArgumentCaptor<List<PlayerTeamEntryDto>> entriesCaptor = ArgumentCaptor.forClass(List.class);
        verify(playerTeamService).plan(eq(p), entriesCaptor.capture(), eq(true));
        List<PlayerTeamEntryDto> entries = entriesCaptor.getValue();
        assertEquals(2, entries.size());
        assertEquals(Boolean.TRUE, entryOf(entries, 11L).current(), "A 队当前标记必须保留");
        assertEquals(Boolean.TRUE, entryOf(entries, TEAM_ID).current(), "B 队必须标记为当前");
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
        verify(personnelHistoryRecorder).recordPlayerTeamTransitions(p, Set.of(11L), Set.of(11L, TEAM_ID));
        // 未认领球员无账号，不存在用户范围缓存失效
        verify(accountScopeService, never()).evictUserScopeCacheAfterCommit(any());
        verify(resourceGuard).assertCanManageTeam(TEAM_ID);
    }

    @Test
    @DisplayName("①b 创建邀请：不绑定球员 → 仍生成通用邀请链接")
    void createInvite_noPlayer_createsGenericInvite() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(accountProperties.getInviteDefaultExpireHours()).thenReturn(72);
        when(accountProperties.getInviteDefaultMaxUses()).thenReturn(1);
        when(playerClaimInviteRepository.save(any(PlayerClaimInvite.class))).thenAnswer(invocation -> {
            PlayerClaimInvite invite = invocation.getArgument(0);
            if (invite.getId() == null) {
                invite.setId(50L);
            }
            return invite;
        });

        Map<String, Object> out = service.createInvite(CREATOR_ID, TEAM_ID, null, null, null, null);

        assertNotNull(out.get("token"));
        assertEquals(50L, ((Number) out.get("id")).longValue());
        assertEquals(TEAM_ID, ((Number) out.get("teamId")).longValue());
        assertNull(out.get("playerId"));
        verify(resourceGuard).assertCanManageTeam(TEAM_ID);
    }

    @Test
    @DisplayName("①c 创建邀请：未认领球员已在本队（current）→ 幂等返回 already_joined，无写入")
    void createInvite_unclaimedPlayerAlreadyInTeam_idempotent() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of(TEAM_ID));

        Map<String, Object> out = service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, null);

        assertEquals("already_joined", out.get("mode"));
        verify(playerTeamService, never()).plan(any(), any(), eq(true));
        verify(playerRepository, never()).save(any(Player.class));
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
    }

    @Test
    @DisplayName("①d 创建邀请：已认领球员 → 400（不得直接入队，应走通用链接）")
    void createInvite_claimedPlayer_rejected() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(player(PLAYER_ID, TENANT_ID, 99L)));
        when(sysUserRepository.findById(99L)).thenReturn(Optional.of(user(99L, 1, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, null));

        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("已被认领"));
        verify(playerTeamService, never()).plan(any(), any(), eq(true));
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
    }

    @Test
    @DisplayName("①f 创建邀请：球员绑定指向已删除账号 → 视为未认领，直接入队")
    void createInvite_staleLinkedPlayer_directJoins() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        Player p = player(PLAYER_ID, TENANT_ID, 10L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(sysUserRepository.findById(10L)).thenReturn(Optional.of(user(10L, 1, LocalDateTime.now())));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of(11L));
        PlayerTeam teamA = entry(21L, 11L, "7", true, 0);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(PLAYER_ID))
                .thenReturn(List.of(teamA));
        PlayerTeamService.PlayerTeamSyncPlan plan = new PlayerTeamService.PlayerTeamSyncPlan(
                List.of(), List.of(), List.of(), null, Set.of(11L), Set.of(11L, TEAM_ID), List.of());
        when(playerTeamService.plan(any(), any(), eq(true))).thenReturn(plan);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(77L);

        Map<String, Object> out = service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, null);

        assertEquals("direct_joined", out.get("mode"));
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
    }

    @Test
    @DisplayName("①e 创建邀请：球员已删除 → 404（不得直接入队）")
    void createInvite_deletedPlayer_rejected() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        p.setDeletedAt(LocalDateTime.now());
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, null));

        assertEquals(404, ex.getCode());
        assertTrue(ex.getMessage().contains("球员不存在"));
        verify(playerTeamService, never()).plan(any(), any(), eq(true));
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
    }

    @Test
    @DisplayName("创建邀请：playerId 非空但跨租户 → 400")
    void createInvite_crossTenantPlayer_rejected() {
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(player(PLAYER_ID, 8L, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.createInvite(CREATOR_ID, TEAM_ID, PLAYER_ID, null, null, null));

        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("不属于同一租户"));
    }

    // ------------------------------------------------------------------ Step2：注册入队

    @Test
    @DisplayName("② 无档案者凭邀请 + 草稿 → 建档 + 入队落库（current=true / 镜像 / join 沿革 / currentJoinRecordId）")
    void claimOrRegisterViaInvite_noProfileWithDraft_registersAndJoins() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.empty());
        Player draft = new Player();
        draft.setName("新秀");
        Player created = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerService.createSelfProfile(CLAIMANT_ID, draft)).thenReturn(created);
        PlayerTeamService.PlayerTeamSyncPlan plan = new PlayerTeamService.PlayerTeamSyncPlan(
                List.of(), List.of(), List.of(), null, Set.of(), Set.of(TEAM_ID), List.of());
        when(playerTeamService.plan(any(), any(), eq(true))).thenReturn(plan);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(77L);

        Map<String, Object> out = service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, draft);

        assertEquals("registered", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        assertEquals(TEAM_ID, ((Number) out.get("teamId")).longValue());
        // 建档链复用
        verify(playerService).createSelfProfile(CLAIMANT_ID, draft);
        // 入队经历 current=true 且指向邀请球队
        ArgumentCaptor<List<PlayerTeamEntryDto>> entriesCaptor = ArgumentCaptor.forClass(List.class);
        verify(playerTeamService).plan(eq(created), entriesCaptor.capture(), eq(true));
        List<PlayerTeamEntryDto> entries = entriesCaptor.getValue();
        assertEquals(1, entries.size());
        assertEquals(TEAM_ID, entries.get(0).teamId().longValue());
        assertEquals(Boolean.TRUE, entries.get(0).current());
        // 镜像回写 + 落库
        verify(playerTeamService).applyMirror(created, plan);
        verify(playerTeamService).persistPlan(PLAYER_ID, plan);
        // join 沿革 + currentJoinRecordId 回写
        verify(personnelHistoryRecorder).recordPlayerTeamTransitions(created, Set.of(), Set.of(TEAM_ID));
        assertEquals(77L, created.getCurrentJoinRecordId());
        // 入队后失效范围缓存
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
        // 写入路径（建档+入队）→ 消费邀请：usedCount +1
        assertEquals(1, invite.getUsedCount());
        verify(playerClaimInviteRepository).save(invite);
    }

    @Test
    @DisplayName("③ 重复接受 → 幂等：已在队者不重复建档 / 不重复入队")
    void claimOrRegisterViaInvite_repeatAccept_isIdempotent() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player existing = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.of(existing));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of(TEAM_ID));

        Map<String, Object> out = service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, new Player());

        assertEquals("already_joined", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        assertEquals(TEAM_ID, ((Number) out.get("teamId")).longValue());
        // 不重复建档 / 不重复入队 / 不重复写沿革
        verify(playerService, never()).createSelfProfile(any(), any());
        verify(playerTeamService, never()).plan(any(), any(), eq(true));
        verify(playerTeamService, never()).persistPlan(any(), any());
        verify(personnelHistoryRecorder, never()).recordPlayerTeamTransitions(any(), any(), any());
    }

    // ------------------------------------------------------------------ Step2：原认领关联

    @Test
    @DisplayName("④ 已有档案（playerId 非空）→ 原认领关联语义：落一条待审 PlayerClaim")
    void claimOrRegisterViaInvite_existingPlayer_createsClaim() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, PLAYER_ID, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player target = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(target));
        when(playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(CLAIMANT_ID, "approved")).thenReturn(false);
        when(playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(CLAIMANT_ID, "pending")).thenReturn(false);
        when(playerClaimRepository.findTopByUserIdAndStatusAndDeletedAtIsNullOrderByUpdatedAtDesc(CLAIMANT_ID, "cancelled"))
                .thenReturn(Optional.empty());
        when(playerClaimRepository.existsByPlayerIdAndStatusAndDeletedAtIsNull(PLAYER_ID, "pending")).thenReturn(false);
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of());
        when(playerClaimRepository.save(any(PlayerClaim.class))).thenAnswer(invocation -> {
            PlayerClaim claim = invocation.getArgument(0);
            if (claim.getId() == null) {
                claim.setId(88L);
            }
            return claim;
        });

        Map<String, Object> out = service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null);

        assertEquals("claim", out.get("mode"));
        assertEquals(88L, ((Number) out.get("claimId")).longValue());
        assertEquals("pending", out.get("status"));
        verify(playerClaimRepository).save(any(PlayerClaim.class));
        verify(playerService, never()).createSelfProfile(any(), any());
    }

    @Test
    @DisplayName("⑤ playerId 非空但跨租户 → 400")
    void claimOrRegisterViaInvite_crossTenantPlayer_rejected() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, PLAYER_ID, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(player(PLAYER_ID, 8L, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null));

        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("不属于同一租户"));
        verify(playerClaimRepository, never()).save(any(PlayerClaim.class));
        // 校验失败早抛，无写入 → 不消费令牌
        assertEquals(0, invite.getUsedCount());
    }

    @Test
    @DisplayName("⑥ targetPlayerId 与 draft 均空 → 400 请指定要认领的球员或提供建档信息")
    void claimOrRegisterViaInvite_noTargetNoDraft_rejected() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null));

        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("请指定要认领的球员或提供建档信息"));
        verify(playerService, never()).createSelfProfile(any(), any());
        // 抛错前无写入 → 不消费令牌
        assertEquals(0, invite.getUsedCount());
    }

    @Test
    @DisplayName("⑦ 存量档案（不在受邀队）凭开放邀请 → 直接入队（applyInviteJoin 生效、不建档）")
    void claimOrRegisterViaInvite_existingProfileNotInTeam_joinsExistingProfile() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player existing = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.of(existing));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of()); // 不在受邀队
        PlayerTeamService.PlayerTeamSyncPlan plan = new PlayerTeamService.PlayerTeamSyncPlan(
                List.of(), List.of(), List.of(), null, Set.of(), Set.of(TEAM_ID), List.of());
        when(playerTeamService.plan(any(), any(), eq(true))).thenReturn(plan);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(88L);

        Map<String, Object> out = service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null);

        assertEquals("joined", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        assertEquals(TEAM_ID, ((Number) out.get("teamId")).longValue());
        // 存量档案直接入队：绝不建档
        verify(playerService, never()).createSelfProfile(any(), any());
        // 入队落库：plan(current=true) + 镜像 + persistPlan + join 沿革 + currentJoinRecordId
        ArgumentCaptor<List<PlayerTeamEntryDto>> entriesCaptor = ArgumentCaptor.forClass(List.class);
        verify(playerTeamService).plan(eq(existing), entriesCaptor.capture(), eq(true));
        assertEquals(TEAM_ID, entriesCaptor.getValue().get(0).teamId().longValue());
        assertEquals(Boolean.TRUE, entriesCaptor.getValue().get(0).current());
        verify(playerTeamService).applyMirror(existing, plan);
        verify(playerTeamService).persistPlan(PLAYER_ID, plan);
        verify(personnelHistoryRecorder).recordPlayerTeamTransitions(existing, Set.of(), Set.of(TEAM_ID));
        assertEquals(88L, existing.getCurrentJoinRecordId());
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
        // 写入路径（存量入队）→ 消费邀请
        assertEquals(1, invite.getUsedCount());
        verify(playerClaimInviteRepository).save(invite);
    }

    @Test
    @DisplayName("I-1① 存量档案（A/B 两队经历）凭邀请入 C 队 → A/B 经历保留、C 置 current=true、沿革 ∅→{C}")
    void claimOrRegisterViaInvite_existingProfileWithOtherEntries_joinAppendsPreservingExisting() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player existing = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.of(existing));
        // 存量档案：A(11)/B(12) 两队经历，均非当前
        PlayerTeam a = entry(21L, 11L, "7", false, 0);
        PlayerTeam b = entry(22L, 12L, "8", false, 1);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(PLAYER_ID))
                .thenReturn(List.of(a, b));
        when(teamRepository.findById(11L)).thenReturn(Optional.of(team(11L, TENANT_ID)));
        when(teamRepository.findById(12L)).thenReturn(Optional.of(team(12L, TENANT_ID)));
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(55L);
        // 真实 plan 服务：toDelete 由追加语义自然为空（非桩造），捕获入参 desired 与真实 plan
        PlayerTeamService realSync = spy(new PlayerTeamService(playerTeamRepository, teamRepository));
        doReturn(Set.of()).when(realSync).currentTeamIds(PLAYER_ID); // 不在受邀队
        PlayerClaimService svc = newService(realSync);
        Object[] holders = new Object[2];
        doAnswer(inv -> {
            holders[0] = inv.getArgument(1);
            PlayerTeamService.PlayerTeamSyncPlan p = (PlayerTeamService.PlayerTeamSyncPlan) inv.callRealMethod();
            holders[1] = p;
            return p;
        }).when(realSync).plan(any(), any(), anyBoolean());

        Map<String, Object> out = svc.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null);

        assertEquals("joined", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        List<PlayerTeamEntryDto> desired = (List<PlayerTeamEntryDto>) holders[0];
        PlayerTeamService.PlayerTeamSyncPlan plan = (PlayerTeamService.PlayerTeamSyncPlan) holders[1];
        // A/B 经历保留：desired 含三队，且 toDelete 为空（无静默软删）
        assertEquals(3, desired.size());
        assertTrue(plan.toDelete().isEmpty(), "追加语义下 toDelete 应为空");
        assertEquals(TEAM_ID, entryOf(desired, TEAM_ID).teamId().longValue());
        assertEquals(Boolean.TRUE, entryOf(desired, TEAM_ID).current());
        assertEquals(Boolean.FALSE, entryOf(desired, 11L).current());
        assertEquals(Boolean.FALSE, entryOf(desired, 12L).current());
        assertEquals("7", entryOf(desired, 11L).number());
        assertEquals("8", entryOf(desired, 12L).number());
        // 落库：不得静默软删任一存量经历；A/B 原行未被覆写
        ArgumentCaptor<PlayerTeam> savedCaptor = ArgumentCaptor.forClass(PlayerTeam.class);
        verify(playerTeamRepository, atLeastOnce()).save(savedCaptor.capture());
        assertTrue(savedCaptor.getAllValues().stream().allMatch(t -> t.getDeletedAt() == null),
                "不得静默软删任何存量经历");
        verify(playerTeamRepository, never()).save(a);
        verify(playerTeamRepository, never()).save(b);
        // 沿革 ∅→{C}（before=原有 current 集合，A/B 非当前）
        verify(personnelHistoryRecorder).recordPlayerTeamTransitions(existing, Set.of(), Set.of(TEAM_ID));
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
        assertEquals(1, invite.getUsedCount());
    }

    @Test
    @DisplayName("I-1② 受邀队已在经历中（非 current）→ 仅置 current=true 且无删除")
    void claimOrRegisterViaInvite_invitedTeamAlreadyPresentNonCurrent_flipsCurrentNoDelete() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player existing = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.of(existing));
        // 受邀队(5)已在经历中但非 current；另一队(12)非 current
        PlayerTeam a = entry(21L, TEAM_ID, "7", false, 0);
        PlayerTeam b = entry(22L, 12L, "8", false, 1);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(PLAYER_ID))
                .thenReturn(List.of(a, b));
        when(teamRepository.findById(TEAM_ID)).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(teamRepository.findById(12L)).thenReturn(Optional.of(team(12L, TENANT_ID)));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(), any(), any())).thenReturn(66L);
        PlayerTeamService realSync = spy(new PlayerTeamService(playerTeamRepository, teamRepository));
        doReturn(Set.of()).when(realSync).currentTeamIds(PLAYER_ID);
        PlayerClaimService svc = newService(realSync);
        Object[] holders = new Object[2];
        doAnswer(inv -> {
            holders[0] = inv.getArgument(1);
            PlayerTeamService.PlayerTeamSyncPlan p = (PlayerTeamService.PlayerTeamSyncPlan) inv.callRealMethod();
            holders[1] = p;
            return p;
        }).when(realSync).plan(any(), any(), anyBoolean());

        svc.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, null);

        List<PlayerTeamEntryDto> desired = (List<PlayerTeamEntryDto>) holders[0];
        PlayerTeamService.PlayerTeamSyncPlan plan = (PlayerTeamService.PlayerTeamSyncPlan) holders[1];
        assertEquals(2, desired.size());
        assertEquals(Boolean.TRUE, entryOf(desired, TEAM_ID).current());
        assertEquals(Boolean.FALSE, entryOf(desired, 12L).current());
        assertTrue(plan.toDelete().isEmpty());
        verify(personnelHistoryRecorder).recordPlayerTeamTransitions(existing, Set.of(), Set.of(TEAM_ID));
    }

    @Test
    @DisplayName("⑧ 幂等早返回（已在受邀队）→ 不消费令牌（usedCount 不变）")
    void claimOrRegisterViaInvite_idempotentEarlyReturn_doesNotConsumeInvite() {
        PlayerClaimInvite invite = activeInvite(TEAM_ID, null, 10);
        when(playerClaimInviteRepository.findByTokenAndDeletedAtIsNull("tok")).thenReturn(Optional.of(invite));
        Player existing = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(CLAIMANT_ID)).thenReturn(Optional.of(existing));
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of(TEAM_ID));

        Map<String, Object> out = service.claimOrRegisterViaInvite(CLAIMANT_ID, "tok", null, new Player());

        assertEquals("already_joined", out.get("mode"));
        assertEquals(PLAYER_ID, ((Number) out.get("playerId")).longValue());
        // 无写入 → 不消费令牌、不落库邀请
        assertEquals(0, invite.getUsedCount());
        verify(playerClaimInviteRepository, never()).save(any(PlayerClaimInvite.class));
        verify(playerService, never()).createSelfProfile(any(), any());
        verify(playerTeamService, never()).plan(any(), any(), eq(true));
    }

    // ------------------------------------------------------------------ 辅助

    private PlayerClaimInvite activeInvite(Long teamId, Long playerId, int maxUses) {
        PlayerClaimInvite invite = new PlayerClaimInvite();
        invite.setId(9L);
        invite.setStatus("active");
        invite.setTeamId(teamId);
        invite.setTenantId(TENANT_ID);
        invite.setPlayerId(playerId);
        invite.setExpiresAt(LocalDateTime.now().plusDays(1));
        invite.setUsedCount(0);
        invite.setMaxUses(maxUses);
        return invite;
    }

    // ------------------------------------------------------------------ releaseClaim（Feature 解除认领）

    @Test
    @DisplayName("⑨ 解除认领（管理侧）：approved→revoked、清空绑定、evict、写沿革（self=false）")
    void releaseClaim_admin_success() {
        Player p = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        PlayerClaim claim = approvedClaim(60L, CLAIMANT_ID);
        when(playerClaimRepository.findTopByPlayerIdAndStatusAndDeletedAtIsNullOrderByIdDesc(PLAYER_ID, PlayerClaim.STATUS_APPROVED))
                .thenReturn(Optional.of(claim));

        Map<String, Object> out = service.releaseClaim(PLAYER_ID, CREATOR_ID, "平台修正");

        verify(resourceGuard).assertCanReleasePlayerClaim(p);
        assertEquals(PlayerClaim.STATUS_REVOKED, claim.getStatus());
        assertEquals(PlayerClaim.REVIEWER_PLATFORM_ADMIN, claim.getReviewerType());
        assertEquals(Long.valueOf(CREATOR_ID), claim.getReviewerId());
        assertNull(p.getUserId());
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
        verify(personnelHistoryRecorder).recordPlayerClaimReleased(p, CLAIMANT_ID, CREATOR_ID, false);
        assertEquals(CLAIMANT_ID, ((Number) out.get("previousUserId")).longValue());
        assertEquals(60L, ((Number) out.get("claimId")).longValue());
        assertEquals(Boolean.FALSE, out.get("self"));
    }

    @Test
    @DisplayName("⑩ 解除认领（本人自助）：reviewerType=self、self=true")
    void releaseClaim_self_success() {
        Player p = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        PlayerClaim claim = approvedClaim(61L, CLAIMANT_ID);
        when(playerClaimRepository.findTopByPlayerIdAndStatusAndDeletedAtIsNullOrderByIdDesc(PLAYER_ID, PlayerClaim.STATUS_APPROVED))
                .thenReturn(Optional.of(claim));

        Map<String, Object> out = service.releaseClaim(PLAYER_ID, CLAIMANT_ID, null);

        assertEquals(PlayerClaim.STATUS_REVOKED, claim.getStatus());
        assertEquals(PlayerClaim.REVIEWER_SELF, claim.getReviewerType());
        assertNull(p.getUserId());
        assertEquals(Boolean.TRUE, out.get("self"));
        verify(personnelHistoryRecorder).recordPlayerClaimReleased(p, CLAIMANT_ID, CLAIMANT_ID, true);
    }

    @Test
    @DisplayName("⑪ 解除认领：未认领球员 → 400（不查认领表、不清缓存）")
    void releaseClaim_unclaimed_400() {
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.releaseClaim(PLAYER_ID, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("未被认领"));
        verify(playerClaimRepository, never()).findTopByPlayerIdAndStatusAndDeletedAtIsNullOrderByIdDesc(any(), any());
        verify(accountScopeService, never()).evictUserScopeCacheAfterCommit(any());
    }

    @Test
    @DisplayName("⑫ 解除认领：无 approved 记录（旧数据）→ 仍清绑定并写沿革，claimId 为空")
    void releaseClaim_legacyNoApprovedClaim_stillReleases() {
        Player p = player(PLAYER_ID, TENANT_ID, CLAIMANT_ID);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerClaimRepository.findTopByPlayerIdAndStatusAndDeletedAtIsNullOrderByIdDesc(PLAYER_ID, PlayerClaim.STATUS_APPROVED))
                .thenReturn(Optional.empty());

        Map<String, Object> out = service.releaseClaim(PLAYER_ID, CREATOR_ID, null);

        assertNull(p.getUserId());
        assertNull(out.get("claimId"));
        assertEquals(CLAIMANT_ID, ((Number) out.get("previousUserId")).longValue());
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
        verify(personnelHistoryRecorder).recordPlayerClaimReleased(p, CLAIMANT_ID, CREATOR_ID, false);
    }

    // ------------------------------------------------------------------ 审核通过：一账号一租户一档案（Issue #318 决策 5）

    @Test
    @DisplayName("⑬ 审核通过：同租户内该账号已有其它已认领档案 → 400（一账号一租户一档案）")
    void approve_sameTenantSecondProfile_rejected() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 1, null)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerRepository.countClaimedByUserInTenantExcludingPlayer(CLAIMANT_ID, TENANT_ID, PLAYER_ID))
                .thenReturn(1L);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.approve(50L, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertEquals("认领失败：同一租户内一个账号只能认领一份球员档案", ex.getMessage());
        verify(playerClaimRepository, never()).save(any(PlayerClaim.class));
        verify(playerRepository, never()).save(any(Player.class));
        verify(accountScopeService, never()).evictUserScopeCacheAfterCommit(any());
    }

    @Test
    @DisplayName("⑭ 审核通过：同租户无其它档案 → 放行（查询口径=同租户且排除自身，跨租户天然不拦）")
    void approve_noOtherProfileInTenant_passes() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, null, null)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerRepository.countClaimedByUserInTenantExcludingPlayer(CLAIMANT_ID, TENANT_ID, PLAYER_ID))
                .thenReturn(0L);

        PlayerClaim out = service.approve(50L, CREATOR_ID, null);

        assertEquals(PlayerClaim.STATUS_APPROVED, out.getStatus());
        assertEquals(CLAIMANT_ID, p.getUserId());
        // 钉死查询口径：以目标档案租户为域 + 排除目标档案自身（跨租户不校验、自身不误伤）
        verify(playerRepository).countClaimedByUserInTenantExcludingPlayer(CLAIMANT_ID, TENANT_ID, PLAYER_ID);
        verify(playerClaimRepository).save(claim);
        verify(playerRepository).save(p);
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
    }

    @Test
    @DisplayName("⑮ 审核通过：目标球员已被认领 → 400（既有守卫不受本规则影响）")
    void approve_playerAlreadyClaimed_400() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 1, null)));
        Player p = player(PLAYER_ID, TENANT_ID, 99L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(sysUserRepository.findById(99L)).thenReturn(Optional.of(user(99L, 1, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.approve(50L, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertEquals("该球员已被认领", ex.getMessage());
        verify(playerRepository, never()).countClaimedByUserInTenantExcludingPlayer(any(), any(), any());
    }

    @Test
    @DisplayName("⑯ 审核通过：申请人账号已删除 → 400，不绑定球员")
    void approve_deletedApplicant_rejected() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 1, LocalDateTime.now())));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.approve(50L, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertEquals("申请人账号不存在或已停用", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
        verify(playerClaimRepository, never()).save(any(PlayerClaim.class));
    }

    @Test
    @DisplayName("⑰ 审核通过：申请人账号已停用 → 400，不绑定球员")
    void approve_disabledApplicant_rejected() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 0, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.approve(50L, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertEquals("申请人账号不存在或已停用", ex.getMessage());
        verify(playerClaimRepository, never()).save(any(PlayerClaim.class));
    }

    @Test
    @DisplayName("⑱ 提交认领：球员绑定指向已删除账号 → 允许提交")
    void submitClaim_staleLinkedUser_allowed() {
        Player target = player(PLAYER_ID, TENANT_ID, 10L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(target));
        when(sysUserRepository.findById(10L)).thenReturn(Optional.of(user(10L, 1, LocalDateTime.now())));
        when(playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(CLAIMANT_ID, "approved")).thenReturn(false);
        when(playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(CLAIMANT_ID, "pending")).thenReturn(false);
        when(playerClaimRepository.findTopByUserIdAndStatusAndDeletedAtIsNullOrderByUpdatedAtDesc(CLAIMANT_ID, "cancelled"))
                .thenReturn(Optional.empty());
        when(playerClaimRepository.existsByPlayerIdAndStatusAndDeletedAtIsNull(PLAYER_ID, "pending")).thenReturn(false);
        when(playerTeamService.currentTeamIds(PLAYER_ID)).thenReturn(Set.of());
        when(playerClaimRepository.save(any(PlayerClaim.class))).thenAnswer(inv -> inv.getArgument(0));

        PlayerClaim out = service.submitClaim(CLAIMANT_ID, PLAYER_ID, null, null);

        assertEquals(PlayerClaim.STATUS_PENDING, out.getStatus());
        verify(playerClaimRepository).save(any(PlayerClaim.class));
    }

    @Test
    @DisplayName("⑲ 提交认领：球员已被活跃账号认领 → 仍拒绝")
    void submitClaim_activeLinkedUser_rejected() {
        Player target = player(PLAYER_ID, TENANT_ID, 99L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(target));
        when(sysUserRepository.findById(99L)).thenReturn(Optional.of(user(99L, 1, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.submitClaim(CLAIMANT_ID, PLAYER_ID, null, null));

        assertEquals(400, ex.getCode());
        assertEquals("该球员已被其他账号认领", ex.getMessage());
    }

    @Test
    @DisplayName("⑳ 审核通过：球员绑定指向已删除账号 → 覆盖绑定并撤销旧通过记录")
    void approve_staleLinkedPlayer_overwritesAndRevokesOld() {
        PlayerClaim claim = pendingClaim(50L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(50L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 1, null)));
        Player p = player(PLAYER_ID, TENANT_ID, 10L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(sysUserRepository.findById(10L)).thenReturn(Optional.of(user(10L, 1, LocalDateTime.now())));
        when(playerRepository.countClaimedByUserInTenantExcludingPlayer(CLAIMANT_ID, TENANT_ID, PLAYER_ID))
                .thenReturn(0L);
        PlayerClaim old = new PlayerClaim();
        old.setId(9L);
        old.setPlayerId(PLAYER_ID);
        old.setUserId(10L);
        old.setStatus(PlayerClaim.STATUS_APPROVED);
        PlayerClaim old2 = new PlayerClaim();
        old2.setId(12L);
        old2.setPlayerId(PLAYER_ID);
        old2.setUserId(10L);
        old2.setStatus(PlayerClaim.STATUS_APPROVED);
        when(playerClaimRepository.findByPlayerIdAndStatusAndDeletedAtIsNull(PLAYER_ID, PlayerClaim.STATUS_APPROVED))
                .thenReturn(List.of(old, old2));

        PlayerClaim out = service.approve(50L, CREATOR_ID, null);

        assertEquals(PlayerClaim.STATUS_APPROVED, out.getStatus());
        assertEquals(CLAIMANT_ID, p.getUserId());
        assertEquals(PlayerClaim.STATUS_REVOKED, old.getStatus());
        assertEquals(PlayerClaim.STATUS_REVOKED, old2.getStatus());
        verify(playerClaimRepository).save(old);
        verify(playerClaimRepository).save(old2);
        verify(playerRepository).save(p);
        verify(accountScopeService).evictUserScopeCacheAfterCommit(CLAIMANT_ID);
    }

    @Test
    @DisplayName("⑳b 审核通过：球员 user_id 已清空但残留旧 approved 记录 → 仍撤销其他 approved")
    void approve_unboundPlayerWithStaleApprovedRows_revokesOld() {
        PlayerClaim claim = pendingClaim(51L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(51L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.of(user(CLAIMANT_ID, 1, null)));
        Player p = player(PLAYER_ID, TENANT_ID, null);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerRepository.countClaimedByUserInTenantExcludingPlayer(CLAIMANT_ID, TENANT_ID, PLAYER_ID))
                .thenReturn(0L);
        PlayerClaim old = new PlayerClaim();
        old.setId(9L);
        old.setPlayerId(PLAYER_ID);
        old.setUserId(10L);
        old.setStatus(PlayerClaim.STATUS_APPROVED);
        when(playerClaimRepository.findByPlayerIdAndStatusAndDeletedAtIsNull(PLAYER_ID, PlayerClaim.STATUS_APPROVED))
                .thenReturn(List.of(old));

        PlayerClaim out = service.approve(51L, CREATOR_ID, null);

        assertEquals(PlayerClaim.STATUS_APPROVED, out.getStatus());
        assertEquals(CLAIMANT_ID, p.getUserId());
        assertEquals(PlayerClaim.STATUS_REVOKED, old.getStatus());
        verify(playerClaimRepository).save(old);
        verify(playerRepository).save(p);
    }

    @Test
    @DisplayName("⑯b 审核通过：申请人账号不存在 → 400，不绑定球员")
    void approve_missingApplicant_rejected() {
        PlayerClaim claim = pendingClaim(52L, CLAIMANT_ID, PLAYER_ID);
        when(playerClaimRepository.findByIdAndDeletedAtIsNull(52L)).thenReturn(Optional.of(claim));
        when(sysUserRepository.findById(CLAIMANT_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.approve(52L, CREATOR_ID, null));

        assertEquals(400, ex.getCode());
        assertEquals("申请人账号不存在或已停用", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
        verify(playerClaimRepository, never()).save(any(PlayerClaim.class));
    }

    private static SysUser user(Long id, Integer status, LocalDateTime deletedAt) {
        SysUser u = new SysUser();
        u.setId(id);
        u.setStatus(status);
        u.setDeletedAt(deletedAt);
        return u;
    }

    private static PlayerClaim pendingClaim(Long id, Long userId, Long playerId) {
        PlayerClaim c = new PlayerClaim();
        c.setId(id);
        c.setPlayerId(playerId);
        c.setUserId(userId);
        c.setStatus(PlayerClaim.STATUS_PENDING);
        return c;
    }

    private static PlayerClaim approvedClaim(Long id, Long boundUserId) {
        PlayerClaim c = new PlayerClaim();
        c.setId(id);
        c.setPlayerId(PLAYER_ID);
        c.setUserId(boundUserId);
        c.setStatus(PlayerClaim.STATUS_APPROVED);
        return c;
    }

    private static Player player(Long id, Long tenantId, Long userId) {
        Player p = new Player();
        p.setId(id);
        p.setTenantId(tenantId);
        p.setUserId(userId);
        return p;
    }

    private PlayerClaimService newService(PlayerTeamService sync) {
        return new PlayerClaimService(accountProperties, apiPermissionService, playerClaimRepository,
                playerClaimInviteRepository, playerRepository, teamRepository, teamManagerRepository,
                sysUserRepository, sync, accountScopeService, resourceGuard, playerService,
                personnelHistoryRecorder, playerTeamRepository);
    }

    private static PlayerTeamEntryDto entryOf(List<PlayerTeamEntryDto> list, long teamId) {
        return list.stream().filter(e -> e.teamId() != null && e.teamId() == teamId).findFirst().orElseThrow();
    }

    private static PlayerTeam entry(Long id, Long teamId, String number, boolean current, int sort) {
        PlayerTeam e = new PlayerTeam();
        e.setId(id);
        e.setPlayerId(PLAYER_ID);
        e.setTeamId(teamId);
        e.setTenantId(TENANT_ID);
        e.setNumber(number);
        e.setCurrent(current);
        e.setSort(sort);
        return e;
    }

    private static Team team(long id, Long tenantId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(tenantId);
        t.setName("球队" + id);
        return t;
    }
}
