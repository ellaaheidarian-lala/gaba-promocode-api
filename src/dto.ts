import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsISO8601, IsInt, IsString, Matches, Max, MaxLength, Min, IsOptional } from 'class-validator';
export const normalizeCode = (s: string) => s.trim().toUpperCase();
export class CreatePromoDto {
  @ApiProperty({example:'SUMMER20'})
  @Transform(({value})=>typeof value==='string'?normalizeCode(value):value)
  @IsString() @Matches(/^[A-Z0-9_-]{1,64}$/) code!: string;
  @ApiProperty({example:20}) @IsInt() @Min(1) @Max(100) discount!: number;
  @ApiProperty({example:100}) @IsInt() @Min(1) @Max(2147483647) activationLimit!: number;
  @ApiProperty({example:'2028-01-01T00:00:00Z'})
  @IsISO8601({strict:true,strictSeparator:true}) @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/i) expiresAt!: string;
}
export class ActivateDto {
  @ApiProperty({example:'user@example.com'})
  @Transform(({value})=>typeof value==='string'?value.trim().toLowerCase():value)
  @IsEmail() @MaxLength(254) email!: string;
}
export class ListDto {
  @ApiPropertyOptional({default:1}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(1000000) page=1;
  @ApiPropertyOptional({default:20}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=20;
}
