import { Agent } from '@newrelic/browser-agent/loaders/agent'
import { Ajax } from '@newrelic/browser-agent/features/ajax'
import { GenericEvents } from '@newrelic/browser-agent/features/generic_events'
import { JSErrors } from '@newrelic/browser-agent/features/jserrors'
import { Metrics } from '@newrelic/browser-agent/features/metrics'
import { PageViewEvent } from '@newrelic/browser-agent/features/page_view_event'
import { PageViewTiming } from '@newrelic/browser-agent/features/page_view_timing'

export function createAgent(env) {
  const licenseKey = env.VITE_NEW_RELIC_LICENSE_KEY
  const applicationID = env.VITE_NEW_RELIC_APP_ID
  const accountID = env.VITE_NEW_RELIC_ACCOUNT_ID
  const beacon = env.VITE_NEW_RELIC_BEACON || 'bam.nr-data.net'
  return new Agent({
    // rekaman layar dan jejak klik sengaja tidak dipasang
    features: [Ajax, GenericEvents, JSErrors, Metrics, PageViewEvent, PageViewTiming],
    init: {
      privacy: { cookies_enabled: false },
      user_actions: { enabled: false },
      distributed_tracing: { enabled: false },
      ajax: { deny_list: [beacon] },
    },
    info: { beacon, errorBeacon: beacon, licenseKey, applicationID, sa: 1 },
    loader_config: { accountID, trustKey: accountID, agentID: applicationID, licenseKey, applicationID },
  })
}
