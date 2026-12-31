import { IsNotEmpty, IsNumberString, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  shopName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null;

  /** VAT rate as a decimal string, e.g. "0.1000" for 10%. */
  @IsOptional()
  @IsNumberString()
  taxRate?: string;

  /** KHR per 1 USD, e.g. "4100.0000". */
  @IsOptional()
  @IsNumberString()
  exchangeRate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  receiptFooter?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @IsObject()
  config?: Record<string, any>;
}
