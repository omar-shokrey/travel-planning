import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BlogModule } from '../blog/blog.module';
import { HotelBookingsModule } from '../hotel-bookings/hotel-bookings.module';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { Report, ReportSchema } from './models/report.schema';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }]),
    BlogModule,
    // GEN-09: reviews (ReviewsService) are owned by the hotel-bookings module.
    HotelBookingsModule,
    ItinerariesModule,
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
