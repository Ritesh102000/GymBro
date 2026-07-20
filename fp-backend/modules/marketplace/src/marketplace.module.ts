import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { PackageController } from './package.controller';
import { PackageService } from './package.service';
import { ScheduleChangeController } from './schedule-change.controller';
import { ScheduleChangeService } from './schedule-change.service';
import { SchedulingController } from './scheduling.controller';
import { SchedulingService } from './scheduling.service';

@Module({
  controllers: [
    CatalogController,
    SchedulingController,
    BookingController,
    PaymentController,
    PackageController,
    ScheduleChangeController,
  ],
  providers: [
    CatalogService,
    SchedulingService,
    BookingService,
    PaymentService,
    PackageService,
    ScheduleChangeService,
  ],
  exports: [
    CatalogService,
    SchedulingService,
    BookingService,
    PaymentService,
    PackageService,
    ScheduleChangeService,
  ],
})
export class MarketplaceModule {}
