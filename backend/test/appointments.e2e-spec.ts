import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApplication } from './../src/app.setup';
import { BCRYPT_SALT_ROUNDS } from './../src/common/constants/security.constants';
import { AppointmentStatus } from './../src/common/enums/appointment-status.enum';
import { AuditAction } from './../src/common/enums/audit-action.enum';
import { UserRole } from './../src/common/enums/user-role.enum';
import { AuditLog } from './../src/modules/audit/entities/audit-log.entity';
import { Patient } from './../src/modules/patients/entities/patient.entity';
import { Professional } from './../src/modules/professionals/entities/professional.entity';
import { Session } from './../src/modules/sessions/entities/session.entity';
import { User } from './../src/modules/users/entities/user.entity';

const RUN_ID = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const PASSWORD = 'AgendaE2e123';

const ADMIN_EMAIL = `admin.agenda.${RUN_ID}@clinica.example`;
const RECEPTIONIST_EMAIL = `recepcao.agenda.${RUN_ID}@clinica.example`;
const PROFESSIONAL_ONE_EMAIL = `prof.agenda.um.${RUN_ID}@clinica.example`;
const PROFESSIONAL_TWO_EMAIL = `prof.agenda.dois.${RUN_ID}@clinica.example`;

const PATIENT_ONE_PHONE = `53${String(Date.now()).slice(-9)}`;
const PATIENT_TWO_PHONE = `54${String(Date.now() + 1).slice(-9)}`;

const MONDAY_SLOT = '2030-01-07T10:00:00-03:00';
const MONDAY_OVERLAP_SLOT = '2030-01-07T10:00:00-03:00';
const MONDAY_MISALIGNED_SLOT = '2030-01-07T10:15:00-03:00';
const MONDAY_ADJACENT_SLOT = '2030-01-07T10:30:00-03:00';
const MONDAY_NEXT_SLOT = '2030-01-07T11:00:00-03:00';
const MONDAY_OUTSIDE_SLOT = '2030-01-07T12:00:00-03:00';
const MONDAY_BLOCKED_SLOT = '2030-01-07T09:00:00-03:00';
const PROFESSIONAL_TWO_SLOT = '2030-01-07T13:00:00-03:00';
const TUESDAY_SLOT = '2030-01-08T08:00:00-03:00';
const PAST_SLOT = '2020-01-07T10:00:00-03:00';

interface LoginBody {
  accessToken: string;
}

interface ProfessionalBody {
  id: string;
  userId: string | null;
  name: string;
  defaultAppointmentDurationMinutes: number;
  isActive: boolean;
  version: number;
}

interface PatientBody {
  id: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  version: number;
}

interface PatientCreationBody {
  patient: PatientBody;
  duplicatePhoneWarning: boolean;
}

