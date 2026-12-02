import { ApiProperty } from '@nestjs/swagger';
import { PatientResponseDto } from './patient-response.dto';

export class PatientCreationResponseDto {
  @ApiProperty({ type: PatientResponseDto })
  patient!: PatientResponseDto;

  @ApiProperty({
    description:
      'Indica que já existe outro paciente com o mesmo telefone. O cadastro não é bloqueado.',
  })
  duplicatePhoneWarning!: boolean;
}
