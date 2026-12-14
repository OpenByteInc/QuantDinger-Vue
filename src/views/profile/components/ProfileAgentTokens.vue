<template>
  <div class="profile-agent-tokens" :class="{ 'theme-dark': isDarkTheme }">
    <a-alert
      v-if="policy && policy.is_saas"
      type="warning"
      show-icon
      class="risk-banner"
    >
      <template slot="message">
        {{ $t('profile.agentTokens.saasWarningTitle') || 'SaaS 开放 T scope 说明' }}
      </template>
      <template slot="description">
        <p>{{ $t('profile.agentTokens.saasWarningIntro') || '本实例为多租户托管环境，您可在个人中心自行签发含 T（交易）scope 的 Agent Token。请知悉以下风险：' }}</p>
        <ul class="risk-list">
          <li v-for="(line, idx) in systemRisks" :key="'sys-' + idx">{{ line }}</li>
        </ul>
      </template>
    </a-alert>

    <agent-usage-guide :initial-cli="initialCli" />

    <section class="manage-section" :aria-label="$t('agentConnect.manageLabel')">
      <a-tabs v-model="activeTab" class="manage-tabs" :animated="false">
        <div slot="tabBarExtraContent" class="manage-section-actions">
          <a-button v-if="activeTab === 'tokens'" type="primary" icon="plus" @click="openIssueModal">
            {{ $t('agentTokens.issueToken') }}
          </a-button>
          <a-tooltip :title="$t('common.refresh')">
            <a-button
              icon="reload"
              :aria-label="$t('common.refresh')"
              :loading="activeTab === 'tokens' ? loadingTokens : loadingAudit"
              @click="refreshActiveTab"
            />
          </a-tooltip>
        </div>
        <a-tab-pane key="tokens">
          <span slot="tab" class="token-tab">
            {{ $t('agentTokens.tabTokens') }}
            <span v-if="!loadingTokens" class="token-count" :title="$t('agentConnect.tokenCount', { count: tokens.length })">{{ tokens.length }}</span>
          </span>
          <a-table
            class="token-table"
            :columns="tokenColumns"
            :dataSource="tokens"
            :loading="loadingTokens"
            :pagination="{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }"
            :rowKey="r => r.id"
            :rowClassName="tokenRowClassName"
            size="middle"
          >
            <template slot="prefix" slot-scope="text">
              <span class="token-prefix" dir="ltr">{{ text }}</span>
            </template>
            <template slot="scopes" slot-scope="text">
              <span class="scope-list">
                <a-tooltip
                  v-for="s in (text || '').split(',').filter(Boolean)"
                  :key="s"
                  :title="scopeHint(s)"
                >
                  <span class="scope-tag" :class="{ 'live-mode': s === 'T' }">{{ $t('agentTokens.scopeLabel.' + s) }}</span>
                </a-tooltip>
              </span>
            </template>
            <template slot="paper" slot-scope="text">
              <span :class="{ 'live-mode': !text }">
                {{ text ? $t('agentTokens.paperOnly') : $t('agentTokens.live') }}
              </span>
            </template>
            <template slot="status" slot-scope="text">
              <span class="agent-status" :data-status="String(text || '').toLowerCase()">{{ tokenStatusLabel(text) }}</span>
            </template>
            <template slot="ts" slot-scope="text">
              <span v-if="text">{{ formatTs(text) }}</span>
              <span v-else class="text-muted">-</span>
            </template>
            <template slot="actions" slot-scope="text, record">
              <a-popconfirm
                v-if="record.status === 'active'"
                :title="$t('agentTokens.revokeConfirm') || 'Revoke this token?'"
                @confirm="confirmRevoke(record.id)"
              >
                <a-button class="token-revoke" type="link" size="small">
                  {{ $t('agentTokens.revoke') || 'Revoke' }}
                </a-button>
              </a-popconfirm>
              <span v-else class="text-muted">-</span>
            </template>
          </a-table>
        </a-tab-pane>

        <a-tab-pane key="audit" :tab="$t('agentTokens.tabAudit') || 'Audit log'">
          <a-table
            class="audit-table"
            :columns="auditColumns"
            :dataSource="audit"
            :loading="loadingAudit"
            :pagination="{ pageSize: 15, hideOnSinglePage: true }"
            :rowKey="r => r.id"
            size="middle"
          >
            <template slot="scope" slot-scope="text">
              <span class="scope-tag" :class="{ 'live-mode': text === 'T' }">{{ text }}</span>
            </template>
            <template slot="status" slot-scope="text">
              <span class="agent-status" :data-status="auditStatus(text)">{{ text }}</span>
            </template>
            <template slot="ts" slot-scope="text">
              <span v-if="text">{{ formatTs(text) }}</span>
            </template>
          </a-table>
        </a-tab-pane>
      </a-tabs>
    </section>

    <a-modal
      :visible="issueModalVisible"
      :title="$t('agentTokens.issueToken') || 'Issue Token'"
      :confirm-loading="issuing"
      :wrapClassName="modalWrapClass"
      @ok="confirmIssue"
      @cancel="closeIssueModal"
      :width="640"
    >
      <a-form-model ref="issueForm" :model="issueForm" :rules="issueRules" :label-col="{ span: 7 }" :wrapper-col="{ span: 15 }">
        <a-form-model-item :label="$t('agentTokens.name') || 'Name'" prop="name">
          <a-input v-model="issueForm.name" :placeholder="$t('agentTokens.namePlaceholder') || 'e.g. cursor-mcp'" />
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.scopes') || 'Scopes'" prop="scopes">
          <a-checkbox-group v-model="issueForm.scopes">
            <a-tooltip :title="scopeHint('R')"><a-checkbox value="R">R · {{ $t('agentTokens.scopeLabel.R') || 'Read' }}</a-checkbox></a-tooltip>
            <a-tooltip :title="scopeHint('W')"><a-checkbox value="W">W · {{ $t('agentTokens.scopeLabel.W') || 'Workspace' }}</a-checkbox></a-tooltip>
            <a-tooltip :title="scopeHint('B')"><a-checkbox value="B">B · {{ $t('agentTokens.scopeLabel.B') || 'Backtest' }}</a-checkbox></a-tooltip>
            <a-tooltip :title="scopeHint('N')"><a-checkbox value="N">N · {{ $t('agentTokens.scopeLabel.N') || 'Notify' }}</a-checkbox></a-tooltip>
            <a-tooltip :title="scopeHint('T')"><a-checkbox value="T">T · {{ $t('agentTokens.scopeLabel.T') || 'Trade' }}</a-checkbox></a-tooltip>
          </a-checkbox-group>
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.markets') || 'Markets'">
          <a-input
            v-model="issueForm.markets"
            :placeholder="$t('agentTokens.marketsPlaceholder') || '* 或 Crypto,USStock'"
          />
          <div class="hint">{{ $t('agentTokens.marketsHint') || '逗号分隔；填 * 表示全部市场。示例：Crypto 或 Crypto,USStock,Forex' }}</div>
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.instruments') || 'Instruments'">
          <a-input
            v-model="issueForm.instruments"
            :placeholder="$t('agentTokens.instrumentsPlaceholder') || '* 或 BTC/USDT,ETH/USDT'"
          />
          <div class="hint">{{ $t('agentTokens.instrumentsHint') || '逗号分隔；填 * 表示全部品种。示例：BTC/USDT,ETH/USDT' }}</div>
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.rateLimit') || 'Rate limit (per min)'">
          <a-input-number v-model="issueForm.rate_limit_per_min" :min="1" :max="6000" />
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.expiresInDays') || 'Expires in (days)'">
          <a-input-number v-model="issueForm.expires_in_days" :min="0" :max="3650" />
          <div class="hint">{{ $t('agentTokens.expiresHint') || '0 = 永不过期。建议默认 30 天。' }}</div>
        </a-form-model-item>

        <a-form-model-item :label="$t('agentTokens.paperOnly') || 'Paper-only'">
          <a-switch v-model="issueForm.paper_only" />
          <div class="hint" :class="{ danger: needsLiveAck }">{{ paperHint }}</div>
        </a-form-model-item>

        <a-form-model-item v-if="needsLiveAck" :wrapper-col="{ span: 15, offset: 7 }">
          <a-alert type="error" show-icon style="margin-bottom: 12px">
            <template slot="message">{{ $t('profile.agentTokens.liveRiskTitle') || '实盘风险确认' }}</template>
            <template slot="description">
              <ul class="risk-list compact">
                <li v-for="(line, idx) in userFundRisks" :key="'fund-' + idx">{{ line }}</li>
              </ul>
            </template>
          </a-alert>
          <a-checkbox v-model="issueForm.ack_live_trading_risk">
            {{ $t('profile.agentTokens.liveRiskAck') || '我已阅读并理解上述风险，确认签发可实盘的 T scope Token' }}
          </a-checkbox>
        </a-form-model-item>
      </a-form-model>
    </a-modal>

    <a-modal
      :visible="!!revealed"
      :title="$t('agentTokens.revealTitle') || 'Token issued — copy it now'"
      :footer="null"
      :width="640"
      :wrapClassName="modalWrapClass"
      @cancel="revealed = null"
    >
      <a-alert type="warning" show-icon :message="$t('agentTokens.revealAlert') || 'Full token shown once only.'" style="margin-bottom: 16px" />
      <div v-if="revealed" class="reveal-body">
        <a-input :value="revealed.token" :read-only="true" />
        <a-button type="primary" style="margin-top: 12px" @click="copyToken(revealed.token)">
          <a-icon type="copy" /> {{ $t('agentTokens.copy') || 'Copy' }}
        </a-button>
      </div>
    </a-modal>
  </div>
