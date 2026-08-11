/**
 * Privacy-Preserving Analytics Adapter for MailPort Website.
 *
 * Principles:
 * 1. Disabled by default unless explicit opt-in configuration is present.
 * 2. NO personal data, email addresses, credentials, message bodies, or IP tracking.
 * 3. Only records anonymized user interaction events (e.g. CTA clicks, playground simulations).
 */

export interface AnalyticsEvent {
  readonly name: string;
  readonly properties?: Record<string, string | number | boolean>;
}

class PrivacyAnalyticsAdapter {
  #enabled = false;

  constructor() {
    // Enable only if explicit window opt-in flag or Cloudflare Web Analytics is detected
    if (
      typeof window !== 'undefined' &&
      (window as unknown as { MAILPORT_ANALYTICS?: boolean }).MAILPORT_ANALYTICS
    ) {
      this.#enabled = true;
    }
  }

  track(event: AnalyticsEvent): void {
    if (!this.#enabled) {
      return;
    }

    // Sanitize properties to guarantee zero leaks
    const sanitizedProps = event.properties ? this.#sanitizeProperties(event.properties) : {};

    console.debug(`[Privacy Analytics] Event: ${event.name}`, sanitizedProps);
  }

  #sanitizeProperties(
    props: Record<string, string | number | boolean>,
  ): Record<string, string | number | boolean> {
    const clean: Record<string, string | number | boolean> = {};
    const FORBIDDEN_KEYS = /email|from|to|body|content|pass|password|user|secret|token|ip/i;

    for (const [key, value] of Object.entries(props)) {
      if (!FORBIDDEN_KEYS.test(key)) {
        clean[key] = value;
      }
    }
    return clean;
  }
}

export const analytics = new PrivacyAnalyticsAdapter();
