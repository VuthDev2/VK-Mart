import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CustomerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null;
}
