import request from '@/utils/request'
import { submitOrderOnce } from '@/utils/orderSubmission'

/**
 * Unified broker API client.
 *
 * Wraps all stock broker REST APIs behind one shape:
 *
 *   broker.<id>.status()
 *   broker.<id>.connect(payload)
 *   broker.<id>.disconnect()
 *   broker.<id>.account()
 *   broker.<id>.positions()
 *   broker.<id>.orders()
 *   broker.<id>.tradeHistory()
 *   broker.<id>.placeOrder(payload)
 *   broker.<id>.cancelOrder(id)
 *   broker.<id>.quote(symbol, params)
 *
 * Per-user multi-tenancy is handled server-side via BrokerSessionRegistry,
 * so callers do not pass a user id — the auth token determines isolation.
 */

const ENDPOINTS = {
  ibkr: {
    status: '/api/ibkr/status',
    connect: '/api/ibkr/connect',
    disconnect: '/api/ibkr/disconnect',
    account: '/api/ibkr/account',
    positions: '/api/ibkr/positions',
    orders: '/api/ibkr/orders',
    fills: '/api/ibkr/fills',
    order: '/api/ibkr/order',
    quote: '/api/ibkr/quote'
  },
  alpaca: {
    status: '/api/alpaca/status',
    connect: '/api/alpaca/connect',
    disconnect: '/api/alpaca/disconnect',
    account: '/api/alpaca/account',
    positions: '/api/alpaca/positions',
    orders: '/api/alpaca/orders',
    fills: '/api/alpaca/fills',
    order: '/api/alpaca/order',
    quote: '/api/alpaca/quote'
  },
  tiger: {
    accounts: '/api/tiger/accounts',
    status: '/api/tiger/status',
    connect: '/api/tiger/connect',
    disconnect: '/api/tiger/disconnect',
    account: '/api/tiger/account',
    positions: '/api/tiger/positions',
    orders: '/api/tiger/orders',
    fills: '/api/tiger/fills',
    order: '/api/tiger/order'
  },
  forthright: Object.fromEntries(['accounts', 'status', 'connect', 'disconnect', 'account', 'positions', 'orders', 'fills', 'order'].map(path => [path, `/api/forthright/${path}`])),
  webull: {
    accounts: '/api/webull/accounts',
    status: '/api/webull/status',
    connect: '/api/webull/connect',
    disconnect: '/api/webull/disconnect',
    account: '/api/webull/account',
    positions: '/api/webull/positions',
    orders: '/api/webull/orders',
    fills: '/api/webull/fills',
    order: '/api/webull/order'
  },
  futu: {
    accounts: '/api/futu/accounts',
    status: '/api/futu/status',
    connect: '/api/futu/connect',
    disconnect: '/api/futu/disconnect',
    account: '/api/futu/account',
    positions: '/api/futu/positions',
    orders: '/api/futu/orders',
    order: '/api/futu/order',
    quote: '/api/futu/quote'
  }
}

