package com.bsball.repository;

import com.bsball.model.entity.MyPageRecord;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MyPageRecordRepository extends JpaRepository<MyPageRecord, Long> {
    /** 本人租户下的全部未删除自录记录，按比赛日、ID 倒序。 */
    List<MyPageRecord> findByTenantIdAndUserIdAndDeletedAtIsNullOrderByGamedayDescIdDesc(Long tenantId, Long userId);

    /** 按记录 ID 查本人未删除记录（防跨用户/跨租户读写）。 */
    Optional<MyPageRecord> findByIdAndTenantIdAndUserIdAndDeletedAtIsNull(Long id, Long tenantId, Long userId);
}
