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
import { UserRole } from './../src/common/enums/user-role.enum';
import { AuditLog } from './../src/modules/audit/entities/audit-log.entity';
import { Patient } from './../src/modules/patients/entities/patient.entity';
import { Professional } from './../src/modules/professionals/entities/professional.entity';
import { Session } from './../src/modules/sessions/entities/session.entity';
import { User } from './../src/modules/users/entities/user.entity';

const RUN_ID = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const PASSWORD = 'GestaoE2e123';

const ADMIN_EMAIL = `admin.gestao.${RUN_ID}@clinica.example`;
const RECEPTIONIST_EMAIL = `recepcao.gestao.${RUN_ID}@clinica.example`;
const PROFESSIONAL_ONE_EMAIL = `profissional.um.${RUN_ID}@clinica.example`;
const PROFESSIONAL_TWO_EMAIL = `profissional.dois.${RUN_ID}@clinica.example`;

const PHONE = `53${String(Date.now()).slice(-9)}`;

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

interface PaginatedProfessionalsBody {
  data: ProfessionalBody[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

interface PatientBody {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  isActive: boolean;
  version: number;
}

interface PatientCreationBody {
  patient: PatientBody;
  duplicatePhoneWarning: boolean;
}

interface PaginatedPatientsBody {
  data: PatientBody[];
  meta: {
    total: number;
  };
}

interface RecurringAvailabilityBody {
  id: string;
  weekday: string;
  startTime: string;
  endTime: string;
  version: number;
}

interface AvailabilityBlockBody {
  id: string;
  startAt: string;
  endAt: string;
  version: number;
}

interface AvailabilityBody {
  recurringAvailabilities: RecurringAvailabilityBody[];
  blocks: AvailabilityBlockBody[];
}

describe('Profissionais, pacientes e disponibilidade (e2e)', () => {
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
  let patientId: string;
  let recurringAvailabilityId: string;
  let secondRecurringAvailabilityId: string;
  let blockId: string;

  let firstAppointmentId: string;
  let secondAppointmentId: string;

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    return (response.body as LoginBody).accessToken;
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
    const repository = dataSource.getRepository(User);

    const admin = await repository.save(
      repository.create({
        name: 'Admin Gestão',
        email: ADMIN_EMAIL,
        passwordHash,
        role: UserRole.Administrator,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const receptionist = await repository.save(
      repository.create({
        name: 'Recepção Gestão',
        email: RECEPTIONIST_EMAIL,
        passwordHash,
        role: UserRole.Receptionist,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const professionalOneUser = await repository.save(
      repository.create({
        name: 'Profissional Um',
        email: PROFESSIONAL_ONE_EMAIL,
        passwordHash,
        role: UserRole.Professional,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
    const professionalTwoUser = await repository.save(
      repository.create({
        name: 'Profissional Dois',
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
    if (patientId) {
      await dataSource.getRepository(Patient).delete({ id: patientId });
    }
    await dataSource.getRepository(Patient).delete({ phone: PHONE });

    const auditRepository = dataSource.getRepository(AuditLog);
    await auditRepository.delete({ userId: In(userIds) });
    if (professionalIds.length > 0) {
      await auditRepository.delete({
        affectedRecordId: In(
          [
            ...professionalIds,
            recurringAvailabilityId,
            secondRecurringAvailabilityId,
            blockId,
          ].filter((id): id is string => Boolean(id)),
        ),
      });
    }

    await dataSource.getRepository(Session).delete({ userId: In(userIds) });
    await dataSource.getRepository(User).delete({ id: In(userIds) });

    await app.close();
  });

  it('aplica as permissões e o vínculo único de profissionais', async () => {
    const payload = {
      name: `Dra. Ana ${RUN_ID}`,
      defaultAppointmentDurationMinutes: 30,
      userId: professionalOneUserId,
    };

    await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send(payload)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send(payload)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, userId: receptionistId })
      .expect(400);

    const created = await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201);

    const professional = created.body as ProfessionalBody;

    expect(professional.userId).toBe(professionalOneUserId);
    expect(professional.isActive).toBe(true);
    expect(professional.version).toBe(1);
    professionalOneId = professional.id;

    await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Dr. Outro ${RUN_ID}`,
        defaultAppointmentDurationMinutes: 30,
        userId: professionalOneUserId,
      })
      .expect(409);

    const second = await request(app.getHttpServer())
      .post('/api/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Dr. Bruno ${RUN_ID}`,
        defaultAppointmentDurationMinutes: 60,
        userId: professionalTwoUserId,
      })
      .expect(201);

    professionalTwoId = (second.body as ProfessionalBody).id;
  });

  it('lista, pesquisa e pagina profissionais', async () => {
    const listed = await request(app.getHttpServer())
      .get('/api/professionals')
      .query({ search: RUN_ID })
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(200);

    const body = listed.body as PaginatedProfessionalsBody;

    expect(body.meta.pageSize).toBe(20);
    expect(body.meta.total).toBe(2);
    expect(body.data).toHaveLength(2);

    await request(app.getHttpServer())
      .get(`/api/professionals/${professionalOneId}`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/professionals/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('protege a edição de profissionais por versão e papel', async () => {
    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultAppointmentDurationMinutes: 45, version: 99 })
      .expect(409);

    const updated = await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultAppointmentDurationMinutes: 45, version: 1 })
      .expect(200);

    const body = updated.body as ProfessionalBody;

    expect(body.defaultAppointmentDurationMinutes).toBe(45);
    expect(body.version).toBe(2);

    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultAppointmentDurationMinutes: 50, version: 1 })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ defaultAppointmentDurationMinutes: 50, version: 2 })
      .expect(403);
  });

  it('cadastra pacientes com telefone normalizado e alerta de duplicidade', async () => {
    await request(app.getHttpServer())
      .post('/api/patients')
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send({ fullName: `Paciente ${RUN_ID}`, phone: PHONE })
      .expect(403);

    const formattedPhone = `(${PHONE.slice(0, 2)}) ${PHONE.slice(
      2,
      7,
    )}-${PHONE.slice(7)}`;

    const created = await request(app.getHttpServer())
      .post('/api/patients')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        fullName: `Paciente ${RUN_ID}`,
        phone: formattedPhone,
        email: `paciente.${RUN_ID}@example.com`,
      })
      .expect(201);

    const creation = created.body as PatientCreationBody;

    expect(creation.patient.phone).toBe(PHONE);
    expect(creation.duplicatePhoneWarning).toBe(false);
    expect(creation.patient.version).toBe(1);
    patientId = creation.patient.id;

    const duplicate = await request(app.getHttpServer())
      .post('/api/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: `Outro Paciente ${RUN_ID}`,
        phone: PHONE,
      })
      .expect(201);

    expect((duplicate.body as PatientCreationBody).duplicatePhoneWarning).toBe(
      true,
    );

    await request(app.getHttpServer())
      .get('/api/patients')
      .query({ search: RUN_ID })
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(403);

    const listed = await request(app.getHttpServer())
      .get('/api/patients')
      .query({ search: RUN_ID })
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(200);

    expect((listed.body as PaginatedPatientsBody).meta.total).toBe(2);

    await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send({ fullName: 'Alterado', version: 1 })
      .expect(403);

    const updated = await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ email: null, version: 1 })
      .expect(200);