</template>

<script>
import AgentUsageGuide from './AgentUsageGuide.vue'
import {
  getMyAgentTokenPolicy,
  issueMyAgentToken,
  listMyAgentTokens,
  revokeMyAgentToken,
  listMyAgentAudit
} from '@/api/agent'

export default {
  name: 'ProfileAgentTokens',
  components: { AgentUsageGuide },
  props: {
    initialCli: { type: Boolean, default: false },
    isDarkTheme: {
      type: Boolean,
      default: false
    }
  },
  data () {
    return {
      activeTab: 'tokens',
      policy: null,
      tokens: [],
      loadingTokens: false,
      audit: [],
      loadingAudit: false,
      issueModalVisible: false,
      issuing: false,
      issueForm: this.freshIssueForm(),
      revealed: null
    }
  },
  computed: {
    issueRules () {
      return {
        name: [{
          required: true,
          message: this.$t('agentTokens.rule.nameRequired') || '名称为必填项',
          trigger: 'blur'
        }],
        scopes: [{
          type: 'array',
          required: true,
          min: 1,
          message: this.$t('agentTokens.rule.scopeRequired') || '请至少选择一个权限范围',
          trigger: 'change'
        }]
      }
    },
    modalWrapClass () {
      return this.isDarkTheme ? 'profile-agent-tokens-modal theme-dark' : 'profile-agent-tokens-modal'
    },
    systemRisks () {
      const fromApi = this.policy && this.policy.risk_disclosure && this.policy.risk_disclosure.system
      if (fromApi && fromApi.length) return fromApi
      return [
        this.$t('profile.agentTokens.risk.systemLoad') || '大量 Agent 并发会加重数据库连接池、任务 Worker 与策略线程负载。',
        this.$t('profile.agentTokens.risk.rateLimit') || '自动化请求可能触发平台与交易所速率限制，影响同实例其他用户。',
        this.$t('profile.agentTokens.risk.audit') || '审计日志不能替代人工复核 Agent 行为。',
        this.$t('profile.agentTokens.risk.saasT') || 'SaaS 开放 T scope 扩大平台运营与合规责任。'
      ]
    },
    userFundRisks () {
      const fromApi = this.policy && this.policy.risk_disclosure && this.policy.risk_disclosure.user_funds
      if (fromApi && fromApi.length) return fromApi
      return [
        this.$t('profile.agentTokens.risk.misconfig') || 'Agent 误操作或 prompt 注入可能导致非预期实盘下单与资金损失。',
        this.$t('profile.agentTokens.risk.leak') || 'Token 泄露等同于账户级 API 访问，泄露后请立即吊销。',
        this.$t('profile.agentTokens.risk.liveSwitch') || '实盘需 token paper_only=false 且服务器 AGENT_LIVE_TRADING_ENABLED=true 同时开启。'
      ]
    },
    needsLiveAck () {
      const sel = this.issueForm.scopes || []
      return sel.includes('T') && !this.issueForm.paper_only
    },
    paperHint () {
      if (this.needsLiveAck) {
        return this.$t('agentTokens.paperOff_T') ||
          'Live trading also requires AGENT_LIVE_TRADING_ENABLED=true on the server.'
      }
      return this.$t('agentTokens.paperOnHint') || 'Recommended. Trades are simulated by default.'
    },
    tokenColumns () {
      return [
        { title: 'ID', dataIndex: 'id', width: 52 },
        { title: this.$t('agentTokens.name') || 'Name', dataIndex: 'name', width: 110 },
        { title: this.$t('agentTokens.prefix') || 'Prefix', dataIndex: 'token_prefix', width: 160, scopedSlots: { customRender: 'prefix' } },
        { title: this.$t('agentTokens.scopes') || 'Scopes', dataIndex: 'scopes', scopedSlots: { customRender: 'scopes' } },
        { title: this.$t('agentTokens.paperOnly') || 'Paper', dataIndex: 'paper_only', scopedSlots: { customRender: 'paper' }, width: 110 },
        { title: this.$t('agentTokens.status') || 'Status', dataIndex: 'status', scopedSlots: { customRender: 'status' }, width: 90 },
        { title: this.$t('agentTokens.lastUsed') || 'Last used', dataIndex: 'last_used_at', scopedSlots: { customRender: 'ts' }, width: 150 },
        { title: this.$t('common.actions') || 'Actions', scopedSlots: { customRender: 'actions' }, width: 86, align: 'right' }
      ]
    },
    auditColumns () {
      return [
        { title: 'ID', dataIndex: 'id', width: 52 },
        { title: this.$t('agentTokens.col.route') || 'Route', dataIndex: 'route', ellipsis: true },
        { title: this.$t('agentTokens.col.method') || 'Method', dataIndex: 'method', width: 70 },
        { title: this.$t('agentTokens.col.class') || 'Class', dataIndex: 'scope_class', scopedSlots: { customRender: 'scope' }, width: 70 },
        { title: this.$t('agentTokens.col.status') || 'Status', dataIndex: 'status_code', scopedSlots: { customRender: 'status' }, width: 80 },
        { title: this.$t('agentTokens.col.when') || 'When', dataIndex: 'created_at', scopedSlots: { customRender: 'ts' }, width: 150 }
      ]
    }
  },
  mounted () {
    this.loadPolicy()
    this.loadTokens()
  },
  methods: {
    freshIssueForm () {
      return {
        name: '',
        scopes: ['R'],
        markets: '*',
        instruments: '*',
        paper_only: true,
        rate_limit_per_min: 60,
        expires_in_days: 30,
        ack_live_trading_risk: false
      }
    },
    async loadPolicy () {
      try {
        const resp = await getMyAgentTokenPolicy()
        this.policy = (resp && resp.data) || resp
      } catch (e) {
        /* non-fatal */
      }
    },
    tokenRowClassName (record) {
      const s = (record && String(record.status || '').toLowerCase()) || ''
      if (s === 'revoked') return 'token-row-revoked'
      return ''
    },
    tokenStatusLabel (status) {
      const value = String(status || '').toLowerCase()
      return ['active', 'expired', 'revoked'].includes(value) ? this.$t('agentConnect.status.' + value) : status
    },
    auditStatus (code) {
      if (code >= 500) return 'error'
      if (code >= 400) return 'warning'
      if (code >= 200) return 'success'
      return ''
    },
    scopeHint (s) {
      const m = {
        R: this.$t('agentTokens.scopeHint.R'),
        W: this.$t('agentTokens.scopeHint.W'),
        B: this.$t('agentTokens.scopeHint.B'),
        N: this.$t('agentTokens.scopeHint.N'),
        T: this.$t('agentTokens.scopeHint.T')
      }
      return m[s] || ''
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
      this.loadingTokens = true
      try {
        const resp = await listMyAgentTokens()
        this.tokens = (resp && resp.data) || []
      } catch (e) {
        this.$message.error(e.message || String(e))
      } finally {
        this.loadingTokens = false
      }
    },
    async loadAudit () {
      this.loadingAudit = true
      try {
        const resp = await listMyAgentAudit({ limit: 100 })
        this.audit = (resp && resp.data) || []
      } catch (e) {
        this.$message.error(e.message || String(e))
      } finally {
        this.loadingAudit = false
      }
    },
    refreshActiveTab () {
      return this.activeTab === 'audit' ? this.loadAudit() : this.loadTokens()
    },
    openIssueModal () {
      this.issueForm = this.freshIssueForm()
      this.issueModalVisible = true
    },
    closeIssueModal () {
      this.issueModalVisible = false
    },
    confirmIssue () {
      if (this.needsLiveAck && !this.issueForm.ack_live_trading_risk) {
        this.$message.warning(this.$t('profile.agentTokens.liveRiskAckRequired') || '请先勾选风险确认')
        return
      }
      this.$refs.issueForm.validate(async valid => {
        if (!valid) return
        this.issuing = true
        try {
          const payload = {
            name: this.issueForm.name.trim(),
            scopes: this.issueForm.scopes.join(','),
            markets: (this.issueForm.markets || '*').trim() || '*',
            instruments: (this.issueForm.instruments || '*').trim() || '*',
            paper_only: !!this.issueForm.paper_only,
            rate_limit_per_min: Number(this.issueForm.rate_limit_per_min) || 60,
            expires_in_days: Number(this.issueForm.expires_in_days) || 0
          }
          if (this.needsLiveAck) {
            payload.ack_live_trading_risk = true
          }
          const resp = await issueMyAgentToken(payload)
          const data = (resp && resp.data) || resp
          if (!data || !data.token) throw new Error('Empty response')
          this.revealed = data
          this.issueModalVisible = false
          this.loadTokens()
        } catch (e) {
          this.$message.error(e.message || String(e))
        } finally {
          this.issuing = false
        }
      })
    },
    async confirmRevoke (id) {
      try {
        await revokeMyAgentToken(id)
        this.$message.success(this.$t('agentTokens.revoked') || 'Revoked')
        this.loadTokens()
      } catch (e) {
        this.$message.error(e.message || String(e))
      }
    },
    async copyToken (token) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(token)
        } else {
          const ta = document.createElement('textarea')
          ta.value = token
          document.body.appendChild(ta)
          try {
            ta.select()
            if (!document.execCommand('copy')) throw new Error('Clipboard unavailable')
          } finally {
            document.body.removeChild(ta)
          }
        }
        this.$message.success(this.$t('agentTokens.copied') || 'Copied')
      } catch (e) {
        this.$message.warning(this.$t('common.copyFailed'))
      }
    }
  },
  watch: {
    activeTab (val) {
      if (val === 'audit' && !this.audit.length) this.loadAudit()
    }
  }
}
</script>