function makeBrokerClient (id) {
  const ep = ENDPOINTS[id]
  if (!ep) throw new Error(`Unknown broker: ${id}`)

  return {
    id,
    forthrightRequest (method, data) {
      const url = '/api/forthright/' + method
      if (['strategy-orders', 'restrictions', 'order-book'].includes(method)) return request({ url, method: 'get', params: data })
      if (method === 'preview') return request({ url, method: 'post', data })
      if (!['amend', 'strategy-orders/cancel'].includes(method)) throw new Error('brokerAccounts.invalidOrder')
      return submitOrderOnce(url, data, (payload, headers) => request({ url, method: 'post', data: payload, headers }))
    },
    authorization (params = {}) {
      return request({ url: `/api/${id}/authorization`, method: 'get', params })
    },
    unlock (data = {}) {
      return request({ url: `/api/${id}/unlock`, method: 'post', data })
    },
    closePosition (data) {
      return request({ url: `/api/${id}/close-position`, method: 'post', data })
    },
    contracts (params = {}) {
      return request({ url: `/api/${id}/contracts`, method: 'get', params })
    },
    instrumentRules (params = {}) {
      return request({ url: `/api/${id}/instrument-rules`, method: 'get', params })
    },
    accounts () {
      return request({ url: ep.accounts || `/api/${id}/accounts`, method: 'get' })
    },
    status (params = {}) {
      return request({ url: ep.status, method: 'get', params })
    },
    connect (data = {}) {
      return request({ url: ep.connect, method: 'post', data })
    },
    disconnect (data = {}) {
      return request({ url: ep.disconnect, method: 'post', data })
    },
    account (params = {}) {
      return request({ url: ep.account, method: 'get', params })
    },
    positions (params = {}) {
      return request({ url: ep.positions, method: 'get', params })
    },
    orders (params = {}) {
      return request({ url: ep.orders, method: 'get', params })
    },
    tradeHistory (params = {}) {
      return request({ url: ep.fills || ep.orders, method: 'get', params })
    },
    placeOrder (data = {}) {
      return submitOrderOnce(ep.order, data, (payload, headers) => request({ url: ep.order, method: 'post', data: payload, headers }))
    },
    cancelOrder (orderId, params = {}) {
      const url = `${ep.order}/${encodeURIComponent(orderId)}`
      return request({ url, method: 'delete', params })
    },
    quote (symbol, params = {}) {
      if (id === 'alpaca') {
        return request({ url: `${ep.quote}/${encodeURIComponent(symbol)}`, method: 'get', params })
      }
      return request({ url: ep.quote, method: 'get', params: { ...params, symbol } })
    }
  }
}

export const broker = {
  ibkr: makeBrokerClient('ibkr'),
  alpaca: makeBrokerClient('alpaca'),
  tiger: makeBrokerClient('tiger'),
  forthright: makeBrokerClient('forthright'),
  webull: makeBrokerClient('webull'),
  futu: makeBrokerClient('futu')
}

export const BROKER_IDS = ['alpaca', 'forthright', 'tiger', 'webull', 'futu', 'ibkr']

/**
 * Static descriptor for each broker (logo color, market focus, connect form
 * schema). Keeps the page declarative and easy to extend with a 4th broker.
 */
export const BROKER_META = {
  forthright: { id: 'forthright', icon: 'stock', color: '#063184', accent: '#329f35', markets: ['USStock', 'HKStock', 'Futures'], badges: ['direct_openapi'], cloudFriendly: true },
  alpaca: {
    id: 'alpaca',
    icon: 'thunderbolt',
    color: '#1890ff',
    accent: '#722ed1',
    markets: ['USStock', 'Crypto'],
    badges: ['zero_commission', 'rest_api'],
    cloudFriendly: true
  },
  ibkr: {
    id: 'ibkr',
    icon: 'global',
    color: '#fa8c16',
    accent: '#d4380d',
    markets: ['USStock', 'Forex', 'Futures'],
    badges: ['tws_required', 'pro_features'],
    cloudFriendly: false
  },
  tiger: {
    id: 'tiger',
    icon: 'stock',
    color: '#ff6b00',
    accent: '#ff9a3c',
    markets: ['USStock', 'HKStock'],
    badges: ['direct_openapi', 'cloud_ready'],
    cloudFriendly: true
  },
  webull: {
    id: 'webull',
    icon: 'stock',
    color: '#2455f5',
    accent: '#18a0fb',
    markets: ['USStock'],
    badges: ['direct_openapi', 'sandbox_available'],
    cloudFriendly: true
  },
  futu: {
    id: 'futu',
    icon: 'stock',
    color: '#ff6a00',
    accent: '#ff9a3c',
    markets: ['HKStock', 'USStock'],
    badges: ['opend_required'],
    cloudFriendly: false
  }
}
