/*
 * PR #813 评审 Major 4：统计写链路（/game/stats/create|update|delete）补 ResourceGuard 写守卫。
 *
 * 背景：league_organizer 谓词放行全部 /game 路径，assertRosterForWrite 对 team_private 空转，
 * 具备该 API 权限的账号原可按 id 越权增改删私人比赛统计行。
 * 守卫语义：assertCanRecordGame(gameId)（assertCanManageGame ∨ quick_record 兜底；
 * 私人比赛要求主队 ∈ 自有球队），权限先于名单校验；update 移动统计行时既有行所属比赛
 * 与目标比赛都须可写。
 *
 * 风格：Mockito mock 全部依赖，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.exception.BusinessException;
import com.bsball.model.entity.GamePlayerStat;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("GamePlayerStatService：统计写链路 ResourceGuard 守卫（PR #813 Major 4）")
class GamePlayerStatServiceGuardTest {

    private static final long GAME_ID = 245L;
    private static final long TARGET_GAME_ID = 300L;
    private static final long ROW_ID = 5184L;

    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private EventRegistrationService eventRegistrationService;
    @Mock
    private EarnedRunReconstructionService earnedRunReconstructionService;
    @Mock
    private GameFieldingAdjustmentService fieldingAdjustmentService;
    @Mock
    private ResourceGuard resourceGuard;

    private GamePlayerStatService service;

    @BeforeEach
    void setUp() {
        service = new GamePlayerStatService(gamePlayerStatRepository, gameRepository,
                eventRegistrationService, earnedRunReconstructionService, fieldingAdjustmentService,
                resourceGuard);
    }

    @Test
    @DisplayName("create：守卫拒绝 → 403 传播且不落库（权限先于名单校验与派生）")
    void create_guardRejected_noSave() {
        doThrow(new BusinessException(403, "无权管理该比赛"))
                .when(resourceGuard).assertCanRecordGame(GAME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.create(row()));

        assertEquals(403, ex.getCode());
        verify(gamePlayerStatRepository, never()).save(any(GamePlayerStat.class));
    }

    @Test
    @DisplayName("create：守卫放行 → 正常落库（回归）")
    void create_guardPassed_saves() {
        when(gamePlayerStatRepository.save(any(GamePlayerStat.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        GamePlayerStat row = row();
        GamePlayerStat saved = service.create(row);

        verify(resourceGuard).assertCanRecordGame(GAME_ID);
        assertEquals(row, saved);
    }

    @Test
    @DisplayName("update：既有行所属比赛守卫拒绝 → 403 传播且不落库")
    void update_guardRejectedOnExistingGame_noSave() {
        GamePlayerStat existing = row();
        existing.setId(ROW_ID);
        when(gamePlayerStatRepository.findById(ROW_ID)).thenReturn(Optional.of(existing));
        doThrow(new BusinessException(403, "无权管理该比赛"))
                .when(resourceGuard).assertCanRecordGame(GAME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.update(ROW_ID, row()));

        assertEquals(403, ex.getCode());
        verify(gamePlayerStatRepository, never()).save(any(GamePlayerStat.class));
    }

    @Test
    @DisplayName("update：移动统计行到另一场比赛——既有行与目标比赛都校验，目标守卫拒绝 → 403")
    void update_moveTargetGuardRejected_noSave() {
        GamePlayerStat existing = row();
        existing.setId(ROW_ID);
        when(gamePlayerStatRepository.findById(ROW_ID)).thenReturn(Optional.of(existing));
        // 既有行所属比赛守卫放行（严格模式下显式 stub，避免同名方法不同参数 fail-fast）。
        doNothing().when(resourceGuard).assertCanRecordGame(GAME_ID);
        doThrow(new BusinessException(403, "无权管理该比赛"))
                .when(resourceGuard).assertCanRecordGame(TARGET_GAME_ID);

        GamePlayerStat body = row();
        body.setGameId(TARGET_GAME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.update(ROW_ID, body));

        assertEquals(403, ex.getCode());
        verify(resourceGuard).assertCanRecordGame(GAME_ID);
        verify(resourceGuard).assertCanRecordGame(TARGET_GAME_ID);
        verify(gamePlayerStatRepository, never()).save(any(GamePlayerStat.class));
    }

    @Test
    @DisplayName("delete：守卫拒绝 → 403 传播且不删除")
    void delete_guardRejected_noDelete() {
        GamePlayerStat existing = row();
        existing.setId(ROW_ID);
        when(gamePlayerStatRepository.findById(ROW_ID)).thenReturn(Optional.of(existing));
        doThrow(new BusinessException(403, "无权管理该比赛"))
                .when(resourceGuard).assertCanRecordGame(GAME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.delete(ROW_ID));

        assertEquals(403, ex.getCode());
        verify(gamePlayerStatRepository, never()).deleteById(ROW_ID);
    }

    private static GamePlayerStat row() {
        GamePlayerStat r = new GamePlayerStat();
        r.setGameId(GAME_ID);
        r.setTeamId(48L);
        r.setPlayerId(1324L);
        return r;
    }
}
