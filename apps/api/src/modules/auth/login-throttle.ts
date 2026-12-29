import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 5000;

/**
 * Small in-memory login throttle: after MAX_FAILURES failed tries for the same
 * IP + username within WINDOW_MS, login is blocked until the window ends.
 * This works for one API instance; use a shared store if you run several.
 */
@Injectable()
export class LoginThrottle {
  private attempts = new Map<string, { count: number; resetAt: number }>();

  assertAllowed(key: string) {
    const entry = this.attempts.get(key);
    if (!entry) return;
    if (Date.now() >= entry.resetAt) { this.attempts.delete(key); return; }
    if (entry.count >= MAX_FAILURES) {
      const minutes = Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 60000));
      throw new HttpException(`Too many failed login attempts. Try again in ${minutes} minute(s).`, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  recordFailure(key: string) {
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (!entry || now >= entry.resetAt) {
      this.attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    } else {
      entry.count += 1;
    }
    if (this.attempts.size > MAX_KEYS) {
      for (const [k, v] of this.attempts) if (now >= v.resetAt) this.attempts.delete(k);
    }
  }

  reset(key: string) {
    this.attempts.delete(key);
  }
}
