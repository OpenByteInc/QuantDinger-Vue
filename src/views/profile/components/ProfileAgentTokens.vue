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

    <agent-usage-guide :is-dark-theme="isDarkTheme" />

    <section class="manage-section" :aria-label="$t('agentConnect.manageLabel')">
      <div class="manage-section-head">
        <div>
          <span class="manage-eyebrow">{{ $t('agentConnect.manageEyebrow') }}</span>
          <h3>{{ $t('agentConnect.manageTitle') }}</h3>
        </div>
        <div class="manage-section-actions">
          <span class="manage-caption">
            {{ loadingTokens ? ($t('common.loading') || 'Loading...') : $t('agentConnect.tokenCount', { count: tokens.length }) }}
          </span>
          <div class="toolbar">
            <a-button v-if="activeTab === 'tokens'" type="primary" @click="openIssueModal">
              <a-icon type="plus" />
              {{ $t('agentTokens.issueToken') || 'Issue Token' }}
            </a-button>
            <a-button :loading="activeTab === 'tokens' ? loadingTokens : loadingAudit" @click="refreshActiveTab">
              <a-icon type="reload" />
              {{ $t('common.refresh') || 'Refresh' }}
            </a-button>
          </div>
        </div>
      </div>
      <a-tabs v-model="activeTab" class="manage-tabs">
        <a-tab-pane key="tokens" :tab="$t('agentTokens.tabTokens') || 'Tokens'">
          <a-table
            :columns="tokenColumns"
            :dataSource="tokens"
            :loading="loadingTokens"
            :pagination="{ pageSize: 10, showSizeChanger: false }"
            :rowKey="r => r.id"
            :rowClassName="tokenRowClassName"
            size="middle"
            :scroll="{ x: 900 }"
          >
            <template slot="scopes" slot-scope="text">
              <span class="scope-list">
                <a-tooltip
                  v-for="s in (text || '').split(',').filter(Boolean)"
                  :key="s"
                  :title="scopeHint(s)"
                >
                  <a-tag class="scope-tag" :color="scopeColor(s)">{{ $t('agentTokens.scopeLabel.' + s) }}</a-tag>
                </a-tooltip>
              </span>
            </template>
            <template slot="paper" slot-scope="text">
              <a-tag :color="text ? 'green' : 'red'">
                {{ text ? ($t('agentTokens.paperOnly') || 'paper-only') : ($t('agentTokens.live') || 'live-eligible') }}
              </a-tag>
            </template>
            <template slot="status" slot-scope="text">
              <a-tag :color="tokenStatusTagColor(text)">{{ tokenStatusLabel(text) }}</a-tag>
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
                <a-button type="link" size="small" style="color: #ff4d4f">
                  {{ $t('agentTokens.revoke') || 'Revoke' }}
                </a-button>
              </a-popconfirm>
              <span v-else class="text-muted">-</span>
            </template>
          </a-table>
        </a-tab-pane>

        <a-tab-pane key="audit" :tab="$t('agentTokens.tabAudit') || 'Audit log'">
          <a-table
            :columns="auditColumns"
            :dataSource="audit"
            :loading="loadingAudit"
            :pagination="{ pageSize: 15 }"
            :rowKey="r => r.id"
            size="small"
            :scroll="{ x: 720 }"
          >
            <template slot="scope" slot-scope="text">
              <a-tag :color="scopeColor(text)">{{ text }}</a-tag>
            </template>
            <template slot="status" slot-scope="text">
              <a-tag :color="statusColor(text)">{{ text }}</a-tag>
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
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: this.$t('agentTokens.name') || 'Name', dataIndex: 'name', width: 140 },
        { title: this.$t('agentTokens.prefix') || 'Prefix', dataIndex: 'token_prefix', width: 160 },
        { title: this.$t('agentTokens.scopes') || 'Scopes', dataIndex: 'scopes', scopedSlots: { customRender: 'scopes' } },
        { title: this.$t('agentTokens.paperOnly') || 'Paper', dataIndex: 'paper_only', scopedSlots: { customRender: 'paper' }, width: 110 },
        { title: this.$t('agentTokens.status') || 'Status', dataIndex: 'status', scopedSlots: { customRender: 'status' }, width: 90 },
        { title: this.$t('agentTokens.lastUsed') || 'Last used', dataIndex: 'last_used_at', scopedSlots: { customRender: 'ts' }, width: 150 },
        { title: this.$t('common.actions') || 'Actions', scopedSlots: { customRender: 'actions' }, width: 90 }
      ]
    },
    auditColumns () {
      return [
        { title: 'ID', dataIndex: 'id', width: 60 },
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
    tokenStatusTagColor (status) {
      const s = String(status || '').toLowerCase()
      if (s === 'active') return 'blue'
      if (s === 'revoked') return 'red'
      return 'default'
    },
    tokenStatusLabel (status) {
      const value = String(status || '').toLowerCase()
      return ['active', 'expired', 'revoked'].includes(value) ? this.$t('agentConnect.status.' + value) : status
    },
    scopeColor (s) {
      return ({ R: 'blue', W: 'cyan', B: 'geekblue', N: 'gold', T: 'red' })[s] || 'default'
    },
    statusColor (code) {
      const c = Number(code) || 0
      if (c >= 500) return 'red'
      if (c >= 400) return 'volcano'
      if (c >= 200) return 'green'
      return 'default'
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
  .scope-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .scope-tag { margin: 0; border-radius: 4px; font-size: 12px; line-height: 20px; padding: 0 6px; }
  .manage-section {
    margin-top: 20px;
    padding: 16px;
    border: 1px solid #edf0f4;
    border-radius: 10px;
    background: #fbfcfe;
  }

  .manage-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 6px;

    h3 { margin: 2px 0 0; color: inherit; font-size: 16px; font-weight: 600; line-height: 24px; }
  }

  .manage-section-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
  }

  .manage-eyebrow {
    color: var(--primary-color, #3151ed);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.12em;
    line-height: 16px;
  }

  .manage-caption { color: rgba(0, 0, 0, 0.4); font-size: 12px; line-height: 20px; }
  .manage-tabs { padding-top: 0; }
  .manage-tabs ::v-deep .ant-tabs-bar { margin-bottom: 10px; }
  .manage-tabs ::v-deep .ant-tabs-tab { padding: 8px 2px 10px; margin-right: 24px; }
  .manage-tabs ::v-deep .ant-tabs-nav .ant-tabs-ink-bar { height: 2px; }
  .risk-banner {
    margin-bottom: 16px;
  }

  .risk-list {
    margin: 8px 0 0;
    padding-left: 20px;

    &.compact {
      margin-bottom: 0;
    }
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
  }

  .toolbar ::v-deep .ant-btn { border-radius: 7px; }
  .toolbar ::v-deep .ant-btn-primary { box-shadow: 0 3px 8px rgba(49, 81, 237, 0.18); }

  .hint {
    margin-top: 4px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);

    &.danger {
      color: #cf1322;
    }
  }

  .text-muted {
    color: rgba(0, 0, 0, 0.35);
  }

  ::v-deep .ant-table-tbody > tr.token-row-revoked > td {
    background: #fff2f0 !important;
  }

  ::v-deep .ant-table-wrapper {
    border: 1px solid #edf0f4;
    border-radius: 9px;
    overflow: hidden;
  }

  ::v-deep .ant-table {
    background: transparent;
  }

  ::v-deep .ant-table-thead > tr > th {
    background: #f7f9fc;
    border-bottom-color: #edf0f4;
    color: #667085;
    font-size: 12px;
    font-weight: 500;
    padding: 10px 14px;
  }

  ::v-deep .ant-table-tbody > tr > td {
    border-bottom-color: #f0f2f5;
    color: #344054;
    padding: 12px 14px;
  }

  ::v-deep .ant-table-tbody > tr:hover:not(.ant-table-expanded-row) > td { background: #f8faff; }

  @media (max-width: 700px) {
    .manage-section-head { align-items: flex-start; flex-direction: column; gap: 8px; }
    .manage-section-actions { width: 100%; justify-content: space-between; }
  }

  &.theme-dark {
    .hint {
      color: rgba(255, 255, 255, 0.45);
    }

    .text-muted {
      color: rgba(255, 255, 255, 0.35);
    }

    .manage-caption { color: rgba(255, 255, 255, 0.42); }

    .manage-section { border-color: rgba(255, 255, 255, 0.1); background: #17191c; }

    .manage-section-actions .toolbar ::v-deep .ant-btn-primary {
      box-shadow: 0 3px 10px rgba(82, 196, 26, 0.18);
    }

    ::v-deep .ant-alert {
      background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, transparent);
      border-color: color-mix(in srgb, var(--primary-color, #1890ff) 22%, transparent);
      color: rgba(255, 255, 255, 0.78);

      .ant-alert-message,
      .ant-alert-description {
        color: rgba(255, 255, 255, 0.86);
      }
    }

    ::v-deep .ant-tabs-bar {
      border-bottom-color: rgba(255, 255, 255, 0.1);
    }

    ::v-deep .ant-tabs-tab {
      color: rgba(255, 255, 255, 0.62);

      &:hover {
        color: var(--primary-color-hover, #40a9ff);
      }
    }

    ::v-deep .ant-tabs-tab-active {
      color: var(--primary-color-hover, #40a9ff);
      background: transparent;
    }

    ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-link) {
      background: #1f1f1f;
      border-color: rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.86);

      &:hover,
      &:focus {
        border-color: var(--primary-color-hover, #40a9ff);
        color: var(--primary-color-hover, #40a9ff);
      }
    }

    ::v-deep .ant-table {
      color: rgba(255, 255, 255, 0.82);
      background: #1b1e23;
    }

    ::v-deep .ant-table-wrapper { border-color: rgba(255, 255, 255, 0.1); background: #1b1e23; }

    ::v-deep .ant-table-container,
    ::v-deep .ant-table-content,
    ::v-deep .ant-table-body { background: #1b1e23; }

    ::v-deep .ant-table-thead > tr > th {
      background: #24282e;
      border-bottom-color: rgba(255, 255, 255, 0.12);
      color: rgba(255, 255, 255, 0.68);
      padding: 10px 14px;
    }

    ::v-deep .ant-table-tbody > tr > td {
      background: #1b1e23;
      border-bottom-color: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.78);
      padding: 12px 14px;
    }

    ::v-deep .ant-table-tbody > tr:nth-child(even) > td { background: #1b1e23; }

    ::v-deep .ant-tag:not(.ant-tag-has-color) {
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.72);
    }

    ::v-deep .ant-tag-blue,
    ::v-deep .ant-tag-geekblue,
    ::v-deep .ant-tag-cyan,
    ::v-deep .ant-tag-gold,
    ::v-deep .ant-tag-green,
    ::v-deep .ant-tag-red {
      background: rgba(255, 255, 255, 0.08);
    }

    ::v-deep .ant-tag-blue { border-color: rgba(105, 192, 255, 0.45); color: #69c0ff; }
    ::v-deep .ant-tag-geekblue { border-color: rgba(133, 165, 255, 0.45); color: #adc6ff; }
    ::v-deep .ant-tag-cyan { border-color: rgba(54, 207, 201, 0.45); color: #5cdbd3; }
    ::v-deep .ant-tag-gold { border-color: rgba(255, 214, 102, 0.45); color: #ffd666; }
    ::v-deep .ant-tag-green { border-color: rgba(149, 222, 100, 0.45); color: #b7eb8f; }
    ::v-deep .ant-tag-red { border-color: rgba(255, 120, 117, 0.45); color: #ff9c99; }

    ::v-deep .ant-table-tbody > tr:hover:not(.ant-table-expanded-row) > td {
      background: #1f2630;
    }

    ::v-deep .ant-table-tbody > tr.token-row-revoked > td {
      background: rgba(255, 77, 79, 0.08) !important;
      color: rgba(255, 255, 255, 0.62);
    }

    ::v-deep .ant-table-tbody > tr.token-row-revoked:hover:not(.ant-table-expanded-row) > td {
      background: rgba(255, 77, 79, 0.13) !important;
    }

    ::v-deep .ant-table-placeholder {
      background: #161616;
      border-color: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.45);
    }

    ::v-deep .ant-pagination-item,
    ::v-deep .ant-pagination-prev .ant-pagination-item-link,
    ::v-deep .ant-pagination-next .ant-pagination-item-link {
      background: #141414;
      border-color: rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.72);
    }

    ::v-deep .ant-pagination-item a {
      color: rgba(255, 255, 255, 0.72);
    }

    ::v-deep .ant-pagination-item-active {
      border-color: var(--primary-color, #1890ff);
      background: color-mix(in srgb, var(--primary-color, #1890ff) 16%, transparent);

      a {
        color: #fff;
      }
    }
  }
}
</style>

<style lang="less">
.agent-settings-dialog {
  .ant-modal { top: 32px; max-width: calc(100vw - 32px); padding-bottom: 32px; }
  .ant-modal-content { border-radius: 12px; overflow: hidden; }
  .ant-modal-header { padding: 20px 24px; }
  .ant-modal-body { max-height: calc(100vh - 144px); overflow-y: auto; padding: 18px 20px; }
  @media (max-width: 700px) {
    .ant-modal { top: 16px; max-width: calc(100vw - 24px); }
    .ant-modal-body { padding: 14px; max-height: calc(100vh - 112px); }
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
    color: rgba(255, 255, 255, 0.5);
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

  .ant-alert {
    background: rgba(255, 77, 79, 0.08);
    border-color: rgba(255, 77, 79, 0.26);
  }

  .ant-alert-message,
  .ant-alert-description {
    color: rgba(255, 255, 255, 0.86);
  }
}
</style>
