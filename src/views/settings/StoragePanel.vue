<template>
  <section class="storage">
    <header>
      <strong>{{ $t('runTools.storageTitle') }}</strong>
      <a-button :loading="busy" @click="load">{{ $t('common.refresh') }}</a-button>
    </header>
    <a-alert v-if="error" :message="error" type="error" show-icon />
    <template v-if="report">
      <div class="metrics">
        <div>{{ $t('runTools.storageSize') }}<strong>{{ size(report.bytes) }}</strong></div>
        <div v-for="day in [7, 30]" :key="day">
          {{ $t('runTools.storageTrend', { day }) }}<strong>{{ size(report.growth[day]) }}</strong>
        </div>
        <div>{{ $t('runTools.storageEstimate') }}<strong>{{ size(estimate) }}</strong></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th v-for="key in columns" :key="key">{{ $t('runTools.' + key) }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="row in report.tables" :key="row.name">
              <td>{{ row.name }}</td><td>{{ size(row.bytes) }}</td><td>{{ size(row.indexes) }}</td>
              <td>{{ row.dead.toLocaleString() }}</td><td>{{ time(row.last_autovacuum) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <header>
        <label><a-switch v-model="policy.enabled" /> {{ $t('runTools.storageAuto') }}</label>
        <small v-if="report.last">
          {{ time(report.last.recorded_at) }} · {{ $t('runTools.storage' + report.last.stats.status) }}
          <span v-if="processed"> · {{ processed.toLocaleString() }}</span>
        </small>
      </header>
      <p>{{ $t('runTools.storageHint') }}</p>
      <div class="rules">
        <label v-for="key in rules" :key="key">
          {{ $t('runTools.retention_' + key) }}
          <a-input-number v-model="policy[key]" :min="key === 'temporary' ? 0 : 1" :max="3650" :precision="0" />
        </label>
      </div>
      <a-button type="primary" :loading="busy" @click="save">{{ $t('common.save') }}</a-button>
    </template>
  </section>
</template>

<script>
import { getStorageOverview, saveStoragePolicy } from '@/api/settings'

export default {
  name: 'StoragePanel',
  data () {
    return {
      report: null,
      policy: {},
      busy: false,
      error: '',
      columns: ['storageTable', 'storageSize', 'storageIndex', 'storageDead', 'storageVacuum']
    }
  },
  computed: {
    rules () { return Object.keys(this.report.estimates) },
    estimate () { return Object.values(this.report.estimates).reduce((sum, value) => sum + value, 0) },
    processed () { return Object.values(this.report.last.stats.rows).reduce((sum, value) => sum + Math.max(0, value), 0) }
  },
  mounted () { this.load() },
  methods: {
    time (value) { return value ? new Date(value).toLocaleString() : '—' },
    size (value) {
      if (value == null) return '—'
      const scale = Math.min(4, Math.floor(Math.log2(Math.max(1, Math.abs(value))) / 10))
      return (value / 1024 ** scale).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + ['B', 'KiB', 'MiB', 'GiB', 'TiB'][scale]
    },
    async load () {
      this.busy = true
      this.error = ''
      try {
        const res = await getStorageOverview()
        if (res.code !== 1) throw new Error()
        this.report = res.data
        this.policy = { ...res.data.policy }
      } catch {
        this.error = this.$t('runTools.storageError')
      } finally { this.busy = false }
    },
    async save () {
      this.busy = true
      try {
        const res = await saveStoragePolicy(this.policy)
        if (res.code !== 1) throw new Error()
        this.$message.success(this.$t('settings.saveSuccess'))
        await this.load()
      } catch {
        this.$message.error(this.$t('settings.saveFailed'))
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.storage { color: var(--qd-text); font-variant-numeric: tabular-nums; }
header, .rules label { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
header { margin: 16px 0; }
.metrics, .rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 20px; }
.metrics div { padding: 16px; border: 1px solid var(--qd-border); border-radius: 8px; }
.metrics strong { display: block; font-size: 20px; color: var(--qd-heading); }
.table-wrap { overflow-x: auto; }
table { width: 100%; white-space: nowrap; }
th, td { text-align: right; padding: 8px; border-bottom: 1px solid var(--qd-border); }
th:first-child, td:first-child { text-align: left; }
</style>
