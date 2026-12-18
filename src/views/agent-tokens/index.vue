<template>
  <div class="agent-tokens-page qd-workspace-page qd-page-frame" :class="{ 'theme-dark': isDarkTheme }">
    <a-tabs v-model="activeTab" class="manage-tabs">
      <a-button
        slot="tabBarExtraContent"
        class="admin-refresh"
        :loading="activeTab === 'audit' ? loadingAudit : loadingTokens"
        @click="activeTab === 'audit' ? loadAudit() : loadTokens()"
      >
        <a-icon type="reload" />
        {{ $t('common.refresh') }}
      </a-button>
      <a-tab-pane
        v-for="tab in ['tokens', 'audit']"
        :key="tab"
        :tab="tab === 'tokens' ? $t('agentTokens.tabTokens') : $t('agentTokens.tabAudit')"
      >
        <div class="admin-filters">
          <a-input-search
            v-model="search"
            class="admin-search"
            :placeholder="$t(tab === 'audit' ? 'agentAdmin.searchAudit' : 'agentAdmin.search')"
            :aria-label="$t(tab === 'audit' ? 'agentAdmin.searchAudit' : 'agentAdmin.search')"
            :maxLength="200"
            :disabled="legacyList"
            allow-clear
            @search="applySearch"
            @change="onSearchChange"
          />
          <label class="admin-filter">
            <span>{{ $t('agentAdmin.scope') }}</span>
            <a-select :disabled="legacyList" :dropdownClassName="isDarkTheme ? 'agent-admin-filter-dropdown-dark' : undefined" v-model="filters.scope" :aria-label="$t('agentAdmin.scope')" @change="applySearch">
              <a-select-option value="">{{ $t('agentAdmin.all') }}</a-select-option>
              <a-select-option v-for="scope in ['R', 'W', 'B', 'N', 'C', 'T']" :key="scope" :value="scope">{{ scope }} · {{ scopeLabel(scope) }}</a-select-option>
            </a-select>
          </label>
          <template v-if="tab === 'tokens'">
            <label class="admin-filter">
              <span>{{ $t('agentTokens.status') }}</span>
              <a-select :disabled="legacyList" :dropdownClassName="isDarkTheme ? 'agent-admin-filter-dropdown-dark' : undefined" v-model="filters.status" :aria-label="$t('agentTokens.status')" @change="applySearch">
                <a-select-option value="">{{ $t('agentAdmin.all') }}</a-select-option>
                <a-select-option v-for="status in ['active', 'revoked', 'expired']" :key="status" :value="status">{{ $t('agentAdmin.status.' + status) }}</a-select-option>
              </a-select>
            </label>
            <label class="admin-filter">
              <span>{{ $t('agentTokens.paperOnly') }}</span>
              <a-select :disabled="legacyList" :dropdownClassName="isDarkTheme ? 'agent-admin-filter-dropdown-dark' : undefined" v-model="filters.paper_only" :aria-label="$t('agentTokens.paperOnly')" @change="applySearch">
                <a-select-option value="">{{ $t('agentAdmin.all') }}</a-select-option>
                <a-select-option value="true">{{ $t('agentTokens.paperOnly') }}</a-select-option>
                <a-select-option value="false">{{ $t('agentTokens.live') }}</a-select-option>
              </a-select>
            </label>
          </template>
          <template v-else>
            <label class="admin-filter">
              <span>{{ $t('agentTokens.col.method') }}</span>
              <a-select :disabled="legacyList" :dropdownClassName="isDarkTheme ? 'agent-admin-filter-dropdown-dark' : undefined" v-model="filters.method" :aria-label="$t('agentTokens.col.method')" @change="applySearch">
                <a-select-option value="">{{ $t('agentAdmin.all') }}</a-select-option>
                <a-select-option v-for="method in ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']" :key="method" :value="method">{{ method }}</a-select-option>
              </a-select>
            </label>
            <label class="admin-filter">
              <span>{{ $t('agentAdmin.result') }}</span>
              <a-select :disabled="legacyList" :dropdownClassName="isDarkTheme ? 'agent-admin-filter-dropdown-dark' : undefined" v-model="filters.result" :aria-label="$t('agentAdmin.result')" @change="applySearch">
                <a-select-option value="">{{ $t('agentAdmin.all') }}</a-select-option>
                <a-select-option v-for="result in ['2xx', '3xx', '4xx', '5xx', '429']" :key="result" :value="result">{{ result }}</a-select-option>
              </a-select>
            </label>
          </template>
          <a-button :disabled="legacyList" @click="resetFilters">{{ $t('agentAdmin.reset') }}</a-button>
        </div>

        <a-card v-if="tab === 'tokens'" :bordered="false" class="agent-table-card">
          <a-table
            :columns="tokenColumns"
            :dataSource="tokens"
            :loading="loadingTokens"
            :pagination="tokenPagination"
            :scroll="{ x: 1740 }"
            @change="onTokensChange"
            :rowKey="r => r.id"
            :rowClassName="tokenRowClassName"
            size="middle"
          >
            <template slot="owner" slot-scope="text, record">
              <div class="owner-name" :title="text">{{ text || '—' }}</div>
              <small v-if="record.user_id" class="text-muted">#{{ record.user_id }}</small>
            </template>
            <template slot="scopes" slot-scope="text">
              <a-tag
                v-for="s in (text || '').split(',').filter(Boolean)"
                :key="s"
                :color="scopeColor(s)"
                style="margin-right: 4px"
              >
                {{ s }}
              </a-tag>
            </template>

            <template slot="paper" slot-scope="text">
              <a-tag :color="text ? 'green' : 'red'">
                {{ text ? ($t('agentTokens.paperOnly') || 'paper-only') : ($t('agentTokens.live') || 'live-eligible') }}
              </a-tag>
            </template>

            <template slot="status" slot-scope="text">
              <a-tag :color="tokenStatusTagColor(text)">
                {{ $t('agentAdmin.status.' + text) }}
              </a-tag>
            </template>

            <template slot="ts" slot-scope="text">
              <span v-if="text">{{ formatTs(text) }}</span>
              <span v-else class="text-muted">-</span>
            </template>

            <template slot="actions" slot-scope="text, record">
              <a-popconfirm
                v-if="record.status === 'active'"
                :title="$t('agentTokens.revokeConfirm') || 'Revoke this token? Agents using it will immediately fail with 401.'"
                @confirm="confirmRevoke(record.id)"
              >
                <a-button type="link" size="small" style="color: #ff4d4f">
                  <a-icon type="stop" />
                  {{ $t('agentTokens.revoke') || 'Revoke' }}
                </a-button>
              </a-popconfirm>
              <span v-else class="text-muted">-</span>
            </template>
          </a-table>
        </a-card>
        <a-card v-else :bordered="false" class="agent-table-card">
          <a-table
            :columns="auditColumns"
            :dataSource="audit"
            :loading="loadingAudit"
            :pagination="auditPagination"
            :scroll="{ x: 1320 }"
            @change="onAuditChange"
            :rowKey="r => r.id"
            size="small"
          >
            <template slot="owner" slot-scope="text, record">
              <div class="owner-name" :title="text">{{ text || '—' }}</div>
              <small v-if="record.user_id" class="text-muted">#{{ record.user_id }}</small>
            </template>
            <template slot="scope" slot-scope="text">
              <a-tag :color="scopeColor(text)">{{ text }}</a-tag>
            </template>
            <template slot="status" slot-scope="text">
              <a-tag :color="statusColor(text)">{{ text }}</a-tag>
            </template>
            <template slot="ts" slot-scope="text">
              <span v-if="text">{{ formatTs(text) }}</span>
            </template>
            <template slot="duration" slot-scope="text">
              <span v-if="text != null">{{ text }} ms</span>
            </template>
          </a-table>
        </a-card>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import {
  listAgentTokens,
  revokeAgentToken,
  listAgentAudit
} from '@/api/agent'

