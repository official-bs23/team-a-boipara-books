import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/** Hashes with argon2id; the password itself is never stored or logged. */
@Injectable()
export class PasswordService {
  private noOneHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  /** Without a hash (unknown email) it still does the work, so the answer takes as long as a wrong password. */
  async verify(hash: string | undefined, password: string): Promise<boolean> {
    this.noOneHash ??= this.hash('no-one-signs-in-with-this');
    const matches = await argon2.verify(hash ?? (await this.noOneHash), password).catch(() => false);
    return matches && hash !== undefined;
  }
}
