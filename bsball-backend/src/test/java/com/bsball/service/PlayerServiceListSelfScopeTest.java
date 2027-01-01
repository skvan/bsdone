package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings({"rawtypes", "unchecked"})
@DisplayName("球员管理：认领档案始终可见（不受球队范围限制）")
class PlayerServiceListSelfScopeTest {

    private static final long TENANT = 1L;
    private static final long USER = 14L;
    private static final long PLAYER_ID = 74L;

    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private PlayerTeamRepository playerTeamRepository;
    @Mock
    private StatsService statsService;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;
    @Mock
    private PlayerTeamService playerTeamService;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private SysConfigService sysConfigService;
    @Mock
    private PlayerClaimRepository playerClaimRepository;
    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;

    private PlayerService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(USER, TENANT);
        service = new PlayerService(playerRepository, teamRepository, playerTeamRepository, statsService,
                accountScopeService, scopeQuerySupport, resourceGuard, personnelHistoryRecorder,
                playerTeamService, tenantQueryPolicyService, sysConfigService, playerClaimRepository,
                gamePlayerStatRepository, null);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("受限且无球队范围时，认领人仍可查看本人档案")
    void getAllowsSelfClaimedPlayerWithoutTeamScope() {
        Player player = player(PLAYER_ID, USER);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(player));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(List.of());

        Player result = service.get(PLAYER_ID);

