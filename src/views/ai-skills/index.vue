<template>
  <div class="ai-skill-center">
    <header class="skill-header">
      <div class="skill-heading">
        <div class="detail-header">
          <a-icon class="detail-icon" type="experiment" />
          <h2 class="detail-title">{{ text.title }}</h2>
        </div>
        <p>{{ text.subtitle }}</p>
      </div>
      <div class="page-actions">
        <a-button icon="reload" :loading="loading" @click="loadAll">{{ text.refresh }}</a-button>
        <a-button type="primary" icon="plus" @click="activeTab = 'install'">{{ text.install }}</a-button>
      </div>
    </header>

    <dl class="skill-summary">
      <div v-for="item in stats" :key="item.key" class="skill-metric">
        <dt>{{ item.label }}</dt>
        <dd><strong>{{ item.value }}</strong><small>{{ item.help }}</small></dd>
      </div>
    </dl>

    <a-tabs v-model="activeTab" class="skill-tabs">
      <a-tab-pane key="skills" :tab="text.skills">
        <div class="toolbar">
          <a-input-search v-model="keyword" :placeholder="text.searchSkills" :aria-label="text.searchSkills" class="toolbar-search" allow-clear />
          <a-checkbox v-model="showDisabled" @change="loadSkills">{{ text.showDisabled }}</a-checkbox>
        </div>
        <a-table
          row-key="id"
          :columns="skillColumns"
          :data-source="filteredSkills"
          :scroll="{ x: 660 }"
          :pagination="{ pageSize: 20, showSizeChanger: true, pageSizeOptions: ['20', '50', '100'] }"
          size="middle"
          class="registry-table"
        >
          <template slot="label" slot-scope="textValue, record">
            <div class="skill-name">
              <a-icon :type="skillIcon(record)" />
              <div>
                <strong>{{ record.label }}</strong>
                <span>{{ record.id }}</span>
              </div>
            </div>
          </template>
          <template slot="source" slot-scope="textValue, record">
            <a-tag v-if="record.builtin" class="skill-builtin">{{ text.builtin }}</a-tag>
            <a-tag v-else color="purple">{{ text.installed }}</a-tag>
          </template>
          <template slot="category" slot-scope="textValue">
            {{ categoryLabel(textValue) }}
          </template>
          <template slot="risk" slot-scope="textValue, record">
            <a-tag :color="riskColor(record.risk_level)">{{ riskLabel(record.risk_level) }}</a-tag>
          </template>
          <template slot="enabled" slot-scope="textValue, record">
            <a-switch
              :aria-label="record.label"
              :checked="record.enabled !== false"
              :disabled="record.builtin"
              size="small"
              @change="checked => toggleSkill(record, checked)"
            />
          </template>
          <template slot="actions" slot-scope="textValue, record">
            <a-button type="link" size="small" @click="openSkill(record)">{{ text.detail }}</a-button>
            <a-popconfirm
              v-if="!record.builtin"
              :title="text.deleteConfirm"
              @confirm="removeSkill(record)"
            >
              <a-button type="link" size="small" class="danger-link">{{ text.delete }}</a-button>
            </a-popconfirm>
          </template>
        </a-table>
      </a-tab-pane>

      <a-tab-pane key="tools" :tab="text.tools">
        <div class="tool-grid">
          <div v-for="tool in tools" :key="tool.id" class="tool-card">
            <div class="tool-card-head">
              <strong>{{ tool.label }}</strong>
              <a-tag :color="riskColor(tool.risk_level)">{{ riskLabel(tool.risk_level) }}</a-tag>
            </div>
            <p>{{ tool.description }}</p>
            <div class="tool-meta">
              <span>{{ tool.id }}</span>
              <span>{{ tool.read_only ? text.readOnly : text.writeTool }}</span>
            </div>
            <div v-if="tool.safety" class="safety-note">{{ tool.safety }}</div>
          </div>
        </div>
      </a-tab-pane>

      <a-tab-pane key="install" :tab="text.install">
        <div class="install-layout">
          <div class="install-panel">
            <h3>{{ text.installTitle }}</h3>
            <p>{{ text.installHint }}</p>
            <a-textarea
              v-model="manifestText"
              :auto-size="{ minRows: 18, maxRows: 26 }"
              spellcheck="false"
              class="manifest-editor"
            />
            <div class="install-actions">
              <a-button @click="fillExample">{{ text.example }}</a-button>
              <a-button type="primary" :loading="installing" @click="installSkill">{{ text.install }}</a-button>
            </div>
          </div>
          <div class="install-rules">
            <h3>{{ text.safetyTitle }}</h3>
            <ul>
              <li>{{ text.rulePromptOnly }}</li>
              <li>{{ text.ruleNoCode }}</li>
              <li>{{ text.ruleBoundary }}</li>
              <li>{{ text.ruleUserControl }}</li>
            </ul>
          </div>
        </div>
      </a-tab-pane>
    </a-tabs>

    <a-modal
      :visible="!!detailSkill"
      :title="detailSkill ? detailSkill.label : ''"
      width="720px"
      wrap-class-name="ai-skill-modal"
      :footer="null"
      @cancel="detailSkill = null"
    >
      <div v-if="detailSkill" class="detail-content">
        <p>{{ detailSkill.description }}</p>
        <a-descriptions :column="2" bordered size="small">
          <a-descriptions-item :label="text.id">{{ detailSkill.id }}</a-descriptions-item>
          <a-descriptions-item :label="text.category">{{ categoryLabel(detailSkill.category) }}</a-descriptions-item>
          <a-descriptions-item :label="text.source">{{ sourceLabel(detailSkill) }}</a-descriptions-item>
          <a-descriptions-item :label="text.risk">{{ riskLabel(detailSkill.risk_level) }}</a-descriptions-item>
          <a-descriptions-item :label="text.requires">{{ (detailSkill.requires || []).join(', ') || '-' }}</a-descriptions-item>
          <a-descriptions-item :label="text.produces">{{ (detailSkill.produces || []).join(', ') || '-' }}</a-descriptions-item>
        </a-descriptions>
        <h4>{{ text.promptTemplate }}</h4>
        <pre>{{ detailSkill.prompt }}</pre>
      </div>
    </a-modal>
  </div>
