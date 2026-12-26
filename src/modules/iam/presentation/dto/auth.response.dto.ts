import { ApiProperty } from '@nestjs/swagger';
import type { AuthResult, AuthUserView } from '../../application/views/auth.view';

export class AuthUserResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  static from(view: AuthUserView): AuthUserResponseDto {
    const dto = new AuthUserResponseDto();
    dto.id = view.id;
    dto.email = view.email;
    dto.firstName = view.firstName;
    dto.lastName = view.lastName;
    return dto;
  }
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 900 })
  expiresIn!: number;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;

  @ApiProperty({ type: String, nullable: true })
  athleteProfileId!: string | null;

  static from(result: AuthResult): AuthResponseDto {
    const dto = new AuthResponseDto();
    dto.accessToken = result.accessToken;
    dto.tokenType = 'Bearer';
    dto.expiresIn = result.expiresIn;
    dto.user = AuthUserResponseDto.from(result.user);
    dto.athleteProfileId = result.athleteProfileId;
    return dto;
  }
}
