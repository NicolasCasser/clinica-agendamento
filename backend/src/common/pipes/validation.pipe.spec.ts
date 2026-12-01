import { BadRequestException } from '@nestjs/common';
import { IsString } from 'class-validator';
import { validationPipe } from './validation.pipe';

class TestDto {
  @IsString()
  name!: string;
}

describe('ValidationPipe global', () => {
  it('aceita um corpo válido', async () => {
    await expect(
      validationPipe.transform(
        { name: 'Ana' },
        { type: 'body', metatype: TestDto },
      ),
    ).resolves.toEqual({ name: 'Ana' });
  });

  it('rejeita campos desconhecidos no corpo', async () => {
    await expect(
      validationPipe.transform(
        { name: 'Ana', campoDesconhecido: true },
        { type: 'body', metatype: TestDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejeita campos com tipo inválido', async () => {
    await expect(
      validationPipe.transform(
        { name: 123 },
        { type: 'body', metatype: TestDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
