import { Injectable } from '@nestjs/common';
import { Tx } from '../database/database';
import { CustomerType } from '../database/schema';

/** Who takes an enquiry that comes in at the book fair stall. */
@Injectable()
export class StallService {
  /** The salesperson to give it to, or null when it must wait. Until the roster is built, it always waits. */
  async pickOwner(_tx: Tx, _customerType: CustomerType): Promise<string | null> {
    return null;
  }
}
