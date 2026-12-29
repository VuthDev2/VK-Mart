import { describe, expect, it } from 'vitest';
import { HttpException } from '@nestjs/common';
import { LoginThrottle } from './login-throttle';

describe('LoginThrottle', () => {
  it('allows normal login attempts', () => {
    const throttle = new LoginThrottle();
    expect(() => throttle.assertAllowed('ip:admin')).not.toThrow();
    throttle.recordFailure('ip:admin');
    expect(() => throttle.assertAllowed('ip:admin')).not.toThrow();
  });

  it('blocks after 8 failures for the same key', () => {
    const throttle = new LoginThrottle();
    for (let i = 0; i < 8; i++) {
      throttle.assertAllowed('ip:admin');
      throttle.recordFailure('ip:admin');
    }
    let error: unknown;
    try { throttle.assertAllowed('ip:admin'); } catch (e) { error = e; }
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
  });

  it('keeps other usernames and IPs separate', () => {
    const throttle = new LoginThrottle();
    for (let i = 0; i < 8; i++) throttle.recordFailure('ip:admin');
    expect(() => throttle.assertAllowed('ip:other')).not.toThrow();
    expect(() => throttle.assertAllowed('other-ip:admin')).not.toThrow();
  });

  it('clears failures after a successful login', () => {
    const throttle = new LoginThrottle();
    for (let i = 0; i < 8; i++) throttle.recordFailure('ip:admin');
    throttle.reset('ip:admin');
    expect(() => throttle.assertAllowed('ip:admin')).not.toThrow();
  });
});