</template>

<script>
import { getAiSkills, getAiTools, installAiSkill, updateAiSkill, deleteAiSkill } from '@/api/market'

export default {
  name: 'AiSkills',
  data () {
    return {
      activeTab: 'skills',
      loading: false,
      installing: false,
      showDisabled: true,
      keyword: '',
      registry: null,
      toolsRegistry: null,
      manifestText: '',
      detailSkill: null
    }
  },
  computed: {
    text () {
      const t = key => this.$t(`aiSkills.${key}`)
      return {
        title: t('title'),
        subtitle: t('subtitle'),
        refresh: t('refresh'),
        install: t('install'),
        skills: t('skills'),
        tools: t('tools'),
        allCategories: t('allCategories'),
        searchSkills: t('searchSkills'),
        showDisabled: t('showDisabled'),
        builtin: t('builtin'),
        installed: t('installed'),
        detail: t('detail'),
        delete: t('delete'),
        deleteConfirm: t('deleteConfirm'),
        readOnly: t('readOnly'),
        writeTool: t('writeTool'),
        installTitle: t('installTitle'),
        installHint: t('installHint'),
        example: t('example'),
        safetyTitle: t('safetyTitle'),
        rulePromptOnly: t('rulePromptOnly'),
        ruleNoCode: t('ruleNoCode'),
        ruleBoundary: t('ruleBoundary'),
        ruleUserControl: t('ruleUserControl'),
        category: t('category'),
        source: t('source'),
        risk: t('risk'),
        requires: t('requires'),
        produces: t('produces'),
        promptTemplate: t('promptTemplate'),
        enabled: t('enabled'),
        availableToAgent: t('availableToAgent'),
        userExtensions: t('userExtensions'),
        skill: t('skill'),
        actions: t('actions'),
        id: t('id')
      }
    },
    skills () {
      return this.registry?.skills || []
    },
    tools () {
      return this.toolsRegistry?.tools || []
    },
    filteredSkills () {
      const q = this.keyword.trim().toLowerCase()
      if (!q) return this.skills
      return this.skills.filter(item => {
        return [item.id, item.label, item.description, item.category].some(value => String(value || '').toLowerCase().includes(q))
      })
    },
    stats () {
      const installed = this.skills.filter(item => !item.builtin).length
      const enabled = this.skills.filter(item => item.enabled !== false).length
      const writeTools = this.tools.filter(item => !item.read_only).length
      return [
        { key: 'skills', label: this.text.skills, value: this.skills.length, help: this.text.builtin + ' / ' + this.text.installed },
        { key: 'enabled', label: this.text.enabled, value: enabled, help: this.text.availableToAgent },
        { key: 'installed', label: this.text.installed, value: installed, help: this.text.userExtensions },
        { key: 'tools', label: this.text.tools, value: this.tools.length, help: this.$t('aiSkills.writeToolCount', { count: writeTools }) }
      ]
    },
    skillColumns () {
      return [
        { title: this.text.skill, dataIndex: 'label', scopedSlots: { customRender: 'label' } },
        { title: this.text.category, dataIndex: 'category', width: 104, scopedSlots: { customRender: 'category' } },
        { title: this.text.source, dataIndex: 'source', width: 94, scopedSlots: { customRender: 'source' } },
        { title: this.text.risk, dataIndex: 'risk_level', width: 112, scopedSlots: { customRender: 'risk' } },
        { title: this.text.enabled, dataIndex: 'enabled', width: 80, scopedSlots: { customRender: 'enabled' } },
        { title: this.text.actions, dataIndex: 'actions', width: 108, scopedSlots: { customRender: 'actions' } }
      ]
    }
  },
  mounted () {
    this.fillExample()
    this.loadAll()
  },
  watch: {
    '$i18n.locale' () {
      this.detailSkill = null
      this.fillExample()
      this.loadAll()
    }
  },
  methods: {
    async loadAll () {
      this.loading = true
      try {
        await Promise.all([this.loadSkills(), this.loadTools()])
      } finally {
        this.loading = false
      }
    },
    async loadSkills () {
      const res = await getAiSkills({ language: this.$i18n?.locale || 'en-US', include_disabled: this.showDisabled ? 1 : 0 })
      this.registry = res.data || res
    },
    async loadTools () {
      const res = await getAiTools({ language: this.$i18n?.locale || 'en-US' })
      this.toolsRegistry = res.data || res
    },
    riskColor (risk) {
      if (risk === 'read') return 'green'
      if (risk === 'write_draft') return 'blue'
      if (risk === 'write_config') return 'orange'
      return undefined
    },
    categoryLabel (category) {
      const key = `aiSkills.categoryLabels.${category}`
      const label = this.$t(key)
      return label === key ? category : label
    },
    riskLabel (risk) {
      const key = `aiSkills.riskLabels.${risk}`
      const label = this.$t(key)
      return label === key ? risk : label
    },
    sourceLabel (record) {
      if (record?.builtin) return this.text.builtin
      if (!record?.source || record.source === 'installed') return this.text.installed
      return record.source
    },
    skillIcon (record) {
      if (record?.icon === 'function') return 'file-protect'
      return record?.icon || 'experiment'
    },
    openSkill (record) {
      this.detailSkill = record
    },
    async toggleSkill (record, checked) {
      try {
        await updateAiSkill(record.id, { enabled: checked, language: this.$i18n?.locale || 'en-US' })
        this.$message.success(this.$t('aiSkills.updated'))
        await this.loadSkills()
      } catch (e) {
        this.$message.error(e.message || this.$t('aiSkills.updateFailed'))
      }
    },
    async removeSkill (record) {
      try {
        await deleteAiSkill(record.id)
        this.$message.success(this.$t('aiSkills.deleted'))
        await this.loadSkills()
      } catch (e) {
        this.$message.error(e.message || this.$t('aiSkills.deleteFailed'))
      }
    },
    fillExample () {
      this.manifestText = JSON.stringify({
        id: 'btc_breakout_coach',
        kind: 'prompt',
        category: 'research',
        icon: 'line-chart',
        label: { zh: this.$t('aiSkills.exampleManifest.labelZh'), en: this.$t('aiSkills.exampleManifest.labelEn') },
        description: { zh: this.$t('aiSkills.exampleManifest.descriptionZh'), en: this.$t('aiSkills.exampleManifest.descriptionEn') },
        prompt_template: {
          zh: this.$t('aiSkills.exampleManifest.promptZh'),
          en: this.$t('aiSkills.exampleManifest.promptEn')
        },
        system_instruction: this.$t('aiSkills.exampleManifest.systemInstruction'),
        keywords: ['breakout', 'BTC', this.$t('aiSkills.exampleManifest.keywordBreakout'), this.$t('aiSkills.exampleManifest.keywordFakeout')],
        requires: ['market_data'],
        produces: ['breakout_plan'],
        risk_level: 'read',
        priority: 72
      }, null, 2)
    },
    async installSkill () {
      let payload
      try {
        payload = JSON.parse(this.manifestText)
      } catch (e) {
        this.$message.error(this.$t('aiSkills.invalidJson'))
        return
      }
      this.installing = true
      try {
        await installAiSkill({ skill: payload, language: this.$i18n?.locale || 'en-US' })
        this.$message.success(this.$t('aiSkills.installedSuccess'))
        this.activeTab = 'skills'
        await this.loadSkills()
      } catch (e) {
        this.$message.error(e.message || this.$t('aiSkills.installFailed'))
      } finally {
        this.installing = false
      }
    }
  }
}
</script>

