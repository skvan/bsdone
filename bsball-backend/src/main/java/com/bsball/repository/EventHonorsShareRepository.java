package com.bsball.repository;

import com.bsball.model.entity.EventHonorsShare;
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
}
