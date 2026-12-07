// PortalLeagues —— 门户「联盟一览」（只读；申请入口已按口径移至管理台发起，管理员/上级审核）
import { defineComponent, h, ref, onMounted } from 'vue';
import { ElPagination, ElEmpty, ElMessage } from 'element-plus';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { leagueApi } from '../../api/business';
import { useTenantRouter } from '../../composables/useTenantRouter';
// #751 P2 region：联盟为跨区组织，不给 /league/list 加 region；仅在已选大区时提示
import { usePortalRegion } from '../../composables/usePortalRegion';
import '../../styles/legacy/portal-leagues.css';

export default defineComponent({
  name: 'PortalLeagues',
  setup() {
    const { t } = useI18n();
    const { portalPath } = useTenantRouter();
    const { isFiltered, syncFromRoute } = usePortalRegion();
    syncFromRoute();

    const loading = ref(false);
    const rows = ref([]);
    const page = ref(1);
    const pageSize = ref(24);
    const total = ref(0);

    async function load() {
      loading.value = true;
      try {
        const { list, total: count } = await leagueApi.list({ page: page.value, pageSize: pageSize.value });
        rows.value = list ?? [];
        total.value = count ?? 0;
      } catch (e) {
        ElMessage.error((e && e.message) || t('portalLeagues.failed'));
      } finally {
        loading.value = false;
      }
    }

    onMounted(load);

    return () => {
      const cards = rows.value.map((l) =>
        h(RouterLink, { class: 'league-card portal-card-link', key: l.id, to: portalPath(`leagues/${l.id}`) }, [
          h('div', { class: 'league-head' }, [
            h('span', { class: 'league-title' }, l.name || ''),
            l.nameEn ? h('span', { class: 'league-sub' }, l.nameEn) : null
          ]),
          l.description ? h('p', { class: 'league-desc' }, l.description) : null
        ])
      );
      return h('div', { class: 'portal-leagues' }, [
        h('div', { class: 'leagues-toolbar' }, [h('h2', { class: 'leagues-title' }, t('portalLeagues.title'))]),
        isFiltered.value
          ? h(
              'p',
              {
                class: 'leagues-region-hint',
                role: 'note',
                'data-testid': 'leagues-region-hint',
                style: {
                  margin: '0 0 12px',
                  padding: '8px 12px',
                  borderLeft: '3px solid var(--bs-accent, #c9a45b)',
                  borderRadius: '0 6px 6px 0',
                  background: 'var(--bs-surface-soft, rgba(201, 164, 91, 0.08))',
                  color: 'var(--bs-text-muted, #6b7785)',
                  fontSize: '12px'
                }
              },
              t('portalLeagues.regionHint')
            )
          : null,
        rows.value.length === 0 && !loading.value
          ? h(ElEmpty, { description: t('portalLeagues.empty') })
          : h('div', { class: 'leagues-grid' }, cards),
        total.value > pageSize.value
          ? h('div', { class: 'leagues-pager' }, [
              h(ElPagination, {
                currentPage: page.value,
                pageSize: pageSize.value,
                total: total.value,
                layout: 'prev, pager, next',
                'onUpdate:currentPage': (v) => {
                  page.value = v;
                  load();
                }
              })
            ])
          : null
      ]);
    };
  }
});
