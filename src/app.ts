import { Body, Controller, Get, Module, Param, Post, Query, ValidationPipe, INestApplication, Catch, ExceptionFilter, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ApiTags, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CreatePromoDto, ActivateDto, ListDto } from './dto';
import { PromoService } from './promo.service';
import { PrismaService } from './prisma.service';
import { Prisma } from '@prisma/client';
@ApiTags('promo-codes')
@Controller('promo-codes')
export class PromoController {
  constructor(private readonly service:PromoService){}
  @Post() create(@Body() dto:CreatePromoDto){return this.service.create(dto);}
  @Get() list(@Query() q:ListDto){return this.service.list(q);}
  @Get(':code') get(@Param('code') code:string){return this.service.get(code);}
  @Post(':code/activate') activate(@Param('code') code:string,@Body() dto:ActivateDto){return this.service.activate(code,dto);}
}
@Catch()
class ErrorFilter implements ExceptionFilter {
  private readonly logger=new Logger(ErrorFilter.name);
  catch(error:unknown,host:ArgumentsHost){
    const res=host.switchToHttp().getResponse();
    if(error instanceof HttpException){
      const status=error.getStatus(); const raw=error.getResponse();
      const body=typeof raw==='string'?{message:raw}:raw as Record<string,unknown>;
      return res.status(status).json({code:body.code??(status===400?'VALIDATION_ERROR':HttpStatus[status]??'HTTP_ERROR'),message:body.message??error.message});
    }
    if(error instanceof Prisma.PrismaClientKnownRequestError && ['P2024','P2028','P2034'].includes(error.code)) return res.status(503).json({code:'DATABASE_BUSY',message:'Please retry later'});
    this.logger.error(error instanceof Error?error.stack:String(error));
    return res.status(500).json({code:'INTERNAL_ERROR',message:'Unexpected server error'});
  }
}
@Module({controllers:[PromoController],providers:[PromoService,PrismaService]})
export class AppModule{}
export function configure(app:INestApplication){
  app.useGlobalPipes(new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true}));
  app.useGlobalFilters(new ErrorFilter());
  SwaggerModule.setup('docs',app,SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('Promo Code API').setVersion('1.0').build()));
}
