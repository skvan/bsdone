package com.bsball.repository;

import com.bsball.model.entity.SysWechatAuthTicket;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

/** 微信 OAuth 一次性票据仓储（Issue #848）。 */
public interface SysWechatAuthTicketRepository extends JpaRepository<SysWechatAuthTicket, Long> {

    /**
     * 按票据值取行并加行锁（SELECT ... FOR UPDATE）：票据消费在事务内“读-校验-标记已用”串行化，
     * 防同一 state/注册票据并发重放产生重复建号或唯一索引 500。
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SysWechatAuthTicket> findByTicketAndTicketTypeAndDeletedAtIsNull(String ticket, String ticketType);

    /** 清理过期票据（定时任务调用；仅删 expires_at 早于 cutoff 的历史行） */
    @Modifying
    @Query("delete from SysWechatAuthTicket t where t.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") LocalDateTime cutoff);
}
