package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.MyPageRecordDto;
import com.bsball.model.dto.MyPageRecordSaveDTO;
import com.bsball.model.entity.MyPageRecord;
import com.bsball.model.entity.Player;
import com.bsball.repository.MyPageRecordRepository;
import com.bsball.repository.PlayerRepository;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("MyPageRecordService：个人主场 MY PAGE 自录数据读写")
class MyPageRecordServiceTest {
    private static final long TENANT_ID = 2L;
    private static final long USER_ID = 7L;
    private static final long PLAYER_ID = 55L;

    @Mock
    private MyPageRecordRepository recordRepository;
    @Mock
    private PlayerRepository playerRepository;

    private MyPageRecordService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(USER_ID, TENANT_ID);
        service = new MyPageRecordService(recordRepository, playerRepository);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    private Player mockClaimedPlayer() {
        Player player = new Player();
        player.setId(PLAYER_ID);
        player.setTenantId(TENANT_ID);
        player.setName("朱良富");
        player.setNumber("27");
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(Optional.of(player));
        return player;
    }

    private MyPageRecord mockOwnedRecord(Long id) {
        MyPageRecord record = new MyPageRecord();
        record.setId(id);
        record.setTenantId(TENANT_ID);
        record.setUserId(USER_ID);
        record.setPlayerId(PLAYER_ID);
        record.setGameday("2026-12-20");
        record.setOpponent("旧对手");
        record.setStats(MyPageRecordService.normalizeStats(Map.of("pa", 4)));
        when(recordRepository.findByIdAndTenantIdAndUserIdAndDeletedAtIsNull(id, TENANT_ID, USER_ID))
                .thenReturn(Optional.of(record));
        return record;
    }

    @Test
    @DisplayName("列表：返回当前球员信息与本人全部未删除记录")
    void listReturnsPlayerAndOwnedRecords() {
        mockClaimedPlayer();
        MyPageRecord record = new MyPageRecord();
        record.setId(11L);
        record.setGameday("2026-12-20");
        record.setOpponent("猎豹");
        record.setScore("8:5 胜");
        record.setRemark("发挥不错");
        record.setStats(Map.of("h", 2, "ip", 5.1));
        when(recordRepository.findByTenantIdAndUserIdAndDeletedAtIsNullOrderByGamedayDescIdDesc(
                TENANT_ID, USER_ID)).thenReturn(List.of(record));

        Map<String, Object> result = service.list(USER_ID);

        @SuppressWarnings("unchecked")
        Map<String, Object> player = (Map<String, Object>) result.get("player");
        assertEquals(PLAYER_ID, player.get("id"));
        assertEquals("朱良富", player.get("name"));
        assertEquals("27", player.get("number"));
        @SuppressWarnings("unchecked")
        List<MyPageRecordDto> records = (List<MyPageRecordDto>) result.get("records");
        assertEquals(1, records.size());
        assertEquals(11L, records.get(0).getId());
        assertEquals("2026-12-20", records.get(0).getGameday());
        assertEquals("猎豹", records.get(0).getOpponent());
        assertEquals("8:5 胜", records.get(0).getScore());
        assertEquals(2, records.get(0).getStats().get("h"));
    }

