import { Type, Transform } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, ValidateNested,
} from 'class-validator';

export class SaleItemDto {
  @IsInt()
  productId: number;

  @IsOptional()
  @IsInt()
  unitId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsInt()
  @Min(1)
  qty: number;
}

export class SalePaymentDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @IsIn(['CASH', 'KHQR', 'CARD', 'CREDIT'])
  method: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @IsIn(['USD', 'KHR'])
  currency: string;

  @IsInt()
  @Min(0)
  amount: number;
}

export class CreateSaleDto {
  @IsInt()
  shiftId: number;

  @IsOptional()
  @IsInt()
  customerId?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  discount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  couponCode?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SalePaymentDto)
  payments: SalePaymentDto[];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  managerPin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  overrideReason?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  loyaltyPointsRedeemed?: number;
}

export class VoidSaleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason: string;
}
