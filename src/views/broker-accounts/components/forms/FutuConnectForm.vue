<template>
  <a-form layout="vertical" class="broker-form">
    <a-form-item :label="$t('brokerAccounts.accountName')">
      <a-input v-model="form.name" :max-length="100" :disabled="disabled" :placeholder="$t('brokerAccounts.accountNameHint')" />
    </a-form-item>
    <a-row :gutter="12">
      <a-col :xs="24" :md="14">
        <a-form-item :label="$t('brokerAccounts.futu.host')">
          <a-input v-model="form.host" :disabled="disabled" :placeholder="$t('brokerAccounts.futu.hostPh')" autocomplete="off" />
        </a-form-item>
      </a-col>
      <a-col :xs="24" :md="10">
        <a-form-item :label="$t('brokerAccounts.futu.port')">
          <a-input-number v-model="form.port" :disabled="disabled" :min="1" :max="65535" style="width: 100%" />
        </a-form-item>
      </a-col>
    </a-row>
    <div class="field-hint">{{ $t('brokerAccounts.futu.dockerHint') }}</div>
    <a-row :gutter="12">
      <a-col :xs="24" :md="12">
        <a-form-item :label="$t('brokerAccounts.futu.environment')">
          <a-radio-group v-model="form.tradeEnv" button-style="solid" :disabled="disabled" class="square-radio-group">
            <a-radio-button value="demo">{{ $t('brokerAccounts.futu.demo') }}</a-radio-button>
            <a-radio-button value="live">{{ $t('brokerAccounts.futu.live') }}</a-radio-button>
          </a-radio-group>
        </a-form-item>
      </a-col>
      <a-col :xs="24" :md="12">
        <a-form-item :label="$t('brokerAccounts.futu.market')">
          <a-radio-group v-model="form.tradeMarket" button-style="solid" :disabled="disabled" class="square-radio-group">
            <a-radio-button value="HK">{{ $t('brokerAccounts.market.HKStock') }}</a-radio-button>
            <a-radio-button value="US">{{ $t('brokerAccounts.market.USStock') }}</a-radio-button>
          </a-radio-group>
        </a-form-item>
      </a-col>
    </a-row>
    <a-row :gutter="12">
      <a-col :xs="24" :md="12">
        <a-form-item :label="$t('brokerAccounts.futu.securityFirm')">
          <a-select v-model="form.securityFirm" :disabled="disabled">
            <a-select-option v-for="firm in securityFirms" :key="firm" :value="firm">{{ firm }}</a-select-option>
          </a-select>
        </a-form-item>
      </a-col>
      <a-col :xs="24" :md="12">
        <a-form-item :label="$t('brokerAccounts.futu.accIdOptional')">
          <a-input v-model="form.accId" :disabled="disabled" :placeholder="$t('brokerAccounts.futu.accIdPh')" autocomplete="off" />
        </a-form-item>
      </a-col>
    </a-row>
    <a-form-item :label="$t('brokerAccounts.futu.unlockPasswordOptional')">
      <a-input-password
        v-model="form.unlockPassword"
        :disabled="disabled"
        :placeholder="$t('brokerAccounts.futu.unlockPasswordPh')"
        autocomplete="new-password"
      />
      <div class="field-hint">{{ $t('brokerAccounts.futu.unlockPasswordHint') }}</div>
    </a-form-item>
    <div class="form-actions">
      <a-button type="primary" :loading="loading" :disabled="!canSubmit || disabled" @click="submit">
        <a-icon type="link" /> {{ $t('brokerAccounts.connect') }}
      </a-button>
    </div>
  </a-form>
</template>

<script>
const SECURITY_FIRMS = ['FUTUSECURITIES', 'FUTUINC', 'FUTUSG', 'FUTUAU', 'FUTUMY', 'FUTUJP', 'FUTUCA']

export default {
  name: 'FutuConnectForm',
  props: {
    broker: { type: Object, required: true },
    disabled: { type: Boolean, default: false },
    loading: { type: Boolean, default: false }
  },
  data () {
    return {
      securityFirms: SECURITY_FIRMS,
      form: {
        name: '',
        host: '127.0.0.1',
        port: 11111,
        tradeEnv: 'demo',
        tradeMarket: 'HK',
        securityFirm: 'FUTUSECURITIES',
        accId: '',
        unlockPassword: ''
      }
    }
  },
  computed: {
    canSubmit () {
      return !!(String(this.form.host || '').trim() && Number(this.form.port) > 0)
    }
  },
  methods: {
    submit () {
      if (!this.canSubmit) return
      const accId = String(this.form.accId || '').trim()
      this.$emit('submit', {
        name: this.form.name.trim(),
        host: this.form.host.trim(),
        port: Number(this.form.port),
        trade_env: this.form.tradeEnv,
        trade_market: this.form.tradeMarket,
        security_firm: this.form.securityFirm,
        acc_id: accId ? Number(accId) : 0,
        unlock_password: this.form.unlockPassword
      })
    }
  }
}
</script>

<style lang="less" scoped>
.broker-form { ::v-deep .ant-form-item-label > label { font-size: 12px; color: #595959; } }
.form-actions { display: flex; justify-content: flex-end; }
.field-hint { margin: -8px 0 16px; color: #8c8c8c; font-size: 12px; line-height: 1.5; }
.square-radio-group ::v-deep .ant-radio-button-wrapper { border-radius: 0 !important; }
</style>
