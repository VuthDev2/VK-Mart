import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

export const REFUND_METHODS = ['CASH', 'KHQR', 'CARD'];
export const REFUND_CURRENCIES = ['USD', 'KHR'];

export class RefundItemDto {
  @IsInt()
  saleItemId: number;

  @IsInt()
  @Min(1)
  qty: number;

  @IsOptional()
  @IsBoolean()
  resellable?: boolean;
}

export class CreateRefundDto {
  @IsInt()
  saleId: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason: string;

  @IsOptional()
  @IsIn(REFUND_METHODS)
  method?: string;

  @IsOptional()
  @IsIn(REFUND_CURRENCIES)
  currency?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RefundItemDto)
  items: RefundItemDto[];
}
