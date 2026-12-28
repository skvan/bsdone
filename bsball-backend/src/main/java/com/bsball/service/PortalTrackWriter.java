package com.bsball.service;

import com.bsball.model.entity.PortalTrackEvent;
import com.bsball.repository.PortalTrackEventRepository;
import java.util.List;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 用户行为埋点异步写入器（独立 Bean，保证 @Async 代理生效）。
 * 写入失败只影响埋点数据，不影响用户请求（异常由调用方异步线程内记日志）。
 */
@Service
public class PortalTrackWriter {

    private final PortalTrackEventRepository portalTrackEventRepository;

    public PortalTrackWriter(PortalTrackEventRepository portalTrackEventRepository) {
        this.portalTrackEventRepository = portalTrackEventRepository;
    }

    /**
     * 异步批量写入埋点事件。
     *
     * @param events 待入库实体（非空时保存）
     */
    @Async
    @Transactional
    public void saveAllAsync(List<PortalTrackEvent> events) {
        if (events == null || events.isEmpty()) {
            return;
        }
        this.portalTrackEventRepository.saveAll(events);
    }
}