interface AppointmentBody {
  id: string;
  patientId: string;
  patientName: string;
  professionalId: string;
  professionalName: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  cancelledAt: string | null;
  cancelledByUserId: string | null;
  completedAt: string | null;
  completedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PaginatedAppointmentsBody {
  data: AppointmentBody[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

describe('Agendamentos (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let adminId: string;
  let receptionistId: string;
  let professionalOneUserId: string;
  let professionalTwoUserId: string;

  let adminToken: string;
  let receptionistToken: string;
  let professionalOneToken: string;
  let professionalTwoToken: string;

  let professionalOneId: string;
  let professionalTwoId: string;
  let patientOneId: string;
  let patientTwoId: string;

  let appointmentAId: string;
  let appointmentBId: string;
  let appointmentDId: string;
  let concurrentAppointmentId: string;

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    return (response.body as LoginBody).accessToken;
  }

  function createAppointmentRequest(
    token: string,
    patientId: string,
    professionalId: string,
    startAt: string,
  ) {
    return request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ patientId, professionalId, startAt });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApplication(app);
    await app.init();

    dataSource = app.get(DataSource);

    const passwordHash = await bcrypt.hash(PASSWORD, BCRYPT_SALT_ROUNDS);
    const userRepository = dataSource.getRepository(User);

    const admin = await userRepository.save(
      userRepository.create({
        name: 'Admin Agenda',
        email: ADMIN_EMAIL,
        passwordHash,
        role: UserRole.Administrator,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const receptionist = await userRepository.save(
      userRepository.create({
        name: 'Recepção Agenda',
        email: RECEPTIONIST_EMAIL,
        passwordHash,
        role: UserRole.Receptionist,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const professionalOneUser = await userRepository.save(
      userRepository.create({
        name: 'Profissional Um Agenda',
        email: PROFESSIONAL_ONE_EMAIL,
        passwordHash,
        role: UserRole.Professional,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const professionalTwoUser = await userRepository.save(
      userRepository.create({
        name: 'Profissional Dois Agenda',
        email: PROFESSIONAL_TWO_EMAIL,
        passwordHash,
        role: UserRole.Professional,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );

    adminId = admin.id;
    receptionistId = receptionist.id;
    professionalOneUserId = professionalOneUser.id;
    professionalTwoUserId = professionalTwoUser.id;

    adminToken = await login(ADMIN_EMAIL);
    receptionistToken = await login(RECEPTIONIST_EMAIL);
    professionalOneToken = await login(PROFESSIONAL_ONE_EMAIL);
    professionalTwoToken = await login(PROFESSIONAL_TWO_EMAIL);

    const professionalOne = await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Dra. Agenda ${RUN_ID}`,
        defaultAppointmentDurationMinutes: 30,
        userId: professionalOneUserId,
      })
      .expect(201);

    professionalOneId = (professionalOne.body as ProfessionalBody).id;

    const professionalTwo = await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Dr. Agenda ${RUN_ID}`,
        defaultAppointmentDurationMinutes: 60,
        userId: professionalTwoUserId,
      })
      .expect(201);

    professionalTwoId = (professionalTwo.body as ProfessionalBody).id;

    const patientOne = await request(app.getHttpServer())
      .post('/api/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: `Paciente Agenda Um ${RUN_ID}`,
        phone: PATIENT_ONE_PHONE,
      })
      .expect(201);

    patientOneId = (patientOne.body as PatientCreationBody).patient.id;

    const patientTwo = await request(app.getHttpServer())
      .post('/api/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: `Paciente Agenda Dois ${RUN_ID}`,
        phone: PATIENT_TWO_PHONE,
      })
      .expect(201);

    patientTwoId = (patientTwo.body as PatientCreationBody).patient.id;

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ weekday: 'monday', startTime: '08:00', endTime: '12:00' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ weekday: 'tuesday', startTime: '08:00', endTime: '12:00' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalTwoId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ weekday: 'monday', startTime: '13:00', endTime: '18:00' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/blocks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        startAt: '2030-01-07T09:00:00-03:00',
        endAt: '2030-01-07T10:00:00-03:00',
      })
      .expect(201);
  });

  afterAll(async () => {
    const userIds = [
      adminId,
      receptionistId,
      professionalOneUserId,
      professionalTwoUserId,
    ];
    const professionalIds = [professionalOneId, professionalTwoId].filter(
      (id): id is string => Boolean(id),
    );
    const patientIds = [patientOneId, patientTwoId].filter((id): id is string =>
      Boolean(id),
    );
    const appointmentIds = [
      appointmentAId,
      appointmentBId,
      appointmentDId,
      concurrentAppointmentId,
    ].filter((id): id is string => Boolean(id));

    if (professionalIds.length > 0) {
      await dataSource.query(
        'DELETE FROM appointments WHERE professional_id = ANY($1::uuid[])',
        [professionalIds],
      );
      await dataSource.query(
        'DELETE FROM availability_blocks WHERE professional_id = ANY($1::uuid[])',
        [professionalIds],
      );
      await dataSource.query(
        'DELETE FROM recurring_availabilities WHERE professional_id = ANY($1::uuid[])',
        [professionalIds],
      );
      await dataSource
        .getRepository(Professional)
        .delete({ id: In(professionalIds) });
    }

    if (patientIds.length > 0) {
      await dataSource.getRepository(Patient).delete({ id: In(patientIds) });
    }

    const auditRepository = dataSource.getRepository(AuditLog);
    await auditRepository.delete({ userId: In(userIds) });
    if (appointmentIds.length > 0) {
      await auditRepository.delete({ affectedRecordId: In(appointmentIds) });
    }

    await dataSource.getRepository(Session).delete({ userId: In(userIds) });
    await dataSource.getRepository(User).delete({ id: In(userIds) });

    await app.close();
  });

  it('cria agendamento com término calculado e valida estados e disponibilidade', async () => {
    await createAppointmentRequest(
      professionalOneToken,
      patientOneId,
      professionalOneId,
      MONDAY_SLOT,
    ).expect(403);

    const created = await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_SLOT,
    ).expect(201);

    const appointment = created.body as AppointmentBody;

    appointmentAId = appointment.id;
    expect(appointment.status).toBe(AppointmentStatus.Scheduled);
    expect(appointment.patientName).toContain(RUN_ID);
    expect(appointment.professionalName).toContain(RUN_ID);
    expect(
      new Date(appointment.endAt).getTime() -
        new Date(appointment.startAt).getTime(),
    ).toBe(30 * 60_000);

    await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      PAST_SLOT,
    ).expect(400);

    const inactivePatient = await request(app.getHttpServer())
      .patch(`/api/patients/${patientTwoId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, version: 1 })
      .expect(200);

    expect((inactivePatient.body as PatientBody).version).toBe(2);

    await createAppointmentRequest(
      receptionistToken,
      patientTwoId,
      professionalOneId,
      MONDAY_NEXT_SLOT,
    ).expect(400);

    await request(app.getHttpServer())
      .patch(`/api/patients/${patientTwoId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true, version: 2 })
      .expect(200);

    const inactiveProfessional = await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalTwoId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, version: 1 })
      .expect(200);

    expect((inactiveProfessional.body as ProfessionalBody).version).toBe(2);

    await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalTwoId,
      PROFESSIONAL_TWO_SLOT,
    ).expect(400);

    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalTwoId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true, version: 2 })
      .expect(200);

    await createAppointmentRequest(
      adminToken,
      randomUUID(),
      professionalOneId,
      MONDAY_NEXT_SLOT,
    ).expect(404);

    await createAppointmentRequest(
      adminToken,
      patientOneId,
      randomUUID(),
      MONDAY_NEXT_SLOT,
    ).expect(404);

    const outsideAvailability = await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_OUTSIDE_SLOT,
    ).expect(409);

    expect(
      String((outsideAvailability.body as { message: unknown }).message),
    ).toContain('disponibilidade');

    const blocked = await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_BLOCKED_SLOT,
    ).expect(409);

    expect(String((blocked.body as { message: unknown }).message)).toContain(
      'bloqueado',
    );

    const misaligned = await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_MISALIGNED_SLOT,
    ).expect(400);

    expect(String((misaligned.body as { message: unknown }).message)).toContain(
      'intervalos',
    );

    await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_OVERLAP_SLOT,
    ).expect(409);

    const adjacent = await createAppointmentRequest(
      receptionistToken,
      patientOneId,
      professionalOneId,
      MONDAY_ADJACENT_SLOT,
    ).expect(201);

    appointmentBId = (adjacent.body as AppointmentBody).id;
  });

  it('consulta agendas com permissões, filtros e paginação', async () => {
    const professionalTwoAppointment = await createAppointmentRequest(
      adminToken,
      patientOneId,
      professionalTwoId,
      PROFESSIONAL_TWO_SLOT,
    ).expect(201);

    appointmentDId = (professionalTwoAppointment.body as AppointmentBody).id;

    const professionalOneAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(200);

    const professionalOneBody =
      professionalOneAgenda.body as PaginatedAppointmentsBody;

    expect(professionalOneBody.meta.pageSize).toBe(20);
    expect(professionalOneBody.meta.total).toBe(2);
    expect(
      professionalOneBody.data.every(
        (appointment) => appointment.professionalId === professionalOneId,
      ),
    ).toBe(true);

    const professionalTwoAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .set('Authorization', `Bearer ${professionalTwoToken}`)
      .expect(200);

    expect(
      (professionalTwoAgenda.body as PaginatedAppointmentsBody).meta.total,
    ).toBe(1);

    await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ professionalId: professionalTwoId })
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(403);

    const adminAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ search: RUN_ID })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((adminAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(3);

    const mondayAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ date: '2030-01-07', search: RUN_ID })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((mondayAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(3);

    const scheduledAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({
        date: '2030-01-07',
        status: AppointmentStatus.Scheduled,
        search: RUN_ID,
      })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((scheduledAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(
      3,
    );

    const patientSearch = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ search: RUN_ID })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((patientSearch.body as PaginatedAppointmentsBody).meta.total).toBe(
      3,
    );

    const professionalSearch = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ search: 'Dr. Agenda' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      (professionalSearch.body as PaginatedAppointmentsBody).meta.total,
    ).toBe(1);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentAId}`)
      .set('Authorization', `Bearer ${professionalTwoToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentAId}`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentAId}`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/appointments/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('impede sobreposição em criações concorrentes', async () => {
    const [first, second] = await Promise.all([
      createAppointmentRequest(
        receptionistToken,
        patientOneId,
        professionalOneId,
        TUESDAY_SLOT,
      ),
      createAppointmentRequest(
        receptionistToken,
        patientOneId,
        professionalOneId,
        TUESDAY_SLOT,
      ),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409]);

    const winner = first.status === 201 ? first : second;

    concurrentAppointmentId = (winner.body as AppointmentBody).id;

    const tuesdayAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ date: '2030-01-08', professionalId: professionalOneId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((tuesdayAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(
      1,
    );
  });

  it('aplica transições e permissões de cancelamento e conclusão', async () => {
    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/cancel`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/complete`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/complete`)
      .set('Authorization', `Bearer ${professionalTwoToken}`)
      .expect(403);

    const cancelled = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/cancel`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(200);

    const cancelledBody = cancelled.body as AppointmentBody;

    expect(cancelledBody.status).toBe(AppointmentStatus.Cancelled);
    expect(cancelledBody.cancelledAt).toEqual(expect.any(String));
    expect(cancelledBody.cancelledByUserId).toBe(receptionistId);
    expect(cancelledBody.completedAt).toBeNull();
    expect(cancelledBody.completedByUserId).toBeNull();

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentAId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    const completedByProfessional = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentBId}/complete`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(200);

    const professionalCompletion =
      completedByProfessional.body as AppointmentBody;

    expect(professionalCompletion.status).toBe(AppointmentStatus.Completed);
    expect(professionalCompletion.completedAt).toEqual(expect.any(String));
    expect(professionalCompletion.completedByUserId).toBe(
      professionalOneUserId,
    );
    expect(professionalCompletion.cancelledAt).toBeNull();

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentBId}/complete`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentDId}/complete`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(403);

    const completedByAdmin = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentDId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((completedByAdmin.body as AppointmentBody).completedByUserId).toBe(
      adminId,
    );

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentDId}/cancel`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(409);

    const cancelledAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({
        date: '2030-01-07',
        status: AppointmentStatus.Cancelled,
        search: RUN_ID,
      })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((cancelledAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(
      1,
    );

    const completedAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({
        date: '2030-01-07',
        status: AppointmentStatus.Completed,
        search: RUN_ID,
      })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect((completedAgenda.body as PaginatedAppointmentsBody).meta.total).toBe(
      2,
    );

    const professionalAgenda = await request(app.getHttpServer())
      .get('/api/appointments')
      .query({ date: '2030-01-07', professionalId: professionalOneId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      (professionalAgenda.body as PaginatedAppointmentsBody).meta.total,
    ).toBe(2);
  });

  it('registra auditoria de criação, cancelamento e conclusão', async () => {
    const auditRepository = dataSource.getRepository(AuditLog);
    const appointmentIds = [
      appointmentAId,
      appointmentBId,
      appointmentDId,
      concurrentAppointmentId,
    ];

    const createdCount = await auditRepository.count({
      where: {
        action: AuditAction.AppointmentCreated,
        affectedRecordId: In(appointmentIds),
      },
    });

    expect(createdCount).toBe(4);

    const cancelledAudit = await auditRepository.findOne({
      where: {
        action: AuditAction.AppointmentCancelled,
        affectedRecordId: appointmentAId,
      },
    });

    expect(cancelledAudit?.userId).toBe(receptionistId);

    const professionalCompletionAudit = await auditRepository.findOne({
      where: {
        action: AuditAction.AppointmentCompleted,
        affectedRecordId: appointmentBId,
      },
    });

    expect(professionalCompletionAudit?.userId).toBe(professionalOneUserId);

    const adminCompletionAudit = await auditRepository.findOne({
      where: {
        action: AuditAction.AppointmentCompleted,
        affectedRecordId: appointmentDId,
      },
    });

    expect(adminCompletionAudit?.userId).toBe(adminId);
  });
});
