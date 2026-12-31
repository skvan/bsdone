package com.bsball.service;

import com.bsball.model.dto.PortalTrackEventCommand;
import com.bsball.model.dto.PortalTrackIngestContext;
import com.bsball.model.entity.PortalTrackEvent;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * 用户行为埋点入库编排：访客级限流判定 + 服务端字段填充 + 异步写入。
 * 入参校验/清洗由 {@code PortalTrackValidator} 完成；本服务只处理可信上下文与入库。
 */
@Service
public class PortalTrackService {

    private final PortalTrackWriter portalTrackWriter;
    private final CountAntiAbuseService countAntiAbuseService;

    public PortalTrackService(PortalTrackWriter portalTrackWriter, CountAntiAbuseService countAntiAbuseService) {
        this.portalTrackWriter = portalTrackWriter;
        this.countAntiAbuseService = countAntiAbuseService;
    }

    /**
     * 入库一批埋点事件。
     *
     * @param commands 校验后的指令列表
     * @param ctx      服务端可信上下文（租户/访客/用户/设备）
     * @return 实际入库条数（访客限流超限的后续条目被丢弃）
     */
    public int ingest(List<PortalTrackEventCommand> commands, PortalTrackIngestContext ctx) {
        if (commands == null || commands.isEmpty() || ctx == null
                || ctx.visitorId() == null || ctx.visitorId().isBlank()) {
            return 0;
        }
        LocalDateTime now = LocalDateTime.now();
        List<PortalTrackEvent> entities = new ArrayList<>();
        for (PortalTrackEventCommand cmd : commands) {
            if (!this.countAntiAbuseService.acquirePortalTrack(ctx.visitorId())) {
                break;
            }
            entities.add(toEntity(cmd, ctx, now));
        }
        if (!entities.isEmpty()) {
            this.portalTrackWriter.saveAllAsync(entities);
        }
        return entities.size();
    }

    private static PortalTrackEvent toEntity(PortalTrackEventCommand cmd, PortalTrackIngestContext ctx, LocalDateTime now) {
        PortalTrackEvent e = new PortalTrackEvent();
        e.setTenantId(ctx.tenantId());
        e.setVisitorId(ctx.visitorId());
        e.setUserId(ctx.userId());
        e.setDeviceType(ctx.deviceType());
        e.setEventDate(now.toLocalDate());
        e.setCreatedAt(now);
        e.setEventType(cmd.eventType());
        e.setSessionId(cmd.sessionId());
        e.setPageKey(cmd.pageKey());
        e.setPagePath(cmd.pagePath());
        e.setFeatureKey(cmd.featureKey());
        e.setActionKey(cmd.actionKey());
        e.setRefPageKey(cmd.refPageKey());
        e.setChannel(cmd.channel());
        e.setDurationMs(cmd.durationMs());
        e.setProps(cmd.props());
        return e;
    }
}