export default {
  name: 'AgentTokens',
  data () {
    return {
      activeTab: 'tokens',
      search: '',
      appliedSearch: '',
      filters: { scope: '', status: '', paper_only: '', method: '', result: '' },
      tokenPagination: { current: 1, pageSize: 20, total: 0, showSizeChanger: true, pageSizeOptions: ['20', '50', '100'] },
      auditPagination: { current: 1, pageSize: 20, total: 0, showSizeChanger: true, pageSizeOptions: ['20', '50', '100'] },
      tokensRequestId: 0,
      auditRequestId: 0,
      serverPagination: { tokens: null, audit: null },

      tokens: [],
      loadingTokens: false,

      audit: [],
      loadingAudit: false
    }
  },
  computed: {
    ...mapState({
      navTheme: state => (state.app && state.app.theme) || ''
    }),
    isDarkTheme () {
      return this.navTheme === 'dark' || this.navTheme === 'realdark'
    },
    legacyList () {
      return this.serverPagination[this.activeTab] === false
    },
    tokenColumns () {
      return [
        { title: this.$t('agentTokens.col.id') || 'ID', dataIndex: 'id', width: 70 },
        { title: this.$t('agentAdmin.owner'), dataIndex: 'username', scopedSlots: { customRender: 'owner' }, width: 160 },
        { title: this.$t('agentTokens.name') || 'Name', dataIndex: 'name', width: 180 },
        { title: this.$t('agentTokens.prefix') || 'Prefix', dataIndex: 'token_prefix', width: 200 },
        { title: this.$t('agentTokens.scopes') || 'Scopes', dataIndex: 'scopes', scopedSlots: { customRender: 'scopes' }, width: 180 },
        { title: this.$t('agentTokens.markets') || 'Markets', dataIndex: 'markets', width: 160 },
        { title: this.$t('agentTokens.paperOnly') || 'Paper-only', dataIndex: 'paper_only', scopedSlots: { customRender: 'paper' }, width: 130 },
        { title: this.$t('agentTokens.col.ratePerMin') || 'Rate/min', dataIndex: 'rate_limit_per_min', width: 100 },
        { title: this.$t('agentTokens.status') || 'Status', dataIndex: 'status', scopedSlots: { customRender: 'status' }, width: 100 },
        { title: this.$t('agentTokens.lastUsed') || 'Last used', dataIndex: 'last_used_at', scopedSlots: { customRender: 'ts' }, width: 170 },
        { title: this.$t('agentTokens.expiresAt') || 'Expires', dataIndex: 'expires_at', scopedSlots: { customRender: 'ts' }, width: 170 },
        { title: this.$t('common.actions') || 'Actions', scopedSlots: { customRender: 'actions' }, width: 100, fixed: 'right' }
      ]
    },
    auditColumns () {
      return [
        { title: this.$t('agentTokens.col.id') || 'ID', dataIndex: 'id', width: 70 },
        { title: this.$t('agentAdmin.owner'), dataIndex: 'username', scopedSlots: { customRender: 'owner' }, width: 160 },
        { title: this.$t('agentTokens.col.agent') || 'Agent', dataIndex: 'agent_name', width: 160 },
        { title: this.$t('agentTokens.col.method') || 'Method', dataIndex: 'method', width: 80 },
        { title: this.$t('agentTokens.col.route') || 'Route', dataIndex: 'route', width: 280, ellipsis: true },
        { title: this.$t('agentTokens.col.class') || 'Class', dataIndex: 'scope_class', scopedSlots: { customRender: 'scope' }, width: 80 },
        { title: this.$t('agentTokens.col.status') || 'Status', dataIndex: 'status_code', scopedSlots: { customRender: 'status' }, width: 90 },
        { title: this.$t('agentTokens.col.duration') || 'Duration', dataIndex: 'duration_ms', scopedSlots: { customRender: 'duration' }, width: 100 },
        { title: this.$t('agentTokens.col.when') || 'When', dataIndex: 'created_at', scopedSlots: { customRender: 'ts' }, width: 170 }
      ]
    }
  },
  mounted () {
    this.loadTokens()
  },
  methods: {
    scopeLabel (scope) {
      return this.$t(scope === 'C' ? 'agentAdmin.scopeC' : 'agentTokens.scopeLabel.' + scope)
    },
    resetFilters () {
      this.search = ''
      Object.keys(this.filters).forEach(key => { this.filters[key] = '' })
      return this.applySearch()
    },
    listParams (kind) {
      const pagination = kind === 'tokens' ? this.tokenPagination : this.auditPagination
      const params = { page: pagination.current, page_size: pagination.pageSize, search: this.appliedSearch }
      const keys = ['scope', ...(kind === 'tokens' ? ['status', 'paper_only'] : ['method', 'result'])]
      keys.forEach(key => {
        if (this.filters[key] !== '') params[key] = this.filters[key]
      })
      return params
    },
    onSearchChange (event) {
      if (!event.target.value) return this.applySearch()
    },
    applySearch () {
      this.appliedSearch = this.search.trim()
      this.tokensRequestId++
      this.auditRequestId++
      this.tokens = []
      this.audit = []
      this.loadingTokens = false
      this.loadingAudit = false
      this.tokenPagination.current = 1
      this.auditPagination.current = 1
      this.tokenPagination.total = 0
      this.auditPagination.total = 0
      return this.activeTab === 'audit' ? this.loadAudit() : this.loadTokens()
    },
    onTokensChange (pagination) {
      this.tokenPagination.current = pagination.pageSize === this.tokenPagination.pageSize ? pagination.current : 1
      this.tokenPagination.pageSize = pagination.pageSize
      if (this.serverPagination.tokens === false) return
      return this.loadTokens()
    },
    onAuditChange (pagination) {
      this.auditPagination.current = pagination.pageSize === this.auditPagination.pageSize ? pagination.current : 1
      this.auditPagination.pageSize = pagination.pageSize
      if (this.serverPagination.audit === false) return
      return this.loadAudit()
    },
    tokenRowClassName (record) {
      const s = (record && String(record.status || '').toLowerCase()) || ''
      if (s === 'revoked') return 'token-row-revoked'
      if (s === 'expired') return 'token-row-expired'
      return ''
    },
    tokenStatusTagColor (status) {
      const s = String(status || '').toLowerCase()
      if (s === 'active') return 'blue'
      if (s === 'revoked') return 'red'
      return undefined
    },
    scopeColor (s) {
      return ({ R: 'blue', W: 'cyan', B: 'geekblue', N: 'gold', C: 'volcano', T: 'red' })[s]
    },
    statusColor (code) {
      const c = Number(code) || 0
      if (c >= 500) return 'red'
      if (c === 429) return 'orange'
      if (c >= 400) return 'volcano'
      if (c >= 200) return 'green'
      return undefined
    },
    formatTs (s) {
      if (!s) return ''
      try {
        const d = new Date(s)
        if (isNaN(d.getTime())) return s
        return d.toISOString().replace('T', ' ').replace('Z', '').split('.')[0]
      } catch (e) {
        return String(s)
      }
    },
    async loadTokens () {
      const requestId = ++this.tokensRequestId
      this.loadingTokens = true
      try {
        const resp = await listAgentTokens(this.listParams('tokens'))
        if (requestId !== this.tokensRequestId || this._isDestroyed) return
        this.applyListResponse('tokens', resp)
      } catch (e) {
        if (requestId !== this.tokensRequestId || this._isDestroyed) return
        this.tokens = []
        this.tokenPagination.total = 0
        const tpl = this.$t('agentTokens.error.loadTokens') || 'Failed to load tokens: {0}'
        this.$message.error(tpl.replace('{0}', e.message || e))
      } finally {
        if (requestId === this.tokensRequestId) this.loadingTokens = false
      }
    },
    async loadAudit () {
      const requestId = ++this.auditRequestId
      this.loadingAudit = true
      try {
        const resp = await listAgentAudit(this.listParams('audit'))
        if (requestId !== this.auditRequestId || this._isDestroyed) return
        this.applyListResponse('audit', resp)
      } catch (e) {
        if (requestId !== this.auditRequestId || this._isDestroyed) return
        this.audit = []
        this.auditPagination.total = 0
        const tpl = this.$t('agentTokens.error.loadAudit') || 'Failed to load audit log: {0}'
        this.$message.error(tpl.replace('{0}', e.message || e))
      } finally {
        if (requestId === this.auditRequestId) this.loadingAudit = false
      }
    },
    applyListResponse (kind, resp) {
      if (!resp || (resp.code !== undefined && resp.code !== 0) || !Array.isArray(resp.data)) {
        throw new Error((resp && resp.message) || this.$t('agentTokens.error.emptyResp'))
      }
      const pagination = kind === 'tokens' ? this.tokenPagination : this.auditPagination
      const total = resp.pagination && resp.pagination.total
      const paginated = Number.isInteger(total) && total >= 0
      this.serverPagination[kind] = paginated
      this[kind] = resp.data
      pagination.total = paginated ? total : resp.data.length
      // Older servers return an unpaginated, potentially owner-only list.
      if (!paginated) pagination.current = 1
    },
    async confirmRevoke (id) {
      try {
        await revokeAgentToken(id)
        this.$message.success(this.$t('agentTokens.revoked') || 'Token revoked')
        this.loadTokens()
      } catch (e) {
        const tpl = this.$t('agentTokens.error.revoke') || 'Revoke failed: {0}'
        this.$message.error(tpl.replace('{0}', e.message || e))
      }
    }
  },
  watch: {
    activeTab (val) {
      if (val === 'audit') this.loadAudit()
      else this.loadTokens()
    }
  }
}
</script>

