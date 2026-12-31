package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.MyPageRecordDto;
import com.bsball.model.dto.MyPageRecordSaveDTO;
import com.bsball.model.entity.MyPageRecord;
import com.bsball.model.entity.Player;
import com.bsball.repository.MyPageRecordRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.utils.StatsFormatUtil;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 个人主场 MY PAGE 自录个人赛后数据的读写服务。
 * <p>记录只归属当前账号本人（tenant_id + user_id），要求账号已关联球员档案（与个人主场同口径）。
 * 数据保存在独立表，不接入官方比赛统计/排行/评价/荣誉，也不进入 team_private 私人赛事。</p>
 */
@Service
@RequiredArgsConstructor
public class MyPageRecordService {
    private static final int MAX_COUNT = 999;
    private static final int MAX_DECIMAL = 99;
    private static final int MAX_OPPONENT_LEN = 100;
    private static final int MAX_SCORE_LEN = 50;
    private static final int MAX_REMARK_LEN = 500;

    /** 整数计数字段白名单（与办赛方结果录入打者/投手/守备字段同名，按固定顺序落库）。 */
    static final List<String> COUNT_KEYS = List.of(
            "pa", "ab", "r", "h", "doubles", "triples", "hr", "insideParkHr", "gdp", "sh", "sf",
            "rbi", "bb", "ibb", "hbp", "io", "so", "sb", "cs",
            "pitchR", "er", "pitchH", "pitchDoubles", "pitchTriples", "pitchSo", "pitchHr",
            "pitchInsideParkHr", "pitchSh", "pitchSf", "pitchBb", "pitchIbb", "pitchHbp", "pitchIo",
            "pickoffAttempts", "wp", "bk", "go", "fo", "gs", "w", "l", "sv", "svo", "hld", "cg", "pg",
            "np", "pitchPa", "pitchBf", "pitchAb",
            "fieldingGs", "po", "a", "e", "dp", "pb", "catcherSb", "catcherCs");

    /** 一位小数局数字段（棒球记法，落库前归一为合法局数记法）。 */
    static final List<String> DECIMAL_KEYS = List.of("ip", "defInn");

    private final MyPageRecordRepository recordRepository;
    private final PlayerRepository playerRepository;

    /**
     * 当前账号的全部自录记录（按比赛日、ID 倒序）以及录入球员简要信息。
     */
    public Map<String, Object> list(Long userId) {
        Player player = findPlayer(userId);
        List<MyPageRecordDto> records = recordRepository
                .findByTenantIdAndUserIdAndDeletedAtIsNullOrderByGamedayDescIdDesc(
                        player.getTenantId(), userId)
                .stream()
                .map(MyPageRecordService::toDto)
                .toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("player", playerView(player));
        out.put("records", records);
        return out;
    }

    /** 新增一条自录比赛记录。 */
    @Transactional
    public MyPageRecordDto create(Long userId, MyPageRecordSaveDTO body) {
        Player player = findPlayer(userId);
        MyPageRecord entity = new MyPageRecord();
        entity.setTenantId(player.getTenantId());
        entity.setUserId(userId);
        entity.setPlayerId(player.getId());
        applyBody(entity, body);
        return toDto(recordRepository.save(entity));
    }

    /** 更新本人指定记录（记录不存在或非本人均返回 404）。 */
    @Transactional
    public MyPageRecordDto update(Long userId, Long id, MyPageRecordSaveDTO body) {
        MyPageRecord entity = requireOwnedRecord(userId, id);
        applyBody(entity, body);
        return toDto(recordRepository.save(entity));
    }

    /** 软删除本人指定记录（记录不存在或非本人均返回 404）。 */
    @Transactional
    public void delete(Long userId, Long id) {
        MyPageRecord entity = requireOwnedRecord(userId, id);
        entity.setDeletedAt(LocalDateTime.now());
        entity.setDeletedBy(userId);
        recordRepository.save(entity);
    }

    private MyPageRecord requireOwnedRecord(Long userId, Long id) {
        Player player = findPlayer(userId);
        return recordRepository
                .findByIdAndTenantIdAndUserIdAndDeletedAtIsNull(id, player.getTenantId(), userId)
                .orElseThrow(() -> new BusinessException(404, "记录不存在"));
    }

    private Player findPlayer(Long userId) {
        Long tenantId = CurrentUserHolder.getTenantId();
        Optional<Player> player = tenantId == null
                ? playerRepository.findFirstByUserIdAndDeletedAtIsNull(userId)
                : playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(userId, tenantId);
        return player.orElseThrow(() -> new BusinessException(404, "当前账号未关联球员档案"));
    }

