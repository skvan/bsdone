// PortalLeagues —— 门户「联盟一览」（只读；申请入口已按口径移至管理台发起，管理员/上级审核）
// #751 P3 region：联盟已接入大区/省份过滤（/league/list 与球队列表同口径），已选大区时顶部
//   显示只读指示条（indicator）；ALL/缺省行为不变（请求不带 region）。
import { defineComponent, h, ref, onMounted, watch } from 'vue';
import { ElPagination, ElEmpty, ElMessage } from 'element-plus';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { leagueApi } from '../../api/business';
import { useTenantRouter } from '../../composables/useTenantRouter';
import PortalRegionBar from '../../components/portal/PortalRegionBar.vue';
import { usePortalRegion } from '../../composables/usePortalRegion';
import '../../styles/legacy/portal-leagues.css';

export default defineComponent({
  name: 'PortalLeagues',
  setup() {
    const { t } = useI18n();
    const { portalPath } = useTenantRouter();
    const { isFiltered, syncFromRoute, regionQuery, store } = usePortalRegion();
    syncFromRoute();

    const loading = ref(false);
    const rows = ref([]);
    const page = ref(1);
    const pageSize = ref(24);
    const total = ref(0);

    async function load() {
      loading.value = true;
      try {
        const { list, total: count } = await leagueApi.list({
          page: page.value,
          pageSize: pageSize.value,
          // #751 P3 region：大区/省份透传（ALL/缺省时为空对象，请求不带 region）
          ...regionQuery()
        });
        rows.value = list ?? [];
        total.value = count ?? 0;
      } catch (e) {
        ElMessage.error((e && e.message) || t('portalLeagues.failed'));
      } finally {
        loading.value = false;
      }
    }

    onMounted(load);
    // #751 P3 region：URL 前进/后退等大区变更后按区重载（回到第 1 页）
    watch([() => store.region, () => store.provinceAdcode], () => {
      page.value = 1;
      load();
    });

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
        // #751 P3 region：已选大区时显示只读作用域指示条（indicator 模式未筛选时不渲染）
        h(PortalRegionBar, { key: 'region-bar', mode: 'indicator', hintKey: 'region.leaguesScopeHint' }),
        rows.value.length === 0 && !loading.value
          ? h(ElEmpty, { description: t(isFiltered.value ? 'region.empty' : 'portalLeagues.empty') })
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
