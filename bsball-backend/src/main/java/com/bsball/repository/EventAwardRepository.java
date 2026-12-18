package com.bsball.repository;

import com.bsball.model.entity.EventAward;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/** 赛事个人奖项人工选择行（Issue #307）：只存人工调整，无行=系统推荐。 */
@Repository
public interface EventAwardRepository extends JpaRepository<EventAward, Long> {
    /** 某赛事全部奖项人工选择行（按奖项叠加系统推荐）。 */
    List<EventAward> findByEventId(Long eventId);

    /** 某球员个人奖项人工选择行（个人荣誉模块反查候选赛事用）。 */
    List<EventAward> findByPlayerIdAndDeletedAtIsNull(Long playerId);
}