    @Test
    @DisplayName("列表：未关联球员档案返回 404")
    void listRejectsUnclaimedAccount() {
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> service.list(USER_ID));
        assertEquals(404, ex.getCode());
        assertEquals("当前账号未关联球员档案", ex.getMessage());
    }

    @Test
    @DisplayName("新增：归属与白名单统计归一化（整数截断、局数记法归一、布尔转 0/1、缺省为 0）")
    void createNormalizesStatsAndOwnership() {
        mockClaimedPlayer();
        when(recordRepository.save(any(MyPageRecord.class))).thenAnswer(inv -> {
            MyPageRecord saved = inv.getArgument(0);
            saved.setId(100L);
            saved.setCreatedAt(LocalDateTime.of(2026, 12, 27, 10, 0));
            return saved;
        });
        Map<String, Object> rawStats = new LinkedHashMap<>();
        rawStats.put("pa", "4");
        rawStats.put("ab", 3.9);
        rawStats.put("h", 2);
        rawStats.put("doubles", true);
        rawStats.put("unknownKey", "ignored");
        rawStats.put("ip", " 5.1 ");
        rawStats.put("defInn", "7.2");
        rawStats.put("po", 3);
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();
        body.setGameday(" 2026-12-20 ");
        body.setOpponent("  猎豹  ");
        body.setScore(" 8:5 胜 ");
        body.setRemark("   ");
        body.setStats(rawStats);

        MyPageRecordDto dto = service.create(USER_ID, body);

        ArgumentCaptor<MyPageRecord> captor = ArgumentCaptor.forClass(MyPageRecord.class);
        verify(recordRepository).save(captor.capture());
        MyPageRecord saved = captor.getValue();
        assertEquals(TENANT_ID, saved.getTenantId());
        assertEquals(USER_ID, saved.getUserId());
        assertEquals(PLAYER_ID, saved.getPlayerId());
        assertEquals("2026-12-20", saved.getGameday());
        assertEquals("猎豹", saved.getOpponent());
        assertEquals("8:5 胜", saved.getScore());
        assertNull(saved.getRemark());
        assertEquals(4, saved.getStats().get("pa"));
        assertEquals(3, saved.getStats().get("ab"));
        assertEquals(2, saved.getStats().get("h"));
        assertEquals(1, saved.getStats().get("doubles"));
        assertEquals(0, saved.getStats().get("hr"));
        assertEquals(5.1, saved.getStats().get("ip"));
        assertEquals(7.2, saved.getStats().get("defInn"));
        assertEquals(3, saved.getStats().get("po"));
        assertFalse(saved.getStats().containsKey("unknownKey"));
        assertEquals(MyPageRecordService.COUNT_KEYS.size() + MyPageRecordService.DECIMAL_KEYS.size(),
                saved.getStats().size());
        assertEquals(100L, dto.getId());
        assertEquals(4, dto.getStats().get("pa"));
    }

    @Test
    @DisplayName("新增：统计项非法（NaN/非数字/负数/超范围）返回 400")
    void createRejectsInvalidStatValues() {
        mockClaimedPlayer();
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();
        body.setGameday("2026-12-20");

        body.setStats(Map.of("h", "abc"));
        BusinessException nonNumeric = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, nonNumeric.getCode());
        assertTrue(nonNumeric.getMessage().contains("h"));

        body.setStats(Map.of("h", -1));
        BusinessException negative = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, negative.getCode());
        assertTrue(negative.getMessage().contains("不能为负数"));

        body.setStats(Map.of("h", 1000));
        BusinessException tooLarge = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, tooLarge.getCode());
        assertTrue(tooLarge.getMessage().contains("超出范围"));

        body.setStats(Map.of("ip", 100));
        BusinessException tooManyInnings = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, tooManyInnings.getCode());
        assertTrue(tooManyInnings.getMessage().contains("ip"));

        verify(recordRepository, never()).save(any(MyPageRecord.class));
    }

    @Test
    @DisplayName("新增：比赛日期缺失或格式无效返回 400")
    void createRejectsInvalidGameday() {
        mockClaimedPlayer();
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();

        body.setGameday(" ");
        BusinessException blank = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, blank.getCode());
        assertEquals("比赛日期不能为空", blank.getMessage());

        body.setGameday("2026/12/20");
        BusinessException badFormat = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, badFormat.getCode());
        assertEquals("比赛日期格式应为 YYYY-MM-DD", badFormat.getMessage());

        body.setGameday("2026-02-30");
        BusinessException badDate = assertThrows(BusinessException.class, () -> service.create(USER_ID, body));
        assertEquals(400, badDate.getCode());
        assertEquals("比赛日期无效", badDate.getMessage());

        verify(recordRepository, never()).save(any(MyPageRecord.class));
    }

    @Test
    @DisplayName("新增：选填文本超长返回 400")
    void createRejectsOverlongTexts() {
        mockClaimedPlayer();
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();
        body.setGameday("2026-12-20");

        body.setOpponent("甲".repeat(101));
        assertEquals(400, assertThrows(BusinessException.class, () -> service.create(USER_ID, body)).getCode());

        body.setOpponent("猎豹");
        body.setScore("胜".repeat(51));
        assertEquals(400, assertThrows(BusinessException.class, () -> service.create(USER_ID, body)).getCode());

        body.setScore("8:5");
        body.setRemark("x".repeat(501));
        assertEquals(400, assertThrows(BusinessException.class, () -> service.create(USER_ID, body)).getCode());

        verify(recordRepository, never()).save(any(MyPageRecord.class));
    }

    @Test
    @DisplayName("更新：本人记录可更新，允许清空选填文本，归属字段不变")
    void updateOwnedRecord() {
        mockClaimedPlayer();
        MyPageRecord record = mockOwnedRecord(9L);
        when(recordRepository.save(any(MyPageRecord.class))).thenAnswer(inv -> inv.getArgument(0));
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();
        body.setGameday("2026-12-21");
        body.setOpponent("");
        body.setScore("3:1");
        body.setRemark("修正数据");
        body.setStats(Map.of("h", 3, "rbi", 2));

        MyPageRecordDto dto = service.update(USER_ID, 9L, body);

        assertEquals(9L, record.getId());
        assertEquals(TENANT_ID, record.getTenantId());
        assertEquals(USER_ID, record.getUserId());
        assertEquals(PLAYER_ID, record.getPlayerId());
        assertEquals("2026-12-21", record.getGameday());
        assertNull(record.getOpponent());
        assertEquals("3:1", record.getScore());
        assertEquals("修正数据", record.getRemark());
        assertEquals(3, record.getStats().get("h"));
        assertEquals(2, record.getStats().get("rbi"));
        assertEquals("2026-12-21", dto.getGameday());
    }

    @Test
    @DisplayName("更新：非本人或不存在记录返回 404")
    void updateRejectsMissingOrForeignRecord() {
        mockClaimedPlayer();
        when(recordRepository.findByIdAndTenantIdAndUserIdAndDeletedAtIsNull(999L, TENANT_ID, USER_ID))
                .thenReturn(Optional.empty());
        MyPageRecordSaveDTO body = new MyPageRecordSaveDTO();
        body.setGameday("2026-12-21");

        BusinessException ex = assertThrows(BusinessException.class, () -> service.update(USER_ID, 999L, body));
        assertEquals(404, ex.getCode());
        assertEquals("记录不存在", ex.getMessage());
        verify(recordRepository, never()).save(any(MyPageRecord.class));
    }

    @Test
    @DisplayName("删除：软删除设置 deletedAt/deletedBy 并保存")
    void deleteSoftDeletesOwnedRecord() {
        mockClaimedPlayer();
        MyPageRecord record = mockOwnedRecord(12L);
        when(recordRepository.save(any(MyPageRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        service.delete(USER_ID, 12L);

        assertNotNull(record.getDeletedAt());
        assertEquals(USER_ID, record.getDeletedBy());
        verify(recordRepository).save(record);
    }

    @Test
    @DisplayName("删除：非本人记录返回 404 且不保存")
    void deleteRejectsForeignRecord() {
        mockClaimedPlayer();
        when(recordRepository.findByIdAndTenantIdAndUserIdAndDeletedAtIsNull(eq(88L), eq(TENANT_ID), eq(USER_ID)))
                .thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> service.delete(USER_ID, 88L));
        assertEquals(404, ex.getCode());
        verify(recordRepository, never()).save(any(MyPageRecord.class));
        verify(recordRepository, never()).findById(anyLong());
    }

    @Test
    @DisplayName("归一化：局数 5.3 归一为合法棒球记法，非数字/负值拒绝")
    void normalizeStatsBaseballInnings() {
        Map<String, Object> stats = MyPageRecordService.normalizeStats(Map.of("ip", 5.3, "defInn", 2.0));
        assertEquals(5.2, stats.get("ip"));
        assertEquals(2.0, stats.get("defInn"));
        assertEquals(0, stats.get("pa"));

        BusinessException nonNumeric = assertThrows(BusinessException.class,
                () -> MyPageRecordService.normalizeStats(Map.of("ip", "abc")));
        assertEquals(400, nonNumeric.getCode());
        assertTrue(nonNumeric.getMessage().contains("ip"));

        BusinessException negative = assertThrows(BusinessException.class,
                () -> MyPageRecordService.normalizeStats(Map.of("ip", -1)));
        assertEquals(400, negative.getCode());
        assertTrue(negative.getMessage().contains("不能为负数"));
    }
}
