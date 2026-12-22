import { Request } from 'express';
import { Ctx } from './context';

/** Express request with the values this API attaches. */
export interface ApiRequest extends Request {
  ctx?: Ctx;
  requestId?: string;
}