<style lang="less" scoped>
.ai-skill-center {
  color: var(--qd-text);
  container-type: inline-size;
}

.skill-header,
.page-actions,
.toolbar,
.install-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--qd-space-2);
}

.skill-header {
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--qd-space-3);
  margin-bottom: var(--qd-space-4);
}

.skill-heading {
  flex: 1 1 320px;
  min-width: 0;

  .detail-header {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .detail-title {
    margin: 0;
    color: var(--qd-heading);
    font-size: 18px;
    font-weight: 650;
  }

  p {
    margin: 4px 0 0;
    margin-inline-start: 38px;
    color: var(--qd-text-secondary);
    line-height: 1.55;
  }
}

.skill-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-block: 14px;
  margin: 0 0 var(--qd-space-3);
  border: 1px solid var(--qd-border);
  border-radius: var(--qd-radius);
  background: var(--qd-surface-subtle);
}

.skill-metric {
  padding-inline: var(--qd-space-4);
  overflow-wrap: anywhere;

  & + & { border-inline-start: 1px solid var(--qd-border); }
  dt { color: var(--qd-text-secondary); }
  dd {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px var(--qd-space-2);
    margin: var(--qd-space-1) 0 0;
  }
  strong {
    color: var(--qd-heading);
    font-size: 22px;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }
  small { font-size: 12px; color: var(--qd-text-muted); }
}

