import { Type } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { SaleItemDto } from './sale.dto';

export class CreateHeldSaleDto {
  @IsOptional()
  @IsInt()
  shiftId?: number | null;

  @IsOptional()
  @IsInt()
  customerId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  label?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  discount?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];
}
