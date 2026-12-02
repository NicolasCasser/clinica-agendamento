import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { Patient } from '../patients/entities/patient.entity';
import { Professional } from '../professionals/entities/professional.entity';
import { AppointmentConflictsService } from './appointment-conflicts.service';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { Appointment } from './entities/appointment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Appointment, Patient, Professional]),
    AuditModule,
  ],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, AppointmentConflictsService],
  exports: [AppointmentConflictsService],
})
export class AppointmentsModule {}
