/**
 * Future-ready analytics event adapter (PRD Section 16).
 * Version 1 emits no external network calls and collects no PII.
 */
export type AnalyticsEventName =
  | 'page_view'
  | 'category_select'
  | 'product_view'
  | 'search'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'wishlist_toggle'
  | 'product_rating'
  | 'whatsapp_click'
  | 'demo_checkout_complete';

export interface AnalyticsPayload {
  [key: string]: string | number | boolean | undefined;
}

export function trackEvent(event: AnalyticsEventName, payload?: AnalyticsPayload): void {
  if (import.meta.env.DEV) {
    console.debug(`[Demo Analytics] ${event}`, payload ?? {});
  }
}