.toolbar {
  justify-content: space-between;
  margin-bottom: var(--qd-space-3);
  color: var(--qd-text-secondary);
  ::v-deep .ant-checkbox-wrapper { color: inherit; }
}

.toolbar-search {
  flex: 0 1 320px;
  ::v-deep .ant-input::placeholder { color: var(--qd-text-muted); }
}

.skill-tabs ::v-deep {
  .ant-tabs-bar { border-color: var(--qd-border); }
  .ant-tabs-tab { color: var(--qd-text-secondary); }
  .ant-input, .ant-select-selection {
    background: var(--qd-surface);
    color: var(--qd-text);
    border-color: var(--qd-border-strong);
  }
  .skill-builtin {
    background: var(--qd-surface-subtle);
    border-color: var(--qd-border-strong);
    color: var(--qd-text-secondary);
  }
}

body.light .skill-tabs ::v-deep .ant-tag-blue { color: #1554a1; }

.skill-name {
  display: flex;
  align-items: center;
  gap: 12px;
  overflow-wrap: anywhere;

  i {
    color: var(--primary-text);
    font-size: 17px;
  }
  > div { min-width: 0; }
  strong, span { display: block; }
  span {
    margin-top: 2px;
    color: var(--qd-text-muted);
    font-size: 12px;
  }
}

.danger-link { color: var(--qd-negative) !important; }

.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(~"min(265px, 100%)", 1fr));
  gap: var(--qd-space-3);
}

