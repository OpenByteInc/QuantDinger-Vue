import request from '@/utils/request'
import fallbackCover from '@/assets/marketplace/indicator-preview-default.svg'
import '@/styles/indicator-preview.less'
import { createIndicatorPreviewDirective } from './indicatorPreviewDirective.mjs'

export default createIndicatorPreviewDirective((url, signal) => request({
  url, method: 'get', responseType: 'blob', timeout: 10000, signal
}), fallbackCover)