<style lang="less" scoped>
.profile-agent-tokens {
  --agent-text: var(--qd-text, #1f2937);
  --agent-secondary: var(--qd-text-secondary, #5f6b7a);
  --agent-line: var(--qd-border, #e7ecf3);
  --agent-surface: #fff;
  --agent-subtle: #f4f5f7;
  --agent-inset: #fafafa;
  --agent-raised: #fff;
  --agent-hover: #f7f7f7;
  --agent-accent: var(--primary-color, #1890ff);
  --agent-danger: #cf1322;
  color: var(--agent-text);

  &.theme-dark {
    color-scheme: dark;
    --agent-text: #f2f2f2;
    --agent-secondary: #b5b5b5;
    --agent-line: #363636;
    --agent-surface: #1c1c1c;
    --agent-subtle: #242424;
    --agent-inset: #151515;
    --agent-raised: #373737;
    --agent-hover: #222;
    --agent-accent: var(--primary-color-hover, #69c0ff);
    --agent-danger: #ff9292;
  }

  .risk-banner { margin-bottom: 18px; }
  .manage-section { margin-top: 14px; min-width: 0; }
  .manage-section-actions { display: flex; align-items: center; gap: 8px; }
  .token-tab { display: inline-flex; align-items: center; gap: 7px; }
  .token-count {
    min-width: 20px;
    border-radius: 6px;
    padding: 0 6px;
    text-align: center;
    color: var(--agent-secondary);
    background: var(--agent-subtle);
    font-size: 12px;
    font-weight: 500;
    line-height: 20px;
    font-variant-numeric: tabular-nums;
  }

  ::v-deep .ant-btn:not(.ant-btn-link) {
    border-radius: 7px;
    box-shadow: none;
    text-shadow: none;
    font-size: 13px;
  }
  ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-link) {
    background: var(--agent-surface);
    border-color: var(--agent-line);
    color: var(--agent-text);
    &:hover, &:focus { border-color: var(--agent-accent); color: var(--agent-accent); }
  }

  .scope-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .scope-tag {
    padding: 1px 6px;
    background: var(--agent-subtle);
    border-radius: 4px;
    color: var(--agent-secondary);
    font-size: 12px;
    line-height: 19px;
  }
  .token-prefix { font: 12px/20px Consolas, 'SFMono-Regular', monospace; color: var(--agent-secondary); }
  .text-muted { color: var(--agent-secondary); }
  .agent-status { display: inline-flex; align-items: center; gap: 6px; }
  .agent-status::before {
    content: '';
    width: 6px;
    height: 6px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--agent-secondary);
  }
  .agent-status[data-status="warning"]::before { background: #e39528; }
  .agent-status[data-status="success"]::before,
  .agent-status[data-status="active"]::before { background: #28ad76; }
  .agent-status[data-status="error"]::before,
  .agent-status[data-status="revoked"]::before { background: var(--agent-danger); }
  .live-mode, .token-revoke.ant-btn-link { color: var(--agent-danger); }
  .token-revoke.ant-btn-link { padding: 0; font-size: 13px; }
  .token-revoke:hover, .token-revoke:focus { text-decoration: underline; }

  .manage-tabs {
    color: inherit;

    ::v-deep .ant-tabs-bar {
      border-bottom-color: var(--agent-line);
      margin: 0 0 12px;
    }
    ::v-deep .ant-tabs-extra-content { line-height: 1; padding-top: 3px; }
    ::v-deep .ant-tabs-tab {
      color: var(--agent-secondary);
      font-weight: 500;
      margin-right: 24px;
      padding: 8px 1px 12px;
      line-height: 22px;
      &:hover { color: var(--agent-accent); }
    }
    ::v-deep .ant-tabs-tab-active { color: var(--agent-text); font-weight: 600; }

    ::v-deep .ant-table-wrapper {
      border: 1px solid var(--agent-line);
      border-radius: 9px;
      overflow: hidden;
    }
    ::v-deep .ant-table { min-width: 0; font-size: 13px; font-variant-numeric: tabular-nums; }
    ::v-deep .ant-table-body { overflow-x: auto; scrollbar-width: thin; }
    ::v-deep .ant-table-empty .ant-table-body { display: none; }
    .token-table ::v-deep table { min-width: 960px; table-layout: fixed; }
    .audit-table ::v-deep table { min-width: 720px; }
    ::v-deep .ant-table,
    ::v-deep .ant-table-content,
    ::v-deep .ant-table-body,
    ::v-deep .ant-table-placeholder,
    ::v-deep .ant-table-tbody > tr > td {
      color: var(--agent-text) !important;
      background: var(--agent-surface) !important;
      border-color: var(--agent-line) !important;
    }
    ::v-deep .ant-table-thead > tr > th {
      background: var(--agent-subtle) !important;
      color: var(--agent-secondary) !important;
      border-color: var(--agent-line) !important;
      font-size: 12px;
      font-weight: 500;
      padding: 10px 12px;
    }
    ::v-deep .ant-table-tbody > tr > td {
      padding: 12px;
      overflow-wrap: anywhere;
    }
    ::v-deep .ant-table-tbody > tr:last-child > td { border-bottom: 0; }
    ::v-deep .ant-table-tbody > tr:hover > td { background: var(--agent-hover) !important; }
    ::v-deep .ant-table-tbody > tr.token-row-revoked > td { color: var(--agent-secondary) !important; }
    ::v-deep .ant-table-pagination.ant-pagination { margin: 12px; }
  }

  &.theme-dark {
    ::v-deep .ant-pagination-item,
    ::v-deep .ant-pagination-prev .ant-pagination-item-link,
    ::v-deep .ant-pagination-next .ant-pagination-item-link {
      color: var(--agent-secondary);
      border-color: var(--agent-line);
      background: var(--agent-surface);
      a { color: inherit; }
    }
    ::v-deep .ant-pagination-item-active { border-color: var(--agent-accent); color: var(--agent-accent); }
  }

  @media (max-width: 700px) {
    .manage-tabs ::v-deep .ant-tabs-extra-content {
      float: none !important;
      padding-bottom: 6px;
    }
    .manage-section-actions { justify-content: flex-end; }
    .manage-section-actions .ant-btn { min-height: 36px; }
  }
}

.risk-list { margin: 8px 0 0; padding-inline-start: 20px; }
.hint { margin-top: 4px; font-size: 12px; line-height: 18px; color: rgba(0, 0, 0, 0.55); }
.hint.danger { color: #cf1322; }
</style>

<style lang="less">
.agent-settings-dialog,
.profile-agent-tokens-modal {
  --dialog-offset: 32px;
  --dialog-chrome: 64px;
  @supports (height: 100dvh) {
    --dialog-offset: clamp(32px, calc(50dvh - 390px), 100px);
  }
  .ant-modal {
    top: var(--dialog-offset);
    max-width: calc(100vw - 32px);
    margin: 0 auto;
    padding-bottom: var(--dialog-offset);
  }
  .ant-modal-content { border-radius: 12px; overflow: hidden; }
  .ant-modal-header { padding: 17px 56px 17px 24px; }
  .ant-modal-title { font-size: 17px; font-weight: 600; line-height: 24px; }
  .ant-modal-close-x { height: 58px; line-height: 58px; }
  .ant-modal-body {
    padding: 20px 24px;
    max-height: calc(100vh - 2 * var(--dialog-offset) - var(--dialog-chrome));
    max-height: calc(100dvh - 2 * var(--dialog-offset) - var(--dialog-chrome));
    overflow-y: auto;
    scrollbar-width: thin;
    overscroll-behavior: contain;
  }
  @media (min-width: 701px) and (max-height: 780px) {
    --dialog-offset: 16px;
    .ant-modal-body { padding-block: 16px; }
  }
  @media (max-width: 700px) {
    --dialog-offset: 12px;
    .ant-modal { max-width: calc(100vw - 24px); }
    .ant-modal-header { padding-inline-start: 16px; }
    .ant-modal-title { font-size: 16px; }
    .ant-modal-body { padding: 16px; }
  }
}
.profile-agent-tokens-modal:not(.agent-settings-dialog) {
  --dialog-chrome: 124px;
  .ant-form-item { margin-bottom: 16px; }
  .ant-form-item:last-child { margin-bottom: 0; }
  .ant-form-item-label { white-space: normal; }
  .ant-form-item-label > label { display: inline-block; line-height: 20px; vertical-align: middle; }
  .ant-checkbox-group { display: inline-flex; flex-wrap: wrap; gap: 6px 16px; vertical-align: middle; }
  .ant-checkbox-group .ant-checkbox-wrapper { margin: 0; }
  .ant-checkbox-group .ant-checkbox + span { padding-inline-end: 0; }
  .ant-modal-footer { padding: 12px 24px; }
  .ant-btn { border-radius: 7px; text-shadow: none; box-shadow: none; }
  @media (max-width: 575px) {
    .ant-form-item-label, .ant-form-item-control-wrapper { width: 100%; margin-left: 0; }
    .ant-form-item-label { padding-bottom: 2px; text-align: start; }
    .ant-modal-footer { padding-inline: 16px; }
  }
}
.profile-agent-tokens-modal.theme-dark {
  .ant-modal-content,
  .ant-modal-header,
  .ant-modal-body,
  .ant-modal-footer {
    background: #1c1c1c;
    color: rgba(255, 255, 255, 0.82);
  }

  .ant-modal-header {
    border-bottom-color: rgba(255, 255, 255, 0.1);
  }

  .ant-modal-footer {
    border-top-color: rgba(255, 255, 255, 0.1);
    .ant-btn:not(.ant-btn-primary) {
      color: #f2f2f2;
      background: #242424;
      border-color: #414141;
      &:hover, &:focus { border-color: var(--primary-color, #1890ff); }
    }
  }

  .ant-modal-title,
  .ant-form-item-label > label,
  .ant-checkbox-wrapper {
    color: rgba(255, 255, 255, 0.86);
  }

  .ant-modal-close,
  .ant-modal-close-x {
    color: rgba(255, 255, 255, 0.55);
  }

  .ant-modal-close:hover,
  .ant-modal-close:focus {
    color: rgba(255, 255, 255, 0.86);
  }

  .ant-input,
  .ant-input-number,
  .ant-input-number-input,
  .ant-select-selection {
    background: #141414 !important;
    border-color: rgba(255, 255, 255, 0.16) !important;
    color: rgba(255, 255, 255, 0.86) !important;
  }

  .ant-input::placeholder,
  .ant-input-number-input::placeholder {
    color: rgba(255, 255, 255, 0.35);
  }

  .ant-input-number-handler-wrap {
    background: #1f1f1f;
    border-left-color: rgba(255, 255, 255, 0.12);
  }

  .ant-input-number-handler {
    border-color: rgba(255, 255, 255, 0.12);
    color: rgba(255, 255, 255, 0.55);
  }

  .hint,
  .ant-form-extra {
    color: #b5b5b5;
  }

  .hint.danger {
    color: #ff7875;
  }

  .ant-checkbox-inner {
    background: #141414;
    border-color: rgba(255, 255, 255, 0.32);
  }

  .ant-checkbox-checked .ant-checkbox-inner {
    background: var(--primary-color, #1890ff);
    border-color: var(--primary-color, #1890ff);
  }

  .ant-switch {
    background: rgba(255, 255, 255, 0.25);
  }

  .ant-switch-checked {
    background: var(--primary-color, #1890ff);
  }

  .ant-alert-warning {
    background: rgba(250, 173, 20, 0.08);
    border-color: rgba(250, 173, 20, 0.26);
  }

  .ant-alert-error {
    background: rgba(255, 77, 79, 0.08);
    border-color: rgba(255, 77, 79, 0.26);
  }

  .ant-alert-message,
  .ant-alert-description {
    color: rgba(255, 255, 255, 0.86);
  }
}
</style>