.tool-card,
.install-panel,
.install-rules {
  padding: var(--qd-space-4);
  border: 1px solid var(--qd-border);
  border-radius: var(--qd-radius);
  min-width: 0;
  overflow-wrap: anywhere;

  p { color: var(--qd-text-secondary); }
  strong, h3 { color: var(--qd-heading); }
}

.tool-card-head,
.tool-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.tool-card-head {
  margin-bottom: var(--qd-space-2);
  .ant-tag { margin: 0; }
}

.tool-meta {
  flex-wrap: wrap;
  color: var(--qd-text-muted);
  font-size: 12px;
}

.safety-note {
  margin-top: var(--qd-space-3);
  padding: 10px;
  border-radius: var(--qd-radius-sm);
  background: var(--qd-surface-subtle);
  color: var(--qd-text-secondary);
  font-size: 12px;
}

.install-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(255px, 32%);
  align-items: start;
  gap: var(--qd-space-4);
}

.manifest-editor { font-family: Consolas, Monaco, monospace; }

.install-actions {
  justify-content: flex-end;
  margin-top: var(--qd-space-3);
}

.install-rules {
  background: var(--qd-surface-subtle);
  ul { margin: 0; padding-inline-start: 18px; }
  li {
    margin-top: 10px;
    color: var(--qd-text-secondary);
  }
}

.detail-content pre {
  max-height: 260px;
  overflow: auto;
  margin-top: 12px;
  padding: 12px;
  border-radius: var(--qd-radius-sm);
  background: var(--qd-surface-subtle);
  color: var(--qd-text);
}

@container (min-width: 621px) and (max-width: 810px) {
  .skill-metric { padding-inline: var(--qd-space-3); }
  .skill-metric small { width: 100%; }
}

@container (max-width: 740px) {
  .install-layout { grid-template-columns: 1fr; }
}

@container (max-width: 620px) {
  .skill-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: var(--qd-space-4);
  }
  .skill-metric:nth-child(odd) { border-inline-start: 0; }
}

@container (max-width: 540px) {
  .skill-heading p { margin-inline-start: 0; }
  .page-actions { width: 100%; }
  .page-actions .ant-btn { flex: 1 1 auto; }
  .skill-metric { padding-inline: var(--qd-space-3); }
  .skill-metric small { width: 100%; }
  .toolbar-search { flex-basis: 100%; }
}
</style>

<style lang="less">

body.dark .ai-skill-modal {
  .ant-modal-content,
  .ant-modal-header,
  .ant-modal-body {
    background: #121212;
    color: rgba(255, 255, 255, 0.86);
  }

  .ant-modal-header,
  .ant-modal-footer,
  .ant-descriptions-bordered .ant-descriptions-item-label,
  .ant-descriptions-bordered .ant-descriptions-item-content {
    border-color: rgba(255, 255, 255, 0.1);
  }

  .ant-modal-title,
  .detail-content h4 {
    color: rgba(255, 255, 255, 0.9);
  }

  .ant-modal-close {
    color: rgba(255, 255, 255, 0.56);
  }

  .ant-modal-close:hover {
    color: rgba(255, 255, 255, 0.88);
  }

  .ant-descriptions-view {
    border-color: rgba(255, 255, 255, 0.1);
  }

  .ant-descriptions-bordered .ant-descriptions-item-label {
    background: #161616;
    color: rgba(255, 255, 255, 0.6);
  }

  .ant-descriptions-bordered .ant-descriptions-item-content {
    background: #121212;
    color: rgba(255, 255, 255, 0.84);
  }
}
</style>
