import request from '@/utils/request'
import { createIndicatorPreviewDirective } from './indicatorPreviewDirective.mjs'

export default createIndicatorPreviewDirective((url, signal) => request({
  url, method: 'get', responseType: 'blob', signal
}))
