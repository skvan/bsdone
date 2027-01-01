package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.GamePlayerStat;
import com.bsball.service.GamePlayerStatService;
import com.bsball.service.GameService;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Issue #873：比赛统计读取沿用 GameService.get 可见性（私人比赛仅归属球队/管理员可见）。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("GameApi：比赛统计读可见性守卫")
class GameApiStatsGuardTest {

    @Mock
    private GameService gameService;
    @Mock
    private GamePlayerStatService gamePlayerStatService;

    private GameApi api;

    @BeforeEach
    void setUp() {
        api = new GameApi(gameService, gamePlayerStatService);
    }

    @Test
    @DisplayName("比赛不可见（私人比赛非归属球队/非 manage）→ 403，不查询统计行")
    void listByGame_notVisible_forbidden() {
        when(gameService.get(10L)).thenReturn(null);

        BusinessException ex = assertThrows(BusinessException.class, () -> api.listByGame(10L));

        assertEquals(403, ex.getCode());
        assertEquals("无权查看该比赛", ex.getMessage());
        verifyNoInteractions(gamePlayerStatService);
    }

    @Test
    @DisplayName("比赛可见 → 返回统计列表")
    void listByGame_visible_returnsRows() {
        when(gameService.get(10L)).thenReturn(new Game());
        GamePlayerStat row = new GamePlayerStat();
        row.setId(1L);
        when(gamePlayerStatService.listByGame(10L)).thenReturn(List.of(row));

        Result<PageResult<GamePlayerStat>> res = api.listByGame(10L);

        assertEquals(1, res.getData().getTotal());
        assertEquals(1, res.getData().getList().size());
    }
}
