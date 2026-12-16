import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PromoCode } from '@prisma/client';
import { ActivateDto, CreatePromoDto, ListDto, normalizeCode } from './dto';
import { PrismaService } from './prisma.service';
const conflict = (code:string,message:string)=>new ConflictException({code,message});
@Injectable()
export class PromoService {
  constructor(private readonly db:PrismaService){}
  async create(dto:CreatePromoDto){
    const expiresAt=new Date(dto.expiresAt);
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt<=new Date()) throw new BadRequestException({code:'INVALID_EXPIRY',message:'Expiry must be in the future'});
    try { return await this.db.promoCode.create({data:{...dto,expiresAt}}); }
    catch(e){ if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') throw conflict('CODE_EXISTS','Promo code already exists'); throw e; }
  }
  async list(q:ListDto){
    const [items,total]=await this.db.$transaction([
      this.db.promoCode.findMany({skip:(q.page-1)*q.limit,take:q.limit,orderBy:[{createdAt:'desc'},{id:'desc'}]}),
      this.db.promoCode.count()
    ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
    return {items,total,page:q.page,limit:q.limit};
  }
  async get(code:string){
    const item=await this.db.promoCode.findUnique({where:{code:normalizeCode(code)}});
    if(!item) throw new NotFoundException({code:'PROMO_NOT_FOUND',message:'Promo code not found'});
    return item;
  }
  async activate(code:string,dto:ActivateDto){
    try {
      return await this.db.$transaction(async tx=>{
        // Serialize activations for a single promo, not the whole table.
        const [promo]=await tx.$queryRaw<PromoCode[]>`SELECT * FROM "PromoCode" WHERE "code" = ${normalizeCode(code)} FOR UPDATE`;
        if(!promo) throw new NotFoundException({code:'PROMO_NOT_FOUND',message:'Promo code not found'});
        const existing=await tx.activation.findUnique({where:{promoCodeId_email:{promoCodeId:promo.id,email:dto.email}}});
        if(existing) throw conflict('ALREADY_ACTIVATED','Email has already activated this promo code');
        const updated=await tx.$queryRaw<{activationCount:number}[]>`UPDATE "PromoCode" SET "activationCount" = "activationCount" + 1 WHERE "id" = ${promo.id}::uuid AND "activationCount" < "activationLimit" AND "expiresAt" > clock_timestamp() RETURNING "activationCount"`;
        if(!updated.length){
          const [state]=await tx.$queryRaw<{expired:boolean}[]>`SELECT "expiresAt" <= clock_timestamp() AS expired FROM "PromoCode" WHERE "id" = ${promo.id}::uuid`;
          if(state.expired) throw conflict('PROMO_EXPIRED','Promo code has expired');
          throw conflict('LIMIT_REACHED','Activation limit reached');
        }
        const activation=await tx.activation.create({data:{promoCodeId:promo.id,email:dto.email}});
        return {id:activation.id,code:promo.code,email:activation.email,discount:promo.discount,activatedAt:activation.createdAt};
      },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted,maxWait:10000,timeout:20000});
    } catch(e){
      if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') throw conflict('ALREADY_ACTIVATED','Email has already activated this promo code');
      throw e;
    }
  }
}
