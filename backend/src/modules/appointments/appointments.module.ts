import { Module } from '@nestjs/common';
import { AppointmentConflictsService } from './appointment-conflicts.service';

@Module({
  providers: [AppointmentConflictsService],
  exports: [AppointmentConflictsService],
})
export class AppointmentsModule {}
