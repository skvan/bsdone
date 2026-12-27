package com.bsball.repository;

import com.bsball.model.entity.EventHonorsShare;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * 赛事荣誉公开分享设置的数据访问（Issue #832）。
 */
@Repository
public interface EventHonorsShareRepository
extends JpaRepository<EventHonorsShare, Long> {
    /** 按赛事读取未软删的公开分享设置行。 */
    Optional<EventHonorsShare> findFirstByEventIdAndDeletedAtIsNull(Long eventId);

    /** 批量查询指定赛事中已开启公开分享的设置行（门户赛事列表入口标记用）。 */
    List<EventHonorsShare> findByEventIdInAndEnabledTrueAndDeletedAtIsNull(Collection<Long> eventIds);
}
