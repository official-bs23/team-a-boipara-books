import { Module } from '@nestjs/common';
import { StallService } from './stall.service';

@Module({ providers: [StallService], exports: [StallService] })
export class RosterModule {}