        assertSame(player, result);
        verify(playerTeamService, never()).countCurrentEntriesInTeams(any(), anyList());
    }

    @Test
    @DisplayName("受限且无球队范围时，非本人认领档案仍 403")
    void getRejectsOtherPlayerWithoutTeamScope() {
        Player player = player(PLAYER_ID, 999L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(player));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(List.of());
        when(playerTeamService.countCurrentEntriesInTeams(PLAYER_ID, List.of())).thenReturn(0L);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.get(PLAYER_ID));

        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("受限且无球队范围时，球员列表不短路，仍查询并返回认领档案")
    void listKeepsRunningForSelfClaimedPlayer() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(List.of());
        Player claimed = player(PLAYER_ID, USER);
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT))
                .thenReturn(List.of(claimed));
        when(playerRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(claimed)));

        var result = service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null);

        assertEquals(1, result.getTotal());
        assertEquals(1, result.getList().size());
        assertSame(claimed, result.getList().get(0));
        verify(playerRepository).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    @DisplayName("受限且无球队范围、没有认领档案时，列表直接返回空页")
    void listShortCircuitsWithoutSelfClaimedPlayer() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(List.of());
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT)).thenReturn(List.of());

        var result = service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null);

        assertEquals(0, result.getTotal());
        verify(playerRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    @DisplayName("显式球队筛选保持严格：其他球队的认领球员不并入")
    void teamFilterDoesNotIncludeSelfClaimedPlayerFromOtherTeam() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(List.of());
        Player claimed = player(PLAYER_ID, USER);
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT))
                .thenReturn(List.of(claimed));
        when(playerRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        service.list(1, 20, null, null, 9L, null, null, null, null, null, null, null, null, null);

        ArgumentCaptor<Specification<Player>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(playerRepository).findAll(captor.capture(), any(Pageable.class));

        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Player> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<PlayerTeam> entry = mock(Root.class);
        Path<Object> playerIdPath = mock(Path.class);
        Path<Object> teamIdPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(PlayerTeam.class)).thenReturn(entry);
        lenient().when(root.get("id")).thenReturn(playerIdPath);
        lenient().when(entry.get("teamId")).thenReturn(teamIdPath);

        captor.getValue().toPredicate(root, query, cb);

        // 只允许「可见球队 OR 认领球员」这一处 or；球队筛选条件本身必须严格
        verify(cb, times(1)).or(nullable(Expression.class), nullable(Expression.class));
        // 可见范围子查询 + 显式球队子查询都要存在，防止球队条件被整体删掉
        verify(cb, times(2)).exists(any(Subquery.class));
    }

    @Test
    @DisplayName("Issue #873：快速球队名册仅归属球队负责人可读（返回虚拟球员，不查分页 spec）")
    void listQuickTeam_ownerManager_returnsVirtualPlayers() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scope.canManageTeam(100L)).thenReturn(true);
        Team quickTeam = new Team();
        quickTeam.setId(300L);
        quickTeam.setTenantId(TENANT);
        quickTeam.setTeamScope(Team.SCOPE_QUICK);
        quickTeam.setQuickOwnerTeamId(100L);
        when(teamRepository.findById(300L)).thenReturn(Optional.of(quickTeam));
        Player quick = new Player();
        quick.setId(901L);
        quick.setTenantId(TENANT);
        quick.setName("临时球员");
        quick.setPlayerScope(Player.SCOPE_QUICK);
        quick.setQuickOwnerTeamId(100L);
        quick.setQuickTeamId(300L);
        when(playerRepository.findQuickTeamPlayers(TENANT, 100L, 300L)).thenReturn(List.of(quick));

        var result = service.list(1, 20, null, null, 300L, null, null, null, null, null, null, null, null, null);

        assertEquals(1, result.getList().size());
        assertEquals(Long.valueOf(901L), result.getList().get(0).getId());
        verify(playerRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    @DisplayName("Issue #873：非归属球队账号查快速球队名册 → 空页且不查库")
    void listQuickTeam_otherTeam_returnsEmpty() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scope.canManageTeam(100L)).thenReturn(false);
        Team quickTeam = new Team();
        quickTeam.setId(300L);
        quickTeam.setTenantId(TENANT);
        quickTeam.setTeamScope(Team.SCOPE_QUICK);
        quickTeam.setQuickOwnerTeamId(100L);
        when(teamRepository.findById(300L)).thenReturn(Optional.of(quickTeam));

        var result = service.list(1, 20, null, null, 300L, null, null, null, null, null, null, null, null, null);

        assertEquals(0, result.getList().size());
        verifyNoInteractions(playerRepository);
    }

    @Test
    @DisplayName("Issue #873：虚拟球员详情仅归属球队负责人可见，其他账号返回 null")
    void getQuickPlayer_ownerVisible_otherHidden() {
        Player quick = new Player();
        quick.setId(901L);
        quick.setTenantId(TENANT);
        quick.setPlayerScope(Player.SCOPE_QUICK);
        quick.setQuickOwnerTeamId(100L);
        when(playerRepository.findById(901L)).thenReturn(Optional.of(quick));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        EffectiveScope ownerScope = mock(EffectiveScope.class);
        when(ownerScope.canManageTeam(100L)).thenReturn(true);
        when(accountScopeService.resolveCurrent()).thenReturn(ownerScope);

        assertSame(quick, service.get(901L));

        EffectiveScope otherScope = mock(EffectiveScope.class);
        when(otherScope.canManageTeam(100L)).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(otherScope);
        assertNull(service.get(901L));
    }

    @Test
    @DisplayName("Issue #873：公开按 ids 补集不向其他账号返回虚拟球员，归属球队负责人可读")
    void listByIds_quickPlayersFilteredByOwner() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Player official = player(1L, 3L);
        official.setPlayerScope(Player.SCOPE_OFFICIAL);
        Player quick = new Player();
        quick.setId(2L);
        quick.setTenantId(TENANT);
        quick.setPlayerScope(Player.SCOPE_QUICK);
        quick.setQuickOwnerTeamId(100L);
        when(playerRepository.findByDeletedAtIsNullAndIdIn(List.of(1L, 2L))).thenReturn(List.of(official, quick));
        EffectiveScope scope = mock(EffectiveScope.class);
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT)).thenReturn(null);
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT)).thenReturn(List.of());

        when(scope.canManageTeam(100L)).thenReturn(false);
        var other = service.list(null, null, null, null, null, List.of(1L, 2L), null, null, null, null, null, null, null, null);
        assertEquals(1, other.getList().size());
        assertEquals(Long.valueOf(1L), other.getList().get(0).getId());

        when(scope.canManageTeam(100L)).thenReturn(true);
        var owner = service.list(null, null, null, null, null, List.of(1L, 2L), null, null, null, null, null, null, null, null);
        assertEquals(2, owner.getList().size());
    }

    private Player player(Long id, Long userId) {
        Player player = new Player();
        player.setId(id);
        player.setUserId(userId);
        player.setTenantId(TENANT);
        player.setName("蔡子杰");
        return player;
    }
}
