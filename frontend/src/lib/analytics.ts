import posthog from 'posthog-js';

export const analytics = {
  login: (email: string) =>
    posthog.capture('login', { email }),
  featureUsed: (featureName: string) =>
    posthog.capture('feature_used', { feature_name: featureName }),
  upgradeClicked: (source: string) =>
    posthog.capture('upgrade_clicked', { source }),
  subscriptionStarted: () =>
    posthog.capture('subscription_started'),
  identify: (userId: number, email: string) =>
    posthog.identify(String(userId), { email }),
  bereavementModuleViewed: () =>
    posthog.capture('bereavement_module_viewed'),
  estateChecklistDownloaded: () =>
    posthog.capture('estate_checklist_downloaded'),
  griefResourceClicked: (resourceName: string) =>
    posthog.capture('grief_resource_clicked', { resource_name: resourceName }),
  careRecordArchived: () =>
    posthog.capture('care_record_archived'),
};