    private static Map<String, Object> playerView(Player player) {
        Map<String, Object> view = new LinkedHashMap<>();
        view.put("id", player.getId());
        view.put("name", player.getName());
        view.put("number", player.getNumber());
        return view;
    }

    private static void applyBody(MyPageRecord entity, MyPageRecordSaveDTO body) {
        MyPageRecordSaveDTO safe = body == null ? new MyPageRecordSaveDTO() : body;
        entity.setGameday(normalizeGameday(safe.getGameday()));
        entity.setOpponent(normalizeText(safe.getOpponent(), MAX_OPPONENT_LEN, "对手名称"));
        entity.setScore(normalizeText(safe.getScore(), MAX_SCORE_LEN, "比分/结果"));
        entity.setRemark(normalizeText(safe.getRemark(), MAX_REMARK_LEN, "备注"));
        entity.setStats(normalizeStats(safe.getStats()));
    }

    private static String normalizeGameday(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) {
            throw new BusinessException(400, "比赛日期不能为空");
        }
        if (!value.matches("\\d{4}-\\d{2}-\\d{2}")) {
            throw new BusinessException(400, "比赛日期格式应为 YYYY-MM-DD");
        }
        try {
            LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            throw new BusinessException(400, "比赛日期无效");
        }
        return value;
    }

    private static String normalizeText(String raw, int maxLen, String label) {
        if (raw == null) {
            return null;
        }
        String value = raw.trim();
        if (value.isEmpty()) {
            return null;
        }
        if (value.length() > maxLen) {
            throw new BusinessException(400, label + "不能超过" + maxLen + "字");
        }
        return value;
    }

    /** 按白名单归一攻守数据：整数 0-999；局数 0-99 且归一为棒球记法；不做跨字段逻辑校验。 */
    static Map<String, Object> normalizeStats(Map<String, Object> raw) {
        Map<String, Object> source = raw == null ? Map.of() : raw;
        Map<String, Object> out = new LinkedHashMap<>();
        for (String key : COUNT_KEYS) {
            out.put(key, normalizeCount(source.get(key), key));
        }
        for (String key : DECIMAL_KEYS) {
            out.put(key, normalizeDecimal(source.get(key), key));
        }
        return out;
    }

    private static int normalizeCount(Object raw, String key) {
        BigDecimal floored = parseNonNegative(raw, key).setScale(0, RoundingMode.DOWN);
        if (floored.compareTo(BigDecimal.valueOf(MAX_COUNT)) > 0) {
            throw new BusinessException(400, "统计项 " + key + " 超出范围（0-" + MAX_COUNT + "）");
        }
        return floored.intValue();
    }

    private static double normalizeDecimal(Object raw, String key) {
        BigDecimal rounded = parseNonNegative(raw, key).setScale(1, RoundingMode.HALF_UP);
        if (rounded.compareTo(BigDecimal.valueOf(MAX_DECIMAL)) > 0) {
            throw new BusinessException(400, "统计项 " + key + " 超出范围（0-" + MAX_DECIMAL + "）");
        }
        return StatsFormatUtil.normalizeBaseballIp(rounded.doubleValue());
    }

    private static BigDecimal parseNonNegative(Object raw, String key) {
        BigDecimal value = parseStatValue(raw, key);
        if (value.signum() < 0) {
            throw new BusinessException(400, "统计项 " + key + " 不能为负数");
        }
        return value;
    }

    private static BigDecimal parseStatValue(Object raw, String key) {
        if (raw == null) {
            return BigDecimal.ZERO;
        }
        if (raw instanceof Boolean flag) {
            return flag ? BigDecimal.ONE : BigDecimal.ZERO;
        }
        if (raw instanceof Number number) {
            if (number instanceof Double d && (d.isNaN() || d.isInfinite())) {
                throw new BusinessException(400, "统计项数值无效：" + key);
            }
            return new BigDecimal(number.toString());
        }
        String text = String.valueOf(raw).trim();
        if (text.isEmpty()) {
            return BigDecimal.ZERO;
        }
        try {
            return new BigDecimal(text);
        } catch (NumberFormatException e) {
            throw new BusinessException(400, "统计项数值无效：" + key);
        }
    }

    private static MyPageRecordDto toDto(MyPageRecord entity) {
        MyPageRecordDto dto = new MyPageRecordDto();
        dto.setId(entity.getId());
        dto.setGameday(entity.getGameday());
        dto.setOpponent(entity.getOpponent());
        dto.setScore(entity.getScore());
        dto.setRemark(entity.getRemark());
        Map<String, Object> stats = entity.getStats();
        dto.setStats(stats == null ? new LinkedHashMap<>() : new LinkedHashMap<>(stats));
        dto.setCreatedAt(entity.getCreatedAt());
        dto.setUpdatedAt(entity.getUpdatedAt());
        return dto;
    }
}
