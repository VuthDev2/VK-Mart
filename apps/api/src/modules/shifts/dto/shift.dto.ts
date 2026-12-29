import { IsInt, IsOptional, Min } from 'class-validator';

export class OpenShiftDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  openingCashUsd?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  openingCashKhr?: number;
}

export class CloseShiftDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  countedCashUsd?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  countedCashKhr?: number;
}
