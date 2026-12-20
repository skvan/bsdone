package com.bsball.repository;

import com.bsball.model.entity.EventBestLineupSlot;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/** 赛事最佳阵容人工调整行（Issue #307）。 */
@Repository
public interface EventBestLineupSlotRepository extends JpaRepository<EventBestLineupSlot, Long> {
    /** 某赛事全部人工调整行（按位置叠加系统推荐）。 */
    List<EventBestLineupSlot> findByEventId(Long eventId);

    /** 按赛事 + 位置查人工行（保存时 upsert 用）。 */
    Optional<EventBestLineupSlot> findByEventIdAndPosition(Long eventId, String position);

    /** 清除某位置的人工调整（恢复系统推荐）；由服务层事务包裹。 */
    void deleteByEventIdAndPosition(Long eventId, String position);

    /** 某球员最佳阵容人工选择行（个人荣誉模块反查候选赛事用）。 */
    List<EventBestLineupSlot> findByPlayerIdAndDeletedAtIsNull(Long playerId);
}
