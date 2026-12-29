import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

export class AdjustStockDto {
  @IsInt()
  productId: number;

  @IsOptional()
  @IsInt()
  qtyChange?: number;

  @IsOptional()
  @IsInt()
  qty?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  type?: string;
}

export class StockCountItemDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(0)
  actual: number;
}

export class StockCountDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockCountItemDto)
  items: StockCountItemDto[];
}