<style lang="less" scoped>
.agent-tokens-page {
  padding: var(--qd-page-gutter, 16px);

  .admin-search {
    flex: 1 1 200px;
    min-width: 140px;
    max-width: 100%;
  }

  .admin-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: var(--qd-space-3);
  }

  .admin-filters .ant-btn:not(:disabled),
  .admin-refresh:not(:disabled) {
    &:hover, &:focus {
      color: var(--primary-text);
      border-color: var(--primary-color);
    }
  }

  .admin-filter {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    max-width: 100%;

    > span { white-space: nowrap; }
    .ant-select { width: 100px; }
  }

  @media (max-width: 575px) {
    .admin-search { flex-basis: 100%; min-width: 0; }
    .admin-filters .ant-btn { width: 100%; }
    .admin-filter {
      display: grid;
      grid-template-columns: 40% minmax(0, 1fr);
      width: 100%;
      > span { white-space: normal; overflow-wrap: anywhere; }
      .ant-select { width: 100%; }
    }
  }

  .owner-name {
    max-width: 128px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .manage-tabs {
    ::v-deep .ant-tabs-bar {
      margin-bottom: var(--qd-space-3);
    }

    ::v-deep .ant-tabs-extra-content {
      display: flex;
      align-items: center;
      height: 40px;
    }

    ::v-deep .ant-tabs-tab {
      display: inline-flex;
      align-items: center;
      height: 40px;
      padding-block: 0;
    }

    ::v-deep .ant-tabs-ink-bar {
      background-color: var(--primary-color, #1890ff);
    }

    ::v-deep .ant-tabs-tab-active,
    ::v-deep .ant-tabs-tab:hover {
      color: var(--primary-color, #1890ff);
    }
  }

  /* Revoked / expired rows — readable on light theme */
  ::v-deep .ant-table-tbody > tr.token-row-revoked > td {
    background: #fff2f0 !important;
  }
  ::v-deep .ant-table-tbody > tr.token-row-revoked:hover:not(.ant-table-expanded-row) > td {
    background: #ffe3e0 !important;
  }
  ::v-deep .ant-table-tbody > tr.token-row-expired > td {
    background: #fafafa !important;
  }
  ::v-deep .ant-table-tbody > tr.token-row-expired:hover:not(.ant-table-expanded-row) > td {
    background: #f0f0f0 !important;
  }

  .text-muted {
    color: rgba(0, 0, 0, 0.45);
  }

  /* ===== Dark theme ===== */
  &.theme-dark {
    .admin-refresh {
      color: rgba(255, 255, 255, 0.85);
      background: #1c1c1c;
      border-color: #434343;

      &:focus,
      &:hover { border-color: var(--primary-color, #1890ff); }
    }

    .admin-filters {
      color: rgba(255, 255, 255, 0.85);

      ::v-deep .ant-select-selection,
      .ant-btn {
        color: rgba(255, 255, 255, 0.85);
        background: #1c1c1c;
        border-color: #434343;
      }

      ::v-deep .ant-select-arrow { color: rgba(255, 255, 255, 0.65); }

      ::v-deep .ant-select-focused .ant-select-selection,
      ::v-deep .ant-select-selection:hover,
      .ant-btn:focus,
      .ant-btn:hover { border-color: var(--primary-color, #1890ff); }
    }

    .admin-search {
      ::v-deep .ant-input {
        color: rgba(255, 255, 255, 0.85);
        background: #1c1c1c;
        border-color: #434343;
      }

      ::v-deep .ant-input-suffix,
      ::v-deep .ant-input-search-icon {
        color: rgba(255, 255, 255, 0.65);
      }
    }

    .text-muted { color: rgba(255, 255, 255, 0.45); }

    ::v-deep .agent-table-card,
    ::v-deep .ant-card {
      background: #1c1c1c;
      border-color: #303030;

      .ant-card-body { background: #1c1c1c; }
    }

    ::v-deep .ant-tabs-bar { border-bottom-color: #303030; }
    ::v-deep .ant-tabs-tab { color: rgba(255, 255, 255, 0.65); }
    ::v-deep .ant-tabs-tab-active { color: var(--primary-color, #1890ff); }
    ::v-deep .ant-tabs-ink-bar { background-color: var(--primary-color, #1890ff); }

    ::v-deep .ant-table {
      color: rgba(255, 255, 255, 0.85);
      background: transparent;

      .ant-table-fixed {
        background: #1c1c1c;
      }

      .ant-table-thead > tr > th {
        background: #262626;
        color: rgba(255, 255, 255, 0.85);
        border-bottom-color: #303030;
      }
      .ant-table-tbody > tr > td {
        border-bottom-color: #303030;
      }
      .ant-table-tbody > tr:hover:not(.ant-table-expanded-row) > td {
        background: #262626;
      }
      /* Revoked: keep a visible tint; do not inherit the same gray as active rows */
      .ant-table-tbody > tr.token-row-revoked > td {
        background: rgba(255, 77, 79, 0.12) !important;
      }
      .ant-table-tbody > tr.token-row-revoked:hover:not(.ant-table-expanded-row) > td {
        background: rgba(255, 77, 79, 0.2) !important;
      }
      .ant-table-tbody > tr.token-row-expired > td {
        background: rgba(255, 255, 255, 0.04) !important;
      }
      .ant-table-tbody > tr.token-row-expired:hover:not(.ant-table-expanded-row) > td {
        background: rgba(255, 255, 255, 0.08) !important;
      }
      .ant-table-placeholder {
        background: #1c1c1c;
        border-color: #303030;
        color: rgba(255, 255, 255, 0.45);
      }
    }

    ::v-deep .ant-pagination-item,
    ::v-deep .ant-pagination-prev .ant-pagination-item-link,
    ::v-deep .ant-pagination-next .ant-pagination-item-link {
      background: #1c1c1c;
      border-color: #303030;
      a, .anticon { color: rgba(255, 255, 255, 0.65); }
    }
    ::v-deep .ant-pagination-item-active {
      border-color: var(--primary-color, #1890ff);
      a { color: var(--primary-color, #1890ff); }
    }
    ::v-deep .ant-pagination-disabled .ant-pagination-item-link {
      color: rgba(255, 255, 255, 0.25);
    }

  }
}
</style>

<style lang="less">
.agent-admin-filter-dropdown-dark.ant-select-dropdown {
  background: #1c1c1c;

  .ant-select-dropdown-menu-item { color: rgba(255, 255, 255, 0.85); }
  .ant-select-dropdown-menu-item-active,
  .ant-select-dropdown-menu-item:hover { background: #262626; }
  .ant-select-dropdown-menu-item-selected { background: rgba(24, 144, 255, 0.15); }
}
</style>