    const updatedBody = updated.body as PatientBody;

    expect(updatedBody.email).toBeNull();
    expect(updatedBody.version).toBe(2);

    await request(app.getHttpServer())
      .get(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/patients/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('restringe o acesso do profissional e bloqueia inativações pendentes', async () => {
    firstAppointmentId = randomUUID();

    await dataSource.query(
      `INSERT INTO appointments
         (id, patient_id, professional_id, start_at, end_at, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'scheduled', now(), now())`,
      [
        firstAppointmentId,
        patientId,
        professionalOneId,
        '2030-01-07T10:00:00-03:00',
        '2030-01-07T11:00:00-03:00',
      ],
    );

    await request(app.getHttpServer())
      .get(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/patients/${patientId}`)
      .set('Authorization', `Bearer ${professionalTwoToken}`)
      .expect(403);

    const professionalConflict = await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, version: 2 })
      .expect(409);

    expect(
      String((professionalConflict.body as { message: unknown }).message),
    ).toContain('1 agendamento');

    const patientConflict = await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}/active`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ isActive: false, version: 2 })
      .expect(409);

    expect(
      String((patientConflict.body as { message: unknown }).message),
    ).toContain('1 agendamento');

    await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}/active`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ isActive: false, version: 1 })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}/active`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send({ isActive: false, version: 2 })
      .expect(403);

    await dataSource.query(
      `UPDATE appointments
       SET status = 'cancelled',
           cancelled_at = now(),
           cancelled_by_user_id = $2,
           updated_at = now()
       WHERE id = $1`,
      [firstAppointmentId, adminId],
    );

    const inactivePatient = await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}/active`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ isActive: false, version: 2 })
      .expect(200);

    expect((inactivePatient.body as PatientBody).isActive).toBe(false);
    expect((inactivePatient.body as PatientBody).version).toBe(3);

    const activePatient = await request(app.getHttpServer())
      .patch(`/api/patients/${patientId}/active`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ isActive: true, version: 3 })
      .expect(200);

    expect((activePatient.body as PatientBody).version).toBe(4);

    const inactiveProfessional = await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, version: 2 })
      .expect(200);

    expect((inactiveProfessional.body as ProfessionalBody).isActive).toBe(
      false,
    );
    expect((inactiveProfessional.body as ProfessionalBody).version).toBe(3);

    await request(app.getHttpServer())
      .patch(`/api/professionals/${professionalOneId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true, version: 3 })
      .expect(200);
  });

  it('gerencia disponibilidade com permissões e bloqueia sobreposições', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send({ weekday: 'monday', startTime: '08:00', endTime: '12:00' })
      .expect(201);

    const availability = created.body as RecurringAvailabilityBody;

    expect(availability.version).toBe(1);
    recurringAvailabilityId = availability.id;

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ weekday: 'monday', startTime: '13:00', endTime: '14:00' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${professionalTwoToken}`)
      .send({ weekday: 'monday', startTime: '13:00', endTime: '14:00' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ weekday: 'monday', startTime: '10:00', endTime: '11:00' })
      .expect(409);

    const adjacent = await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ weekday: 'monday', startTime: '12:00', endTime: '14:00' })
      .expect(201);

    secondRecurringAvailabilityId = (adjacent.body as RecurringAvailabilityBody)
      .id;

    const block = await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/blocks`)
      .set('Authorization', `Bearer ${professionalOneToken}`)
      .send({
        startAt: '2030-01-07T14:00:00-03:00',
        endAt: '2030-01-07T15:00:00-03:00',
      })
      .expect(201);

    blockId = (block.body as AvailabilityBlockBody).id;

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/blocks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        startAt: '2030-01-07T14:30:00-03:00',
        endAt: '2030-01-07T15:30:00-03:00',
      })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/blocks`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        startAt: '2030-01-08T14:00:00-03:00',
        endAt: '2030-01-08T15:00:00-03:00',
      })
      .expect(403);
  });

  it('rejeita alterações de disponibilidade que invalidem agendamentos', async () => {
    secondAppointmentId = randomUUID();

    await dataSource.query(
      `INSERT INTO appointments
         (id, patient_id, professional_id, start_at, end_at, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'scheduled', now(), now())`,
      [
        secondAppointmentId,
        patientId,
        professionalOneId,
        '2030-01-14T10:00:00-03:00',
        '2030-01-14T11:00:00-03:00',
      ],
    );

    await request(app.getHttpServer())
      .patch(
        `/api/professionals/${professionalOneId}/availability/${recurringAvailabilityId}`,
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        startTime: '08:00',
        endTime: '09:30',
        version: 1,
      })
      .expect(409);

    const afterRejectedUpdate = await request(app.getHttpServer())
      .get(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const preserved = (
      afterRejectedUpdate.body as AvailabilityBody
    ).recurringAvailabilities.find(
      (availability) => availability.id === recurringAvailabilityId,
    );

    expect(preserved?.startTime).toBe('08:00');
    expect(preserved?.endTime).toBe('12:00');
    expect(preserved?.version).toBe(1);

    await request(app.getHttpServer())
      .post(`/api/professionals/${professionalOneId}/blocks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        startAt: '2030-01-14T10:00:00-03:00',
        endAt: '2030-01-14T11:00:00-03:00',
      })
      .expect(409);

    await request(app.getHttpServer())
      .delete(
        `/api/professionals/${professionalOneId}/availability/${recurringAvailabilityId}`,
      )
      .query({ version: 1 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .patch(
        `/api/professionals/${professionalOneId}/availability/${recurringAvailabilityId}`,
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ endTime: '11:00', version: 99 })
      .expect(409);

    const updated = await request(app.getHttpServer())
      .patch(
        `/api/professionals/${professionalOneId}/availability/${secondRecurringAvailabilityId}`,
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startTime: '12:30', endTime: '14:00', version: 1 })
      .expect(200);

    expect((updated.body as RecurringAvailabilityBody).version).toBe(2);

    await request(app.getHttpServer())
      .delete(`/api/professionals/${professionalOneId}/blocks/${blockId}`)
      .query({ version: 99 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/professionals/${professionalOneId}/blocks/${blockId}`)
      .query({ version: 1 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const auditCount = await dataSource
      .getRepository(AuditLog)
      .count({ where: { userId: adminId } });

    expect(auditCount).toBeGreaterThanOrEqual(3);
  });

  it('remove a disponibilidade depois de resolver os agendamentos', async () => {
    await dataSource.query(
      `UPDATE appointments
       SET status = 'cancelled',
           cancelled_at = now(),
           cancelled_by_user_id = $2,
           updated_at = now()
       WHERE id = $1`,
      [secondAppointmentId, adminId],
    );

    await request(app.getHttpServer())
      .delete(
        `/api/professionals/${professionalOneId}/availability/${recurringAvailabilityId}`,
      )
      .query({ version: 1 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const availability = await request(app.getHttpServer())
      .get(`/api/professionals/${professionalOneId}/availability`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = availability.body as AvailabilityBody;

    expect(body.recurringAvailabilities.map((item) => item.id)).not.toContain(
      recurringAvailabilityId,
    );
    expect(body.blocks).toHaveLength(0);
  });
});
